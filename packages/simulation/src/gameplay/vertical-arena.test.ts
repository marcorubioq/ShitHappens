import { expect, it } from 'vitest';
import { LocalGameSession } from './local-game-session';
import { arenaHeight } from '@sh/shared';

it('runs three minutes with four actors, bounded bodies/joints and safe respawns on the vertical arena', async () => {
  const session = await LocalGameSession.create({ bots: 3, arena: 'vertical' });
  let maxBodies = 0,
    maxJoints = 0;
  const ranges = Array.from({ length: 4 }, () => ({
    min: Infinity,
    max: -Infinity,
  }));
  const travel = [0, 0, 0, 0];
  let previous = session.snapshot();
  try {
    for (let i = 0; i < 10800; i++) {
      session.step();
      if (i % 30 !== 0) continue;
      const s = session.snapshot();
      for (const [index, p] of s.participants.entries()) {
        const pos = p.character.body.position;
        const before = previous.participants[index]!;
        if (
          p.generation === before.generation &&
          !p.respawning &&
          !before.respawning
        )
          travel[index]! += Math.hypot(
            pos.x - before.character.body.position.x,
            pos.z - before.character.body.position.z,
          );
        expect(Object.values(pos).every(Number.isFinite)).toBe(true);
        maxBodies = Math.max(maxBodies, p.character.bodies);
        maxJoints = Math.max(maxJoints, p.character.joints);
        if (!p.respawning && p.character.grounded) {
          ranges[index]!.min = Math.min(ranges[index]!.min, pos.y);
          ranges[index]!.max = Math.max(ranges[index]!.max, pos.y);
        }
      }
      previous = s;
    }
    const end = session.snapshot();
    expect(maxBodies).toBeLessThanOrEqual(25);
    expect(maxJoints).toBeLessThanOrEqual(20);
    expect(end.participants.every((p) => p.kos! >= 0)).toBe(true);
    expect(
      end.participants.reduce((sum, p) => sum + (p.kos ?? 0), 0),
    ).toBeGreaterThan(0);
    expect(travel.slice(1).every((distance) => distance > 5)).toBe(true);
    expect(
      end.participants.every(
        (p) => p.respawning || p.character.body.position.y > -8,
      ),
    ).toBe(true);
    console.log(
      'H4 simulated 180s',
      JSON.stringify({
        ranges,
        maxBodies,
        maxJoints,
        falls: end.participants.map((p) => p.falls),
        kos: end.participants.map((p) => p.kos),
        decisions: end.participants.map((p) => p.bot?.decisions),
      }),
    );
    session.reset();
    const reset = session.snapshot();
    expect(reset.arena!.kos).toHaveLength(0);
    expect(reset.participants.every((p) => p.kos === 0)).toBe(true);
    for (const p of reset.participants)
      expect(
        arenaHeight(p.character.body.position.x, p.character.body.position.z),
      ).not.toBeNull();
  } finally {
    session.dispose();
  }
}, 30_000);
