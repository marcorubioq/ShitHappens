import { expect, it } from 'vitest';
import { createFollow, touchStick } from './touch-controls';

it('ignores small thumb movement and keeps analog speed', () => {
  expect(touchStick(5, 0, 50)).toEqual({ x: 0, y: 0 });
  const half = touchStick(28.5, 0, 50);
  expect(half.x).toBeCloseTo(0.5);
  expect(half.y).toBe(0);
});
it('caps the stick at full speed in any direction', () => {
  const far = touchStick(-300, 400, 50);
  expect(Math.hypot(far.x, far.y)).toBeCloseTo(1);
  expect(far.x).toBeCloseTo(-0.6);
  expect(far.y).toBeCloseTo(0.8);
});

/** Runs the follow camera; the player's heading comes from the held stick. */
function run(stick: { x: number; y: number }, seconds: number, yaw = 0) {
  const follow = createFollow();
  let heading = 0;
  for (let i = 0; i < seconds * 60; i++) {
    yaw += follow.update(stick, 0, false, 1 / 60);
    heading = yaw + follow.offset - Math.atan2(stick.x, -stick.y);
  }
  return { yaw, heading };
}
it('steers with the stick, also at small angles', () => {
  expect(run({ x: 0, y: -1 }, 1).yaw).toBeCloseTo(0);
  expect(run({ x: 1, y: 0 }, 1).yaw).toBeCloseTo(-2.2);
  expect(run({ x: -0.5, y: -0.87 }, 1).yaw).toBeCloseTo(1.1);
});
it('turns round once when pulled back, then runs straight', () => {
  const second = run({ x: 0.2, y: 0.98 }, 1);
  const third = run({ x: 0.2, y: 0.98 }, 3);
  expect(Math.abs(second.yaw)).toBeGreaterThan(2.7);
  expect(third.yaw).toBeCloseTo(second.yaw, 0);
  expect(third.heading).toBeCloseTo(-Math.atan2(0.2, -0.98), 2);
  expect(third.yaw).toBeCloseTo(third.heading, 1);
});
it('returns behind a still player by the short way and stops', () => {
  const follow = createFollow();
  let angle = 1.5 * Math.PI;
  for (let i = 0; i < 120; i++)
    angle -= follow.update({ x: 0, y: 0 }, angle, false, 1 / 60);
  expect(Math.abs(angle - 2 * Math.PI)).toBeLessThan(0.06);
  expect(follow.update({ x: 0, y: 0 }, 1, true, 1 / 60)).toBe(0);
  expect(follow.update({ x: 0, y: 0 }, null, false, 1 / 60)).toBe(0);
});
