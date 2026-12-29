import {
  ARENA_NODES,
  ARENA_LINKS,
  arenaHeight,
  arenaHazardAt,
} from '@sh/shared';
import type { Vector3 } from '@sh/shared';

const distance = (a: Vector3, b: Vector3) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export interface NavigationMap {
  canTraverse?(from: Vector3, to: Vector3): boolean;
  edgeCost?(a: number, b: number): number;
  forceRoute?: boolean;
  nodes: readonly Vector3[];
  links: readonly (readonly [number, number])[];
  height(x: number, z: number): number | null;
  hazard(x: number, z: number, padding: number): boolean;
}
const original: NavigationMap = {
  nodes: ARENA_NODES,
  links: ARENA_LINKS,
  height: arenaHeight,
  hazard: arenaHazardAt,
};
function nearest(p: Vector3, nodes: readonly Vector3[], map: NavigationMap) {
  const candidates = nodes
    .map((n, index) => ({
      index,
      cost: Math.hypot(n.x - p.x, n.z - p.z) + Math.abs(n.y - (p.y - 0.7)) * 12,
    }))
    .sort((a, b) => a.cost - b.cost);
  return (
    candidates.find(
      (c) =>
        !map.canTraverse ||
        map.canTraverse(p, { ...nodes[c.index]!, y: nodes[c.index]!.y + 0.7 }),
    )?.index ?? candidates[0]!.index
  );
}
/** Small authored graph. Keep upper/lower floors separate even when XZ overlaps. */
export function arenaRoute(
  from: Vector3,
  to: Vector3,
  map: NavigationMap = original,
): Vector3[] {
  const { nodes, links } = map;
  const start = nearest(from, nodes, map),
    end = nearest(to, nodes, map);
  const costs = nodes.map(() => Infinity),
    previous = nodes.map(() => -1),
    open = new Set(nodes.map((_, i) => i));
  costs[start] = 0;
  while (open.size) {
    const current = [...open].sort((a, b) => costs[a]! - costs[b]!)[0]!;
    open.delete(current);
    if (current === end) break;
    for (const [a, b] of links) {
      const next = a === current ? b : b === current ? a : -1;
      if (next < 0 || !open.has(next)) continue;
      const cost =
        costs[current]! +
        distance(nodes[current]!, nodes[next]!) +
        (map.edgeCost?.(current, next) ?? 0);
      if (cost < costs[next]!) {
        costs[next] = cost;
        previous[next] = current;
      }
    }
  }
  if (!Number.isFinite(costs[end])) return [];
  const result: Vector3[] = [];
  let cursor = end;
  while (cursor !== -1) {
    result.unshift({ ...nodes[cursor]! });
    if (cursor === start) break;
    cursor = previous[cursor]!;
  }
  return result;
}
export function arenaSteer(
  from: Vector3,
  to: Vector3,
  map: NavigationMap = original,
): Vector3 | null {
  let direct =
    !map.forceRoute &&
    (map.canTraverse
      ? map.canTraverse(from, to)
      : Math.abs(from.y - to.y) < 0.8);
  const samples = Math.max(
    1,
    Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.35),
  );
  for (let i = 1; i <= samples && direct; i++) {
    const t = i / samples,
      x = from.x + (to.x - from.x) * t,
      z = from.z + (to.z - from.z) * t;
    const y = map.height(x, z);
    if (y === null || Math.abs(y - (from.y - 0.7)) > 0.85) direct = false;
    if (y !== null && map.hazard(x, z, 0.4)) direct = false;
  }
  if (direct) return null;
  const route = arenaRoute(from, to, map);
  if (route.length > 1) {
    const a = route[0]!,
      b = route[1]!;
    const dx = b.x - a.x,
      dz = b.z - a.z,
      length = Math.hypot(dx, dz) || 1;
    const along =
      ((from.x - a.x) * dx + (from.z - a.z) * dz) / (length * length);
    const lateral =
      Math.abs((from.x - a.x) * dz - (from.z - a.z) * dx) / length;
    if (along >= -0.05 && lateral < 0.9) route.shift();
  }
  return (
    route.find(
      (n) =>
        Math.hypot(n.x - from.x, n.z - from.z) > 0.55 ||
        Math.abs(n.y - (from.y - 0.7)) > 0.6,
    ) ?? null
  );
}
