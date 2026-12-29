import { expect, it } from 'vitest';
import {
  ARENA_BAR,
  ARENA_LAUNCHERS,
  DEFAULT_CHARACTER,
  arenaHazardAt,
} from '@sh/shared';
import { ArenaHazards } from './arena-hazards';
import { createLabWorld } from '../physics/lab-world';
import { CharacterSimulation } from '../characters/character-simulation';

it('each launch plate applies a bounded directional impulse without teleporting or stacking each tick', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER);
  try {
    for (const pad of ARENA_LAUNCHERS) {
      const c = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
        position: { x: pad.x, y: 0.75, z: pad.z },
      });
      const hazards = new ArenaHazards(),
        actor = { id: pad.id, character: c, respawning: false };
      const position = structuredClone(c.snapshot().body.position);
      hazards.step(1 / 60, 0, [actor]);
      const v = structuredClone(c.snapshot().body.velocity);
      expect(c.snapshot().body.position).toEqual(position);
      expect(Math.sign(v.x)).toBe(Math.sign(pad.dx));
      expect(Math.sign(v.z)).toBe(Math.sign(pad.dz));
      expect(Math.hypot(v.x, v.z)).toBeGreaterThan(7);
      expect(Math.hypot(v.x, v.z)).toBeLessThan(10);
      expect(v.y).toBeGreaterThan(4);
      for (let i = 0; i < 20; i++) hazards.step(1 / 60, 0, [actor]);
      expect(c.snapshot().body.velocity).toEqual(v);
      expect(arenaHazardAt(pad.x, pad.z)).toBe(true);
      c.dispose();
    }
  } finally {
    world.free();
  }
});

it('the sweeper knocks down in its true rotation direction and ignores respawning or airborne actors', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER);
  const c = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    position: { x: ARENA_BAR.x + 1.5, y: 0.7, z: ARENA_BAR.z },
  });
  const hazards = new ArenaHazards(),
    actor = { id: 'p', character: c, respawning: false };
  try {
    const original = structuredClone(c.snapshot().body.position);
    hazards.step(1 / 60, 0, [{ ...actor, respawning: true }]);
    expect(c.snapshot().body.velocity.z).toBe(0);
    hazards.step(1 / 60, 0, [actor]);
    expect(c.snapshot().body.velocity.z).toBeLessThan(-6);
    expect(c.snapshot().state).toBe('downed');
    expect(c.snapshot().body.position).toEqual(original);
    const v = structuredClone(c.snapshot().body.velocity);
    hazards.step(1 / 60, 0, [actor]);
    expect(c.snapshot().body.velocity).toEqual(v);
    c.reset({ x: ARENA_BAR.x + 1.5, y: 3, z: ARENA_BAR.z });
    hazards.reset();
    hazards.step(1 / 60, 0, [actor]);
    expect(c.snapshot().body.velocity.z).toBe(0);
  } finally {
    c.dispose();
    world.free();
  }
});
