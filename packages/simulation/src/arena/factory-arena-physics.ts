import RAPIER from '@dimforge/rapier3d-compat';
import { FACTORY_SURFACES, FACTORY_SOLIDS, factoryVertices } from '@sh/shared';

/** Static greybox only. No hidden base, kinematic hazards or gameplay objectives. */
export class FactoryArenaPhysics {
  readonly angle = 0;
  constructor(world: RAPIER.World) {
    for (const part of [...FACTORY_SURFACES, ...FACTORY_SOLIDS]) {
      const collider = RAPIER.ColliderDesc.convexHull(factoryVertices(part));
      if (!collider) throw new Error(`Invalid factory primitive: ${part.id}`);
      world.createCollider(
        collider.setFriction(0.15).setCollisionGroups(0x00020001),
      );
    }
  }
  traction(): number {
    return 1;
  }
  dangerous(): boolean {
    return false;
  }
  step(): void {
    /* Static during L1. */
  }
  reset(): void {
    /* Static during L1. */
  }
}
