import { expect, it } from 'vitest';
import type { TrapSnapshot, Vector3 } from '@sh/shared';
import { LocalGameSession } from './local-game-session';

interface Internals {
  participants: { character: { reset(position: Vector3): void } }[];
  combat: { traps: TrapSnapshot[] };
}

/** Player 0 lifts player 1 out of a trap and throws it off the rim. */
async function throwTrapped(ownerId: string) {
  const session = await LocalGameSession.create({
    arena: 'vertical',
    bots: 0,
    humans: 3,
  });
  try {
    const { participants, combat } = session as unknown as Internals;
    let seq = 0;
    const step = (grabPressed = false) =>
      session.step({
        seq: seq++,
        moveX: 0,
        moveZ: 0,
        jumpPressed: false,
        grabPressed,
        aim: { x: 1, z: 0 },
      });
    const rim = session.config.groundHalfExtent;
    participants[0]!.character.reset({ x: rim - 2.1, y: 1, z: 5 });
    participants[1]!.character.reset({ x: rim - 1, y: 1, z: 5 });
    for (let i = 0; i < 20; i++) step();
    // Turns the holder towards the rim without leaving its place.
    session.step({ seq: seq++, moveX: 0.02, moveZ: 0, jumpPressed: false });
    const { position } = session.snapshot().participants[1]!.character.body;
    combat.traps.push({
      id: 999,
      ownerId,
      position: { ...position, y: position.y - 0.7 },
      remaining: 9,
      age: 5,
    });
    step();
    const actor = () => session.snapshot().combat.actors['player-1']!;
    expect(actor().trappedRemaining).toBeGreaterThan(1.9);
    step(true);
    expect(actor().grabbedBy).toBe('player-0');
    expect(actor().trappedRemaining).toBe(0);
    for (let i = 0; i < 420; i++) step();
    const result = session.snapshot().participants;
    expect(result[1]!.falls).toBe(1);
    return result.map((p) => p.kos);
  } finally {
    session.dispose();
  }
}

it('throws a trapped enemy, and the trap owner keeps the point', async () => {
  expect(await throwTrapped('player-2')).toEqual([0, 0, 1]);
});

it('gives one point to whoever set the trap and threw the enemy', async () => {
  expect(await throwTrapped('player-0')).toEqual([1, 0, 0]);
});
