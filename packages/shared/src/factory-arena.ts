import { DEFAULT_CHARACTER } from './character';
import type { Vector3 } from './index';
import type { LedgeGrip } from './arena';

/** Dimensions in character heights; each authored primitive has an independent ID. */
export const FACTORY_CONFIG = Object.freeze({
  height: 2 * (DEFAULT_CHARACTER.radius + DEFAULT_CHARACTER.halfSegment),
  widthH: 30,
  depthH: 24,
  centerHeightH: 0.5,
  stationHeightH: 1,
  lowerHeightH: -1.5,
  slabH: 0.3,
  navigationStepH: 1,
});
const H = FACTORY_CONFIG.height;
/** Metres, radians/second, m/s and seconds. Shared by render and authority. */
export const FACTORY_ROTOR = Object.freeze({
  x: -13 * H,
  z: 0,
  y: 0.45,
  length: 2.2,
  halfWidth: 0.14,
  halfHeight: 0.12,
  blades: 3,
  speed: 1.4,
  hitSpeed: 8,
  liftSpeed: 2.2,
  cooldown: 0.9,
});
export function factoryRotorHazard(x: number, z: number, padding = 0): boolean {
  return (
    Math.hypot(x - FACTORY_ROTOR.x, z - FACTORY_ROTOR.z) <
    FACTORY_ROTOR.length + padding
  );
}
export const FACTORY_EXTENT = (FACTORY_CONFIG.widthH * H) / 2;
export interface FactoryPrism {
  id: string;
  polygon: readonly (readonly [number, number])[];
  top: number;
  slopeX: number;
  slopeZ: number;
  thickness: number;
  color: string;
  role: 'floor' | 'ramp' | 'cover' | 'rail';
}
function prism(
  id: string,
  polygonH: readonly (readonly [number, number])[],
  topH: number,
  color = '#a9adb0',
  role: FactoryPrism['role'] = 'floor',
  slopeX = 0,
  slopeZ = 0,
  thicknessH: number = FACTORY_CONFIG.slabH,
): FactoryPrism {
  return {
    id,
    polygon: polygonH.map(([x, z]) => [x * H, z * H] as const),
    top: topH * H,
    slopeX,
    slopeZ,
    thickness: thicknessH * H,
    color,
    role,
  };
}
function rect(
  id: string,
  x: number,
  z: number,
  hx: number,
  hz: number,
  top: number,
  color?: string,
  role?: FactoryPrism['role'],
  slopeX = 0,
  slopeZ = 0,
  thicknessH: number = FACTORY_CONFIG.slabH,
) {
  return prism(
    id,
    [
      [x - hx, z - hz],
      [x + hx, z - hz],
      [x + hx, z + hz],
      [x - hx, z + hz],
    ],
    top - slopeX * x - slopeZ * z,
    color,
    role,
    slopeX,
    slopeZ,
    thicknessH,
  );
}
const c = FACTORY_CONFIG.centerHeightH;
const s = FACTORY_CONFIG.stationHeightH;
const low = FACTORY_CONFIG.lowerHeightH;
const surfaces: FactoryPrism[] = [
  prism(
    'central-octagon',
    [
      [-4, -4],
      [4, -4],
      [5, -3],
      [5, 3],
      [4, 4],
      [-4, 4],
      [-5, 3],
      [-5, -3],
    ],
    c,
  ),
];
for (const sign of [-1, 1]) {
  const side = sign < 0 ? 'west' : 'east';
  surfaces.push(rect(`outer-${side}`, sign * 13, 0, 2, 9, 0));
  surfaces.push(rect(`center-landing-${side}`, sign * 10, 0, 1, 1.5, 0));
  surfaces.push(
    rect(
      `center-ramp-${side}`,
      sign * 7,
      0,
      2,
      1.5,
      c / 2,
      '#babec0',
      'ramp',
      (-sign * c) / 4,
    ),
  );
  for (const end of [-1, 1]) {
    const id = `${side}-${end < 0 ? 'north' : 'south'}`;
    surfaces.push(rect(`outer-${id}`, sign * 8, end * 10, 3, 2, 0));
    surfaces.push(
      prism(
        `corner-${id}`,
        [
          [sign * 11, end * 8],
          [sign * 15, end * 8],
          [sign * 15, end * 9],
          [sign * 12, end * 12],
          [sign * 11, end * 12],
        ].map(([x, z]) => [x!, z!] as const),
        0,
      ),
    );
    surfaces.push(
      rect(
        `station-ramp-${id}`,
        sign * 3.75,
        end * 10,
        1.25,
        2,
        s / 2,
        '#babec0',
        'ramp',
        (-sign * s) / 2.5,
      ),
    );
    surfaces.push(
      rect(`recovery-${id}`, sign * 7.5, end * 6.5, 2, 1.1, low, '#737f88'),
    );
    // Walk back from a recoverable landing to the lateral central connector.
    surfaces.push(
      rect(
        `recovery-ramp-${id}`,
        sign * 7.5,
        end * 4.15,
        1,
        2.65,
        (low + (c * 1.5) / 4) / 2,
        '#8e999f',
        'ramp',
        0,
        (end * (low - (c * 1.5) / 4)) / 5.3,
      ),
    );
  }
}
for (const end of [-1, 1]) {
  const id = end < 0 ? 'north' : 'south';
  surfaces.push(rect(`station-${id}`, 0, end * 10, 2.5, 2, s, '#bfc4c5'));
  surfaces.push(
    rect(
      `shortcut-${id}`,
      0,
      end * 6,
      1.5,
      2,
      (c + s) / 2,
      end < 0 ? '#427baf' : '#d4b54a',
      'ramp',
      0,
      (end * (s - c)) / 4,
    ),
  );
}
export const FACTORY_SURFACES: readonly FactoryPrism[] = surfaces;
const solids: FactoryPrism[] = [];
for (const side of [-1, 1]) {
  for (const end of [-1, 1]) {
    const id = `${side}-${end}`;
    solids.push(
      rect(
        `cover-${id}`,
        side * 12.8,
        end * 5.8,
        1,
        0.5,
        1,
        '#73787d',
        'cover',
        0,
        0,
        1,
      ),
    );
    solids.push(
      rect(
        `central-corner-x-${id}`,
        side * 3.8,
        end * 3.1,
        0.65,
        0.22,
        c + 0.8,
        '#80878b',
        'cover',
        0,
        0,
        0.8,
      ),
    );
    solids.push(
      rect(
        `central-corner-z-${id}`,
        side * 4.23,
        end * 2.65,
        0.22,
        0.65,
        c + 0.8,
        '#80878b',
        'cover',
        0,
        0,
        0.8,
      ),
    );
    solids.push(
      rect(
        `station-side-${id}`,
        side * 2.25,
        end * 10.9,
        0.25,
        0.65,
        s + 0.8,
        '#80878b',
        'cover',
        0,
        0,
        0.8,
      ),
    );
    solids.push(
      rect(
        `outer-rail-z-${id}`,
        side * 8,
        end * 11.8,
        2.7,
        0.18,
        0.85,
        '#7a8084',
        'rail',
        0,
        0,
        0.85,
      ),
    );
    solids.push(
      rect(
        `inner-rail-${id}`,
        side * 8.4,
        end * 8.15,
        1.3,
        0.12,
        0.6,
        '#d6b943',
        'rail',
        0,
        0,
        0.6,
      ),
    );
  }
  for (const z of [-6, 0, 6])
    solids.push(
      rect(
        `outer-rail-x-${side}-${z}`,
        side * 14.85,
        z,
        0.15,
        2.3,
        0.85,
        '#7a8084',
        'rail',
        0,
        0,
        0.85,
      ),
    );
}
for (const side of [-1, 1]) {
  solids.push(
    rect(
      `lateral-support-${side}`,
      side * 10,
      0,
      0.3,
      0.6,
      -0.3,
      '#626e76',
      'cover',
      0,
      0,
      1.5,
    ),
  );
  for (const end of [-1, 1]) {
    solids.push(
      rect(
        `central-support-${side}-${end}`,
        side * 3.5,
        end * 2.8,
        0.25,
        0.25,
        c - FACTORY_CONFIG.slabH,
        '#626e76',
        'cover',
        0,
        0,
        1.8,
      ),
    );
  }
}
export const FACTORY_SOLIDS: readonly FactoryPrism[] = solids;
export const FACTORY_STATIONS = [-1, 1].map((sign) => ({
  id: sign < 0 ? 'north' : 'south',
  position: { x: 0, y: s * H, z: sign * 10 * H },
  radius: H,
}));
export const FACTORY_LOOT_MARKERS: readonly Vector3[] = [
  [0, 0],
  [-2, -1.5],
  [2, -1.5],
  [-2, 1.5],
  [2, 1.5],
].map(([x, z]) => ({ x: x! * H, y: c * H, z: z! * H }));
export const FACTORY_SPAWNS: readonly Vector3[] = [
  [-11, -8],
  [11, -8],
  [-11, 8],
  [11, 8],
  [-13, -2],
  [13, 2],
  [-13, 2],
  [13, -2],
  [-8, -10],
  [8, -10],
  [-8, 10],
  [8, 10],
  [0, 0],
].map(([x, z]) => ({ x: x! * H, y: (x === 0 ? c * H : 0) + 1.4, z: z! * H }));

