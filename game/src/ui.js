// ui.js — the DOM around the canvas: the build toolbar, the HUD numbers,
// the fire panel sliders, and the end-of-level result card. The canvas
// paints the game; this file paints the words around it. The live numbers
// (score, stones, blocks down) refresh every frame through
// updateHudNumbers, so the HUD never lags behind the rubble.
import { PART_DEFS } from './trebuchet.js';

const PART_ORDER = ['base', 'arm', 'counterweight', 'wheels', 'sling', 'brace'];

export function buildToolbar(onSelectPart, selectedType) {
  const list = document.getElementById('part-list');
  list.innerHTML = '';
  PART_ORDER.forEach((type, index) => {
    const def = PART_DEFS[type];
    const btn = document.createElement('button');
    btn.className = 'part' + (selectedType === type ? ' selected' : '');
    btn.dataset.type = type;
    btn.innerHTML = `<span class="count" id="count-${type}"></span><b>${index + 1}. ${def.label}</b><small>${def.effect} · max ${def.max}</small>`;
    btn.addEventListener('click', () => onSelectPart(type));
    list.appendChild(btn);
  });
}

export function updatePartCounts(assembly) {
  for (const type of PART_ORDER) {
    const el = document.getElementById(`count-${type}`);
    if (el) el.textContent = `${assembly.parts.filter((p) => p.type === type).length}/${PART_DEFS[type].max}`;
  }
}

// The numbers that move while the castle falls: called every animation
// frame, so a block that just came down shows up at once.
export function updateHudNumbers(state) {
  document.getElementById('hud-score').textContent = String(state.score);
  document.getElementById('hud-shots').textContent = String(state.shotsLeft);
  document.getElementById('hud-down').textContent = `${state.blocksDown} / ${state.blockTotal}`;
}

export function updateHud(state) {
  document.getElementById('hud-level').textContent = String(state.levelIndex + 1);
  document.getElementById('hud-levelname').textContent = state.level.name;
  document.getElementById('hud-goal').textContent = state.levelIndex === 0
    ? 'Topple the flag'
    : `Topple the flag · ${Math.ceil(100 * state.level.winFraction)}% wall`;
  document.getElementById('hud-mode').textContent = state.mode.toUpperCase();
  updateHudNumbers(state);
  const hint = document.getElementById('hint');
  if (state.mode === 'build') {
    hint.textContent = 'Build mode — pick a part, click the yard to place it. R rotates, arrows nudge, Del removes.';
  } else if (state.mode === 'aim') {
    hint.textContent = 'Fire mode — drag on the yard to aim, or use the sliders. Space fires.';
  } else if (state.mode === 'flying') {
    hint.textContent = 'Stone away! Watch the castle…';
  } else if (state.mode === 'result') {
    hint.textContent = state.result === 'won'
      ? 'The keep has fallen! Take the next keep, or play again.'
      : 'Out of stones — rebuild and try again.';
  }
  document.getElementById('toolbar').style.display = (state.mode === 'build' || state.mode === 'aim') ? 'block' : 'none';
  document.getElementById('firepanel').style.display = state.mode === 'aim' ? 'block' : 'none';
  const fireBtn = document.getElementById('btn-fire');
  fireBtn.disabled = !state.canFire;
  document.getElementById('angle-val').textContent = `${Math.round(state.aimAngle)}°`;
  document.getElementById('power-val').textContent = `${Math.round(state.powerSlider * 100)}%`;
  const angleInput = document.getElementById('angle');
  if (document.activeElement !== angleInput) angleInput.value = String(Math.round(state.aimAngle));
  const powerInput = document.getElementById('power');
  if (document.activeElement !== powerInput) powerInput.value = String(Math.round(state.powerSlider * 100));
}

export function showResultPanel(state, onNext, onRetry) {
  const panel = document.getElementById('result');
  const won = state.result === 'won';
  const lastLevel = state.levelIndex >= state.levelTotal - 1;
  panel.innerHTML = won
    ? `<h2>🏰 KEEP DESTROYED!</h2>
       <p>${state.level.name} has fallen to your trebuchet.</p>
       <p>Blocks down: <b>${state.blocksDown}</b> · Stones left: <b>${state.shotsLeft}</b></p>
       <p class="score">Level score +${state.levelScore} · Total ${state.score}</p>
       ${lastLevel
         ? '<p><b>👑 ALL THREE KEEPS HAVE FALLEN — you are the Siege Master!</b></p>'
         : '<p>Rebuild stronger for the next keep.</p>'}
       ${lastLevel
         ? '<button class="big" id="result-next">Play again</button>'
         : '<button class="big" id="result-next">Next keep →</button>'}`
    : `<h2>💥 OUT OF STONES</h2>
       <p>The keep still stands. ${state.blocksDown} blocks down — not enough.</p>
       <p class="score">Score ${state.score}</p>
       <p>Rebuild: longer arm, heavier counterweight, then try again.</p>
       <button class="big" id="result-retry">Rebuild &amp; retry</button>`;
  panel.style.display = 'block';
  const nextBtn = document.getElementById('result-next');
  if (nextBtn) nextBtn.addEventListener('click', onNext);
  const retryBtn = document.getElementById('result-retry');
  if (retryBtn) retryBtn.addEventListener('click', onRetry);
}

export function hideResultPanel() {
  document.getElementById('result').style.display = 'none';
}

export function announceStatus(text) {
  document.getElementById('status').textContent = text;
}
