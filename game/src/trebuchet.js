// trebuchet.js — the player's siege machine. Parts are placed on the yard
// grid; every part type changes the throw in a way the player can predict,
// so a build is a plan, not a guess. The assembly also knows its pivot,
// its arm tip (where the stone leaves), and the launch speed a given
// angle and power slider produce.
export const PIVOT = { x: 270, y: 560 };
export const GRID = 20;
export const BUILD_ZONE = { x0: 40, y0: 380, x1: 480, y1: 640 };

export const PART_DEFS = {
  base: {
    label: 'Base frame', effect: 'Required — anchors the machine', max: 1,
    w: 120, h: 26, power: 0, range: 0,
  },
  arm: {
    label: 'Throwing arm', effect: '+18 range each — longer lever, farther stone', max: 3,
    w: 150, h: 14, power: 0, range: 18,
  },
  counterweight: {
    label: 'Counterweight', effect: '+16 power each — heavier fall, harder throw', max: 3,
    w: 44, h: 44, power: 16, range: 0,
  },
  wheels: {
    label: 'Wheels', effect: '+6 power, steadier aim', max: 2,
    w: 34, h: 34, power: 6, range: 0,
  },
  sling: {
    label: 'Sling', effect: '+8 power, cleaner release', max: 1,
    w: 60, h: 12, power: 8, range: 0,
  },
  brace: {
    label: 'Brace', effect: '+5 power, less shake on firing', max: 2,
    w: 90, h: 12, power: 5, range: 0,
  },
};

export function snapToGrid(value) {
  return Math.round(value / GRID) * GRID;
}

export function pointInBuildZone(x, y) {
  return x >= BUILD_ZONE.x0 && x <= BUILD_ZONE.x1 && y >= BUILD_ZONE.y0 && y <= BUILD_ZONE.y1;
}

export function createTrebuchetAssembly() {
  return {
    parts: [
      { type: 'base', x: 270, y: 620, rot: 0, id: 1 },
      { type: 'arm', x: 270, y: 560, rot: 0, id: 2 },
      { type: 'counterweight', x: 200, y: 590, rot: 0, id: 3 },
    ],
    nextId: 4,
  };
}

export function countPartsOfType(assembly, type) {
  return assembly.parts.filter((p) => p.type === type).length;
}

export function canAddPart(assembly, type) {
  return countPartsOfType(assembly, type) < PART_DEFS[type].max;
}

export function addPartToAssembly(assembly, type, x, y) {
  if (!canAddPart(assembly, type)) return null;
  const part = { type, x: snapToGrid(x), y: snapToGrid(y), rot: 0, id: assembly.nextId++ };
  assembly.parts.push(part);
  return part;
}

export function removePartFromAssembly(assembly, id) {
  const part = assembly.parts.find((p) => p.id === id);
  if (!part || part.type === 'base') return false;
  assembly.parts = assembly.parts.filter((p) => p.id !== id);
  return true;
}

export function clearAssemblyParts(assembly) {
  assembly.parts = assembly.parts.filter((p) => p.type === 'base');
}

export function assemblyHasBaseAndArm(assembly) {
  return countPartsOfType(assembly, 'base') >= 1 && countPartsOfType(assembly, 'arm') >= 1;
}

// Total throw power: the bare machine throws at 100, parts add on top.
export function assemblyThrowPower(assembly) {
  let power = 100;
  for (const part of assembly.parts) power += PART_DEFS[part.type].power;
  return power;
}

export function assemblyArmLength(assembly) {
  return 95 + 18 * countPartsOfType(assembly, 'arm');
}

// Braces steady the frame: each one cuts the shake of firing and impacts.
export function assemblyShakeFactor(assembly) {
  return Math.max(0.35, 1 - 0.22 * countPartsOfType(assembly, 'brace'));
}

// Launch speed in Matter px-per-tick for an angle (deg) and power slider (0..1).
export function assemblyLaunchSpeed(assembly, powerSlider) {
  const throwPower = assemblyThrowPower(assembly);
  return (11 + throwPower * 0.04) * (0.55 + 0.55 * powerSlider);
}

export function assemblyArmTip(assembly, angleDeg) {
  const len = assemblyArmLength(assembly);
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: PIVOT.x + Math.cos(rad) * len,
    y: PIVOT.y - Math.sin(rad) * len,
  };
}

// Where the sling hangs from the arm tip, for the renderer to draw its ropes.
export function assemblySlingHang(assembly, angleDeg) {
  const tip = assemblyArmTip(assembly, angleDeg);
  return { x: tip.x, y: tip.y + 14 };
}

export function partAtPoint(assembly, x, y) {
  for (let i = assembly.parts.length - 1; i >= 0; i--) {
    const part = assembly.parts[i];
    const def = PART_DEFS[part.type];
    if (Math.abs(x - part.x) <= def.w / 2 + 6 && Math.abs(y - part.y) <= def.h / 2 + 10) return part;
  }
  return null;
}
