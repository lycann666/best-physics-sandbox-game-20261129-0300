// render.js — draws everything the player sees: a dusk sky with a glowing
// sun and soft drifting clouds, two layers of hills, a grassy yard with
// dirt and pebbles, the stone castle with textured blocks, cracks, windows
// and pennants, the wooden trebuchet with its flexing arm, the spinning
// stone and its trail, the aim arc, and the shake that sells a heavy hit.
// All art is drawn on the canvas; no image files.
import { GROUND_Y, WORLD_WIDTH } from './physics.js';
import { PIVOT, PART_DEFS, BUILD_ZONE, GRID } from './trebuchet.js';
import { STONE_RADIUS } from './projectiles.js';
import { drawParticles } from './particles.js';

// A tiny deterministic hash, so speckles and grass blades sit in the same
// place every frame instead of shimmering.
function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#241640');
  sky.addColorStop(0.35, '#5e2a52');
  sky.addColorStop(0.6, '#a34a4d');
  sky.addColorStop(0.82, '#e08a4c');
  sky.addColorStop(1, '#f7c873');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y + 2);
  // Low sun: a wide radial glow, a hot core, and a thin halo ring.
  const glow = ctx.createRadialGradient(1050, 150, 10, 1050, 150, 190);
  glow.addColorStop(0, 'rgba(255, 226, 150, 0.85)');
  glow.addColorStop(0.45, 'rgba(255, 190, 110, 0.35)');
  glow.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(830, -70, 440, 440);
  ctx.fillStyle = '#ffe9ad';
  ctx.beginPath();
  ctx.arc(1050, 150, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 233, 173, 0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(1050, 150, 56, 0, Math.PI * 2);
  ctx.stroke();
  // Soft clouds: clusters of overlapping circles, drifting slowly.
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 300 + time * 5 + 60) % (WORLD_WIDTH + 260)) - 130;
    const cy = 62 + i * 34;
    const tone = i % 2 === 0 ? 'rgba(255, 205, 170, 0.30)' : 'rgba(216, 150, 170, 0.26)';
    ctx.fillStyle = tone;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.ellipse(cx + (k - 1.5) * 42, cy + (k % 2) * 7, 52 - Math.abs(k - 1.5) * 9, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Two birds crossing the dusk, far away.
  ctx.strokeStyle = 'rgba(40, 20, 40, 0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const bx = ((i * 210 + time * 12) % (WORLD_WIDTH + 120)) - 60;
    const by = 120 + i * 26 + Math.sin(time + i * 2) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 8, by);
    ctx.quadraticCurveTo(bx - 2, by - 6, bx, by);
    ctx.quadraticCurveTo(bx + 2, by - 6, bx + 8, by);
    ctx.stroke();
  }
  // Distant hills, far layer lighter, near layer darker, with pine teeth.
  ctx.fillStyle = '#5a2f52';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(260, 500, 620, GROUND_Y);
  ctx.quadraticCurveTo(960, 516, 1280, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a2140';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(420, 566, 820, GROUND_Y);
  ctx.quadraticCurveTo(1080, 586, 1280, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c1830';
  for (let i = 0; i < 14; i++) {
    const tx = 30 + i * 92 + hash01(i) * 30;
    const ty = GROUND_Y - 8 - hash01(i + 40) * 26;
    const th = 16 + hash01(i + 80) * 14;
    ctx.beginPath();
    ctx.moveTo(tx, ty - th);
    ctx.lineTo(tx - 7, ty);
    ctx.lineTo(tx + 7, ty);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGround(ctx) {
  const dirt = ctx.createLinearGradient(0, GROUND_Y, 0, 720);
  dirt.addColorStop(0, '#7fae4a');
  dirt.addColorStop(0.09, '#5d7a35');
  dirt.addColorStop(0.1, '#7a5a33');
  dirt.addColorStop(1, '#4a3419');
  ctx.fillStyle = dirt;
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 720 - GROUND_Y);
  // Grass blades along the top edge, and a trampled patch by the yard.
  ctx.strokeStyle = 'rgba(46, 90, 28, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const x = hash01(i + 3) * WORLD_WIDTH;
    const h = 4 + hash01(i + 11) * 7;
    ctx.moveTo(x, GROUND_Y + 2);
    ctx.lineTo(x + (hash01(i + 7) - 0.5) * 5, GROUND_Y + 2 - h);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(30, 20, 8, 0.16)';
  ctx.beginPath();
  ctx.ellipse(270, GROUND_Y + 46, 220, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  // Dirt clods and pebbles scattered over the yard.
  for (let i = 0; i < 70; i++) {
    const x = hash01(i + 21) * WORLD_WIDTH;
    const y = GROUND_Y + 26 + hash01(i + 33) * 52;
    ctx.fillStyle = hash01(i + 55) > 0.5 ? 'rgba(60, 40, 18, 0.5)' : 'rgba(150, 116, 66, 0.5)';
    ctx.fillRect(x, y, 5 + hash01(i + 61) * 14, 3);
  }
  for (let i = 0; i < 26; i++) {
    const x = hash01(i + 71) * WORLD_WIDTH;
    const y = GROUND_Y + 30 + hash01(i + 83) * 46;
    ctx.fillStyle = hash01(i + 91) > 0.5 ? '#8a8a8f' : '#6b6b70';
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + hash01(i + 97) * 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Build-zone yard marker.
  ctx.strokeStyle = 'rgba(255, 217, 122, 0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(BUILD_ZONE.x0, BUILD_ZONE.y0, BUILD_ZONE.x1 - BUILD_ZONE.x0, BUILD_ZONE.y1 - BUILD_ZONE.y0);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 217, 122, 0.8)';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('BUILD YARD', BUILD_ZONE.x0 + 8, BUILD_ZONE.y0 + 18);
}

function drawBuildGrid(ctx) {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = BUILD_ZONE.x0; x <= BUILD_ZONE.x1; x += GRID) {
    ctx.moveTo(x, BUILD_ZONE.y0);
    ctx.lineTo(x, BUILD_ZONE.y1);
  }
  for (let y = BUILD_ZONE.y0; y <= BUILD_ZONE.y1; y += GRID) {
    ctx.moveTo(BUILD_ZONE.x0, y);
    ctx.lineTo(BUILD_ZONE.x1, y);
  }
  ctx.stroke();
}

function drawWoodBeam(ctx, x, y, w, h, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#a9804a');
  g.addColorStop(0.5, '#8a6232');
  g.addColorStop(1, '#6b4a22');
  ctx.fillStyle = g;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = '#4a3013';
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = 'rgba(74, 48, 19, 0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 4, 0);
  ctx.lineTo(w / 2 - 4, 0);
  ctx.stroke();
  ctx.fillStyle = '#3a2413';
  ctx.beginPath();
  ctx.arc(-w / 2 + 8, 0, 2.5, 0, Math.PI * 2);
  ctx.arc(w / 2 - 8, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTrebuchet(ctx, assembly, aimAngle, mode, time, armKick) {
  const parts = assembly.parts;
  const arm = parts.find((p) => p.type === 'arm');
  const base = parts.find((p) => p.type === 'base');
  // Wheels under the base, spokes still.
  for (const p of parts.filter((q) => q.type === 'wheels')) {
    ctx.fillStyle = '#3a2413';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd97a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - 12, p.y);
    ctx.lineTo(p.x + 12, p.y);
    ctx.moveTo(p.x, p.y - 12);
    ctx.lineTo(p.x, p.y + 12);
    ctx.stroke();
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (base) drawWoodBeam(ctx, base.x, base.y, PART_DEFS.base.w, PART_DEFS.base.h, 0);
  // A-frame uprights with a crossbar, and a little red pennant on top.
  ctx.strokeStyle = '#6b4a22';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(PIVOT.x - 34, GROUND_Y - 20);
  ctx.lineTo(PIVOT.x, PIVOT.y);
  ctx.lineTo(PIVOT.x + 34, GROUND_Y - 20);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(PIVOT.x - 26, GROUND_Y - 44);
  ctx.lineTo(PIVOT.x + 26, GROUND_Y - 44);
  ctx.stroke();
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath();
  ctx.moveTo(PIVOT.x, PIVOT.y - 6);
  ctx.lineTo(PIVOT.x + 24, PIVOT.y - 1 + Math.sin(time * 4) * 2);
  ctx.lineTo(PIVOT.x, PIVOT.y + 4);
  ctx.closePath();
  ctx.fill();
  // Braces.
  for (const p of parts.filter((q) => q.type === 'brace')) {
    drawWoodBeam(ctx, p.x, p.y, PART_DEFS.brace.w, PART_DEFS.brace.h, p.rot);
  }
  // Counterweights hang at the short end of the arm, chained to it.
  for (const p of parts.filter((q) => q.type === 'counterweight')) {
    ctx.strokeStyle = '#2e2e33';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - 12, p.y - 22);
    ctx.lineTo(PIVOT.x - 30, PIVOT.y + 18);
    ctx.moveTo(p.x + 12, p.y - 22);
    ctx.lineTo(PIVOT.x - 30, PIVOT.y + 18);
    ctx.stroke();
    const g = ctx.createLinearGradient(p.x - 22, p.y - 22, p.x + 22, p.y + 22);
    g.addColorStop(0, '#7a7a85');
    g.addColorStop(0.5, '#5d5d66');
    g.addColorStop(1, '#3a3a40');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - 22, p.y - 22, 44, 44);
    ctx.strokeStyle = '#2e2e33';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x - 22, p.y - 22, 44, 44);
    ctx.strokeStyle = 'rgba(220, 220, 230, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x - 22, p.y - 22);
    ctx.lineTo(p.x + 22, p.y + 22);
    ctx.moveTo(p.x + 22, p.y - 22);
    ctx.lineTo(p.x - 22, p.y + 22);
    ctx.stroke();
  }
  // The throwing arm, angled by the aim in fire mode, resting in build
  // mode. Right after a shot it bends: two segments with a kink at 60%
  // of its length, straightening as armKick decays.
  if (arm) {
    const rad = mode === 'build' ? -0.5 : -(aimAngle * Math.PI) / 180;
    const len = 95 + 18 * parts.filter((q) => q.type === 'arm').length;
    const bend = (armKick || 0) * 0.14;
    const joint = len * 0.6;
    const jx = PIVOT.x + Math.cos(rad) * joint;
    const jy = PIVOT.y + Math.sin(rad) * joint;
    const tipX = jx + Math.cos(rad - bend) * (len - joint);
    const tipY = jy + Math.sin(rad - bend) * (len - joint);
    ctx.strokeStyle = '#6b4a22';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(PIVOT.x - len * 0.35 * Math.cos(rad), PIVOT.y - len * 0.35 * Math.sin(rad));
    ctx.lineTo(jx, jy);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.strokeStyle = '#b08a52';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(PIVOT.x - len * 0.35 * Math.cos(rad), PIVOT.y - len * 0.35 * Math.sin(rad));
    ctx.lineTo(jx, jy);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    // Sling ropes and cup at the tip, when the player fitted a sling.
    if (parts.some((q) => q.type === 'sling')) {
      ctx.strokeStyle = '#3a2413';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX + 6, tipY + 16);
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX - 6, tipY + 16);
      ctx.stroke();
      ctx.fillStyle = '#3a2413';
      ctx.beginPath();
      ctx.arc(tipX, tipY + 16, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#3a2413';
      ctx.beginPath();
      ctx.arc(tipX, tipY + 2, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    // Pivot bolt.
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.arc(PIVOT.x, PIVOT.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4a3013';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(PIVOT.x, PIVOT.y, 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Ghost labels for placed parts in build mode.
  if (mode === 'build') {
    ctx.fillStyle = 'rgba(255, 217, 122, 0.9)';
    ctx.font = '11px Georgia, serif';
    for (const p of parts) {
      if (p.type === 'arm' || p.type === 'base') continue;
      ctx.fillText(PART_DEFS[p.type].label, p.x - 30, p.y - 28);
    }
  }
}

function blockBaseColor(block) {
  const t = block.plugin.tint || 0;
  const v = block.plugin.variant || 'stone';
  if (v === 'moss') return [118 + t, 130 + t, 90 + t];
  if (v === 'brick') return [152 + t, 108 + t, 84 + t];
  if (block.plugin.kind === 'gate') return [110 + t, 98 + t, 80 + t];
  return [138 + t, 124 + t, 102 + t];
}

function drawBlockCracks(ctx, w, h, hits) {
  ctx.strokeStyle = '#3a2f24';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-w / 4, -h / 2);
  ctx.lineTo(-w / 10, -h / 6);
  ctx.lineTo(w / 8, h / 6);
  ctx.lineTo(w / 5, h / 2);
  ctx.stroke();
  if (hits > 1) {
    ctx.beginPath();
    ctx.moveTo(w / 4, -h / 2);
    ctx.lineTo(w / 8, 0);
    ctx.lineTo(-w / 6, h / 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-w / 3, h / 2);
    ctx.lineTo(-w / 5, h / 5);
    ctx.stroke();
  }
}

function drawCastle(ctx, castle, time) {
  for (const block of castle.blocks) {
    const w = block.bounds.max.x - block.bounds.min.x;
    const h = block.bounds.max.y - block.bounds.min.y;
    ctx.save();
    ctx.translate(block.position.x, block.position.y);
    ctx.rotate(block.angle);
    if (block.plugin.kind === 'flag') {
      // Flag pole with a waving red banner and a gold emblem.
      ctx.fillStyle = '#4a3013';
      ctx.fillRect(-3, -26, 6, 52);
      const wave = Math.sin(time * 4) * 3;
      ctx.fillStyle = '#c23b2e';
      ctx.beginPath();
      ctx.moveTo(3, -26);
      ctx.lineTo(32, -20 + wave);
      ctx.lineTo(24, -14 + wave);
      ctx.lineTo(32, -8 + wave);
      ctx.lineTo(3, -12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd97a';
      ctx.beginPath();
      ctx.arc(14, -17 + wave * 0.5, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd97a';
      ctx.beginPath();
      ctx.arc(0, -26, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const [r, g, b] = blockBaseColor(block);
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      // Sunlit top edge, shaded bottom edge: the block has weight.
      ctx.fillStyle = 'rgba(255, 240, 200, 0.28)';
      ctx.fillRect(-w / 2, -h / 2, w, 5);
      ctx.fillStyle = 'rgba(20, 12, 6, 0.30)';
      ctx.fillRect(-w / 2, h / 2 - 6, w, 6);
      ctx.fillStyle = 'rgba(255, 240, 200, 0.10)';
      ctx.fillRect(-w / 2, -h / 2, 3, h);
      ctx.strokeStyle = '#5d4f3c';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      // Mortar line across the middle, and a few stone speckles.
      ctx.strokeStyle = 'rgba(93, 79, 60, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 3, 0);
      ctx.lineTo(w / 2 - 3, 0);
      ctx.stroke();
      ctx.fillStyle = 'rgba(60, 45, 28, 0.35)';
      for (let k = 0; k < 3; k++) {
        const sx = -w / 2 + 6 + hash01(block.plugin.seed * 3 + k) * (w - 12);
        const sy = -h / 2 + 6 + hash01(block.plugin.seed * 5 + k) * (h - 12);
        ctx.fillRect(sx, sy, 2.5, 2);
      }
      // A dark window slit on tower blocks that carry one.
      if (block.plugin.window) {
        ctx.fillStyle = '#1e1410';
        const ww = Math.max(5, w * 0.16);
        const wh = h * 0.5;
        ctx.beginPath();
        ctx.moveTo(-ww / 2, -wh / 2 + ww / 2);
        ctx.lineTo(-ww / 2, wh / 2);
        ctx.lineTo(ww / 2, wh / 2);
        ctx.lineTo(ww / 2, -wh / 2 + ww / 2);
        ctx.arc(0, -wh / 2 + ww / 2, ww / 2, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
      }
      // The gatehouse doorway: a dark arch on the keep's bottom block.
      if (block.plugin.kind === 'gate') {
        ctx.fillStyle = '#241608';
        const gw = w * 0.42;
        const gh = h * 0.85;
        ctx.beginPath();
        ctx.moveTo(-gw / 2, h / 2);
        ctx.lineTo(-gw / 2, -gh / 2 + gw / 2);
        ctx.arc(0, -gh / 2 + gw / 2, gw / 2, Math.PI, 0);
        ctx.lineTo(gw / 2, h / 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 217, 122, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      // Crenels: merlons on top, so the towers read as battlements.
      if (block.plugin.kind === 'crenel') {
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(-w / 2 + 1, -h / 2 - 9, w * 0.28, 9);
        ctx.fillRect(w / 2 - 1 - w * 0.28, -h / 2 - 9, w * 0.28, 9);
        ctx.strokeStyle = '#5d4f3c';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-w / 2 + 1, -h / 2 - 9, w * 0.28, 9);
        ctx.strokeRect(w / 2 - 1 - w * 0.28, -h / 2 - 9, w * 0.28, 9);
      }
      // A small pennant fluttering from a tower top.
      if (block.plugin.pennant) {
        ctx.strokeStyle = '#4a3013';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -h / 2 - 9);
        ctx.lineTo(0, -h / 2 - 26);
        ctx.stroke();
        const wave = Math.sin(time * 5 + block.position.x) * 2;
        ctx.fillStyle = '#c23b2e';
        ctx.beginPath();
        ctx.moveTo(0, -h / 2 - 26);
        ctx.lineTo(18, -h / 2 - 22 + wave);
        ctx.lineTo(0, -h / 2 - 17);
        ctx.closePath();
        ctx.fill();
      }
      // Cracks grow with hits.
      if (block.plugin.hits > 0) drawBlockCracks(ctx, w, h, block.plugin.hits);
    }
    ctx.restore();
  }
}

function drawStoneTrail(ctx, trail) {
  if (!trail || trail.length < 2) return;
  for (let i = 0; i < trail.length; i++) {
    const p = trail[i];
    const t = i / trail.length;
    ctx.globalAlpha = t * 0.4;
    ctx.fillStyle = '#d8cbb2';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3 + t * 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStone(ctx, stone) {
  if (!stone) return;
  ctx.save();
  ctx.translate(stone.position.x, stone.position.y);
  ctx.rotate(stone.angle || 0);
  const r = STONE_RADIUS;
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 2, 0, 0, r);
  g.addColorStop(0, '#9a9aa5');
  g.addColorStop(0.6, '#5d5d66');
  g.addColorStop(1, '#33333a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e1e22';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Speckles that turn with the stone, so the spin reads in flight.
  ctx.fillStyle = 'rgba(20, 20, 24, 0.55)';
  ctx.beginPath();
  ctx.arc(-r * 0.45, -r * 0.2, 3, 0, Math.PI * 2);
  ctx.arc(r * 0.35, r * 0.4, 2.5, 0, Math.PI * 2);
  ctx.arc(r * 0.1, -r * 0.55, 2, 0, Math.PI * 2);
  ctx.fill();
  // Rim light on the sun side.
  ctx.strokeStyle = 'rgba(255, 220, 150, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r - 2, -2.4, -0.6);
  ctx.stroke();
  ctx.restore();
}

function drawTrajectory(ctx, points) {
  ctx.fillStyle = 'rgba(255, 217, 122, 0.95)';
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    ctx.globalAlpha = 0.95 - (i / points.length) * 0.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, i % 3 === 0 ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawScene(ctx, state) {
  const shake = state.shake;
  ctx.save();
  if (shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }
  drawSky(ctx, state.time);
  drawGround(ctx);
  if (state.mode === 'build') drawBuildGrid(ctx);
  drawCastle(ctx, state.castle, state.time);
  drawTrebuchet(ctx, state.assembly, state.aimAngle, state.mode, state.time, state.armKick);
  if (state.mode === 'aim') {
    drawTrajectory(ctx, state.trajectory);
  }
  drawStoneTrail(ctx, state.stoneTrail);
  drawStone(ctx, state.stone);
  drawParticles(ctx, state.particles);
  ctx.restore();
}
