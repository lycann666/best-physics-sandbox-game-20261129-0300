// particles.js — dust puffs and stone chips: the visible force of an impact.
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

export function spawnImpactBurst(particles, x, y, speed) {
  const strength = Math.min(2.2, 0.5 + speed / 8);
  spawnDustBurst(particles, x, y, Math.round(6 + speed), strength);
  if (speed > 5) spawnDebrisBurst(particles, x, y, Math.round(speed / 2), strength);
}

export function updateParticles(particles) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.kind === 'debris' ? 0.22 : 0.03;
    p.vx *= 0.985;
    if (p.kind === 'debris') p.rot += p.vrot;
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
    } else {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}
