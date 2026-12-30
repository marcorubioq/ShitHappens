import { expect, it } from 'vitest';
import { LocalGameSession } from './local-game-session';
import { DEFAULT_BOTS } from '@sh/shared';

it.each([0, 1, 2, 3])(
  'creates %i bots with identical rules, unique IDs and a single shared world',
  async (bots) => {
    const session = await LocalGameSession.create({ bots });
    try {
      for (let tick = 0; tick < 90; tick++) session.step();
      const state = session.snapshot();
      expect(state.participants).toHaveLength(bots + 1);
      expect(new Set(state.participants.map((p) => p.id)).size).toBe(bots + 1);
      for (const p of state.participants) {
        expect(p.character.config).toEqual(session.config);
        expect(p.character.bodies).toBe((bots + 1) * 5);
        expect(p.character.joints).toBe((bots + 1) * 4);
        if (p.bot) expect(p.bot.decisions).toBeGreaterThan(3);
      }
      session.reset();
      expect(session.snapshot().tick).toBe(0);
      for (const p of session.snapshot().participants) {
        expect(p.generation).toBe(1);
        expect(p.falls).toBe(0);
        expect(p.character.jumps).toBe(0);
      }
    } finally {
      session.dispose();
    }
    session.dispose();
    expect(() => session.step()).toThrow('disposed');
  },
);

it('respawns every fallen participant at a safe free pad without adding bodies', async () => {
  const session = await LocalGameSession.create({ bots: 3 });
  try {
    for (let tick = 0; tick < 120; tick++) session.step();
    for (const id of session.snapshot().participants.map((p) => p.id)) {
      const generation = session
        .snapshot()
        .participants.find((p) => p.id === id)!.generation;
      const position = session.snapshot().participants.find((p) => p.id === id)!
        .character.body.position;
      // Eject toward the nearest outer edge: crossing the full arena is not guaranteed after balance/AI changes.
      const impulse =
        Math.abs(position.x) >= Math.abs(position.z)
          ? { x: (Math.sign(position.x) || 1) * 1800, y: 0, z: 0 }
          : { x: 0, y: 0, z: (Math.sign(position.z) || 1) * 1800 };
      session.applyImpact(id, impulse, { x: 0, y: 0, z: 0 });
      let sawRespawn = false;
      let returned = false;
      for (let tick = 0; tick < 720; tick++) {
        session.step();
        const state = session.snapshot();
        const p = state.participants.find((p) => p.id === id)!;
        if (p.respawning) sawRespawn = true;
        if (p.generation > generation) {
          expect(p.respawning).toBe(false);
          expect(p.character.body.position.y).toBe(session.config.spawnHeight);
          for (const other of state.participants.filter(
            (other) => other.id !== id && !other.respawning,
          ))
            expect(
              Math.hypot(
                p.character.body.position.x - other.character.body.position.x,
                p.character.body.position.z - other.character.body.position.z,
              ),
            ).toBeGreaterThanOrEqual(2);
          expect(p.character.bodies).toBe(20);
          expect(p.character.joints).toBe(16);
          returned = true;
          break;
        }
      }
      expect(sawRespawn).toBe(true);
      expect(returned).toBe(true);
    }
  } finally {
    session.dispose();
  }
});

