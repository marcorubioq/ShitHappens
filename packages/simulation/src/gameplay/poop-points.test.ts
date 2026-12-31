import { expect, it } from 'vitest';
import { NO_ABILITIES } from '@sh/shared';
import type { PlayerInput, TrapSnapshot, Vector3 } from '@sh/shared';
import { LocalGameSession } from './local-game-session';

interface Internals {
  participants: {
    character: {
      reset(position: Vector3): void;
      applyImpact(impulse: Vector3, torque: Vector3, knockdown: boolean): void;
    };
  }[];
  combat: { traps: TrapSnapshot[] };
}
const zero = { x: 0, y: 0, z: 0 };

async function duel(arena: 'flat' | 'loot') {
  const session = await LocalGameSession.create({
    arena,
    bots: 0,
    humans: 2,
    match: { rounds: 1, roundSeconds: 60 },
  });
  const { participants, combat } = session as unknown as Internals;
  let seq = 0;
  return {
    session,
    combat,
    bodies: participants.map((p) => p.character),
    step(input: Partial<PlayerInput> = {}) {
      session.step({
        seq: seq++,
        moveX: 0,
        moveZ: 0,
        jumpPressed: false,
        ...input,
      });
    },
    kos: () => session.snapshot().participants.map((p) => p.kos),
  };
}

it.each(['flat', 'loot'] as const)(
  'a poop on a rival head scores one point at once in %s',
  async (arena) => {
    const f = await duel(arena);
    try {
      for (let i = 0; i < 90; i++) f.step();
      const head =
        f.session.snapshot().participants[1]!.character.body.position;
      f.bodies[0]!.reset({ x: head.x + 0.4, y: head.y + 1.5, z: head.z });
      for (let i = 0; i < 60; i++)
        f.step({ abilities: { ...NO_ABILITIES, headPoopArmed: true } });
      expect(f.kos()).toEqual([1, 0]);
      const first = f.session.snapshot().match!.standings[0]!;
      expect(first.id).toBe('player-0');
      if (arena === 'loot') expect(first.lootPoints).toBe(1);
    } finally {
      f.session.dispose();
    }
  },
);

it('a trap stops a runner beside it, a rival can still push them, and a later fall pays the owner', async () => {
  const f = await duel('flat');
  try {
    for (let i = 0; i < 90; i++) f.step();
    f.bodies[1]!.reset({ x: -6, y: 0.7, z: -6 });
    f.bodies[0]!.reset({ x: 0, y: 0.7, z: 0 });
    f.combat.traps.push({
      id: 999,
      ownerId: 'player-1',
      position: { x: 4, y: 0, z: 0 },
      remaining: 15,
      age: 1,
    });
    const me = () => f.session.snapshot().participants[0]!.character;
    const held = () =>
      f.session.snapshot().combat.actors['player-0']?.trappedRemaining ?? 0;
    for (let i = 0; i < 120 && !held(); i++) f.step({ moveX: 1 });
    expect(held()).toBeCloseTo(2);
    expect(me().body.velocity.x).toBeGreaterThan(5);
    for (let i = 0; i < 60; i++) {
      f.step({ moveX: 1, jumpPressed: true });
      expect(me().state).not.toBe('downed');
    }
    expect(Math.abs(me().body.position.x - 4)).toBeLessThan(0.6);
    expect(Math.abs(me().body.velocity.x)).toBeLessThan(0.2);
    expect(f.kos()).toEqual([0, 0]);
    const stuckAt = me().body.position.x;
    f.bodies[0]!.applyImpact({ x: 240, y: 0, z: 0 }, zero, false);
    for (let i = 0; i < 20; i++) f.step();
    expect(me().body.position.x - stuckAt).toBeGreaterThan(0.5);
    for (let i = 0; i < 60; i++) f.step();
    expect(held()).toBe(0);
    for (let i = 0; i < 300 && !f.kos()[1]; i++) f.step({ moveX: 1 });
    expect(f.kos()).toEqual([0, 1]);
  } finally {
    f.session.dispose();
  }
});
