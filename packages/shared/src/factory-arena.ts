import { DEFAULT_CHARACTER } from './character';
import type { Vector3 } from './index';
import { LEDGE_REACH, ledgeAlong } from './arena';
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
  /** Blades start this far from the middle; 0 when they meet there. */
  inner: 0,
  speed: 1.4,
  hitSpeed: 8,
  liftSpeed: 2.2,
  cooldown: 0.9,
  /** Height of the floor the blades sweep over. */
  floor: 0,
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
export function prism(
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
export function rect(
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

function indexPrisms(
  prisms: readonly FactoryPrism[],
  margin = PRISM_GRID_MARGIN,
) {
  const rows = new Map<number, Map<number, FactoryPrism[]>>();
  for (const prism of prisms) {
    const x = prism.polygon.map((vertex) => vertex[0]);
    const z = prism.polygon.map((vertex) => vertex[1]);
    const left = Math.floor((Math.min(...x) - margin) / PRISM_CELL_SIZE);
    const right = Math.floor((Math.max(...x) + margin) / PRISM_CELL_SIZE);
    const near = Math.floor((Math.min(...z) - margin) / PRISM_CELL_SIZE);
    const far = Math.floor((Math.max(...z) + margin) / PRISM_CELL_SIZE);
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

/** A loot map: which greybox El Botín is played on. */
export const LOOT_MAPS = ['factory', 'tower', 'zigzag', 'vaiven'] as const;
export type LootMap = (typeof LOOT_MAPS)[number];
export const isLootMap = (value: unknown): value is LootMap =>
  LOOT_MAPS.includes(value as LootMap);
export type FactoryRotorSpec = Readonly<{
  [K in keyof typeof FACTORY_ROTOR]: number;
}>;
export interface FactoryStation {
  id: string;
  position: Vector3;
  radius: number;
}
/** Throws whoever steps on it up, the way they were running. */
export interface FactoryTrampoline extends Vector3 {
  radius: number;
}
/** A platform that only moves up and down, timed by the rotor's angle. */
export interface FactoryLift {
  id: string;
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  low: number;
  high: number;
  phase: number;
}
/** Rolls one ball along a straight lane on every turn of the rotor. */
export interface FactoryCannon {
  id: string;
  x: number;
  z: number;
  dx: number;
  dz: number;
  range: number;
  phase: number;
}
export const TRAMPOLINE_CONFIG = Object.freeze({
  speed: 7.5,
  liftSpeed: 10.5,
  cooldown: 0.5,
});
export const LIFT_THICKNESS = 0.3 * H;
export const CANNON_CONFIG = Object.freeze({
  radius: 0.45,
  speed: 8,
  hitSpeed: 8,
  liftSpeed: 3,
  cooldown: 1,
  /** Seconds the mouth swells before each shot. */
  warning: 1,
});
const TURN = Math.PI * 2;
const wrap = (angle: number) => ((angle % TURN) + TURN) % TURN;
/** Top of a lift. It rests at both ends and moves smoothly in between. */
export function liftTop(lift: FactoryLift, angle: number): number {
  const t = Math.max(0, Math.min(1, 0.5 - 0.65 * Math.cos(angle + lift.phase)));
  return lift.low + (lift.high - lift.low) * t * t * (3 - 2 * t);
}
/** Seconds since a cannon last fired. */
export const cannonClock = (
  cannon: FactoryCannon,
  angle: number,
  turnSpeed: number,
) => wrap(angle - cannon.phase) / turnSpeed;
/** How far along its lane the ball is, or null while there is none. */
export function cannonBall(
  cannon: FactoryCannon,
  angle: number,
  turnSpeed: number,
): { x: number; z: number } | null {
  const travelled = cannonClock(cannon, angle, turnSpeed) * CANNON_CONFIG.speed;
  return travelled > cannon.range
    ? null
    : {
        x: cannon.x + cannon.dx * travelled,
        z: cannon.z + cannon.dz * travelled,
      };
}
export interface FactoryLayoutData {
  id: LootMap;
  surfaces: readonly FactoryPrism[];
  solids: readonly FactoryPrism[];
  stations: readonly FactoryStation[];
  lootMarkers: readonly Vector3[];
  spawns: readonly Vector3[];
  rotor: FactoryRotorSpec;
  /**
   * Only one station is open at a time. It changes after every delivery, and
   * after this many seconds without one, so waiting at it does not pay.
   */
  alternate?: { seconds: number; warning: number };
  trampolines?: readonly FactoryTrampoline[];
  lifts?: readonly FactoryLift[];
  cannons?: readonly FactoryCannon[];
}
export type FactoryLayout = ReturnType<typeof createFactoryLayout>;

/** Queries over one map's prisms; every map shares the same rules. */
export function createFactoryLayout(data: FactoryLayoutData) {
  const { surfaces: SURFACES, solids: SOLIDS, rotor: ROTOR } = data;
  const surfacesAt = indexPrisms(SURFACES);
  const solidsAt = indexPrisms(SOLIDS);
  /** Everything with an edge within arm's reach. */
  const ledgesNear = indexPrisms([...SURFACES, ...SOLIDS], 1.3);
  /** Ground that is never safe. Bars with a gap are crossed between blades. */
  function rotorHazard(x: number, z: number, padding = 0): boolean {
    if (ROTOR.inner > 0) return false;
    return Math.hypot(x - ROTOR.x, z - ROTOR.z) < ROTOR.length + padding;
  }

  function factoryHeight(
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
  function factoryWalkable(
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
  /** Walkable and off the trampolines: where a planned route may go. */
  function navigable(
    x: number,
    z: number,
    height: number,
    padding = 0.4,
  ): boolean {
    return (
      !data.trampolines?.some(
        (t) => Math.hypot(x - t.x, z - t.z) < t.radius + padding,
      ) && factoryWalkable(x, z, height, padding)
    );
  }
  /** Top of the lift over or under a point, or null where there is none. */
  function liftHeight(x: number, z: number, angle: number): number | null {
    const lift = data.lifts?.find(
      (l) => Math.abs(x - l.x) <= l.halfX && Math.abs(z - l.z) <= l.halfZ,
    );
    return lift ? liftTop(lift, angle) : null;
  }
  /** Highest solid standing just inside a lip, in metres above it, capped at 2. */
  function lipObstacle(
    x: number,
    z: number,
    nx: number,
    nz: number,
    y: number,
  ): number {
    let height = 0;
    for (const inside of [0.05, 0.3, 0.6, 0.9]) {
      const px = x + nx * inside,
        pz = z + nz * inside;
      for (const p of solidsAt(px, pz)) {
        const top = factoryTop(p, px, pz);
        if (top - p.thickness < y + 1 && factoryContains(p, px, pz))
          height = Math.max(height, top - y);
      }
    }
    return Math.min(height, 2);
  }
  /** A wall top is graspable only when climbing it ends on nearby ground, never in the void. */
  function wallLanding(
    x: number,
    z: number,
    nx: number,
    nz: number,
    y: number,
  ): boolean {
    // Tops buried under a slab are supports, not walls.
    if ((factoryHeight(x + nx * 0.15, z + nz * 0.15) ?? -Infinity) > y - 0.05)
      return false;
    return [1, 1.8].every((inside) => {
      const ground = factoryHeight(x + nx * inside, z + nz * inside, y);
      return ground !== null && y - ground < LEDGE_REACH.deepDrop;
    });
  }
  /**
   * `push` is the movement the player asks for. The full reach applies when falling
   * into a deep drop, or when pushing toward the lip. Walls always need that push,
   * except over a deep drop.
   */
  function factoryLedge(
    position: Vector3,
    velocity: Vector3,
    push?: { x: number; z: number },
    /** Whoever carries the loot never catches a ramp's edge. */
    ramps = true,
  ): LedgeGrip | null {
    if (velocity.y > -0.1) return null;
    const R = LEDGE_REACH;
    let best: LedgeGrip | null = null,
      nearest = Infinity;
    for (const p of ledgesNear(position.x, position.z)) {
      if (!ramps && p.role === 'ramp') continue;
      const wall = p.role === 'cover' || p.role === 'rail';
      const cx = p.polygon.reduce((n, v) => n + v[0], 0) / p.polygon.length;
      const cz = p.polygon.reduce((n, v) => n + v[1], 0) / p.polygon.length;
      for (let i = 0; i < p.polygon.length; i++) {
        const [ax, az] = p.polygon[i]!,
          [bx, bz] = p.polygon[(i + 1) % p.polygon.length]!;
        const length = Math.hypot(bx - ax, bz - az);
        const ux = (bx - ax) / length,
          uz = (bz - az) / length;
        const along = ledgeAlong(
          (position.x - ax) * ux + (position.z - az) * uz,
          length,
        );
        if (along === null) continue;
        const ex = ax + ux * along,
          ez = az + uz * along;
        const y = factoryTop(p, ex, ez);
        if (position.y < y - R.below || position.y > y + R.above) continue;
        let nx = -uz,
          nz = ux;
        if (nx * (cx - ex) + nz * (cz - ez) < 0) {
          nx = -nx;
          nz = -nz;
        }
        const distance = (ex - position.x) * nx + (ez - position.z) * nz;
        if (distance < R.minOut || distance > R.out) continue;
        const reach = Math.hypot(
          ex - position.x,
          y - position.y,
          ez - position.z,
        );
        if (reach >= nearest) continue;
        // Around a corner, the ground under the body can differ from the ground at the lip.
        const below = Math.max(
          factoryHeight(ex - nx * 0.55, ez - nz * 0.55, y + 0.1) ?? -Infinity,
          factoryHeight(position.x, position.z, y + 0.1) ?? -Infinity,
        );
        if (below >= y - (wall ? R.wall : 0.35)) continue;
        const wanted =
          below < y - R.deepDrop || (!!push && push.x * nx + push.z * nz > 0.3);
        if (
          !wanted &&
          (wall || distance > R.nearOut || position.y < y - R.nearBelow)
        )
          continue;
        let clear = 0;
        if (wall) {
          if (!wallLanding(ex, ez, nx, nz, y)) continue;
        } else {
          const ground = factoryHeight(ex + nx * 0.65, ez + nz * 0.65, y + 0.3);
          if (ground === null || Math.abs(ground - y) > 0.3) continue;
          clear = lipObstacle(ex, ez, nx, nz, y);
        }
        nearest = reach;
        best = {
          anchor: { x: ex - nx * 0.38, y, z: ez - nz * 0.38 },
          inward: { x: nx, y: 0, z: nz },
          ...(clear > 0 ? { clear } : {}),
        };
      }
    }
    return best;
  }
  return {
    ...data,
    height: factoryHeight,
    walkable: factoryWalkable,
    navigable,
    liftHeight,
    ledge: factoryLedge,
    rotorHazard,
  };
}

/** The first map, as the approved reference image lays it out. */
export const FACTORY_LAYOUT = createFactoryLayout({
  id: 'factory',
  surfaces: FACTORY_SURFACES,
  solids: FACTORY_SOLIDS,
  stations: FACTORY_STATIONS,
  lootMarkers: FACTORY_LOOT_MARKERS,
  spawns: FACTORY_SPAWNS,
  rotor: FACTORY_ROTOR,
});
export const factoryHeight = FACTORY_LAYOUT.height;
export const factoryWalkable = FACTORY_LAYOUT.walkable;
export const factoryLedge = FACTORY_LAYOUT.ledge;
