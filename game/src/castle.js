// castle.js — builds a procedural stone castle from a level definition and tracks
// how much of it has been knocked down. Blocks remember their home position;
// a block counts as destroyed once it has been shoved, tipped, or dropped far
// from where it was laid. The keep flag is its own little body on the tallest
// tower: when the flag comes down, the keep is beaten.
import { GROUND_Y } from './physics.js';

export function buildCastleBlocks(level) {
  const blocks = [];
  const bw = level.blockWidth;
  const bh = level.blockHeight;
  const cx = level.castleX;
  const gap = 2;

  function stoneBlock(x, y, w, h, kind) {
    const body = Matter.Bodies.rectangle(x, y, w, h, {
      density: level.blockDensity,
      friction: 0.45,
      frictionStatic: 0.4,
      restitution: 0.05,
      label: 'castle',
    });
    body.plugin = body.plugin || {};
    body.plugin.homeX = x;
    body.plugin.homeY = y;
    body.plugin.kind = kind;
    body.plugin.hits = 0;
    blocks.push(body);
    return body;
  }

  // Curtain wall: rows of blocks between the two towers.
  const wallW = level.wallWidth * (bw + gap);
  for (let row = 0; row < level.wallRows; row++) {
    const y = GROUND_Y - bh / 2 - row * (bh + gap);
    const offset = row % 2 === 0 ? 0 : (bw + gap) / 2;
    for (let i = 0; i < level.wallWidth; i++) {
      const x = cx - wallW / 2 + (bw + gap) / 2 + i * (bw + gap) + (offset ? -offset / 2 : 0);
      if (x < cx - wallW / 2 + 4 || x > cx + wallW / 2 - 4) continue;
      stoneBlock(x, y, bw, bh, 'wall');
    }
  }
  // Towers on both flanks, two blocks wide, capped with a crenel row.
  const towerDX = wallW / 2 + bw;
  for (const side of [-1, 1]) {
    const tx = cx + side * towerDX;
    for (let row = 0; row < level.towerHeight; row++) {
      const y = GROUND_Y - bh / 2 - row * (bh + gap);
      stoneBlock(tx - (bw + gap) / 2, y, bw, bh, 'tower');
      stoneBlock(tx + (bw + gap) / 2, y, bw, bh, 'tower');
    }
    const topY = GROUND_Y - bh / 2 - level.towerHeight * (bh + gap);
    stoneBlock(tx - (bw + gap) / 2, topY, bw, bh, 'crenel');
    stoneBlock(tx + (bw + gap) / 2, topY, bw, bh, 'crenel');
  }
  // Gatehouse lintel on the toughest level.
  if (level.index >= 2) {
    const y = GROUND_Y - bh / 2 - level.wallRows * (bh + gap);
    stoneBlock(cx, y, bw * 2, bh, 'gate');
  }
  // The keep flag: a light pole body balanced on the middle tower top.
  // Its centre sits exactly half a pole above the wall's top edge.
  const wallTopEdge = GROUND_Y - bh - (level.wallRows - 1) * (bh + gap);
  const flagY = wallTopEdge - 26;
  const flag = Matter.Bodies.rectangle(cx, flagY, 8, 52, {
    density: 0.002, friction: 0.4, restitution: 0.1, label: 'flag',
  });
  flag.plugin = { homeX: cx, homeY: flagY, kind: 'flag', hits: 0 };
  blocks.push(flag);
  return { blocks, flag };
}

export function blockIsDestroyed(block) {
  const dx = block.position.x - block.plugin.homeX;
  const dy = block.position.y - block.plugin.homeY;
  const moved = Math.hypot(dx, dy);
  return moved > 35 || Math.abs(block.angle) > 0.4 || block.position.y > GROUND_Y + 6;
}

export function countDestroyedBlocks(blocks) {
  let down = 0;
  for (const block of blocks) {
    if (block.plugin.kind !== 'flag' && blockIsDestroyed(block)) down++;
  }
  return down;
}

export function keepFlagFallen(flag) {
  const dx = flag.position.x - flag.plugin.homeX;
  const dy = flag.position.y - flag.plugin.homeY;
  return Math.hypot(dx, dy) > 80 || Math.abs(flag.angle) > 1.0 || flag.position.y > GROUND_Y - 20;
}

export function castleBlockCount(blocks) {
  return blocks.filter((b) => b.plugin.kind !== 'flag').length;
}
