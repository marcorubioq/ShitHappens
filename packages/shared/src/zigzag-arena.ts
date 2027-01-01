import type { Vector3 } from './index';
import {
  createFactoryLayout,
  FACTORY_CONFIG,
  FACTORY_ROTOR,
  rect,
} from './factory-arena';
import type { FactoryPrism } from './factory-arena';

/**
 * El zigzag de montaje, greybox Z1: the hardest of the three maps Adrian was
 * shown. Bases sit high in opposite corners (the map turns half a circle onto
 * itself, so both teams get the same run). Narrow ramps zigzag down to a small
 * central floor where the propeller spins at ground level, and a line of
 * stepping stones gives a faster, riskier climb back. There is no lower floor:
 * a fall is a fall. The single central lift and the moving platforms come later.
 */
const H = FACTORY_CONFIG.height;
export const ZIGZAG_CONFIG = Object.freeze({
  baseH: 3,
  landingH: 2,
  /** Narrow ramps: one character height wide. */
  rampHalfH: 0.5,
  stoneHalfH: 0.6,
});
const { baseH, landingH, rampHalfH, stoneHalfH } = ZIGZAG_CONFIG;
const RAMP = '#babec0';

const surfaces: FactoryPrism[] = [
  rect('central-floor', 0, 0, 4, 3, 0, '#a9adb0'),
];
const solids: FactoryPrism[] = [];
/** The stones climb half a character height each, over short gaps. */
const STONES = [
  [-5.2, -1.2, 0.5],
  [-6.6, -2.4, 1],
  [-8, -3.4, 1.5],
  [-9.5, -4, 2],
  [-11, -4.2, 2.5],
] as const;
for (const s of [-1, 1]) {
  // s = -1 is the north-west team; the other is the same turned half a circle.
  const side = s < 0 ? 'west' : 'east';
  const at = (x: number) => -s * x;
  surfaces.push(
    rect(`base-${side}`, at(-12.5), at(-8.5), 2.5, 3.5, baseH, '#bfc4c5'),
    // From the base, along the far edge, one level down.
    rect(
      `ramp-high-${side}`,
      at(-7.5),
      at(-10),
      2.5,
      rampHalfH,
      (baseH + landingH) / 2,
      RAMP,
      'ramp',
      s * ((baseH - landingH) / 5),
    ),
    rect(
      `landing-${side}`,
      at(-3),
      at(-10),
      2,
      1,
      landingH,
      s < 0 ? '#427baf' : '#d4b54a',
    ),
    // Then down to the central floor.
    rect(
      `ramp-low-${side}`,
      at(-3),
      at(-6),
      rampHalfH,
      3,
      landingH / 2,
      RAMP,
      'ramp',
      0,
      s * (landingH / 6),
    ),
  );
  STONES.forEach(([x, z, top], i) =>
    surfaces.push(
      rect(
        `stone-${side}-${i}`,
        at(x),
        at(z),
        stoneHalfH,
        stoneHalfH,
        top,
        '#8e999f',
      ),
    ),
  );
  solids.push(
    rect(
      `base-wall-x-${side}`,
      at(-14.85),
      at(-8.5),
      0.15,
      3.5,
      baseH + 0.85,
      '#7a8084',
      'rail',
      0,
      0,
      0.85,
    ),
    rect(
      `base-wall-z-${side}`,
      at(-12.5),
      at(-11.85),
      2.5,
      0.15,
      baseH + 0.85,
      '#7a8084',
      'rail',
      0,
      0,
      0.85,
    ),
    rect(
      `base-cover-${side}`,
      at(-11.2),
      at(-6.6),
      0.5,
      0.25,
      baseH + 0.8,
      '#80878b',
      'cover',
      0,
      0,
      0.8,
    ),
  );
}

export const ZIGZAG_STATIONS = [-1, 1].map((s) => ({
  id: s < 0 ? 'west' : 'east',
  position: { x: s * 12.5 * H, y: baseH * H, z: s * 8.5 * H },
  radius: H,
}));
export const ZIGZAG_LOOT_MARKERS: readonly Vector3[] = [
  [-3, -2],
  [3, 2],
  [3, -2],
  [-3, 2],
].map(([x, z]) => ({ x: x! * H, y: 0, z: z! * H }));
export const ZIGZAG_SPAWNS: readonly Vector3[] = [
  [-3, -2, 0],
  [3, 2, 0],
  [-3, 2, 0],
  [3, -2, 0],
  [-3, 0, 0],
  [3, 0, 0],
  [0, -2.5, 0],
  [0, 2.5, 0],
  [-3, -10, landingH],
  [3, 10, landingH],
  [-13, -7, baseH],
  [13, 7, baseH],
  [-1.5, -2.5, 0],
].map(([x, z, top]) => ({ x: x! * H, y: top! * H + 1.4, z: z! * H }));

export const ZIGZAG_LAYOUT = createFactoryLayout({
  id: 'zigzag',
  surfaces,
  solids,
  stations: ZIGZAG_STATIONS,
  lootMarkers: ZIGZAG_LOOT_MARKERS,
  spawns: ZIGZAG_SPAWNS,
  // The propeller spins on the central floor, right where the loot shows up.
  rotor: Object.freeze({ ...FACTORY_ROTOR, x: 0, z: 0, y: 0.45, floor: 0 }),
});
