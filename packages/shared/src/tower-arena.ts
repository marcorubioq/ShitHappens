import type { Vector3 } from './index';
import {
  createFactoryLayout,
  FACTORY_CONFIG,
  FACTORY_ROTOR,
  rect,
} from './factory-arena';
import type { FactoryPrism } from './factory-arena';

/**
 * La torre central, greybox T1: the second El Botín map Adrian chose. Same
 * envelope as La Fábrica (30 H x 24 H). Bases sit high at the west and east
 * ends, walkways lead from each base towards a central tower, and ramps join
 * the ground to the bases. Lifts, belts and fans come later; for now ramps and
 * ledge climbing replace them. Units in character heights, like La Fábrica.
 */
const H = FACTORY_CONFIG.height;
export const TOWER_CONFIG = Object.freeze({
  /** Walkways between the ground and the bases. */
  walkwayH: 2,
  baseH: 3,
  /** Above the bases, so the tower sees the whole map. */
  towerH: 3.5,
  towerHalfH: 2.2,
  rampSlope: 0.4,
});
const { walkwayH, baseH, towerH, towerHalfH, rampSlope } = TOWER_CONFIG;
const GROUND = '#a9adb0';
const RAMP = '#babec0';

const surfaces: FactoryPrism[] = [
  // Ground around the tower, with the tower's footprint left out.
  rect('ground-north', 0, -7.5, 15, 4.5, 0, GROUND),
  rect('ground-south', 0, 7.5, 15, 4.5, 0, GROUND),
  rect('ground-west', -8.6, 0, 6.4, 3, 0, GROUND),
  rect('ground-east', 8.6, 0, 6.4, 3, 0, GROUND),
  // The tower: one thick slab whose top is climbed from the walkways.
  rect(
    'tower-top',
    0,
    0,
    towerHalfH,
    towerHalfH,
    towerH,
    '#8d8f93',
    'floor',
    0,
    0,
    towerH,
  ),
];
for (const sign of [-1, 1]) {
  const side = sign < 0 ? 'west' : 'east';
  surfaces.push(
    rect(`base-${side}`, sign * 12.5, 0, 2.5, 4.5, baseH, '#bfc4c5'),
  );
  // From the base front down one level to the walkway.
  const walkRun = (baseH - walkwayH) / rampSlope;
  const walkFrom = 10 - walkRun;
  surfaces.push(
    rect(
      `walkway-ramp-${side}`,
      sign * (10 - walkRun / 2),
      0,
      walkRun / 2,
      0.75,
      (baseH + walkwayH) / 2,
      RAMP,
      'ramp',
      sign * rampSlope,
    ),
  );
  surfaces.push(
    rect(
      `walkway-${side}`,
      sign * (walkFrom + 3.7) * 0.5,
      0,
      (walkFrom - 3.7) / 2,
      0.75,
      walkwayH,
      sign < 0 ? '#427baf' : '#d4b54a',
    ),
  );
  // Ground to base, along each side of the base.
  const baseRun = baseH / rampSlope;
  for (const end of [-1, 1]) {
    const id = `${side}-${end < 0 ? 'north' : 'south'}`;
    surfaces.push(
      rect(
        `base-ramp-${id}`,
        sign * (10 - baseRun / 2),
        end * 3.75,
        baseRun / 2,
        0.75,
        baseH / 2,
        RAMP,
        'ramp',
        sign * rampSlope,
      ),
    );
  }
}

const solids: FactoryPrism[] = [];
for (const sign of [-1, 1]) {
  const side = sign < 0 ? 'west' : 'east';
  // Back wall of each base and cover around its loot.
  solids.push(
    rect(
      `base-wall-${side}`,
      sign * 14.85,
      0,
      0.15,
      4.5,
      baseH + 0.85,
      '#7a8084',
      'rail',
      0,
      0,
      0.85,
    ),
  );
  for (const end of [-1, 1])
    solids.push(
      rect(
        `base-cover-${side}-${end}`,
        sign * 11.2,
        end * 2.4,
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

export const TOWER_STATIONS = [-1, 1].map((sign) => ({
  id: sign < 0 ? 'west' : 'east',
  position: { x: sign * 12.5 * H, y: baseH * H, z: 0 },
  radius: H,
}));
export const TOWER_LOOT_MARKERS: readonly Vector3[] = [
  [0, -7.5],
  [0, 7.5],
  [-5, -7.5],
  [5, 7.5],
  [5, -7.5],
  [-5, 7.5],
].map(([x, z]) => ({ x: x! * H, y: 0, z: z! * H }));
export const TOWER_SPAWNS: readonly Vector3[] = [
  [-12, -9],
  [12, 9],
  [-12, 9],
  [12, -9],
  [-8, -6],
  [8, 6],
  [-8, 6],
  [8, -6],
  [-3, -10],
  [3, 10],
  [-3, 10],
  [3, -10],
  [0, -6],
].map(([x, z]) => ({ x: x! * H, y: 1.4, z: z! * H }));

export const TOWER_LAYOUT = createFactoryLayout({
  id: 'tower',
  surfaces,
  solids,
  stations: TOWER_STATIONS,
  lootMarkers: TOWER_LOOT_MARKERS,
  spawns: TOWER_SPAWNS,
  // The propeller spins on top of the tower.
  rotor: Object.freeze({
    ...FACTORY_ROTOR,
    x: 0,
    z: 0,
    y: towerH * H + 0.45,
    floor: towerH * H,
  }),
});
