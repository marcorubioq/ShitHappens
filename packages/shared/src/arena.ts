import type { Vector3 } from './index';

export interface ArenaBox {
  id: string;
  position: Vector3;
  half: Vector3;
  rotationX: number;
  color: string;
  friction: number;
}
export const ARENA_EXTENT = 16;
export const ARENA_HOLES = [
  { minX: -10, maxX: -7, minZ: -3, maxZ: 3 },
  { minX: 7, maxX: 10, minZ: -3, maxZ: 3 },
  { minX: -3, maxX: 3, minZ: -11, maxZ: -7 },
  { minX: -3, maxX: 3, minZ: 7, maxZ: 11 },
] as const;
export function arenaHole(x: number, z: number, padding = 0): boolean {
  return ARENA_HOLES.some(
    (h) =>
      x > h.minX - padding &&
      x < h.maxX + padding &&
      z > h.minZ - padding &&
      z < h.maxZ + padding,
  );
}
export function arenaBaseSafe(x: number, z: number, padding = 0): boolean {
  return (
    Math.abs(x) <= ARENA_EXTENT - padding &&
    Math.abs(z) <= ARENA_EXTENT - padding &&
    !arenaHole(x, z, padding)
  );
}
const xs = [
  ...new Set([
    -ARENA_EXTENT,
    ARENA_EXTENT,
    ...ARENA_HOLES.flatMap((h) => [h.minX, h.maxX]),
  ]),
].sort((a, b) => a - b);
const zs = [
  ...new Set([
    -ARENA_EXTENT,
    ARENA_EXTENT,
    ...ARENA_HOLES.flatMap((h) => [h.minZ, h.maxZ]),
  ]),
].sort((a, b) => a - b);
const floors: ArenaBox[] = [];
for (let row = 0; row < zs.length - 1; row++) {
  const z = (zs[row]! + zs[row + 1]!) / 2;
  let start: number | null = null;
  for (let col = 0; col < xs.length; col++) {
    const solid =
      col < xs.length - 1 && !arenaHole((xs[col]! + xs[col + 1]!) / 2, z);
    if (solid && start === null) start = xs[col]!;
    if (!solid && start !== null) {
      floors.push({
        id: `floor-${row}-${col}`,
        position: { x: (start + xs[col]!) / 2, y: -0.25, z },
        half: {
          x: (xs[col]! - start) / 2,
          y: 0.25,
          z: (zs[row + 1]! - zs[row]!) / 2,
        },
        rotationX: 0,
        color: '#434d3d',
        friction: 0.15,
      });
      start = null;
    }
  }
}
export const ARENA_FLOORS: readonly ArenaBox[] = floors;
/** The arena center is open; only the base and independent hazards remain. */
export const ARENA_BOXES: readonly ArenaBox[] = [];
export const ARENA_ICE = { x: 10, z: 9, hx: 1.8, hz: 2.6, y: 0.025 };
export const ARENA_SPRING = { x: -11, z: -9, radius: 1.1, y: 0.08, speed: 8.5 };
export const ARENA_BAR = {
  x: 3.5,
  y: 0.65,
  z: 0,
  halfLength: 3,
  radius: 0.2,
  speed: 3.2,
  hitSpeed: 7.5,
  liftSpeed: 2.2,
  hitCooldown: 0.9,
};
/** Floor launch plates: directions point from the central lanes toward side holes. */
export const ARENA_LAUNCHERS = [
  { id: 'launcher-nw', x: -5, z: -5, dx: -1, dz: 0.6 },
  { id: 'launcher-ne', x: 5, z: -5, dx: 1, dz: 0.6 },
  { id: 'launcher-sw', x: -5, z: 5, dx: -1, dz: -0.6 },
  { id: 'launcher-se', x: 5, z: 5, dx: 1, dz: -0.6 },
] as const;
export const ARENA_LAUNCHER_CONFIG = {
  radius: 0.95,
  speed: 8,
  liftSpeed: 4.6,
  cooldown: 1.1,
};

export function arenaHazardAt(x: number, z: number, padding = 0): boolean {
  return (
    Math.hypot(x - ARENA_BAR.x, z - ARENA_BAR.z) <
      ARENA_BAR.halfLength + padding ||
    Math.hypot(x - ARENA_SPRING.x, z - ARENA_SPRING.z) <
      ARENA_SPRING.radius + padding ||
    (Math.abs(x - ARENA_ICE.x) < ARENA_ICE.hx + padding &&
      Math.abs(z - ARENA_ICE.z) < ARENA_ICE.hz + padding) ||
    ARENA_LAUNCHERS.some(
      (p) =>
        Math.hypot(x - p.x, z - p.z) < ARENA_LAUNCHER_CONFIG.radius + padding,
    )
  );
}
export const ARENA_SPAWNS: readonly Vector3[] = [
  { x: -6.5, y: 1.4, z: 10.5 },
  { x: 6.5, y: 1.4, z: 10.5 },
  { x: -12, y: 1.4, z: -3.5 },
  { x: 12, y: 1.4, z: -5.5 },
  { x: -12, y: 1.4, z: 12 },
  { x: 12, y: 1.4, z: -12 },
  { x: -3.5, y: 1.4, z: 3.5 },
  { x: -5.5, y: 1.4, z: 0 },
  { x: 0, y: 1.4, z: -4 },
];
/** Shared surface query: holes contain no hidden floor at any depth. */
export function arenaHeight(
  x: number,
  z: number,
  below = Infinity,
): number | null {
  if (!arenaBaseSafe(x, z)) return null;
  let height: number | null = below >= -0.05 ? 0 : null;
  for (const box of ARENA_BOXES) {
    const top = box.position.y + box.half.y;
    if (
      Math.abs(x - box.position.x) <= box.half.x &&
      Math.abs(z - box.position.z) <= box.half.z &&
      top <= below + 0.05
    )
      height = Math.max(height ?? -Infinity, top);
  }
  return height;
}
/** Margin for torso radius, hole lips and platforms on the current floor. */
export function arenaWalkable(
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
    const y = arenaHeight(x + dx!, z + dz!);
    if (y === null || Math.abs(y - height) > 0.15) return false;
  }
  return true;
}
const coordinates = [-13, -6, 0, 6, 13];
const nodes: Vector3[] = [];
for (const z of coordinates)
  for (const x of coordinates)
    if (arenaWalkable(x, z, 0)) nodes.push({ x, y: 0, z });
