// particles.js — dust puffs, stone chips, bright sparks, tumbling rubble
// chunks, and the floating "+100" that pops when a block comes down.
// Particles are drawn, not simulated bodies, so a big collapse stays cheap
// and the frame rate holds while the castle comes down.
export function createParticleField() {
  return [];
}

export function spawnDustBurst(particles, x, y, count, strength) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (0.5 + Math.random() * 2.2) * (strength || 1);
    particles.push({
      kind: 'dust',
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 0.8,
      life: 1,
      decay: 0.015 + Math.random() * 0.02,
      size: 5 + Math.random() * 11,
    });
  }
}

export function spawnDebrisBurst(particles, x, y, count, strength) {
  const colors = ['#9a8a72', '#7d7466', '#b3a284', '#6b5d4a'];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (1 + Math.random() * 4) * (strength || 1);
    particles.push({
      kind: 'debris',
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 2,
      life: 1,
      decay: 0.01 + Math.random() * 0.015,
      size: 3 + Math.random() * 6,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 0.3,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
}

// Big tumbling chunks of masonry: what a block becomes when it breaks off
// the wall and comes down in pieces.
export function spawnRubbleChunks(particles, x, y, count) {
  const colors = ['#8a7a62', '#a89a7e', '#6b5d4a', '#b3a284'];
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const sp = 1.5 + Math.random() * 3.5;
    particles.push({
      kind: 'chunk',
      x: x + (Math.random() - 0.5) * 20,
      y: y + (Math.random() - 0.5) * 12,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 1,
      decay: 0.008 + Math.random() * 0.008,
      size: 7 + Math.random() * 9,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 0.4,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
}

// Hot orange sparks: the flash of a stone striking stone at speed.
export function spawnSparkBurst(particles, x, y, count, strength) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (3 + Math.random() * 6) * (strength || 1);
    particles.push({
      kind: 'spark',
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 1,
      life: 1,
      decay: 0.06 + Math.random() * 0.06,
      size: 2 + Math.random() * 2.5,
    });
  }
}

// A floating score tag that rises off the block it was earned from.
export function spawnScorePopup(particles, x, y, text) {
  particles.push({
    kind: 'popup',
    x, y,
    vx: 0,
    vy: -1.4,
    life: 1,
    decay: 0.012,
    size: 17,
    text: text || '+100',
  });
}

export function spawnImpactBurst(particles, x, y, speed) {
  const strength = Math.min(2.2, 0.5 + speed / 8);
  spawnDustBurst(particles, x, y, Math.round(6 + speed), strength);
  if (speed > 5) spawnDebrisBurst(particles, x, y, Math.round(speed / 2), strength);
  if (speed > 7) spawnSparkBurst(particles, x, y, Math.round(speed / 2), 1);
}

export function updateParticles(particles) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    if (p.kind === 'chunk') p.vy += 0.3;
    else if (p.kind === 'debris') p.vy += 0.22;
    else if (p.kind === 'spark') p.vy += 0.12;
    else if (p.kind === 'popup') p.vy *= 0.98;
    else p.vy += 0.03;
    p.vx *= 0.985;
    if (p.kind === 'debris' || p.kind === 'chunk') p.rot += p.vrot;
    p.life -= p.decay;
    if (p.life <= 0 || p.y > 700) particles.splice(i, 1);
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    if (p.kind === 'dust') {
      ctx.globalAlpha = Math.max(0, p.life) * 0.45;
      ctx.fillStyle = '#cbb98f';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - p.life * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'popup') {
      ctx.globalAlpha = Math.min(1, Math.max(0, p.life * 1.4));
      ctx.font = `bold ${p.size}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(40, 20, 5, 0.9)';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = '#ffd97a';
      ctx.fillText(p.text, p.x, p.y);
      ctx.textAlign = 'left';
    } else {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
      ctx.strokeStyle = 'rgba(40, 28, 16, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}
