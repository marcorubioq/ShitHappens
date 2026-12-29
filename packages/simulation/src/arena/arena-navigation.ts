import {
  ARENA_NODES,
  ARENA_LINKS,
  arenaHeight,
  ARENA_ICE,
  ARENA_SPRING,
  ARENA_BAR,
} from '@sh/shared';
import type { Vector3 } from '@sh/shared';

const distance = (a: Vector3, b: Vector3) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
function nearest(p: Vector3) {
  let best = 0,
    cost = Infinity;
  ARENA_NODES.forEach((n, i) => {
    const d =
      Math.hypot(n.x - p.x, n.z - p.z) + Math.abs(n.y - (p.y - 0.7)) * 12;
    if (d < cost) {
      cost = d;
      best = i;
    }
  });
  return best;
}
/** Small authored graph. Keep upper/lower floors separate even when XZ overlaps. */
export function arenaRoute(from: Vector3, to: Vector3): Vector3[] {
  const start = nearest(from),
    end = nearest(to);
  const costs = ARENA_NODES.map(() => Infinity),
    previous = ARENA_NODES.map(() => -1),
    open = new Set(ARENA_NODES.map((_, i) => i));
  costs[start] = 0;
  while (open.size) {
    const current = [...open].sort((a, b) => costs[a]! - costs[b]!)[0]!;
    open.delete(current);
    if (current === end) break;
    for (const [a, b] of ARENA_LINKS) {
      const next = a === current ? b : b === current ? a : -1;
      if (next < 0 || !open.has(next)) continue;
      const cost =
        costs[current]! + distance(ARENA_NODES[current]!, ARENA_NODES[next]!);
      if (cost < costs[next]!) {
        costs[next] = cost;
        previous[next] = current;
      }
    }
  }
  const result: Vector3[] = [];
  let cursor = end;
  while (cursor !== -1) {
    result.unshift({ ...ARENA_NODES[cursor]! });
    if (cursor === start) break;
    cursor = previous[cursor]!;
  }
  return result;
}
export function arenaSteer(from: Vector3, to: Vector3): Vector3 | null {
  let direct = Math.abs(from.y - to.y) < 0.8;
  const samples = Math.max(
    1,
    Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.35),
  );
  for (let i = 1; i <= samples && direct; i++) {
    const t = i / samples,
      x = from.x + (to.x - from.x) * t,
      z = from.z + (to.z - from.z) * t;
    const y = arenaHeight(x, z);
    if (y === null || Math.abs(y - (from.y - 0.7)) > 0.85) direct = false;
    if (
      y !== null &&
      ((y < 0.2 &&
        Math.abs(x - ARENA_ICE.x) < ARENA_ICE.hx + 0.35 &&
        Math.abs(z - ARENA_ICE.z) < ARENA_ICE.hz + 0.35) ||
        (y < 0.2 &&
          Math.hypot(x - ARENA_SPRING.x, z - ARENA_SPRING.z) <
            ARENA_SPRING.radius + 0.4) ||
        (Math.abs(y - (ARENA_BAR.y - 0.42)) < 0.2 &&
          Math.hypot(x - ARENA_BAR.x, z - ARENA_BAR.z) <
            ARENA_BAR.halfLength + 0.45))
    )
      direct = false;
  }
  if (direct) return null;
  const route = arenaRoute(from, to);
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
