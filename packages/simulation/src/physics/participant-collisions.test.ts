import RAPIER from '@dimforge/rapier3d-compat';
import { expect, it } from 'vitest';
import { DEFAULT_CHARACTER } from '@sh/shared';
import { createLabWorld } from './lab-world';
import { CharacterSimulation } from '../characters/character-simulation';

it('collides between participants while excluding each character from its own limbs', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER);
  const a = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    id: 'a',
    groups: 0x0005000a,
    position: { x: -1.5, y: 0.7, z: 0 },
  });
  const b = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    id: 'b',
    groups: 0x00090006,
    position: { x: 1.5, y: 0.7, z: 0 },
  });
  const torsos: RAPIER.Collider[] = [];
  world.forEachCollider((collider) => {
    if ((collider.parent()?.mass() ?? 0) > 10) torsos.push(collider);
  });
  let contact = false;
  try {
    for (let tick = 0; tick < 180; tick++) {
      a.prepareStep({ seq: tick, moveX: 1, moveZ: 0, jumpPressed: false });
      b.prepareStep({ seq: tick, moveX: -1, moveZ: 0, jumpPressed: false });
      world.step();
      a.finishStep();
      b.finishStep();
      world.contactPair(torsos[0]!, torsos[1]!, (manifold) => {
        if (manifold.numContacts() > 0) contact = true;
      });
    }
    expect(contact).toBe(true);
    expect(a.snapshot().jointError).toBeLessThan(0.1);
    expect(b.snapshot().jointError).toBeLessThan(0.1);
    const group = torsos[0]!.collisionGroups();
    expect((group >>> 16) & (group & 0xffff)).toBe(0);
  } finally {
    a.dispose();
    b.dispose();
    world.free();
  }
});
