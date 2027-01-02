import RAPIER from '@dimforge/rapier3d-compat';
import { expect, it } from 'vitest';
import { DEFAULT_CHARACTER, NO_ABILITIES } from '@sh/shared';
import type { AbilityInput, PlayerInput } from '@sh/shared';
import { createLabWorld } from '../physics/lab-world';
import { CharacterSimulation } from '../characters/character-simulation';
import { participantGroups } from '../gameplay/stress-layout';
import { CombatGeometry } from './combat-geometry';
import { CombatSystem } from './combat-system';

interface Command {
  grab?: boolean;
  x?: number;
  z?: number;
  aim?: { x: number; z: number };
  abilities?: Partial<AbilityInput>;
}
async function fixture({ wall = false, handsFree = true, gap = 1.1 } = {}) {
  const config = { ...DEFAULT_CHARACTER, groundHalfExtent: 30 };
  const world = await createLabWorld(config);
  if (wall)
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(2, 2, 0.05)
        .setTranslation(0, 2, gap / 2)
        .setCollisionGroups(0x00020001),
    );
  const actors = [0, gap, -4].map((z, i) => ({
    id: 'abc'[i]!,
    character: CharacterSimulation.attach(world, config, {
      id: 'abc'[i]!,
      position: { x: 0, y: 0.7, z },
      groups: participantGroups(i, 3),
    }),
    respawning: false,
  }));
  const hits: string[] = [];
  const combat = new CombatSystem(
    new CombatGeometry(world),
    {},
    (victim, attacker) => hits.push(`${attacker}>${victim}`),
    () => handsFree,
  );
  let seq = 0;
  const step = (a: Command = {}, b: Command = {}, c: Command = {}) => {
    const commands = new Map<string, PlayerInput>();
    [a, b, c].forEach((command, i) => {
      const input: PlayerInput = {
        seq,
        moveX: command.x ?? 0,
        moveZ: command.z ?? 0,
        jumpPressed: false,
        grabPressed: command.grab ?? false,
        ...(command.aim ? { aim: command.aim } : {}),
        abilities: { ...NO_ABILITIES, ...command.abilities },
      };
      const actor = actors[i]!;
      commands.set(actor.id, input);
      actor.character.prepareStep(input, combat.control(actor.id, input));
    });
    seq++;
    combat.step(1 / 60, actors, commands);
    world.step();
    for (const actor of actors) actor.character.finishStep();
  };
  for (let i = 0; i < 30; i++) step();
  return {
    actors,
    combat,
    hits,
    step,
    state: (id: string) => combat.snapshot().actors[id]!,
    body: (i: number) => actors[i]!.character.snapshot(),
    dispose() {
      for (const actor of actors) actor.character.dispose();
      world.free();
    },
  };
}

it('holds an enemy for two seconds and kicks it from behind where the holder looks', async () => {
  const f = await fixture();
  try {
    f.step({ grab: true });
    expect(f.state('a').grab?.targetId).toBe('b');
    expect(f.state('b').grabbedBy).toBe('a');
    const aim = { x: 1, z: 0 };
    // The victim cannot walk away or attack, and turns with the holder.
    for (let i = 0; i < 110; i++)
      f.step({ aim }, { z: 1, abilities: { dashPressed: true } });
    expect(f.state('a').grab).toBeDefined();
    expect(f.combat.snapshot().uses.b).toBeUndefined();
    const held = f.body(1).body.position,
      holder = f.body(0);
    expect(held.x - holder.body.position.x).toBeGreaterThan(0.6);
    expect(Math.abs(held.z - holder.body.position.z)).toBeLessThan(0.4);
    expect(held.y - holder.body.position.y).toBeGreaterThan(0.1);
    expect(holder.state).toBe('grounded');
    // Same way as the holder: the kick lands on its back.
    expect(Math.cos(f.body(1).facing - holder.facing)).toBeGreaterThan(0.95);
    const q = f.body(1).body.rotation;
    expect(2 * (q.x * q.z + q.y * q.w)).toBeGreaterThan(0.8);
    for (let i = 0; i < 15; i++) f.step({ aim });
    expect(f.state('a').grab).toBeUndefined();
    expect(f.state('b').grabbedBy).toBeUndefined();
    expect(f.state('a').grabCooldown).toBeGreaterThan(3.5);
    for (let i = 0; i < 60; i++) f.step({ aim });
    const thrown = f.body(1).body.position;
    expect(thrown.x - held.x).toBeGreaterThan(3);
    expect(Math.abs(thrown.z - held.z)).toBeLessThan(1);
    expect(f.hits).toEqual(['a>b', 'a>b']);
  } finally {
    f.dispose();
  }
});

it('kicks at once when the holder presses the button again', async () => {
  const f = await fixture();
  try {
    f.step({ grab: true });
    for (let i = 0; i < 20; i++) f.step();
    expect(f.state('a').grab).toBeDefined();
    const before = f.body(1).body.position.z;
    f.step({ grab: true });
    expect(f.state('a').grab).toBeUndefined();
    expect(f.state('b').grabbedBy).toBeUndefined();
    expect(f.state('a').grabMiss).toBeUndefined();
    expect(f.combat.snapshot().events.map((e) => e.kind)).toContain('kick');
    for (let i = 0; i < 60; i++) f.step();
    expect(f.body(1).body.position.z - before).toBeGreaterThan(3);
  } finally {
    f.dispose();
  }
});

