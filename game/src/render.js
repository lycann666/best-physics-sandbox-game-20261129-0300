// render.js — draws everything the player sees: the dusk sky, the yard, the
// castle blocks with cracks, the wooden trebuchet, the stone, the aim arc,
// and the shake that sells a heavy hit. All art is drawn on the canvas.
import { GROUND_Y, WORLD_WIDTH } from './physics.js';
import { PIVOT, PART_DEFS, BUILD_ZONE, GRID } from './trebuchet.js';
import { drawParticles } from './particles.js';

function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#2b1d4e');
  sky.addColorStop(0.45, '#7a3b5e');
  sky.addColorStop(0.75, '#e08a4c');
  sky.addColorStop(1, '#f7c873');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, GROUND_Y + 2);
  // Low sun and drifting clouds.
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(1050, 150, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 214, 140, 0.25)';
  ctx.beginPath();
  ctx.arc(1050, 150, 70, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(240, 200, 170, 0.35)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + time * 6) % (WORLD_WIDTH + 200)) - 100;
    const cy = 70 + i * 38;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#4a2c4d';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(300, 520, 640, GROUND_Y);
  ctx.quadraticCurveTo(980, 540, 1280, GROUND_Y);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx) {
  const dirt = ctx.createLinearGradient(0, GROUND_Y, 0, 720);
  dirt.addColorStop(0, '#6d8a3f');
  dirt.addColorStop(0.25, '#5d7a35');
  dirt.addColorStop(0.26, '#7a5a33');
  dirt.addColorStop(1, '#4a3419');
  ctx.fillStyle = dirt;
  ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 720 - GROUND_Y);
  ctx.fillStyle = '#8a6a3d';
  for (let x = 20; x < WORLD_WIDTH; x += 90) {
    ctx.fillRect(x, GROUND_Y + 34, 26, 4);
    ctx.fillRect(x + 40, GROUND_Y + 58, 18, 3);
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
  ctx.restore();
}

function drawTrebuchet(ctx, assembly, aimAngle, mode, time) {
  const parts = assembly.parts;
  const arm = parts.find((p) => p.type === 'arm');
  const base = parts.find((p) => p.type === 'base');
  // Wheels under the base.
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
  }
  if (base) drawWoodBeam(ctx, base.x, base.y, PART_DEFS.base.w, PART_DEFS.base.h, 0);
  // A-frame uprights.
  ctx.strokeStyle = '#6b4a22';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(PIVOT.x - 34, GROUND_Y - 20);
  ctx.lineTo(PIVOT.x, PIVOT.y);
  ctx.lineTo(PIVOT.x + 34, GROUND_Y - 20);
  ctx.stroke();
  // Braces.
  for (const p of parts.filter((q) => q.type === 'brace')) {
    drawWoodBeam(ctx, p.x, p.y, PART_DEFS.brace.w, PART_DEFS.brace.h, p.rot);
  }
  // Counterweights hang at the short end of the arm.
  for (const p of parts.filter((q) => q.type === 'counterweight')) {
    ctx.fillStyle = '#5d5d66';
    ctx.fillRect(p.x - 22, p.y - 22, 44, 44);
    ctx.strokeStyle = '#2e2e33';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x - 22, p.y - 22, 44, 44);
    ctx.strokeStyle = '#8a8a95';
    ctx.beginPath();
    ctx.moveTo(p.x - 22, p.y - 22);
    ctx.lineTo(p.x + 22, p.y + 22);
    ctx.moveTo(p.x + 22, p.y - 22);
    ctx.lineTo(p.x - 22, p.y + 22);
    ctx.stroke();
  }
  // The throwing arm, angled by the aim in fire mode, resting in build mode.
  if (arm) {
    const rad = mode === 'build' ? -0.5 : -(aimAngle * Math.PI) / 180;
    const len = 95 + 18 * parts.filter((q) => q.type === 'arm').length;
    ctx.save();
    ctx.translate(PIVOT.x, PIVOT.y);
    ctx.rotate(rad);
    const g = ctx.createLinearGradient(0, -7, 0, 7);
    g.addColorStop(0, '#b08a52');
    g.addColorStop(1, '#6b4a22');
    ctx.fillStyle = g;
    ctx.fillRect(-len * 0.35, -7, len, 14);
    ctx.strokeStyle = '#4a3013';
    ctx.lineWidth = 2;
    ctx.strokeRect(-len * 0.35, -7, len, 14);
    // Sling cup at the tip.
    ctx.fillStyle = '#3a2413';
    ctx.beginPath();
    ctx.arc(len * 0.65, 2, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Pivot bolt.
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.arc(PIVOT.x, PIVOT.y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ghost markers for placed parts in build mode.
  if (mode === 'build') {
    ctx.fillStyle = 'rgba(255, 217, 122, 0.9)';
    ctx.font = '11px Georgia, serif';
    for (const p of parts) {
      if (p.type === 'arm' || p.type === 'base') continue;
      ctx.fillText(PART_DEFS[p.type].label, p.x - 30, p.y - 28);
    }
  }
  void time;
}

function drawCastle(ctx, castle, time) {
  for (const block of castle.blocks) {
    const w = block.bounds.max.x - block.bounds.min.x;
    const h = block.bounds.max.y - block.bounds.min.y;
    ctx.save();
    ctx.translate(block.position.x, block.position.y);
    ctx.rotate(block.angle);
    if (block.plugin.kind === 'flag') {
      // Flag pole with a waving red banner.
      ctx.fillStyle = '#4a3013';
      ctx.fillRect(-3, -26, 6, 52);
      const wave = Math.sin(time * 4) * 3;
      ctx.fillStyle = '#c23b2e';
      ctx.beginPath();
      ctx.moveTo(3, -26);
      ctx.lineTo(30, -20 + wave);
      ctx.lineTo(3, -12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd97a';
      ctx.beginPath();
      ctx.arc(0, -26, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const shade = block.plugin.kind === 'tower' ? 0 : block.plugin.kind === 'crenel' ? 12 : 6;
      ctx.fillStyle = `rgb(${138 + shade}, ${124 + shade}, ${102 + shade})`;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#5d4f3c';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = 'rgba(93, 79, 60, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 3, 0);
      ctx.lineTo(w / 2 - 3, 0);
      ctx.stroke();
      // Cracks grow with hits.
      if (block.plugin.hits > 0) {
        ctx.strokeStyle = '#3a2f24';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-w / 4, -h / 2);
        ctx.lineTo(0, 0);
        ctx.lineTo(w / 5, h / 2);
        ctx.stroke();
        if (block.plugin.hits > 1) {
          ctx.beginPath();
          ctx.moveTo(w / 4, -h / 2);
          ctx.lineTo(-w / 6, h / 3);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
}

function drawStone(ctx, stone) {
  if (!stone) return;
  ctx.save();
  ctx.translate(stone.position.x, stone.position.y);
  const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, 16);
  g.addColorStop(0, '#8a8a95');
  g.addColorStop(1, '#3a3a40');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e1e22';
  ctx.lineWidth = 2;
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
  drawTrebuchet(ctx, state.assembly, state.aimAngle, state.mode, state.time);
  if (state.mode === 'aim') {
    drawTrajectory(ctx, state.trajectory);
  }
  drawStone(ctx, state.stone);
  drawParticles(ctx, state.particles);
  ctx.restore();
}
