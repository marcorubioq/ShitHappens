import { describe, expect, it } from 'vitest';
import { FixedStepper } from './fixed-stepper';

describe('fixed timestep', () => {
  it('produces 60 ticks from one second at different render rates', () => {
    for (const fps of [30, 60, 144]) {
      const timer = new FixedStepper();
      let ticks = 0;
      for (let frame = 0; frame < fps; frame++)
        timer.advance(1 / fps, () => ticks++);
      expect(ticks).toBe(60);
    }
  });
  it('caps catch-up and discards old backlog after a stall', () => {
    const timer = new FixedStepper();
    let ticks = 0;
    expect(timer.advance(10, () => ticks++)).toBe(8);
    expect(timer.advance(0, () => ticks++)).toBe(0);
    expect(ticks).toBe(8);
  });
  it('clears partial time on pause and rejects invalid deltas', () => {
    const timer = new FixedStepper();
    timer.advance(1 / 120, () => {});
    timer.reset();
    expect(timer.advance(1 / 120, () => {})).toBe(0);
    for (const value of [-1, NaN, Infinity])
      expect(() => timer.advance(value, () => {})).toThrow(RangeError);
    expect(() => new FixedStepper(0)).toThrow(RangeError);
  });
});
