import RAPIER from '@dimforge/rapier3d-compat';
import {
  FACTORY_SURFACES,
  FACTORY_SOLIDS,
  factoryVertices,
  factoryRotorHazard,
} from '@sh/shared';
import type { Vector3 } from '@sh/shared';
import type { HazardActor } from './arena-hazards';
import { FactoryRotor } from './factory-rotor';

/** Authored static greybox plus the authoritative rotating obstacle. */
export class FactoryArenaPhysics {
  private readonly rotor: FactoryRotor;
  get angle() {
    return this.rotor.angle;
  }
  constructor(world: RAPIER.World) {
    this.rotor = new FactoryRotor(world);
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
  dangerous(position: Vector3, padding = 1): boolean {
    return (
      position.y < 2 && factoryRotorHazard(position.x, position.z, padding)
    );
  }
  step(dt: number, actors: readonly HazardActor[]): void {
    this.rotor.step(dt, actors);
  }
  reset(): void {
    this.rotor.reset();
  }
}
