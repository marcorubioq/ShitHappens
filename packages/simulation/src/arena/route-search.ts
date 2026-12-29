import type { Vector3 } from '@sh/shared';
interface Edge {
  next: number;
  distance: number;
}
interface Entry {
  node: number;
  cost: number;
}
const cache = new WeakMap<
  readonly Vector3[],
  WeakMap<readonly (readonly [number, number])[], readonly Edge[][]>
>();
function adjacency(
  nodes: readonly Vector3[],
  links: readonly (readonly [number, number])[],
): readonly Edge[][] {
  let graphs = cache.get(nodes);
  if (!graphs) {
    graphs = new WeakMap();
    cache.set(nodes, graphs);
  }
  let graph = graphs.get(links);
  if (graph) return graph;
  graph = nodes.map(() => []);
  for (const [a, b] of links) {
    const from = nodes[a]!,
      to = nodes[b]!;
    const distance = Math.hypot(from.x - to.x, from.y - to.y, from.z - to.z);
    graph[a]!.push({ next: b, distance });
    graph[b]!.push({ next: a, distance });
  }
  graphs.set(links, graph);
  return graph;
}
/** Priority ties preserve the original lowest-node-index rule. */
class Frontier {
  private readonly entries: Entry[] = [];
  private before(a: Entry, b: Entry) {
    return a.cost < b.cost || (a.cost === b.cost && a.node < b.node);
  }
  push(entry: Entry) {
    let index = this.entries.length;
    this.entries.push(entry);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (!this.before(entry, this.entries[parent]!)) break;
      this.entries[index] = this.entries[parent]!;
      index = parent;
    }
    this.entries[index] = entry;
  }
  pop(): Entry | undefined {
    const first = this.entries[0],
      last = this.entries.pop();
    if (!first || !last || !this.entries.length) return first;
    let index = 0;
    while (index * 2 + 1 < this.entries.length) {
      let child = index * 2 + 1;
      const right = child + 1;
      if (
        right < this.entries.length &&
        this.before(this.entries[right]!, this.entries[child]!)
      )
        child = right;
      if (!this.before(this.entries[child]!, last)) break;
      this.entries[index] = this.entries[child]!;
      index = child;
    }
    this.entries[index] = last;
    return first;
  }
}
/** Immutable authored geometry is cached; dynamic avoided-edge costs are read on every search. */
export function searchRoute(
  nodes: readonly Vector3[],
  links: readonly (readonly [number, number])[],
  start: number,
  end: number,
  edgeCost?: (a: number, b: number) => number,
): Vector3[] {
  const graph = adjacency(nodes, links),
    costs = nodes.map(() => Infinity),
    previous = nodes.map(() => -1),
    closed = new Uint8Array(nodes.length),
    frontier = new Frontier();
  costs[start] = 0;
  frontier.push({ node: start, cost: 0 });
  for (let entry = frontier.pop(); entry; entry = frontier.pop()) {
    const current = entry.node;
    if (closed[current] || entry.cost !== costs[current]) continue;
    closed[current] = 1;
    if (current === end) break;
    for (const edge of graph[current]!) {
      if (closed[edge.next]) continue;
      const cost =
        entry.cost + edge.distance + (edgeCost?.(current, edge.next) ?? 0);
      if (cost < costs[edge.next]!) {
        costs[edge.next] = cost;
        previous[edge.next] = current;
        frontier.push({ node: edge.next, cost });
      }
    }
  }
  if (!Number.isFinite(costs[end])) return [];
  const result: Vector3[] = [];
  for (let cursor = end; cursor !== -1; cursor = previous[cursor]!) {
    result.push({ ...nodes[cursor]! });
    if (cursor === start) break;
  }
  return result.reverse();
}
