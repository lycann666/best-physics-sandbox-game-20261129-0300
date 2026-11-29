// projectiles.js — the stone: how it is loosed from the arm tip, how far it
// flies, and the dotted arc the player sees before firing. The preview uses
// the exact gravity the engine uses, so the dots tell the truth.
import { GRAVITY_PER_TICK_SQ } from './physics.js';

export const STONE_RADIUS = 14;

export function spawnStone(world, tip, angleDeg, speed) {
  const rad = (angleDeg * Math.PI) / 180;
  const stone = Matter.Bodies.circle(tip.x, tip.y, STONE_RADIUS, {
    density: 0.02,
    friction: 0.1,
    frictionAir: 0.0008,
    restitution: 0.1,
    label: 'stone',
  });
  Matter.Body.setVelocity(stone, {
    x: Math.cos(rad) * speed,
    y: -Math.sin(rad) * speed,
  });
  Matter.Composite.add(world, stone);
  return stone;
}

export function predictTrajectoryPoints(tip, angleDeg, speed, maxPoints) {
  const rad = (angleDeg * Math.PI) / 180;
  const vx = Math.cos(rad) * speed;
  const vy = -Math.sin(rad) * speed;
  const points = [];
  const step = 3;
  for (let i = 1; i <= (maxPoints || 26); i++) {
    const t = i * step;
    const x = tip.x + vx * t;
    const y = tip.y + vy * t + 0.5 * GRAVITY_PER_TICK_SQ * t * t;
    if (y > 636) break;
    points.push({ x, y });
  }
  return points;
}

export function stoneIsSpent(stone) {
  const speed = Math.hypot(stone.velocity.x, stone.velocity.y);
  return speed < 0.8 || stone.position.x > 1300 || stone.position.y > 700 || stone.position.x < -40;
}

export function stoneFlightTimeSeconds(ticks) {
  return (ticks / 60).toFixed(1);
}