it('runs 180 simulated seconds with one human input stream and three bots', async () => {
  const session = await LocalGameSession.create({
    bots: 3,
    botConfig: { ...DEFAULT_BOTS, seed: 2026 },
  });
  try {
    const observed = new Set<string>();
    let maxJointError = 0;
    let totalFalls = 0;
    const start = performance.now();
    let chaseSeen = false;
    let recoverSeen = false;
    let respawnSeen = false;
    for (let tick = 0; tick < 10800; tick++) {
      // Scripted human movement. Leave a long crossing to exercise the kill plane.
      const moveX = tick % 1800 < 500 ? 1 : tick % 1800 < 1000 ? -1 : 0;
      const moveZ = tick % 1800 >= 1000 ? Math.sin(tick * 0.02) * 0.5 : 0;
      session.step({ seq: tick, moveX, moveZ, jumpPressed: tick % 240 === 0 });
      if (tick % 1200 === 300) session.applyImpact('player-1');
      const s = session.snapshot();
      expect(s.participants).toHaveLength(4);
      for (const p of s.participants) {
        for (const b of [p.character.body, ...p.character.limbs])
          expect(
            [
              ...Object.values(b.position),
              ...Object.values(b.rotation),
              ...Object.values(b.velocity),
            ].every(Number.isFinite),
          ).toBe(true);
        maxJointError = Math.max(maxJointError, p.character.jointError);
        expect(p.character.bodies).toBe(20);
        expect(p.character.joints).toBe(16);
        if (p.bot?.state === 'Chase') {
          chaseSeen = true;
          observed.add(p.id);
        }
        if (p.bot?.state === 'Recover') recoverSeen = true;
        if (p.respawning || p.generation > 0) respawnSeen = true;
      }
      totalFalls = s.participants.reduce((sum, p) => sum + p.falls, 0);
    }
    console.log(
      JSON.stringify({
        simulatedSeconds: session.snapshot().seconds,
        wallMs: performance.now() - start,
        maxJointErrorM: maxJointError,
        totalFalls,
        chasingBots: [...observed],
        chaseSeen,
        recoverSeen,
        respawnSeen,
      }),
    );
    expect(observed.size).toBe(3);
    expect(recoverSeen).toBe(true);
    expect(respawnSeen).toBe(true);
    expect(totalFalls).toBeGreaterThan(0);
    expect(maxJointError).toBeLessThan(0.3);
    expect(session.snapshot().seconds).toBe(180);
    for (const id of ['player-1', 'player-2', 'player-3']) {
      const uses = session.snapshot().combat.uses[id]!;
      expect(uses).toBeDefined();
      for (const count of Object.values(uses)) expect(count).toBeGreaterThan(0);
    }
    expect(session.snapshot().combat.traps.length).toBeLessThanOrEqual(8);
    console.log(
      'H3 bot ability uses',
      JSON.stringify(session.snapshot().combat.uses),
    );
    session.reset();
    expect(
      session
        .snapshot()
        .participants.every((p) => p.falls === 0 && !p.respawning),
    ).toBe(true);
  } finally {
    session.dispose();
  }
}, 30000);

it('rejects invalid bot counts and tuning', async () => {
  for (const bots of [-1, 13, 1.5, NaN])
    await expect(LocalGameSession.create({ bots })).rejects.toThrow(RangeError);
  await expect(
    LocalGameSession.create({ botConfig: { ...DEFAULT_BOTS, aggression: 2 } }),
  ).rejects.toThrow(RangeError);
});

it.each(['vertical', 'loot'] as const)(
  'respawn in %s stays inland and waits when every pad has a poop trap',
  async (arena) => {
    const session = await LocalGameSession.create({ arena, bots: 0 });
    try {
      // Inspect the candidate policy without waiting for a random KO or moving bots.
      const policy = session as unknown as {
        safeSpawn(id: string): { x: number; y: number; z: number } | undefined;
        spawnPoints(): { x: number; y: number; z: number }[];
        surface(x: number, z: number): number | null;
        walkable(x: number, z: number, y: number, margin: number): boolean;
        combat: { snapshot(): import('@sh/shared').CombatSnapshot };
      };
      for (let i = 0; i < 2; i++) session.step();
      const safe = policy.safeSpawn('player-0');
      expect(safe).toBeDefined();
      expect(
        policy.walkable(
          safe!.x,
          safe!.z,
          policy.surface(safe!.x, safe!.z)!,
          1.75,
        ),
      ).toBe(true);
      const snapshot = policy.combat.snapshot();
      const pads = policy.spawnPoints();
      policy.combat.snapshot = () => ({
        ...snapshot,
        traps: pads.map((position, index) => ({
          id: index,
          ownerId: 'player-0',
          position: { ...position, y: position.y - 1.4 },
          remaining: 10,
          age: 0,
        })),
      });
      expect(policy.safeSpawn('player-0')).toBeUndefined();
      policy.combat.snapshot = () => snapshot;
      expect(policy.safeSpawn('player-0')).toBeDefined();
    } finally {
      session.dispose();
    }
  },
);
