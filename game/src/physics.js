// physics.js — the Matter.js engine and world for SIEGEWORKS: gravity, the
// ground and side walls, a fixed 60 Hz step, and a collision hook that
// reports hard impacts so the game can shake, burst, and thud.
// The same gravity constant drives the aim preview, so the dotted arc
// the player sees is the arc the stone really flies.
export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 640;
// Gravity per physics tick squared (Matter gravity.y = 1, scale 0.001,
// 16.666 ms tick): shared with projectiles.js so preview matches flight.
export const GRAVITY_PER_TICK_SQ = 0.001 * (1000 / 60) * (1000 / 60);

export function createPhysicsWorld(onHardImpact) {
  const engine = Matter.Engine.create({ enableSleeping: false });
  engine.gravity.y = 1;
  const world = engine.world;

  const ground = Matter.Bodies.rectangle(WORLD_WIDTH / 2, GROUND_Y + 40, WORLD_WIDTH + 400, 80, {
    isStatic: true, friction: 0.9, restitution: 0, label: 'ground',
  });
  const leftWall = Matter.Bodies.rectangle(-60, WORLD_HEIGHT / 2, 120, WORLD_HEIGHT * 2, {
    isStatic: true, label: 'wall',
  });
  const rightWall = Matter.Bodies.rectangle(WORLD_WIDTH + 60, WORLD_HEIGHT / 2, 120, WORLD_HEIGHT * 2, {
    isStatic: true, label: 'wall',
  });
  Matter.Composite.add(world, [ground, leftWall, rightWall]);

  Matter.Events.on(engine, 'collisionStart', (event) => {
    for (const pair of event.pairs) {
      const a = pair.bodyA;
      const b = pair.bodyB;
      const speed = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
      if (speed > 2.5) onHardImpact(pair, speed);
    }
  });

  return { engine, world, ground };
}

export function stepPhysicsWorld(engine) {
  Matter.Engine.update(engine, 1000 / 60);
}

export function addBodiesToWorld(world, bodies) {
  Matter.Composite.add(world, bodies);
}

export function removeBodyFromWorld(world, body) {
  Matter.Composite.remove(world, body);
}

export function bodySpeed(body) {
  return Math.hypot(body.velocity.x, body.velocity.y);
}