export function factoryTop(p: FactoryPrism, x: number, z: number): number {
  return p.top + p.slopeX * x + p.slopeZ * z;
}
export function factoryContains(
  p: FactoryPrism,
  x: number,
  z: number,
): boolean {
  let positive = false,
    negative = false;
  for (let i = 0; i < p.polygon.length; i++) {
    const [ax, az] = p.polygon[i]!;
    const [bx, bz] = p.polygon[(i + 1) % p.polygon.length]!;
    const cross = (bx - ax) * (z - az) - (bz - az) * (x - ax);
    if (cross > 1e-7) positive = true;
    if (cross < -1e-7) negative = true;
  }
  return !(positive && negative);
}
/** Same prism vertices feed Rapier and the render mesh. */
export function factoryVertices(p: FactoryPrism): Float32Array {
  return new Float32Array(
    [0, 1].flatMap((layer) =>
      p.polygon.flatMap(([x, z]) => [
        x,
        factoryTop(p, x, z) - layer * p.thickness,
        z,
      ]),
    ),
  );
}
const PRISM_CELL_SIZE = 4;
// The exact polygon check tolerates tiny cross products at an edge.
const PRISM_GRID_MARGIN = 0.0001;
const emptyPrisms: readonly FactoryPrism[] = [];

function indexPrisms(prisms: readonly FactoryPrism[]) {
  const rows = new Map<number, Map<number, FactoryPrism[]>>();
  for (const prism of prisms) {
    const x = prism.polygon.map((vertex) => vertex[0]);
    const z = prism.polygon.map((vertex) => vertex[1]);
    const left = Math.floor(
      (Math.min(...x) - PRISM_GRID_MARGIN) / PRISM_CELL_SIZE,
    );
    const right = Math.floor(
      (Math.max(...x) + PRISM_GRID_MARGIN) / PRISM_CELL_SIZE,
    );
    const near = Math.floor(
      (Math.min(...z) - PRISM_GRID_MARGIN) / PRISM_CELL_SIZE,
    );
    const far = Math.floor(
      (Math.max(...z) + PRISM_GRID_MARGIN) / PRISM_CELL_SIZE,
    );
    for (let row = near; row <= far; row++) {
      let cells = rows.get(row);
      if (!cells) rows.set(row, (cells = new Map()));
      for (let column = left; column <= right; column++) {
        let cell = cells.get(column);
        if (!cell) cells.set(column, (cell = []));
        cell.push(prism);
      }
    }
  }
  return (x: number, z: number): readonly FactoryPrism[] =>
    rows
      .get(Math.floor(z / PRISM_CELL_SIZE))
      ?.get(Math.floor(x / PRISM_CELL_SIZE)) ?? emptyPrisms;
}

