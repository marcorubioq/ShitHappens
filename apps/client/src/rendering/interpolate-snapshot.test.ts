import { expect, it } from 'vitest';
import {
  DEFAULT_CHARACTER,
  DEFAULT_TRAINING,
  DEFAULT_COMBAT,
} from '@sh/shared';
import type { BodySnapshot, CharacterSnapshot } from '@sh/shared';
import { FixedStepper } from '@sh/simulation';
import { interpolateSnapshot } from './interpolate-snapshot';
import { interpolateTraining } from './interpolate-snapshot';
import type { TrainingSnapshot } from '@sh/shared';

function snapshot(tick: number, yaw = 0): CharacterSnapshot {
  const body: BodySnapshot = {
    id: 'player-0',
    position: { x: (tick / 60) * 5, y: 0.7, z: 0 },
    velocity: { x: 5, y: 0, z: 0 },
    rotation: { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) },
  };
  return {
    tick,
    body,
    limbs: [{ ...body, id: 'limb-0', position: { ...body.position, y: 1 } }],
    state: 'grounded',
    grounded: true,
    tilt: 0,
    facing: yaw,
    jumps: 0,
    force: { x: 0, y: 0, z: 0 },
    jointError: 0,
    bodies: 5,
    joints: 4,
    config: DEFAULT_CHARACTER,
  };
}
it('presents even movement at 144 Hz instead of alternating frozen frames and 60 Hz jumps', () => {
  const clock = new FixedStepper();
  let previous = snapshot(0);
  let current = previous;
  const increments: number[] = [];
  let lastX = 0;
  let frozenRawFrames = 0;
  for (let frame = 0; frame < 144; frame++) {
    const rawX = current.body.position.x;
    clock.advance(1 / 144, () => {
      previous = current;
      current = snapshot(current.tick + 1);
    });
    if (rawX === current.body.position.x) frozenRawFrames++;
    const result = interpolateSnapshot(previous, current, clock.alpha);
    if (frame > 5) increments.push(result.body.position.x - lastX);
    expect(result.limbs[0]!.position.x).toBe(result.body.position.x);
    lastX = result.body.position.x;
  }
  expect(frozenRawFrames).toBeGreaterThan(70);
  for (const increment of increments)
    expect(increment).toBeCloseTo(5 / 144, 12);
  expect(current.tick).toBe(60);
});
it('interpolates rotation by the short arc, preserves physics snapshots and snaps cleanly after reset', () => {
  const previous = snapshot(1, (170 * Math.PI) / 180);
  const current = snapshot(2, (-170 * Math.PI) / 180);
  const before = structuredClone([previous, current]);
  const middle = interpolateSnapshot(previous, current, 0.5);
  expect(Math.abs(middle.body.rotation.y)).toBeCloseTo(1, 5);
  expect(middle.body.rotation.w).toBeCloseTo(0, 5);
  expect(middle.limbs[0]!.rotation).toEqual(middle.body.rotation);
  expect([previous, current]).toEqual(before);
  const reset = snapshot(0);
  expect(interpolateSnapshot(reset, reset, 0.3)).toEqual(reset);
});
it('never interpolates a respawn from the kill plane through the arena', () => {
  const before: TrainingSnapshot = {
    combat: {
      config: DEFAULT_COMBAT,
      actors: {},
      traps: [],
      streams: [],
      events: [],
      uses: {},
    },
    tick: 10,
    seconds: 10 / 60,
    options: DEFAULT_TRAINING,
    participants: [
      {
        id: 'player-0',
        name: 'Tú',
        color: '#d9f76a',
        isBot: false,
        character: snapshot(10),
        bot: null,
        generation: 0,
        respawning: true,
        respawnRemaining: 0,
        falls: 1,
      },
    ],
  };
  before.participants[0]!.character.body.position.y = -20;
  const after = structuredClone(before);
  after.participants[0]!.generation = 1;
  after.participants[0]!.respawning = false;
  after.participants[0]!.character.body.position = { x: 4, y: 2, z: 4 };
  const result = interpolateTraining(before, after, 0.1);
  expect(result.participants[0]!.character.body.position).toEqual({
    x: 4,
    y: 2,
    z: 4,
  });
});
