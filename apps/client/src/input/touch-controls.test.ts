import { expect, it } from 'vitest';
import { touchStick } from './touch-controls';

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