const surfacesAt = indexPrisms(FACTORY_SURFACES);
const solidsAt = indexPrisms(FACTORY_SOLIDS);

export function factoryHeight(
  x: number,
  z: number,
  below = Infinity,
): number | null {
  let result: number | null = null;
  for (const p of surfacesAt(x, z)) {
    const y = factoryTop(p, x, z);
    if (y <= below + 0.05 && factoryContains(p, x, z))
      result = Math.max(result ?? -Infinity, y);
  }
  return result;
}
export function factoryWalkable(
  x: number,
  z: number,
  height: number,
  padding = 0.4,
): boolean {
  for (const [dx, dz] of [
    [0, 0],
    [padding, 0],
    [-padding, 0],
    [0, padding],
    [0, -padding],
  ]) {
    const px = x + dx!,
      pz = z + dz!;
    const y = factoryHeight(px, pz, height + 0.3);
    if (y === null || Math.abs(y - height) > 0.3) return false;
    for (const p of solidsAt(px, pz))
      if (factoryTop(p, px, pz) > height + 0.2 && factoryContains(p, px, pz))
        return false;
  }
  return true;
}
export function factoryLedge(
  position: Vector3,
  velocity: Vector3,
): LedgeGrip | null {
  if (velocity.y > -0.1) return null;
  for (const p of FACTORY_SURFACES) {
    if (p.role === 'ramp') continue;
    const y = factoryTop(p, position.x, position.z);
    if (position.y < y - 1 || position.y > y + 0.25) continue;
    const cx = p.polygon.reduce((n, v) => n + v[0], 0) / p.polygon.length;
    const cz = p.polygon.reduce((n, v) => n + v[1], 0) / p.polygon.length;
    for (let i = 0; i < p.polygon.length; i++) {
      const [ax, az] = p.polygon[i]!,
        [bx, bz] = p.polygon[(i + 1) % p.polygon.length]!;
      const length = Math.hypot(bx - ax, bz - az);
      const t =
        ((position.x - ax) * (bx - ax) + (position.z - az) * (bz - az)) /
        (length * length);
      if (t * length < 0.45 || (1 - t) * length < 0.45) continue;
      const ex = ax + (bx - ax) * t,
        ez = az + (bz - az) * t;
      let nx = -(bz - az) / length,
        nz = (bx - ax) / length;
      if (nx * (cx - ex) + nz * (cz - ez) < 0) {
        nx = -nx;
        nz = -nz;
      }
      const distance = (ex - position.x) * nx + (ez - position.z) * nz;
      if (distance < 0.12 || distance > 0.48) continue;
      const outside = factoryHeight(ex - nx * 0.55, ez - nz * 0.55, y + 0.1);
      if (outside !== null && outside >= y - 0.35) continue;
      if (!factoryWalkable(ex + nx * 0.65, ez + nz * 0.65, y, 0.2)) continue;
      return {
        anchor: { x: ex - nx * 0.38, y, z: ez - nz * 0.38 },
        inward: { x: nx, y: 0, z: nz },
      };
    }
  }
  return null;
}