it('carries the enemy while walking and cannot use other abilities', async () => {
  const f = await fixture();
  try {
    f.step({ grab: true });
    for (let i = 0; i < 100; i++)
      f.step({ x: 1, abilities: { dashPressed: true, peeHeld: true } });
    expect(f.combat.snapshot().uses.a).toBeUndefined();
    const own = f.body(0).body.position,
      held = f.body(1).body.position;
    expect(own.x).toBeGreaterThan(2);
    expect(Math.hypot(held.x - own.x, held.z - own.z)).toBeLessThan(1.4);
  } finally {
    f.dispose();
  }
});

it('drops the enemy without a throw when the holder is knocked or leaves', async () => {
  const f = await fixture();
  try {
    f.step({ grab: true });
    for (let i = 0; i < 20; i++) f.step();
    f.actors[0]!.character.applyImpact();
    f.step();
    expect(f.state('a').grab).toBeUndefined();
    expect(f.state('b').grabbedBy).toBeUndefined();
    expect(f.combat.snapshot().events.map((e) => e.kind)).not.toContain('kick');
    expect(f.state('a').grabCooldown).toBeGreaterThan(3.5);
  } finally {
    f.dispose();
  }
  for (const gone of ['a', 'b']) {
    const g = await fixture();
    try {
      g.step({ grab: true });
      g.combat.clearActor(gone);
      g.step();
      expect(g.state('a').grab).toBeUndefined();
      expect(g.state('b').grabbedBy).toBeUndefined();
    } finally {
      g.dispose();
    }
  }
});

it('needs a reachable enemy in front, no wall between and free hands', async () => {
  for (const options of [{ gap: 2.5 }, { wall: true }, { handsFree: false }]) {
    const f = await fixture(options);
    try {
      f.step({ grab: true });
      expect(f.state('a').grab).toBeUndefined();
      // Busy hands never try; a real attempt always spends the recharge.
      const tried = options.handsFree !== false;
      expect(!!f.state('a').grabMiss).toBe(tried);
      expect(f.state('a').grabCooldown! > 0).toBe(tried);
    } finally {
      f.dispose();
    }
  }
  const f = await fixture();
  try {
    for (let i = 0; i < 30; i++) f.step({}, { z: 1 });
    // b now has its back to a.
    f.step({}, { grab: true });
    expect(f.state('b').grab).toBeUndefined();
  } finally {
    f.dispose();
  }
});

it('lets one player grab a holder, which frees the first victim', async () => {
  const f = await fixture();
  try {
    f.step({ grab: true });
    for (let i = 0; i < 20; i++) f.step();
    f.step({}, { grab: true });
    expect(f.state('b').grab).toBeUndefined();
    for (let i = 0; i < 90 && !f.state('c').grab; i++)
      f.step(
        {},
        {},
        {
          z: 1,
          grab: f.body(0).body.position.z - f.body(2).body.position.z < 1.5,
        },
      );
    expect(f.state('c').grab?.targetId).toBe('a');
    f.step();
    expect(f.state('a').grab).toBeUndefined();
    expect(f.state('b').grabbedBy).toBeUndefined();
  } finally {
    f.dispose();
  }
});

it('leaves whoever misses exposed: rooted, without attacks, for 0.8 seconds', async () => {
  const f = await fixture({ gap: 4 });
  try {
    f.step({ grab: true });
    expect(f.combat.snapshot().events.at(-1)?.kind).toBe('grab-miss');
    const start = f.body(0).body.position;
    const act = { x: 1, grab: true, abilities: { dashPressed: true } };
    for (let i = 0; i < 45; i++) f.step(act);
    const end = f.body(0).body.position;
    expect(Math.hypot(end.x - start.x, end.z - start.z)).toBeLessThan(0.1);
    expect(f.combat.snapshot().uses.a).toBeUndefined();
    for (let i = 0; i < 6; i++) f.step(act);
    expect(f.state('a').grabMiss).toBeUndefined();
    expect(f.combat.snapshot().uses.a!.dash).toBe(1);
    expect(f.state('a').grabCooldown).toBeGreaterThan(2.5);
  } finally {
    f.dispose();
  }
});

it('breaks free with quick presses only', async () => {
  for (const [every, free] of [
    [9, true],
    [14, false],
  ] as const) {
    const f = await fixture();
    try {
      f.step({ grab: true });
      let escaped = -1;
      for (let i = 1; i < 118; i++) {
        f.step({}, { grab: i % every === 0 });
        if (!f.state('a').grab && escaped < 0) escaped = i;
      }
      expect(escaped > 0).toBe(free);
      if (free) {
        expect(escaped).toBeGreaterThan(60);
        // The leftover presses do not turn into a grab or a miss.
        expect(f.state('b').grabMiss).toBeUndefined();
        expect(f.state('a').grabCooldown).toBeGreaterThan(2);
        expect(f.body(1).state).not.toBe('downed');
      }
    } finally {
      f.dispose();
    }
  }
});
