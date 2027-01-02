import { expect, it } from 'vitest';
import { LocalGameSession } from '@sh/simulation';
import { VAIVEN_LAYOUT } from '@sh/shared';
import { deliveryInfo, ENDS } from '../delivery';
import { doomedFall } from '../doomed-fall';
import { interpolateTraining } from './interpolate-snapshot';

it('keeps turning past a full circle and never sweeps back on a new round', async () => {
  const game = await LocalGameSession.create({
    arena: 'loot',
    lootMap: 'vaiven',
    bots: 0,
  });
  try {
    const s = game.snapshot();
    const at = (barAngle: number) => ({
      ...s,
      arena: { ...s.arena!, barAngle },
    });
    const between = (a: number, b: number) =>
      interpolateTraining(at(a), at(b), 0.5).arena!.barAngle;
    expect(between(1, 1.2)).toBeCloseTo(1.1);
    expect(between(Math.PI * 2 - 0.1, 0.1)).toBeCloseTo(Math.PI * 2);
    expect(between(4, 0)).toBe(0);

    const lift = VAIVEN_LAYOUT.lifts![0]!;
    const falling = structuredClone(s.participants[0]!);
    falling.character.grounded = false;
    falling.character.body.position = { x: lift.x, y: 4.5, z: 0 };
    falling.character.body.velocity = { x: 0, y: -3, z: 0 };
    expect(doomedFall(falling, s.options, 0)).toBe(false);
    falling.character.body.position = { x: lift.x, y: -3, z: 0 };
    expect(doomedFall(falling, s.options, 0)).toBe(true);

    expect(deliveryInfo(s)).toMatchObject({
      active: 'west',
      next: 'east',
      share: 1,
      warning: false,
    });
    for (const station of VAIVEN_LAYOUT.stations)
      expect(ENDS[station.id]).toBeDefined();
  } finally {
    game.dispose();
  }
});
