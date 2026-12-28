import RAPIER from '@dimforge/rapier3d-compat';
import type { Vector3 } from '@sh/shared';

export class CombatGeometry {
  constructor(private readonly world: RAPIER.World) {}
  distance(origin: Vector3, direction: Vector3, range: number): number {
    const hit = this.world.castRay(
      new RAPIER.Ray(origin, direction),
      range,
      true,
      RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC,
    );
    return hit?.timeOfImpact ?? range;
  }
  visible(from: Vector3, to: Vector3): boolean {
    const length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    if (length < 0.001) return true;
    return (
      this.distance(
        from,
        {
          x: (to.x - from.x) / length,
          y: (to.y - from.y) / length,
          z: (to.z - from.z) / length,
        },
        length,
      ) >=
      length - 0.03
    );
  }
  ground(position: Vector3): Vector3 | null {
    const origin = { ...position, y: position.y + 0.3 };
    const hit = this.world.castRayAndGetNormal(
      new RAPIER.Ray(origin, { x: 0, y: -1, z: 0 }),
      3,
      true,
      RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC,
    );
    return hit && hit.normal.y > 0.65
      ? { ...position, y: origin.y - hit.timeOfImpact + 0.04 }
      : null;
  }
}
