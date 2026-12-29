import {
  FACTORY_CONFIG,
  FACTORY_EXTENT,
  FACTORY_SURFACES,
  factoryContains,
  factoryTop,
  factoryHeight,
  factoryWalkable,
} from '@sh/shared';
import type { Vector3 } from '@sh/shared';
import { arenaSteer } from './arena-navigation';

const step = FACTORY_CONFIG.height * FACTORY_CONFIG.navigationStepH;
const nodes: Vector3[] = [];
const cells = new Map<string, number[]>();
for (let row = -12; row <= 12; row++)
  for (let col = -15; col <= 15; col++) {
    const x = col * step,
      z = row * step;
    for (const surface of FACTORY_SURFACES) {
      const y = factoryTop(surface, x, z);
      if (!factoryContains(surface, x, z) || !factoryWalkable(x, z, y))
        continue;
      const key = `${col}:${row}`;
      const indices = cells.get(key) ?? [];
      if (indices.some((i) => Math.abs(nodes[i]!.y - y) < 0.1)) continue;
      indices.push(nodes.length);
      cells.set(key, indices);
      nodes.push({ x, y, z });
    }
  }
const links: [number, number][] = [];
nodes.forEach((a, i) => {
  const col = Math.round(a.x / step),
    row = Math.round(a.z / step);
  for (const [dx, dz] of [
    [1, 0],
    [0, 1],
    [1, 1],
    [-1, 1],
  ])
    for (const j of cells.get(`${col + dx!}:${row + dz!}`) ?? []) {
      const b = nodes[j]!;
      if (Math.abs(a.y - b.y) > step * 0.65) continue;
      let safe = true;
      for (let n = 0; n <= 8; n++) {
        const t = n / 8;
        if (
          !factoryWalkable(
            a.x + (b.x - a.x) * t,
            a.z + (b.z - a.z) * t,
            a.y + (b.y - a.y) * t,
          )
        ) {
          safe = false;
          break;
        }
      }
      if (safe) links.push([i, j]);
    }
});
export const FACTORY_NAVIGATION = {
  nodes,
  links,
  height: (x: number, z: number) => factoryHeight(x, z),
  hazard: (x: number, z: number, padding: number) => {
    const y = factoryHeight(x, z);
    return y === null || !factoryWalkable(x, z, y, padding);
  },
};
export function factorySteer(from: Vector3, to: Vector3): Vector3 | null {
  // The same route solver and bot rules are used for both maps.
  return arenaSteer(from, to, FACTORY_NAVIGATION);
}
export { FACTORY_EXTENT };
