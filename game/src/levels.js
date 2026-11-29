// levels.js — the three siege grounds. Each level names its keep, how many stones
// the player gets, how far and tall the castle stands, and how heavy its blocks are.
// Later castles stand farther away, taller, and heavier, so the trebuchet must be
// rebuilt stronger between shots to reach them.
export const LEVEL_DEFS = [
  {
    index: 0,
    name: 'Greenfield Keep',
    subtitle: 'A sleepy border fort. Soft mortar, low walls.',
    shots: 5,
    castleX: 990,
    wallRows: 6,
    wallWidth: 5,
    towerHeight: 7,
    blockDensity: 0.0009,
    blockWidth: 46,
    blockHeight: 32,
    winFraction: 0.45,
  },
  {
    index: 1,
    name: 'Ravenwood Bastion',
    subtitle: 'Taller towers, thicker walls, farther from the yard.',
    shots: 4,
    castleX: 1060,
    wallRows: 7,
    wallWidth: 5,
    towerHeight: 8,
    blockDensity: 0.0018,
    blockWidth: 46,
    blockHeight: 32,
    winFraction: 0.5,
  },
  {
    index: 2,
    name: 'Ironcrown Citadel',
    subtitle: 'The high seat. Heavy granite, a gatehouse, no mercy.',
    shots: 3,
    castleX: 1100,
    wallRows: 7,
    wallWidth: 6,
    towerHeight: 8,
    blockDensity: 0.0026,
    blockWidth: 50,
    blockHeight: 34,
    winFraction: 0.55,
  },
];

export function levelDef(index) {
  return LEVEL_DEFS[Math.max(0, Math.min(LEVEL_DEFS.length - 1, index))];
}

export function levelCount() {
  return LEVEL_DEFS.length;
}
