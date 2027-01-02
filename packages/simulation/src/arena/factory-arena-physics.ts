import RAPIER from '@dimforge/rapier3d-compat';
import { FACTORY_LAYOUT, factoryVertices } from '@sh/shared';
import type { FactoryLayout, Vector3 } from '@sh/shared';
import type { HazardActor } from './arena-hazards';
import { FactoryRotor } from './factory-rotor';
import { FactoryMachines } from './factory-machines';

/** Authored static greybox plus the authoritative rotating obstacle. */
export class FactoryArenaPhysics {
  private readonly rotor: FactoryRotor;
  private readonly machines: FactoryMachines;
  get angle() {
    return this.rotor.angle;
  }
  constructor(
    world: RAPIER.World,
    private readonly layout: FactoryLayout = FACTORY_LAYOUT,
  ) {
    this.rotor = new FactoryRotor(world, layout.rotor);
    this.machines = new FactoryMachines(world, layout);
    for (const part of [...layout.surfaces, ...layout.solids]) {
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
    const { rotor } = this.layout;
    if (position.y >= rotor.floor + 2) return false;
    // A bar with a gap is only dangerous where a blade is about to pass.
    if (rotor.inner > 0)
      return (
        position.y > rotor.floor &&
        this.rotor.sweeps(position.x, position.z, 0.35, padding)
      );
    return this.layout.rotorHazard(position.x, position.z, padding);
  }
  step(dt: number, actors: readonly HazardActor[]): void {
    this.rotor.step(dt, actors);
    this.machines.step(dt, this.angle, actors);
  }
  /** A lift going down past a lip must not make its rider grab it. */
  riding(position: Vector3, grounded: boolean): boolean {
    return (
      grounded &&
      this.layout.liftHeight(position.x, position.z, this.angle) !== null
    );
  }
  reset(): void {
    this.rotor.reset();
    this.machines.reset();
  }
}
