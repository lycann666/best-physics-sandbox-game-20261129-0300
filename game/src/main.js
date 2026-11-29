// main.js — the game loop and state machine. Modes: build (place parts on
// the grid) → aim (set angle and power, watch the dotted arc) → flying
// (the stone is loose and the castle is falling) → result. Scoring counts
// blocks knocked down plus stones left over, and it counts live: the
// moment a block comes down it pops a "+100" and the HUD moves. The keep
// falls when its flag comes down or enough of its wall is rubble.
import { createPhysicsWorld, stepPhysicsWorld, GROUND_Y } from './physics.js';
import { levelDef, levelCount } from './levels.js';
import { buildCastleBlocks, countDestroyedBlocks, blockIsDestroyed, keepFlagFallen, castleBlockCount, topCastleBlocks } from './castle.js';
import {
  createTrebuchetAssembly, addPartToAssembly, removePartFromAssembly, clearAssemblyParts,
  assemblyHasBaseAndArm, assemblyLaunchSpeed, assemblyArmTip, assemblyShakeFactor,
  countPartsOfType, canAddPart, PART_DEFS,
} from './trebuchet.js';
import { spawnStone, predictTrajectoryPoints, stoneIsSpent, createStoneTrail, recordStoneTrail, seedStoneTrail, clearStoneTrail } from './projectiles.js';
import { createParticleField, spawnImpactBurst, spawnDustBurst, spawnRubbleChunks, spawnScorePopup, updateParticles } from './particles.js';
import { drawScene } from './render.js';
import { attachCanvasInput, attachKeyboardInput, resolveBuildClick, aimAngleFromPoint } from './input.js';
import { buildToolbar, updatePartCounts, updateHud, updateHudNumbers, showResultPanel, hideResultPanel, announceStatus } from './ui.js';
import { createSiegeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const audio = createSiegeAudio();

const state = {
  mode: 'build',
  levelIndex: 0,
  level: levelDef(0),
  levelTotal: levelCount(),
  score: 0,
  scoreAtLevelStart: 0,
  levelScore: 0,
  shotsLeft: 5,
  blocksDown: 0,
  scoredDown: 0,
  blockTotal: 0,
  aimAngle: 45,
  powerSlider: 0.75,
  canFire: false,
  result: null,
  time: 0,
  shake: 0,
  armKick: 0,
  stagedQuiet: false,
  trajectory: [],
  stone: null,
  stoneTrail: createStoneTrail(),
  stoneTicks: 0,
  stoneSettled: false,
  selectedPart: 'arm',
  selectedPlaced: null,
  assembly: createTrebuchetAssembly(),
  castle: { blocks: [], flag: null },
  particles: createParticleField(),
};

let engine = null;
let world = null;

function loadLevel(index) {
  if (engine) Matter.Engine.clear(engine);
  const created = createPhysicsWorld(onHardImpact);
  engine = created.engine;
  world = created.world;
  state.levelIndex = index;
  state.level = levelDef(index);
  state.shotsLeft = state.level.shots;
  state.blocksDown = 0;
  state.scoredDown = 0;
  state.scoreAtLevelStart = state.score;
  state.levelScore = 0;
  state.result = null;
  state.stone = null;
  state.armKick = 0;
  state.stagedQuiet = false;
  clearStoneTrail(state.stoneTrail);
  state.mode = 'build';
  state.particles = createParticleField();
  hideResultPanel();
  const built = buildCastleBlocks(state.level);
  state.castle = built;
  state.blockTotal = castleBlockCount(built.blocks);
  Matter.Composite.add(world, built.blocks);
  state.assembly = createTrebuchetAssembly();
  refreshFireReadiness();
  updatePartCounts(state.assembly);
  updateHud(state);
  announceStatus(`${state.level.name}: ${state.level.subtitle}`);
}

function onHardImpact(pair, speed) {
  const bodies = [pair.bodyA, pair.bodyB];
  const stone = bodies.find((b) => b.label === 'stone');
  const castleBody = bodies.find((b) => b.label === 'castle' || b.label === 'flag');
  const hitX = (pair.bodyA.position.x + pair.bodyB.position.x) / 2;
  const hitY = (pair.bodyA.position.y + pair.bodyB.position.y) / 2;
  if (castleBody) {
    castleBody.plugin.hits = (castleBody.plugin.hits || 0) + 1;
    // In a staged screenshot scene the tumbling blocks must not keep
    // bursting: a fresh dust cloud every frame would bury the castle.
    if (!state.stagedQuiet) spawnImpactBurst(state.particles, hitX, hitY, speed);
    // A real shake on every hard hit, not just in the staged scenes:
    // harder hits shake harder, braces steady the frame.
    state.shake = Math.min(18, 5 + speed * 1.4) * assemblyShakeFactor(state.assembly);
    audio.playCrash(speed);
  } else if (stone && bodies.some((b) => b.label === 'ground')) {
    if (!state.stagedQuiet) spawnDustBurst(state.particles, hitX, hitY - 6, 8, 1);
    audio.playStoneThud();
    state.shake = Math.max(state.shake, 3);
  } else if (stone) {
    audio.playStoneThud();
  }
}

function refreshFireReadiness() {
  state.canFire = assemblyHasBaseAndArm(state.assembly) && state.shotsLeft > 0 && state.mode === 'aim' && !state.stone;
  if (state.mode === 'aim' && !state.stone) {
    const tip = assemblyArmTip(state.assembly, state.aimAngle);
    const speed = assemblyLaunchSpeed(state.assembly, state.powerSlider);
    state.trajectory = predictTrajectoryPoints(tip, state.aimAngle, speed);
  } else {
    state.trajectory = [];
  }
}

function setMode(mode) {
  state.mode = mode;
  if (mode === 'aim') refreshFireReadiness();
  updateHud(state);
}

function fireStone() {
  if (!state.canFire || state.mode !== 'aim') return;
  audio.unlock();
  audio.playReleaseThump();
  const tip = assemblyArmTip(state.assembly, state.aimAngle);
  const speed = assemblyLaunchSpeed(state.assembly, state.powerSlider);
  state.stone = spawnStone(world, tip, state.aimAngle, speed);
  state.stoneTicks = 0;
  state.stoneSettled = false;
  clearStoneTrail(state.stoneTrail);
  state.shotsLeft -= 1;
  state.shake = 6 * assemblyShakeFactor(state.assembly);
  state.armKick = 1;
  setMode('flying');
  announceStatus('Stone away!');
}

function settleStoneAndScore() {
  if (state.stone) {
    Matter.Composite.remove(world, state.stone);
    state.stone = null;
  }
  clearStoneTrail(state.stoneTrail);
  const down = countDestroyedBlocks(state.castle.blocks);
  state.blocksDown = countPoppedBlocks(state.castle.blocks);
  state.scoredDown = down;
  const flagDown = keepFlagFallen(state.castle.flag);
  const need = Math.ceil(state.blockTotal * state.level.winFraction);
  if (flagDown || down >= need) {
    endLevel(true, flagDown);
  } else if (state.shotsLeft <= 0) {
    endLevel(false, false);
  } else {
    setMode('aim');
    announceStatus(`${state.blocksDown} blocks down. ${state.shotsLeft} stones left.`);
  }
  updateHud(state);
}

function endLevel(won, flagDown) {
  state.result = won ? 'won' : 'lost';
  if (won) {
    state.levelScore = (state.score - state.scoreAtLevelStart) + state.shotsLeft * 250;
    state.score += state.shotsLeft * 250;
    audio.playWinFanfare();
    announceStatus(`Keep destroyed! ${flagDown ? 'The flag is down.' : 'The wall is rubble.'}`);
  } else {
    audio.playLoseDrone();
    announceStatus('Out of stones — the keep still stands.');
  }
  updateHud(state);
  showResultPanel(
    state,
    () => {
      if (!won) return;
      if (state.levelIndex >= state.levelTotal - 1) { loadLevel(0); state.score = 0; }
      else loadLevel(state.levelIndex + 1);
    },
    () => { loadLevel(state.levelIndex); },
  );
  setMode('result');
}

function onPointerDown(point) {
  audio.unlock();
  if (state.mode === 'build') {
    const resolved = resolveBuildClick(state.assembly, point);
    if (resolved.action === 'select') {
      state.selectedPlaced = resolved.part;
      state.selectedPart = resolved.part.type;
      buildToolbar(selectPart, state.selectedPart);
      updatePartCounts(state.assembly);
    } else if (resolved.action === 'place') {
      if (!canAddPart(state.assembly, state.selectedPart)) {
        announceStatus(`No more ${PART_DEFS[state.selectedPart].label} — at the max.`);
        return;
      }
      const placed = addPartToAssembly(state.assembly, state.selectedPart, resolved.x, resolved.y);
      if (placed) {
        state.selectedPlaced = placed;
        audio.playClick();
        updatePartCounts(state.assembly);
        refreshFireReadiness();
      }
    }
  }
}

function selectPart(type) {
  state.selectedPart = type;
  state.selectedPlaced = null;
  audio.playClick();
  buildToolbar(selectPart, state.selectedPart);
  updatePartCounts(state.assembly);
}

function bindDomControls() {
  document.getElementById('angle').addEventListener('input', (e) => {
    state.aimAngle = Number(e.target.value);
    refreshFireReadiness();
    updateHud(state);
  });
  document.getElementById('power').addEventListener('input', (e) => {
    state.powerSlider = Number(e.target.value) / 100;
    refreshFireReadiness();
    updateHud(state);
  });
  document.getElementById('btn-fire').addEventListener('click', fireStone);
  document.getElementById('btn-to-fire').addEventListener('click', () => {
    if (!assemblyHasBaseAndArm(state.assembly)) {
      announceStatus('Place a base and an arm first — the machine needs both to throw.');
      return;
    }
    setMode('aim');
  });
  document.getElementById('btn-to-build').addEventListener('click', () => setMode('build'));
  document.getElementById('btn-clear-parts').addEventListener('click', () => {
    clearAssemblyParts(state.assembly);
    state.assembly.parts.push({ type: 'arm', x: 270, y: 560, rot: 0, id: state.assembly.nextId++ });
    state.assembly.parts.push({ type: 'counterweight', x: 200, y: 590, rot: 0, id: state.assembly.nextId++ });
    updatePartCounts(state.assembly);
    audio.playClick();
  });
}

// Live scoring: a block only scores once it has stayed destroyed for 25
// frames (~0.4 s). A block that tips for a blink and settles back where it
// was never counted, so the score always agrees with the wreckage on
// screen. The moment it confirms, it pops rubble and a "+100" and the
// HUD moves — the score never waits for the stone to settle. The HUD's
// blocks-down is the confirmed (popped) count, never the raw live count,
// so score and blocks-down can never disagree.
function countPoppedBlocks(blocks) {
  let n = 0;
  for (const block of blocks) {
    if (block.plugin.kind !== 'flag' && block.plugin.popped) n++;
  }
  return n;
}

function scoreNewlyDestroyedBlocks() {
  for (const block of state.castle.blocks) {
    if (block.plugin.kind === 'flag' || block.plugin.popped) continue;
    if (blockIsDestroyed(block)) {
      block.plugin.downTicks = (block.plugin.downTicks || 0) + 1;
      if (block.plugin.downTicks >= 25) {
        block.plugin.popped = true;
        state.score += 100;
        spawnRubbleChunks(state.particles, block.position.x, block.position.y, 4);
        spawnScorePopup(state.particles, block.position.x, block.position.y - 22, '+100');
      }
    } else {
      block.plugin.downTicks = 0;
    }
  }
  state.blocksDown = countPoppedBlocks(state.castle.blocks);
}

function gameLoop() {
  state.time += 1 / 60;
  if (engine) {
    stepPhysicsWorld(engine);
    if (state.stone) {
      state.stoneTicks++;
      recordStoneTrail(state.stoneTrail, state.stone);
      if (stoneIsSpent(state.stone) || state.stoneTicks > 60 * 4) {
        if (!state.stoneSettled) {
          state.stoneSettled = true;
          setTimeout(settleStoneAndScore, 450);
        }
      }
    }
    scoreNewlyDestroyedBlocks();
    // The flag can come down after the stone has settled — a tower that
    // keeps crumbling for a second after the hit. If the player is back
    // in aim mode, stone gone, and the flag is down, the keep is beaten
    // now, not on the next shot.
    if (state.mode === 'aim' && !state.stone && state.result === null && keepFlagFallen(state.castle.flag)) {
      endLevel(true, true);
    }
  }
  updateParticles(state.particles);
  if (state.shake > 0.3) state.shake *= 0.88;
  else state.shake = 0;
  if (state.armKick > 0.02) state.armKick *= 0.9;
  else state.armKick = 0;
  updateHudNumbers(state);
  drawScene(ctx, state);
  requestAnimationFrame(gameLoop);
}

// ---- Staged scenes for the maker's screenshots (same code, preset states) ----
// The HUD in every scene agrees with what the canvas shows: the score is
// the blocks down times 100, the stones left are the stones left, and the
// blocks-down count is the live count, so the cover never reads staged.
function applyScene(scene) {
  if (scene === '3') {
    // Build mode: half a trebuchet, grid on, toolbar open.
    state.assembly.parts = state.assembly.parts.filter((p) => p.type === 'base' || p.type === 'arm');
    state.selectedPart = 'counterweight';
    buildToolbar(selectPart, state.selectedPart);
    setMode('build');
  } else if (scene === '2') {
    // A stone mid-flight with its dotted arc, fire panel, and toolbar showing.
    setMode('aim');
    state.aimAngle = 48;
    state.powerSlider = 0.85;
    refreshFireReadiness();
    const tip = assemblyArmTip(state.assembly, 48);
    state.stone = spawnStone(world, { x: tip.x + 170, y: 360 }, 48, 0);
    Matter.Body.setVelocity(state.stone, { x: 10, y: -5 });
    seedStoneTrail(state.stoneTrail, state.stone, tip.x, tip.y);
    updateHud(state);
  } else if (scene === '1') {
    // Cover: the castle mid-collapse, rubble in the air, a big stone inbound
    // with its trail, toolbar and fire panel visible. HUD matches the scene:
    // the top of the keep is down, the score is those blocks times 100,
    // and three stones are still in the quiver. The scene is quiet: the
    // tumbling blocks do not burst, so no dust cloud buries the castle,
    // and the trebuchet is built up with wheels, a second counterweight,
    // and a sling so the machine reads as a machine.
    setMode('aim');
    state.aimAngle = 45;
    state.powerSlider = 0.7;
    refreshFireReadiness();
    state.trajectory = [];
    state.stagedQuiet = true;
    state.assembly.parts.push({ type: 'wheels', x: 220, y: 622, rot: 0, id: state.assembly.nextId++ });
    state.assembly.parts.push({ type: 'wheels', x: 320, y: 622, rot: 0, id: state.assembly.nextId++ });
    state.assembly.parts.push({ type: 'counterweight', x: 240, y: 560, rot: 0, id: state.assembly.nextId++ });
    state.assembly.parts.push({ type: 'sling', x: 300, y: 540, rot: 0, id: state.assembly.nextId++ });
    updatePartCounts(state.assembly);
    const falling = topCastleBlocks(state.castle.blocks, 18);
    falling.forEach((b, i) => {
      Matter.Body.setPosition(b, { x: b.position.x + ((i % 3) - 1) * 30, y: b.position.y - 46 - (i % 4) * 12 });
      Matter.Body.setAngle(b, ((i % 5) - 2) * 0.28);
      Matter.Body.setVelocity(b, { x: i % 2 === 0 ? 2.5 : -2.5, y: -2.5 - (i % 3) });
      b.plugin.hits = 2;
      b.plugin.popped = true;
    });
    Matter.Body.setPosition(state.castle.flag, { x: state.castle.flag.position.x + 30, y: state.castle.flag.position.y - 40 });
    Matter.Body.setAngle(state.castle.flag, 0.9);
    state.blocksDown = countDestroyedBlocks(state.castle.blocks);
    state.scoredDown = state.blocksDown;
    state.score = state.blocksDown * 100;
    state.shotsLeft = 3;
    const tip = assemblyArmTip(state.assembly, 45);
    state.stone = spawnStone(world, { x: state.level.castleX - 520, y: 340 }, 45, 0);
    Matter.Body.setVelocity(state.stone, { x: 7, y: -4 });
    seedStoneTrail(state.stoneTrail, state.stone, tip.x, tip.y);
    spawnImpactBurst(state.particles, state.level.castleX - 40, 540, 5);
    spawnScorePopup(state.particles, state.level.castleX - 40, 470, '+100');
    spawnScorePopup(state.particles, state.level.castleX + 60, 500, '+100');
    spawnScorePopup(state.particles, state.level.castleX - 110, 440, '+100');
    state.shake = 6;
    updateHud(state);
  } else if (scene === '4') {
    // Result: the keep flattened, flag down, score card up. The rubble is
    // spread low and wide — eleven blocks across, seven rows high, each
    // row nudged and each block tilted a little — so it reads as a fallen
    // heap, not a wall rebuilt. Every block is pre-popped, so the HUD
    // counts the whole keep down.
    const blocks = state.castle.blocks.filter((b) => b.plugin.kind !== 'flag');
    blocks.forEach((b, i) => {
      const col = i % 11;
      const row = Math.floor(i / 11);
      const rowShift = row % 2 === 0 ? 0 : 12;
      const yWobble = ((i * 7) % 9) - 4;
      Matter.Body.setPosition(b, { x: state.level.castleX - 264 + col * 48 + rowShift, y: GROUND_Y - 17 - row * 34 + yWobble });
      Matter.Body.setAngle(b, (i % 5 - 2) * 0.18);
      b.plugin.hits = 2;
      b.plugin.popped = true;
    });
    Matter.Body.setPosition(state.castle.flag, { x: state.level.castleX + 40, y: GROUND_Y - 10 });
    Matter.Body.setAngle(state.castle.flag, 1.4);
    // Every block in the pile is pre-popped, so the HUD counts the whole
    // keep down and the score is the pile times 100 before the bonus.
    state.blocksDown = blocks.length;
    state.scoredDown = blocks.length;
    state.score = blocks.length * 100;
    state.shotsLeft = 2;
    endLevel(true, true);
  }
}

// ---- Headless self-test: build, fire, and report what the physics did ----
function runSelfTest() {
  const out = document.getElementById('selftest');
  const report = (msg) => { out.textContent = msg; document.title = msg; };
  try {
    state.assembly.parts.push({ type: 'arm', x: 270, y: 560, rot: 0, id: state.assembly.nextId++ });
    state.assembly.parts.push({ type: 'counterweight', x: 200, y: 590, rot: 0, id: state.assembly.nextId++ });
    state.assembly.parts.push({ type: 'counterweight', x: 240, y: 560, rot: 0, id: state.assembly.nextId++ });
    setMode('aim');
    state.aimAngle = 45;
    state.powerSlider = 0.7;
    refreshFireReadiness();
    const canFire = state.canFire;
    fireStone();
    setTimeout(() => {
      const down = countPoppedBlocks(state.castle.blocks);
      const flag = keepFlagFallen(state.castle.flag);
      report(`SELFTEST canFire=${canFire} shotsLeft=${state.shotsLeft} blocksDown=${down} flagDown=${flag} score=${state.score} mode=${state.mode} trail=${state.stoneTrail.length}`);
    }, 6000);
  } catch (err) {
    report(`SELFTEST ERROR ${err.message}`);
  }
}

loadLevel(0);
buildToolbar(selectPart, state.selectedPart);
bindDomControls();
attachCanvasInput(canvas, {
  mode: () => state.mode,
  onPointerDown,
  onPointerMove: () => {},
  onAimDrag: (point) => {
    state.aimAngle = aimAngleFromPoint(point);
    refreshFireReadiness();
    updateHud(state);
  },
});
attachKeyboardInput({
  onFireKey: () => { if (state.mode === 'aim') fireStone(); },
  onModeKey: () => {
    if (state.mode === 'build') {
      if (assemblyHasBaseAndArm(state.assembly)) setMode('aim');
    } else if (state.mode === 'aim') setMode('build');
  },
  onRotateKey: () => {
    if (state.selectedPlaced) {
      state.selectedPlaced.rot = (state.selectedPlaced.rot + Math.PI / 8) % (Math.PI * 2);
    }
  },
  onDeleteKey: () => {
    if (state.selectedPlaced && state.mode === 'build') {
      removePartFromAssembly(state.assembly, state.selectedPlaced.id);
      state.selectedPlaced = null;
      updatePartCounts(state.assembly);
    }
  },
  onNudgeKey: (dx, dy) => {
    if (state.selectedPlaced && state.mode === 'build') {
      state.selectedPlaced.x += dx;
      state.selectedPlaced.y += dy;
    }
  },
  onPartHotkey: (index) => {
    const types = ['base', 'arm', 'counterweight', 'wheels', 'sling', 'brace'];
    if (types[index]) selectPart(types[index]);
  },
});
updatePartCounts(state.assembly);
updateHud(state);
window.__siege = state;
if (params.get('scene')) applyScene(params.get('scene'));
if (params.get('selftest') === '1') runSelfTest();
requestAnimationFrame(gameLoop);
