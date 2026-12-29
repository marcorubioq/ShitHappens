import { expect, it } from 'vitest';
import { DEFAULT_CHARACTER, arenaBaseSafe } from '@sh/shared';
import { participantGroups, stressSpawnPoints } from './stress-layout';
import { LocalGameSession } from './local-game-session';

it('allows collisions between every pair of the 13 actors but excludes their own limbs', () => {
  const groups = Array.from({ length: 13 }, (_, i) => participantGroups(i, 13));
  for (const [i, a] of groups.entries()) {
    const membership = a >>> 16,
      filter = a & 0xffff;
    expect(membership & filter).toBe(0);
    expect(filter & 2).toBe(2);
    for (const [j, b] of groups.entries()) {
      if (i === j) continue;
      expect(
        (membership & (b & 0xffff)) !== 0 && ((b >>> 16) & filter) !== 0,
      ).toBe(true);
    }
  }
  expect(() => participantGroups(13, 13)).toThrow(RangeError);
  expect(() => participantGroups(0, 15)).toThrow(RangeError);
});

it('provides at least 13 separated pads on the existing safe floor', () => {
  for (const arena of [false, true]) {
    const pads = stressSpawnPoints(
      { ...DEFAULT_CHARACTER, groundHalfExtent: 16 },
      arena,
    );
    expect(pads.length).toBeGreaterThanOrEqual(13);
    for (const [i, p] of pads.entries()) {
      if (arena) expect(arenaBaseSafe(p.x, p.z, 0.8)).toBe(true);
      for (const other of pads.slice(i + 1))
        expect(Math.hypot(p.x - other.x, p.z - other.z)).toBeGreaterThanOrEqual(
          3,
        );
    }
  }
});

it('defaults to twelve real bots and frees their shared world', async () => {
  await expect(LocalGameSession.create({ bots: 13 })).rejects.toThrow(
    RangeError,
  );
  const session = await LocalGameSession.create({ arena: 'vertical' });
  try {
    for (let tick = 0; tick < 600; tick++) session.step();
    const snapshot = session.snapshot();
    expect(snapshot.participants).toHaveLength(13);
    expect(snapshot.participants.filter((p) => p.isBot)).toHaveLength(12);
    for (const p of snapshot.participants) {
      expect(p.color).toMatch(/^#[0-9a-f]{6}$/);
      expect(p.character.config).toEqual(session.config);
      expect(p.character.bodies).toBeLessThanOrEqual(81);
      expect(p.character.joints).toBeLessThanOrEqual(65);
      expect(p.character.jointError).toBeLessThan(0.3);
      expect(
        Object.values(p.character.body.position).every(Number.isFinite),
      ).toBe(true);
      if (p.bot) expect(p.bot.decisions).toBeGreaterThan(0);
    }
    session.reset();
    expect(
      session
        .snapshot()
        .participants.every(
          (p, i) =>
            p.generation === snapshot.participants[i]!.generation + 1 &&
            p.falls === 0,
        ),
    ).toBe(true);
  } finally {
    session.dispose();
  }
  expect(() => session.snapshot()).toThrow('disposed');
});
