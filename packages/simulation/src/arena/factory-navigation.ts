import { FACTORY_CONFIG, FACTORY_EXTENT, FACTORY_LAYOUT } from '@sh/shared';
import { factoryContains, factoryTop } from '@sh/shared';
import type { FactoryLayout, Vector3 } from '@sh/shared';
import { arenaSteer, arenaRoute } from './arena-navigation';
import { LOOT_BOT_TUNING } from '../bots/loot-goal';

const step = FACTORY_CONFIG.height * FACTORY_CONFIG.navigationStepH;
type Navigation = ReturnType<typeof buildNavigation>;
function buildNavigation(layout: FactoryLayout) {
  const rotorFloor = layout.rotor.floor;
  const nodes: Vector3[] = [];
  const cells = new Map<string, number[]>();
  for (let row = -12; row <= 12; row++)
    for (let col = -15; col <= 15; col++) {
      const x = col * step,
        z = row * step;
      for (const surface of layout.surfaces) {
        const y = factoryTop(surface, x, z);
        if (!factoryContains(surface, x, z) || !layout.navigable(x, z, y))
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
            (!layout.rotorHazard(a.x, a.z, 0.5) &&
              Math.abs(a.y - rotorFloor) < 0.5 &&
              layout.rotorHazard(
                a.x + (b.x - a.x) * t,
                a.z + (b.z - a.z) * t,
                0.5,
              )) ||
            !layout.navigable(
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
  function canTraverse(from: Vector3, to: Vector3): boolean {
    const count = Math.max(
      1,
      Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.2),
    );
    for (let i = 0; i <= count; i++) {
      const t = i / count,
        x = from.x + (to.x - from.x) * t,
        z = from.z + (to.z - from.z) * t;
      const expected = from.y - 0.7 + (to.y - from.y) * t;
      if (!layout.navigable(x, z, expected, 0.35)) return false;
      // Allow escape from the swept zone, but avoid entering it on ordinary routes.
      if (
        Math.abs(expected - rotorFloor) < 0.5 &&
        !layout.rotorHazard(from.x, from.z, 0.5) &&
        layout.rotorHazard(x, z, 0.5)
      )
        return false;
    }
    return true;
  }
  return {
    canTraverse,
    canStand: (at: Vector3) => layout.navigable(at.x, at.z, at.y - 0.7, 0.35),
    nodes,
    links,
    height: (x: number, z: number) => layout.height(x, z),
    hazard: (x: number, z: number, padding: number) => {
      const y = layout.height(x, z);
      return (
        y === null ||
        !layout.navigable(x, z, y, padding) ||
        (Math.abs(y - rotorFloor) < 0.5 && layout.rotorHazard(x, z, padding))
      );
    },
  };
}
const built = new Map<string, Navigation>();
/** Each map's graph is built once, the first time a match uses it. */
export function factoryNavigation(layout: FactoryLayout = FACTORY_LAYOUT) {
  let navigation = built.get(layout.id);
  if (!navigation) built.set(layout.id, (navigation = buildNavigation(layout)));
  return navigation;
}
export const FACTORY_NAVIGATION = factoryNavigation();
export const factoryCanTraverse = FACTORY_NAVIGATION.canTraverse;
export function factorySteer(from: Vector3, to: Vector3): Vector3 | null {
  // The same route solver and bot rules are used for both maps.
  return arenaSteer(from, to, FACTORY_NAVIGATION);
}
export { FACTORY_EXTENT };

/** Per-bot memory: temporarily avoid an edge after genuine lack of progress. */
export class FactoryNavigator {
  private readonly navigation: Navigation;
  constructor(layout: FactoryLayout = FACTORY_LAYOUT) {
    this.navigation = factoryNavigation(layout);
  }
  private anchor: Vector3 | null = null;
  private anchorTick = 0;
  private lastTick = -1;
  private readonly avoided = new Map<string, number>();
  private reroutes = 0;
  private key(a: number, b: number) {
    return a < b ? `${a}:${b}` : `${b}:${a}`;
  }
  steer(from: Vector3, to: Vector3, tick: number, dt: number): Vector3 | null {
    for (const [key, until] of this.avoided)
      if (tick >= until) this.avoided.delete(key);
    const map = {
      ...this.navigation,
      forceRoute: this.avoided.size > 0,
      edgeCost: (a: number, b: number) =>
        this.avoided.size && this.avoided.has(this.key(a, b)) ? Infinity : 0,
    };
    if (!this.anchor || (tick - this.lastTick) * dt > 0.5) {
      this.anchor = { ...from };
      this.anchorTick = tick;
    }
    this.lastTick = tick;
    const elapsed = (tick - this.anchorTick) * dt;
    if (elapsed >= LOOT_BOT_TUNING.stuckSeconds) {
      const progress = Math.hypot(
        from.x - this.anchor.x,
        from.z - this.anchor.z,
      );
      if (
        progress < LOOT_BOT_TUNING.minimumProgress &&
        Math.hypot(to.x - from.x, to.z - from.z) > 1.3
      ) {
        const route = arenaRoute(from, to, map);
        if (route.length > 1) {
          const a = this.navigation.nodes.findIndex(
            (n) =>
              n.x === route[0]!.x && n.y === route[0]!.y && n.z === route[0]!.z,
          );
          const b = this.navigation.nodes.findIndex(
            (n) =>
              n.x === route[1]!.x && n.y === route[1]!.y && n.z === route[1]!.z,
          );
          this.avoided.set(
            this.key(a, b),
            tick + Math.round(LOOT_BOT_TUNING.avoidSeconds / dt),
          );
          map.forceRoute = true;
          this.reroutes++;
        }
      }
      this.anchor = { ...from };
      this.anchorTick = tick;
    }
    return arenaSteer(from, to, map);
  }
  get changes() {
    return this.reroutes;
  }
  reset() {
    this.anchor = null;
    this.anchorTick = 0;
    this.lastTick = -1;
    this.avoided.clear();
    this.reroutes = 0;
  }
}
