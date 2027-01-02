import type { Vector3 } from './index';
import {
  createFactoryLayout,
  FACTORY_CONFIG,
  FACTORY_ROTOR,
  prism,
  rect,
} from './factory-arena';
import type { FactoryPrism } from './factory-arena';

/**
 * El vaivén, from Adrian's drawing: a wheel with the loot on its hub and one
 * delivery point at each end. Only one delivery point is open at a time.
 *
 * Three levels, one character height each. From a base to the centre there are
 * three routes: the corner hubs by ramp (safe, and the one bots use), the lift
 * on the axis (short, but it has to be waited for) and the trampolines (fast,
 * over the void). Units in character heights, like La Fábrica.
 */
const H = FACTORY_CONFIG.height;
export const VAIVEN_CONFIG = Object.freeze({
  baseH: 0,
  ringH: 1,
  centerH: 2,
  /** Distance from the middle to the flat sides of the central octagon. */
  centerApothem: 4,
  hub: 7.6,
  hubApothem: 2.6,
  /** Bridges are 2.5 m wide: two players fit side by side. */
  bridgeHalf: 0.9,
  stationX: 13,
});
const V = VAIVEN_CONFIG;
const FLOOR = '#9a91a6';
const BRIDGE = '#8a8197';
const RAMP = '#b3a9bd';
const RAIL = '#e9b43c';

type Point = readonly [number, number];
const DIAGONAL = Math.SQRT1_2;

function octagon(
  id: string,
  x: number,
  z: number,
  apothem: number,
  top: number,
): FactoryPrism {
  const radius = apothem / Math.cos(Math.PI / 8);
  return prism(
    id,
    Array.from({ length: 8 }, (_, i): Point => {
      const angle = Math.PI / 8 + (i * Math.PI) / 4;
      return [x + radius * Math.cos(angle), z + radius * Math.sin(angle)];
    }),
    top,
    FLOOR,
  );
}
/** A straight bridge or ramp between the middles of its two ends. */
function strip(
  id: string,
  from: Point,
  to: Point,
  fromTop: number,
  toTop: number,
): FactoryPrism {
  const dx = to[0] - from[0],
    dz = to[1] - from[1],
    length = Math.hypot(dx, dz);
  const ux = dx / length,
    uz = dz / length,
    w = V.bridgeHalf,
    slope = (toTop - fromTop) / length;
  return prism(
    id,
    [
      [from[0] - uz * w, from[1] + ux * w],
      [to[0] - uz * w, to[1] + ux * w],
      [to[0] + uz * w, to[1] - ux * w],
      [from[0] + uz * w, from[1] - ux * w],
    ],
    fromTop - slope * (ux * from[0] + uz * from[1]),
    slope === 0 ? BRIDGE : RAMP,
    slope === 0 ? 'floor' : 'ramp',
    slope * ux,
    slope * uz,
  );
}

const surfaces: FactoryPrism[] = [
  octagon('center', 0, 0, V.centerApothem, V.centerH),
];
const solids: FactoryPrism[] = [];
/** Where the base ramp leaves the hub, and where it lands 2.6 H further on. */
const hubExit = V.hub + V.hubApothem * DIAGONAL;
const hubExitZ = V.hub - V.hubApothem * DIAGONAL;
const landing = hubExit + 2.6 * DIAGONAL;
const landingZ = hubExitZ - 2.6 * DIAGONAL;
const chamfer = 0.95 * DIAGONAL;
const baseFront = landing - chamfer;
const LIFT_HALF_X = 1.3;
const liftInner = baseFront - LIFT_HALF_X * 2;

