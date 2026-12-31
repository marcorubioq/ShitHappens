import { expect, it } from 'vitest';
import { followTurn, touchStick } from './touch-controls';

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

it('turns with the player and never spins when running towards the camera', () => {
  const dt = 1 / 60;
  expect(followTurn({ x: 1, y: 0 }, 0, dt)).toBeLessThan(0);
  expect(followTurn({ x: -1, y: 0 }, 0, dt)).toBeGreaterThan(0);
  expect(followTurn({ x: 0, y: -1 }, 0, dt)).toBeCloseTo(0);
  expect(followTurn({ x: 0, y: 1 }, Math.PI, dt)).toBeCloseTo(0);
});
it('returns behind the player by the short way and then stays still', () => {
  let angle = 1.5 * Math.PI;
  expect(followTurn({ x: 0, y: 0 }, angle, 1 / 60)).toBeLessThan(0);
  for (let i = 0; i < 180; i++)
    angle -= followTurn({ x: 0, y: 0 }, angle, 1 / 60);
  expect(Math.abs(angle - 2 * Math.PI)).toBeLessThan(0.06);
  expect(followTurn({ x: 0, y: 0 }, null, 1 / 60)).toBe(0);
});