const links: [number, number][] = [];
for (let a = 0; a < nodes.length; a++)
  for (let b = a + 1; b < nodes.length; b++) {
    const first = nodes[a]!,
      second = nodes[b]!;
    if (first.x !== second.x && first.z !== second.z) continue;
    let safe = true;
    const count = Math.ceil(
      Math.hypot(second.x - first.x, second.z - first.z) / 0.35,
    );
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      if (
        !arenaWalkable(
          first.x + (second.x - first.x) * t,
          first.z + (second.z - first.z) * t,
          0,
        )
      ) {
        safe = false;
        break;
      }
    }
    if (safe) links.push([a, b]);
  }
export const ARENA_NODES: readonly Vector3[] = nodes;
export const ARENA_LINKS: readonly (readonly [number, number])[] = links;
export interface LedgeGrip {
  anchor: Vector3;
  inward: Vector3;
  /** Metres that the climb must clear above the lip, such as a rail behind it. */
  clear?: number;
}
/** Metres from the torso centre to the lip. Near applies when the grab was not asked for. */
export const LEDGE_REACH = Object.freeze({
  minOut: 0.12,
  nearOut: 0.48,
  out: 1.2,
  above: 0.25,
  nearBelow: 1,
  below: 1.4,
  /** Share of a hole's width covered from each side, so its middle stays deadly. */
  holeShare: 0.3,
  /** Hands stay this far from a corner; a body just past it still catches. */
  corner: 0.3,
  pastCorner: 0.5,
  /** Lower ground at least this far down counts as a fall worth saving. */
  deepDrop: 1.6,
  /** Lower walls standing on ground are stepped around, not hung from. */
  wall: 1.1,
});
/** Slides a position along an edge onto its graspable part, or null when it is past it. */
export function ledgeAlong(along: number, length: number): number | null {
  const { corner, pastCorner } = LEDGE_REACH;
  if (length < corner * 2 || along < -pastCorner || along > length + pastCorner)
    return null;
  return Math.max(corner, Math.min(length - corner, along));
}
export function arenaLedge(
  position: Vector3,
  velocity: Vector3,
): LedgeGrip | null {
  const R = LEDGE_REACH;
  // Every edge of this arena drops into the void, so grabbing never needs a push.
  if (velocity.y > -0.1 || position.y < -R.below || position.y > R.above)
    return null;
  let best: LedgeGrip | null = null,
    nearest = Infinity;
  const faces = [
    ...(['x', 'z'] as const).flatMap((axis) =>
      [-1, 1].map((sign) => ({
        axis,
        edge: sign * ARENA_EXTENT,
        sign,
        min: -ARENA_EXTENT,
        max: ARENA_EXTENT,
        gap: Infinity,
      })),
    ),
    ...ARENA_HOLES.flatMap((hole) => [
      {
        axis: 'x' as const,
        gap: hole.maxX - hole.minX,
        edge: hole.minX,
        sign: 1,
        min: hole.minZ,
        max: hole.maxZ,
      },
      {
        axis: 'x' as const,
        gap: hole.maxX - hole.minX,
        edge: hole.maxX,
        sign: -1,
        min: hole.minZ,
        max: hole.maxZ,
      },
      {
        axis: 'z' as const,
        gap: hole.maxZ - hole.minZ,
        edge: hole.minZ,
        sign: 1,
        min: hole.minX,
        max: hole.maxX,
      },
      {
        axis: 'z' as const,
        gap: hole.maxZ - hole.minZ,
        edge: hole.maxZ,
        sign: -1,
        min: hole.minX,
        max: hole.maxX,
      },
    ]),
  ];
  for (const face of faces) {
    const other = face.axis === 'x' ? 'z' : 'x',
      distance = (position[face.axis] - face.edge) * face.sign;
    const out = Math.min(R.out, face.gap * R.holeShare);
    if (distance < R.minOut || distance > out || distance >= nearest) continue;
    const along = ledgeAlong(position[other] - face.min, face.max - face.min);
    if (along === null) continue;
    const anchor = { x: 0, y: 0, z: 0 },
      inward = { x: 0, y: 0, z: 0 };
    anchor[face.axis] = face.edge + face.sign * 0.38;
    anchor[other] = face.min + along;
    inward[face.axis] = -face.sign;
    nearest = distance;
    best = { anchor, inward };
  }
  return best;
}
