// input.js — mouse and keyboard for the yard. In build mode a click places
// the selected part on the grid, a click on a placed part selects it, R
// rotates, arrow keys nudge, Delete removes. In fire mode dragging on the
// canvas aims the throw by angle. Space fires, F switches modes.
import { PIVOT, pointInBuildZone, snapToGrid, partAtPoint } from './trebuchet.js';

export function canvasPointFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

export function attachCanvasInput(canvas, handlers) {
  let draggingAim = false;

  canvas.addEventListener('pointerdown', (event) => {
    const p = canvasPointFromEvent(canvas, event);
    handlers.onPointerDown(p, event);
    if (handlers.mode() === 'aim') draggingAim = true;
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPointFromEvent(canvas, event);
    if (draggingAim && handlers.mode() === 'aim') handlers.onAimDrag(p);
    handlers.onPointerMove(p);
  });
  window.addEventListener('pointerup', () => { draggingAim = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

export function attachKeyboardInput(handlers) {
  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
    const key = event.key.toLowerCase();
    if (key === ' ') { event.preventDefault(); handlers.onFireKey(); }
    else if (key === 'f') handlers.onModeKey();
    else if (key === 'r') handlers.onRotateKey();
    else if (key === 'delete' || key === 'backspace') handlers.onDeleteKey();
    else if (key.startsWith('arrow')) {
      event.preventDefault();
      const step = event.shiftKey ? 1 : GRID;
      const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
      const dy = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0;
      handlers.onNudgeKey(dx, dy);
    } else if (key >= '1' && key <= '6') {
      handlers.onPartHotkey(Number(key) - 1);
    }
  });
}

// Shared helpers the main loop uses for build clicks.
export function resolveBuildClick(assembly, point) {
  const existing = partAtPoint(assembly, point.x, point.y);
  if (existing) return { action: 'select', part: existing };
  if (pointInBuildZone(point.x, point.y)) {
    return { action: 'place', x: snapToGrid(point.x), y: snapToGrid(point.y) };
  }
  return { action: 'none' };
}

// Aim angle from the pivot to a canvas point, clamped to the slider's range.
export function aimAngleFromPoint(point) {
  const dx = point.x - PIVOT.x;
  const dy = PIVOT.y - point.y;
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return Math.max(25, Math.min(70, deg));
}
