import RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsConfig } from '@sh/shared';

let initialization: Promise<void> | undefined;
export async function createLabWorld(
  config: Pick<
    PhysicsConfig,
    'gravity' | 'fixedDelta' | 'groundHalfExtent' | 'friction'
  >,
  floor = true,
): Promise<RAPIER.World> {
  initialization ??= RAPIER.init();
  await initialization;
  const world = new RAPIER.World({ x: 0, y: config.gravity, z: 0 });
  world.timestep = config.fixedDelta;
  if (floor)
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(
        config.groundHalfExtent,
        0.25,
        config.groundHalfExtent,
      )
        .setTranslation(0, -0.25, 0)
        .setFriction(config.friction)
        .setCollisionGroups(0x00020001),
    );
  return world;
}
