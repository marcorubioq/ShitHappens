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
  { minX: -10, maxX: -6, minZ: -3, maxZ: 3 },
  { minX: 6, maxX: 10, minZ: -3, maxZ: 3 },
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
export const ARENA_BOXES: readonly ArenaBox[] = [
  {
    id: 'middle',
    position: { x: 0, y: 1.25, z: 0 },
    half: { x: 5, y: 1.25, z: 5 },
    rotationX: 0,
    color: '#637452',
    friction: 0.3,
  },
  {
    id: 'summit',
    position: { x: 0, y: 3.75, z: 0 },
    half: { x: 2, y: 1.25, z: 2 },
    rotationX: 0,
    color: '#859360',
    friction: 0.3,
  },
];
export const ARENA_ICE = { x: 10, z: 9, hx: 1.8, hz: 2.6, y: 0.025 };
export const ARENA_SPRING = { x: -11, z: -9, radius: 1.1, y: 0.08, speed: 8.5 };
export const ARENA_BAR = {
  x: 3.5,
  y: 2.92,
  z: 0,
  halfLength: 1.15,
  radius: 0.13,
  speed: 1.8,
};
export const ARENA_SPAWNS: readonly Vector3[] = [
  { x: -6.5, y: 1.4, z: 10.5 },
  { x: 6.5, y: 1.4, z: 10.5 },
  { x: -12, y: 1.4, z: -3.5 },
  { x: 12, y: 1.4, z: -5.5 },
  { x: -12, y: 1.4, z: 12 },
  { x: 12, y: 1.4, z: -12 },
  { x: -3.5, y: 3.7, z: 3.5 },
  { x: 0, y: 6.2, z: 0 },
  { x: 3.5, y: 3.7, z: -3.5 },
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
const coordinates = [-13, -5.5, 0, 5.5, 13];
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
const middleStart = nodes.length;
nodes.push(
  { x: -4, y: 2.5, z: 0 },
  { x: -3.5, y: 2.5, z: 3.5 },
  { x: 3.5, y: 2.5, z: 3.5 },
  { x: 3.5, y: 2.5, z: -3.5 },
  { x: 0, y: 2.5, z: -3.5 },
  { x: -3.5, y: 2.5, z: -3.5 },
);
for (let i = 0; i < 6; i++)
  links.push([middleStart + i, middleStart + ((i + 1) % 6)]);
links.push([nodes.findIndex((n) => n.x === -5.5 && n.z === 0), middleStart]);
const topStart = nodes.length;
nodes.push({ x: 0, y: 5, z: -1.3 }, { x: 0, y: 5, z: 0 });
links.push([middleStart + 4, topStart], [topStart, topStart + 1]);
export const ARENA_NODES: readonly Vector3[] = nodes;
export const ARENA_LINKS: readonly (readonly [number, number])[] = links;
export interface LedgeGrip {
  anchor: Vector3;
  inward: Vector3;
}
export function arenaLedge(
  position: Vector3,
  velocity: Vector3,
): LedgeGrip | null {
  if (velocity.y > -0.1) return null;
  for (const [half, y] of [
    [ARENA_EXTENT, 0],
    [5, 2.5],
    [2, 5],
  ]) {
    if (position.y < y! - 1 || position.y > y! + 0.25) continue;
    for (const axis of ['x', 'z'] as const) {
      const other = axis === 'x' ? 'z' : 'x',
        distance = Math.abs(position[axis]) - half!;
      if (
        distance < 0.12 ||
        distance > 0.48 ||
        Math.abs(position[other]) > half! - 0.45
      )
        continue;
      const sign = Math.sign(position[axis]),
        anchor = { ...position, y: y! },
        inward = { x: 0, y: 0, z: 0 };
      anchor[axis] = sign * (half! + 0.38);
      inward[axis] = -sign;
      return { anchor, inward };
    }
  }
  if (position.y < -1 || position.y > 0.25) return null;
  for (const hole of ARENA_HOLES)
    for (const face of [
      {
        axis: 'x' as const,
        edge: hole.minX,
        sign: 1,
        min: hole.minZ,
        max: hole.maxZ,
      },
      {
        axis: 'x' as const,
        edge: hole.maxX,
        sign: -1,
        min: hole.minZ,
        max: hole.maxZ,
      },
      {
        axis: 'z' as const,
        edge: hole.minZ,
        sign: 1,
        min: hole.minX,
        max: hole.maxX,
      },
      {
        axis: 'z' as const,
        edge: hole.maxZ,
        sign: -1,
        min: hole.minX,
        max: hole.maxX,
      },
    ]) {
      const other = face.axis === 'x' ? 'z' : 'x',
        distance = (position[face.axis] - face.edge) * face.sign;
      if (
        distance < 0.12 ||
        distance > 0.48 ||
        position[other] < face.min + 0.45 ||
        position[other] > face.max - 0.45
      )
        continue;
      const anchor = { ...position, y: 0 },
        inward = { x: 0, y: 0, z: 0 };
      anchor[face.axis] = face.edge + face.sign * 0.38;
      inward[face.axis] = -face.sign;
      return { anchor, inward };
    }
  return null;
}
