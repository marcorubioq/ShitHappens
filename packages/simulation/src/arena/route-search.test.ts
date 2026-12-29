import { expect, it } from 'vitest';
import type { Vector3 } from '@sh/shared';
import { FACTORY_NAVIGATION } from './factory-navigation';
import { searchRoute } from './route-search';
/** Prior implementation retained as a correctness oracle, never used by the game. */
function reference(
  nodes: readonly Vector3[],
  links: readonly (readonly [number, number])[],
  start: number,
  end: number,
  edgeCost?: (a: number, b: number) => number,
): Vector3[] {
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
      const from = nodes[current]!,
        to = nodes[next]!;
      const cost =
        costs[current]! +
        Math.hypot(from.x - to.x, from.y - to.y, from.z - to.z) +
        (edgeCost?.(current, next) ?? 0);
      if (cost < costs[next]!) {
        costs[next] = cost;
        previous[next] = current;
      }
    }
  }
  if (!Number.isFinite(costs[end])) return [];
  const result: Vector3[] = [];
  for (let cursor = end; cursor !== -1; cursor = previous[cursor]!) {
    result.unshift({ ...nodes[cursor]! });
    if (cursor === start) break;
  }
  return result;
}
it('preserves exact paths and tie-breaking across the factory graph and dynamic blocked edges', () => {
  const { nodes, links } = FACTORY_NAVIGATION;
  for (let i = 0; i < 48; i++) {
    const start = (i * 37 + 11) % nodes.length,
      end = (i * 71 + 5) % nodes.length;
    const edgeCost = (a: number, b: number) =>
      (a + b) % 11 === 0 ? Infinity : 0;
    for (const cost of [undefined, edgeCost])
      expect(searchRoute(nodes, links, start, end, cost)).toEqual(
        reference(nodes, links, start, end, cost),
      );
  }
}, 10000);
it('keeps cached geometry separate from returned points and live edge costs', () => {
  const nodes = [
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      { x: 1, y: 0, z: 1 },
    ],
    links: [number, number][] = [
      [0, 1],
      [1, 3],
      [0, 2],
      [2, 3],
    ];
  let blocked = false;
  const cost = (a: number, b: number) =>
    blocked && (a === 1 || b === 1) ? Infinity : 0;
  const first = searchRoute(nodes, links, 0, 3, cost);
  expect(first).toEqual([nodes[0], nodes[1], nodes[3]]);
  first[0]!.x = 99;
  blocked = true;
  expect(searchRoute(nodes, links, 0, 3, cost)).toEqual([
    nodes[0],
    nodes[2],
    nodes[3],
  ]);
  expect(nodes[0]!.x).toBe(0);
  expect(searchRoute(nodes, [], 0, 3)).toEqual([]);
  expect(searchRoute(nodes, links, 2, 2)).toEqual([nodes[2]]);
});
