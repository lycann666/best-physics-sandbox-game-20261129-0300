// castle.js — builds a procedural stone castle from a level definition and
// tracks how much of it has been knocked down. The keep is a real keep:
// a gated tower in the middle, taller than the curtain wall, carrying the
// flag, with a crenellated tower on each flank. Every column is stacked
// straight, each block sitting squarely on the one below with a 2 px gap
// to its neighbours, so the castle stands still until a stone hits it.
// Blocks remember their home position; a block counts as destroyed once
// it has been shoved, tipped, or dropped far from where it was laid.
// The keep flag is its own light body on the keep tower's left crenel:
// when the flag comes down, the keep is beaten.
import { GROUND_Y } from './physics.js';

export function buildCastleBlocks(level) {
  const blocks = [];
  const bw = level.blockWidth;
  const bh = level.blockHeight;
  const cx = level.castleX;
  const gap = 2;
  const step = bw + gap;
  let seed = 0;

  // Deterministic per-block dressing: a small tint shift, and now and then
  // a mossy or brick-red block, so the wall reads as laid stone, not a
  // grey slab. Same level, same castle, every load.
  function dress(body) {
    seed += 1;
    body.plugin.tint = ((seed * 37) % 17) - 8;
    body.plugin.seed = seed;
    body.plugin.variant = seed % 9 === 0 ? 'moss' : seed % 11 === 0 ? 'brick' : 'stone';
    body.plugin.window = false;
    body.plugin.pennant = false;
    body.plugin.popped = false;
    body.plugin.downTicks = 0;
  }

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
    dress(body);
    blocks.push(body);
    return body;
  }

  // The keep tower stands in the middle, two blocks wide, taller than the
  // wall, its bottom block a gatehouse with an arched door.
  const keepRows = level.towerHeight + 1;
  const keepHalf = step / 2;
  for (let row = 0; row < keepRows; row++) {
    const y = GROUND_Y - bh / 2 - row * (bh + gap);
    const kind = row === 0 ? 'gate' : 'keep';
    const left = stoneBlock(cx - keepHalf, y, bw, bh, kind);
    const right = stoneBlock(cx + keepHalf, y, bw, bh, kind);
    if (row === 3 || row === 5) {
      left.plugin.window = true;
      right.plugin.window = true;
    }
  }
  // Crenels cap the keep tower, with a pennant on the right merlon.
  const keepTopY = GROUND_Y - bh / 2 - keepRows * (bh + gap);
  const keepCrenelL = stoneBlock(cx - keepHalf, keepTopY, bw, bh, 'crenel');
  const keepCrenelR = stoneBlock(cx + keepHalf, keepTopY, bw, bh, 'crenel');
  keepCrenelR.plugin.pennant = true;

  // Curtain wall: two solid columns on each side of the keep. The columns
  // sit at +/-72 and +/-120, clear of the keep tower (outer edge 47) and
  // clear of the flank towers, every row aligned for a straight stack.
  const wallCols = [-120, -72, 72, 120];
  for (let row = 0; row < level.wallRows; row++) {
    const y = GROUND_Y - bh / 2 - row * (bh + gap);
    for (const dx of wallCols) {
      stoneBlock(cx + dx, y, bw, bh, 'wall');
    }
  }

  // Flank towers, two blocks wide, capped with a crenel row and a pennant.
  // Centres at +/-192 put the inner block clear of the wall's outer edge.
  const towerDX = 192;
  for (const side of [-1, 1]) {
    const tx = cx + side * towerDX;
    for (let row = 0; row < level.towerHeight; row++) {
      const y = GROUND_Y - bh / 2 - row * (bh + gap);
      const left = stoneBlock(tx - step / 2, y, bw, bh, 'tower');
      const right = stoneBlock(tx + step / 2, y, bw, bh, 'tower');
      if (row === 2 || row === 4) {
        left.plugin.window = true;
        right.plugin.window = true;
      }
    }
    const topY = GROUND_Y - bh / 2 - level.towerHeight * (bh + gap);
    const crenelL = stoneBlock(tx - step / 2, topY, bw, bh, 'crenel');
    const crenelR = stoneBlock(tx + step / 2, topY, bw, bh, 'crenel');
    if (side === -1) crenelL.plugin.pennant = true;
    else crenelR.plugin.pennant = true;
  }

  // Gatehouse lintel on the toughest level, spanning the keep's doorway.
  if (level.index >= 2) {
    const y = GROUND_Y - bh / 2 - level.wallRows * (bh + gap);
    stoneBlock(cx, y, bw * 2, bh, 'gate');
  }

  // The keep flag: a light pole body standing squarely on the left keep
  // crenel, its whole base on one flat stone — the same footing the old
  // wall-top flag stood on. Its centre sits exactly half a pole above
  // the crenel's top edge. (A cap stone bridging two crenels rocked and
  // threw the flag off on its own; never balance the flag on a gap.)
  const keepTopEdge = GROUND_Y - bh - keepRows * (bh + gap);
  const flagX = cx - keepHalf;
  const flagY = keepTopEdge - 26;
  const flag = Matter.Bodies.rectangle(flagX, flagY, 10, 52, {
    density: 0.002, friction: 0.5, restitution: 0.1, label: 'flag',
  });
  flag.plugin = { homeX: flagX, homeY: flagY, kind: 'flag', hits: 0, tint: 0, seed: 0, variant: 'stone', window: false, pennant: false, popped: false, downTicks: 0 };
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

// The blocks still standing, highest first — the cover scene throws the
// top of the castle into the air, so it starts from the top.
export function topCastleBlocks(blocks, count) {
  return blocks
    .filter((b) => b.plugin.kind !== 'flag')
    .sort((a, b) => a.plugin.homeY - b.plugin.homeY)
    .slice(0, count);
}
