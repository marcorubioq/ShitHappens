import {
  ARENA_NODES,
  ARENA_LINKS,
  arenaHeight,
  arenaHazardAt,
} from '@sh/shared';
import type { Vector3 } from '@sh/shared';
import { searchRoute } from './route-search';

export interface NavigationMap {
  canTraverse?(from: Vector3, to: Vector3): boolean;
  /** False where every canTraverse from that point fails. */
  canStand?(at: Vector3): boolean;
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
/** Closest nodes tried one by one before ordering the whole graph. */
const QUICK_TRIES = 8;
/** The closest node that can be walked to, or just the closest one. */
function nearest(p: Vector3, nodes: readonly Vector3[], map: NavigationMap) {
  const costs = new Float64Array(nodes.length);
  nodes.forEach((n, index) => {
    costs[index] =
      Math.hypot(n.x - p.x, n.z - p.z) + Math.abs(n.y - (p.y - 0.7)) * 12;
  });
  const closest = () => {
    let best = 0;
    for (let i = 1; i < costs.length; i++)
      if (costs[i]! < costs[best]!) best = i;
    return best;
  };
  const first = closest();
  // In the air or over a hole no node is reachable: do not try them all.
  if (!map.canTraverse || (map.canStand && !map.canStand(p))) return first;
  const reachable = (index: number) => {
    const node = nodes[index]!;
    return map.canTraverse!(p, { ...node, y: node.y + 0.7 });
  };
  for (let tries = 0, next = first; tries < QUICK_TRIES; tries++) {
    if (reachable(next)) return next;
    costs[next] = Infinity;
    next = closest();
  }
  const rest = [...costs.keys()]
    .filter((index) => costs[index] !== Infinity)
    .sort((a, b) => costs[a]! - costs[b]!);
  return rest.find(reachable) ?? first;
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
  return searchRoute(nodes, links, start, end, map.edgeCost);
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
