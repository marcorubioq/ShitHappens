import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_PHYSICS, validatePhysics } from '@sh/shared';
import type { PhysicsConfig, SimulationSnapshot } from '@sh/shared';
import { createLabWorld } from './lab-world';

export class GameSimulation {
  private tick = 0;
  private disposed = false;
  private constructor(
    private readonly world: RAPIER.World,
    private readonly body: RAPIER.RigidBody,
    readonly config: Readonly<PhysicsConfig>,
  ) {}

  static async create(
    overrides: Partial<PhysicsConfig> = {},
  ): Promise<GameSimulation> {
    const config = Object.freeze({ ...DEFAULT_PHYSICS, ...overrides });
    validatePhysics(config);
    const world = await createLabWorld(config);
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(0, config.spawnHeight, 0)
        .setCcdEnabled(true),
    );
    body.setSoftCcdPrediction(config.ccdPrediction);
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(
        config.bodyHalfExtent,
        config.bodyHalfExtent,
        config.bodyHalfExtent,
      )
        .setMass(config.mass)
        .setRestitution(config.restitution)
        .setFriction(config.friction),
      body,
    );
    return new GameSimulation(world, body, config);
  }
  step(): void {
    this.assertAlive();
    this.world.step();
    this.tick++;
  }
  snapshot(): SimulationSnapshot {
    this.assertAlive();
    return {
      tick: this.tick,
      body: {
        id: 'h0-body',
        position: { ...this.body.translation() },
        rotation: { ...this.body.rotation() },
        velocity: { ...this.body.linvel() },
      },
    };
  }
  /** Explicit debug respawn; locomotion must never use this. */
  reset(): void {
    this.assertAlive();
    this.body.setTranslation({ x: 0, y: this.config.spawnHeight, z: 0 }, true);
    this.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.body.resetForces(true);
    this.body.resetTorques(true);
    this.tick = 0;
  }
  dispose(): void {
    if (!this.disposed) {
      this.world.free();
      this.disposed = true;
    }
  }
  private assertAlive(): void {
    if (this.disposed) throw new Error('Simulation disposed');
  }
}
