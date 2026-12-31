import { expect, it } from 'vitest';
import { DEFAULT_CHARACTER, FACTORY_ROTOR as R } from '@sh/shared';
import { createLabWorld } from '../physics/lab-world';
import { CharacterSimulation } from '../characters/character-simulation';
import { FactoryRotor } from './factory-rotor';
import { factoryCanTraverse, FACTORY_NAVIGATION } from './factory-navigation';

it('rotates physical blades, knocks down tangentially once, allows jumping and resets', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER);
  const rotor = new FactoryRotor(world);
  const character = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    position: { x: R.x + 1.5, y: 0.7, z: R.z },
  });
  const actor = { id: 'p', character, respawning: false };
  try {
    const bodies = world.bodies.len(),
      colliders = world.colliders.len();
    rotor.step(1 / 60, [{ ...actor, respawning: true }]);
    expect(character.snapshot().body.velocity.z).toBe(0);
    rotor.step(1 / 60, [actor]);
    const hit = character.snapshot();
    expect(hit.state).toBe('downed');
    expect(hit.body.velocity.z).toBeLessThan(-6);
    rotor.step(1 / 60, [actor]);
    expect(character.snapshot().body.velocity).toEqual(hit.body.velocity);
    for (let i = 0; i < 60; i++) rotor.step(1 / 60, []);
    rotor.step(0, [actor]);
    // Angle moved: no permanent lock or extra actors/bodies allocated.
    expect(rotor.angle).toBeGreaterThan(1);
    world.step();
    const blade = world.colliders
      .getAll()
      .find((collider) => collider.parent()?.isKinematic());
    expect(blade).toBeDefined();
    expect(blade!.parent()!.rotation().y).toBeCloseTo(
      Math.sin(rotor.angle / 2),
    );
    expect(world.bodies.len()).toBe(bodies);
    expect(world.colliders.len()).toBe(colliders);
    rotor.reset();
    character.reset({ x: R.x + 1.5, y: 2, z: R.z });
    rotor.step(1 / 60, [actor]);
    expect(character.snapshot().body.velocity.z).toBe(0);
    expect(rotor.angle).toBeCloseTo(R.speed / 60);
    rotor.reset();
    character.reset({ x: R.x + 1.5, y: 0.7, z: R.z });
    rotor.step(1 / 60, [actor]);
    expect(character.snapshot().state).toBe('downed');
  } finally {
    character.dispose();
    world.free();
  }
});

it('flags the swept zone for bots, rejects entering it and permits escaping', () => {
  expect(FACTORY_NAVIGATION.hazard(R.x + 1, 0, 0.4)).toBe(true);
  const outside = { x: R.x, y: 0.7, z: 3.5 };
  const inside = { x: R.x, y: 0.7, z: 1 };
  expect(factoryCanTraverse(outside, inside)).toBe(false);
  expect(factoryCanTraverse(inside, outside)).toBe(true);
});
