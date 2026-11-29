// main.js — the game loop and state machine. Modes: build (place parts on the
// grid) → aim (set angle and power, watch the dotted arc) → flying (the stone
// is loose and the castle is falling) → result. Scoring counts blocks knocked
// down plus stones left over; the keep falls when its flag comes down or
// enough of its wall is rubble.
import { createPhysicsWorld, stepPhysicsWorld, GROUND_Y } from './physics.js';
import { levelDef, levelCount } from './levels.js';
import { buildCastleBlocks, countDestroyedBlocks, keepFlagFallen, castleBlockCount } from './castle.js';
import {
  createTrebuchetAssembly, addPartToAssembly, removePartFromAssembly, clearAssemblyParts,
  assemblyHasBaseAndArm, assemblyLaunchSpeed, assemblyArmTip, assemblyShakeFactor,
  countPartsOfType, canAddPart, PART_DEFS,
} from './trebuchet.js';
import { spawnStone, predictTrajectoryPoints, stoneIsSpent } from './projectiles.js';
import { createParticleField, spawnImpactBurst, spawnDustBurst, updateParticles } from './particles.js';
import { drawScene } from './render.js';
import { attachCanvasInput, attachKeyboardInput, resolveBuildClick, aimAngleFromPoint } from './input.js';
import { buildToolbar, updatePartCounts, updateHud, showResultPanel, hideResultPanel, announceStatus } from './ui.js';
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
  trajectory: [],
  stone: null,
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
    spawnImpactBurst(state.particles, hitX, hitY, speed);
    state.shake = Math.min(16, 4 + speed * 1.2) * assemblyShakeFactor(state.assembly);
    audio.playCrash(speed);
  } else if (stone && bodies.some((b) => b.label === 'ground')) {
    spawnDustBurst(state.particles, hitX, hitY - 6, 8, 1);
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
  state.shotsLeft -= 1;
  state.shake = 6 * assemblyShakeFactor(state.assembly);
  setMode('flying');
  announceStatus('Stone away!');
}

function settleStoneAndScore() {
  if (state.stone) {
    Matter.Composite.remove(world, state.stone);
    state.stone = null;
  }
  const down = countDestroyedBlocks(state.castle.blocks);
  const gained = (down - state.scoredDown) * 100;
  state.blocksDown = down;
  state.scoredDown = down;
  state.score += gained;
  const flagDown = keepFlagFallen(state.castle.flag);
  const need = Math.ceil(state.blockTotal * state.level.winFraction);
  if (flagDown || state.blocksDown >= need) {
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

function gameLoop() {
  state.time += 1 / 60;
  if (engine) {
    stepPhysicsWorld(engine);
    if (state.stone) {
      state.stoneTicks++;
      if (stoneIsSpent(state.stone) || state.stoneTicks > 60 * 4) {
        if (!state.stoneSettled) {
          state.stoneSettled = true;
          setTimeout(settleStoneAndScore, 450);
        }
      }
    }
    state.blocksDown = countDestroyedBlocks(state.castle.blocks);
  }
  updateParticles(state.particles);
  if (state.shake > 0.3) state.shake *= 0.88;
  else state.shake = 0;
  drawScene(ctx, state);
  requestAnimationFrame(gameLoop);
}

// ---- Staged scenes for the maker's screenshots (same code, preset states) ----
function applyScene(scene) {
  if (scene === '3') {
    // Build mode: half a trebuchet, grid on, toolbar open.
    state.assembly.parts = state.assembly.parts.filter((p) => p.type === 'base' || p.type === 'arm');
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
    updateHud(state);
  } else if (scene === '1') {
    // Cover: the castle mid-collapse, rubble in the air, stone inbound.
    setMode('aim');
    state.aimAngle = 45;
    state.powerSlider = 0.7;
    refreshFireReadiness();
    const blocks = state.castle.blocks.filter((b) => b.plugin.kind !== 'flag');
    blocks.slice(0, 10).forEach((b, i) => {
      Matter.Body.setPosition(b, { x: b.position.x + (i % 2 === 0 ? 26 : -20), y: b.position.y - 34 - i * 4 });
      Matter.Body.setAngle(b, (i % 3 - 1) * 0.5);
      Matter.Body.setVelocity(b, { x: (i % 2 === 0 ? 2 : -2), y: -3 });
      b.plugin.hits = 2;
    });
    Matter.Body.setPosition(state.castle.flag, { x: state.castle.flag.position.x + 30, y: state.castle.flag.position.y - 40 });
    Matter.Body.setAngle(state.castle.flag, 0.9);
    const tip = assemblyArmTip(state.assembly, 45);
    state.stone = spawnStone(world, { x: tip.x + 150, y: 300 }, 45, 0);
    Matter.Body.setVelocity(state.stone, { x: 11, y: -5 });
    spawnImpactBurst(state.particles, state.level.castleX, 520, 9);
    spawnImpactBurst(state.particles, state.level.castleX - 60, 580, 7);
    state.shake = 6;
    state.mode = 'flying';
    updateHud(state);
  } else if (scene === '4') {
    // Result: the keep flattened, flag down, score card up.
    const blocks = state.castle.blocks.filter((b) => b.plugin.kind !== 'flag');
    blocks.forEach((b, i) => {
      Matter.Body.setPosition(b, { x: state.level.castleX - 120 + (i % 8) * 32, y: GROUND_Y - 14 - Math.floor(i / 8) * 30 });
      Matter.Body.setAngle(b, (i % 5 - 2) * 0.28);
      b.plugin.hits = 2;
    });
    Matter.Body.setPosition(state.castle.flag, { x: state.level.castleX + 40, y: GROUND_Y - 10 });
    Matter.Body.setAngle(state.castle.flag, 1.4);
    state.blocksDown = countDestroyedBlocks(state.castle.blocks);
    state.shotsLeft = 2;
    state.levelScore = state.blocksDown * 100 + state.shotsLeft * 250;
    state.score = state.levelScore;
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
      const down = countDestroyedBlocks(state.castle.blocks);
      const flag = keepFlagFallen(state.castle.flag);
      report(`SELFTEST canFire=${canFire} shotsLeft=${state.shotsLeft} blocksDown=${down} flagDown=${flag} score=${state.score} mode=${state.mode}`);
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
