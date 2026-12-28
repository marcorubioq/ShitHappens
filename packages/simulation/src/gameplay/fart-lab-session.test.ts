import { expect, it } from 'vitest';
import { FART_DEFAULTS } from '@sh/shared';
import { FartLabSession } from './fart-lab-session';
import RAPIER from '@dimforge/rapier3d-compat';
import { DEFAULT_CHARACTER } from '@sh/shared';
import { CharacterSimulation } from '../characters/character-simulation';
import { createLabWorld } from '../physics/lab-world';
import { FartAbility } from '../abilities/fart-ability';

it('uses real Rapier impulses with four characters and bounded props, survives repeated bursts and resets', async () => {
  const session = await FartLabSession.create();
  try {
    for (let i = 0; i < 90; i++) session.step();
    const before = session.snapshot();
    expect(before.bodies).toBe(30);
    expect(session.request()).toBe(true);
    for (let i = 0; i < 12; i++) session.step();
    const after = session.snapshot();
    expect(after.events).toHaveLength(1);
    expect(after.characters[0]!.character.body.velocity.z).toBeGreaterThan(3);
    expect(
      after.characters[0]!.character.body.position.z -
        before.characters[0]!.character.body.position.z,
    ).toBeLessThan(0.7);
    expect(
      after.props.some(
        (p, i) =>
          Math.hypot(
            p.position.x - before.props[i]!.position.x,
            p.position.z - before.props[i]!.position.z,
          ) > 0.01,
      ),
    ).toBe(true);
    session.configure({
      ...FART_DEFAULTS,
      propulsion: 1100,
      knockback: 800,
      duration: 1,
    });
    for (let i = 0; i < 1800; i++) {
      if (i % 180 === 0)
        for (let actor = 0; actor < 4; actor++) session.request(actor);
      session.step();
    }
    const end = session.snapshot();
    expect(end.bodies).toBe(30);
    expect(
      end.characters.every((p) =>
        Object.values(p.character.body.position).every(Number.isFinite),
      ),
    ).toBe(true);
    expect(
      end.characters.every(
        (p) => Math.hypot(...Object.values(p.character.body.velocity)) < 60,
      ),
    ).toBe(true);
    session.reset();
    const reset = session.snapshot();
    expect(reset.tick).toBe(0);
    expect(reset.events).toHaveLength(0);
    expect(
      reset.characters.every((p) => p.phase.age === -1 && p.generation > 0),
    ).toBe(true);
    expect(() =>
      session.configure({ ...FART_DEFAULTS, propulsion: Infinity }),
    ).toThrow();
  } finally {
    session.dispose();
    session.dispose();
  }
});

it('keeps the maximum impulse behind a thin fixed wall with CCD', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER);
  const character = CharacterSimulation.attach(world, DEFAULT_CHARACTER);
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(3, 2, 0.05)
      .setTranslation(0, 2, 2)
      .setCollisionGroups(0x00020001),
  );
  const actor = {
    snapshot: () => character.snapshot(),
    impulse: (v: { x: number; y: number; z: number }) =>
      character.applyImpact(v, { x: 0, y: 0, z: 0 }, false),
  };
  const ability = new FartAbility(1);
  const config = { ...FART_DEFAULTS, propulsion: 1100 };
  try {
    for (let i = 0; i < 90; i++) {
      character.prepareStep();
      world.step();
      character.finishStep();
    }
    expect(ability.request(0, actor, config)).toBe(true);
    let farthest = 0;
    for (let i = 0; i < 120; i++) {
      character.prepareStep();
      ability.step(1 / 60, [actor], [], config, () => true);
      world.step();
      character.finishStep();
      farthest = Math.max(farthest, character.snapshot().body.position.z);
    }
    expect(farthest).toBeGreaterThan(1);
    expect(farthest).toBeLessThan(1.8);
  } finally {
    character.dispose();
    world.free();
  }
});
