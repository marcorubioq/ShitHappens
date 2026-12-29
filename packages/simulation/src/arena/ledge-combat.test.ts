import { expect, it } from 'vitest';
import { DEFAULT_CHARACTER, NO_ABILITIES } from '@sh/shared';
import type { AbilityInput, PlayerInput } from '@sh/shared';
import { createLabWorld } from '../physics/lab-world';
import { CharacterSimulation } from '../characters/character-simulation';
import { CombatGeometry } from '../abilities/combat-geometry';
import { CombatSystem } from '../abilities/combat-system';
import { ArenaPhysics } from './arena-physics';

it.each(['pee', 'vomit', 'trap'] as const)(
  '%s can knock a hanging victim off the ledge and records the valid attacker',
  async (ability) => {
    const world = await createLabWorld(DEFAULT_CHARACTER, false);
    new ArenaPhysics(world);
    const a = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
      id: 'a',
      position: { x: ability === 'trap' ? 14.75 : 15, y: 0.7, z: 3 },
      heading: ability === 'trap' ? -Math.PI / 2 : Math.PI / 2,
    });
    const b = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
      id: 'b',
      position: { x: 16.38, y: -0.4, z: 3 },
    });
    const actors = [
      { id: 'a', character: a, respawning: false },
      { id: 'b', character: b, respawning: false },
    ];
    const hits: string[] = [];
    const combat = new CombatSystem(
      new CombatGeometry(world),
      {},
      (victim, attacker) => hits.push(`${attacker}>${victim}`),
    );
    let seq = 0;
    const step = (abilities: Partial<AbilityInput> = {}) => {
      const command: PlayerInput = {
        seq: seq++,
        moveX: 0,
        moveZ: 0,
        jumpPressed: false,
        aim: { x: ability === 'trap' ? -1 : 1, z: 0 },
        abilities: { ...NO_ABILITIES, ...abilities },
      };
      a.prepareStep(command, combat.control('a', command));
      b.prepareStep(undefined, combat.control('b'));
      combat.step(1 / 60, actors, new Map([['a', command]]));
      world.step();
      a.finishStep();
      b.finishStep();
    };
    try {
      for (let i = 0; i < 3; i++) step();
      expect(b.grabLedge({ x: 16.38, y: 0, z: 3 }, { x: -1, y: 0, z: 0 })).toBe(
        true,
      );
      for (let i = 0; i < 100; i++) step();
      expect(b.snapshot().grip).toBeDefined();
      step(
        ability === 'pee'
          ? { peeHeld: true }
          : ability === 'vomit'
            ? { vomitPressed: true }
            : { trapPressed: true },
      );
      for (let i = 0; i < 80; i++)
        step(ability === 'pee' ? { peeHeld: true } : {});
      expect(b.snapshot().grip).toBeUndefined();
      expect(hits).toContain('a>b');
      expect(world.impulseJoints.len()).toBe(8);
    } finally {
      a.dispose();
      b.dispose();
      world.free();
    }
  },
);

it('lands on the open base instead of an invisible former central platform', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER, false);
  new ArenaPhysics(world);
  const c = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    position: { x: 2.5, y: 5.2, z: 1 },
  });
  try {
    for (let i = 0; i < 180; i++) {
      c.prepareStep();
      world.step();
      c.finishStep();
    }
    expect(c.snapshot().body.position.y).toBeGreaterThan(0.6);
    expect(c.snapshot().body.position.y).toBeLessThan(0.8);
    expect(c.snapshot().state).not.toBe('fallen');
  } finally {
    c.dispose();
    world.free();
  }
});