for (const sx of [-1, 1]) {
  const side = sx < 0 ? 'west' : 'east';
  const at = (x: number, z: number): Point => [sx * x, z];
  surfaces.push(
    prism(
      `base-${side}`,
      [
        at(15, -landingZ - chamfer),
        at(landing + chamfer, -landingZ - chamfer),
        at(baseFront, -landingZ + chamfer),
        at(baseFront, landingZ - chamfer),
        at(landing + chamfer, landingZ + chamfer),
        at(15, landingZ + chamfer),
      ],
      V.baseH,
      FLOOR,
    ),
    strip(
      `axis-bridge-${side}`,
      at(liftInner, 0),
      at(V.centerApothem, 0),
      V.centerH,
      V.centerH,
    ),
  );
  solids.push(
    rect(
      `base-wall-${side}`,
      sx * 14.85,
      0,
      0.15,
      landingZ + chamfer,
      0.85,
      RAIL,
      'rail',
      0,
      0,
      0.85,
    ),
  );
  for (const sz of [-1, 1]) {
    const id = `${side}-${sz < 0 ? 'north' : 'south'}`;
    const centerEdge = V.centerApothem * DIAGONAL;
    surfaces.push(
      octagon(`hub-${id}`, sx * V.hub, sz * V.hub, V.hubApothem, V.ringH),
      strip(
        `center-ramp-${id}`,
        [sx * hubExitZ, sz * hubExitZ],
        [sx * centerEdge, sz * centerEdge],
        V.ringH,
        V.centerH,
      ),
      strip(
        `base-ramp-${id}`,
        [sx * hubExit, sz * hubExitZ],
        [sx * landing, sz * landingZ],
        V.ringH,
        V.baseH,
      ),
      strip(
        `ring-bridge-${id}`,
        [sx * (V.hub - V.hubApothem), sz * V.hub],
        [sx * 2.2, sz * V.hub],
        V.ringH,
        V.ringH,
      ),
    );
    // Posts of the delivery arch.
    solids.push(
      rect(
        `arch-post-${id}`,
        sx * V.stationX,
        sz * 2.3,
        0.16,
        0.16,
        2.6,
        '#5d5668',
        'cover',
        0,
        0,
        2.6,
      ),
    );
    // A low rail on the outer corner of each hub: nobody needs that edge.
    const out = V.hub + (V.hubApothem - 0.12) * DIAGONAL;
    const half = 0.95 * DIAGONAL,
      thick = 0.12 * DIAGONAL;
    solids.push(
      prism(
        `hub-rail-${id}`,
        [
          [sx * (out - half - thick), sz * (out + half - thick)],
          [sx * (out - half + thick), sz * (out + half + thick)],
          [sx * (out + half + thick), sz * (out - half + thick)],
          [sx * (out + half - thick), sz * (out - half - thick)],
        ],
        V.ringH + 0.5,
        RAIL,
        'rail',
        0,
        0,
        0.5,
      ),
    );
  }
}
for (const sz of [-1, 1]) {
  const id = sz < 0 ? 'north' : 'south';
  surfaces.push(
    rect(`platform-${id}`, 0, sz * 8.1, 2.2, 1.7, V.ringH, FLOOR),
    strip(
      `platform-ramp-${id}`,
      [0, sz * 6.4],
      [0, sz * V.centerApothem],
      V.ringH,
      V.centerH,
    ),
  );
}

export const VAIVEN_STATIONS = [-1, 1].map((sign) => ({
  id: sign < 0 ? 'west' : 'east',
  position: { x: sign * V.stationX * H, y: V.baseH * H, z: 0 },
  radius: H,
}));
/** All inside the circle the bar never sweeps. */
export const VAIVEN_LOOT_MARKERS: readonly Vector3[] = [
  [0, 0],
  [0.8, 0],
  [-0.8, 0],
  [0, 0.8],
  [0, -0.8],
].map(([x, z]) => ({ x: x! * H, y: V.centerH * H, z: z! * H }));
/**
 * Nobody starts or comes back at a delivery point: a fallen defender has to
 * cross the map again. Every start is about the same walk from the loot.
 */
export const VAIVEN_SPAWNS: readonly Vector3[] = [
  [-8.8, -7.6],
  [8.8, 7.6],
  [-8.8, 7.6],
  [8.8, -7.6],
  [-1.3, -8],
  [1.3, 8],
  [1.3, -8],
  [-1.3, 8],
  [-7.6, -8.9],
  [7.6, 8.9],
  [-7.6, 8.9],
  [7.6, -8.9],
  [-6.5, -6.9],
].map(([x, z]) => ({ x: x! * H, y: V.ringH * H + 1.4, z: z! * H }));

const ROTOR = Object.freeze({
  ...FACTORY_ROTOR,
  x: 0,
  z: 0,
  blades: 2,
  inner: 1.3 * H,
  length: 3.7 * H,
  speed: 1.1,
  y: V.centerH * H + 0.45,
  floor: V.centerH * H,
});
export const VAIVEN_LAYOUT = createFactoryLayout({
  id: 'vaiven',
  surfaces,
  solids,
  stations: VAIVEN_STATIONS,
  lootMarkers: VAIVEN_LOOT_MARKERS,
  spawns: VAIVEN_SPAWNS,
  rotor: ROTOR,
  alternate: Object.freeze({ seconds: 25, warning: 5 }),
  trampolines: [-1, 1].flatMap((sx) =>
    [-1, 1].map((sz) => ({
      x: sx * V.hub * H,
      y: V.ringH * H,
      z: sz * V.hub * H,
      radius: 0.7 * H,
    })),
  ),
  lifts: [-1, 1].map((sx) => ({
    id: sx < 0 ? 'west' : 'east',
    x: sx * (baseFront - LIFT_HALF_X) * H,
    z: 0,
    halfX: LIFT_HALF_X * H - 0.03,
    halfZ: 1.2 * H,
    low: V.baseH * H,
    high: V.centerH * H,
    // Opposite turns: one of the two is always on its way.
    phase: sx < 0 ? 0 : Math.PI,
  })),
  cannons: [-1, 1].map((sz) => ({
    id: sz < 0 ? 'north' : 'south',
    x: 0,
    z: sz * 9.5 * H,
    dx: 0,
    dz: -sz,
    range: 5 * H,
    phase: sz < 0 ? Math.PI / 2 : (Math.PI * 3) / 2,
  })),
});
