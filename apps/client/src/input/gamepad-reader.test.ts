import { expect, it } from 'vitest';
import { GamepadReader, gamepadStick } from './gamepad-reader';
function pad(axes = [0, 0, 0, 0], held: number[] = [], id = 'pad'): Gamepad {
  return {
    id,
    index: 0,
    mapping: 'standard',
    connected: true,
    timestamp: 0,
    axes,
    buttons: Array.from({ length: 17 }, (_, i) => ({
      pressed: held.includes(i),
      touched: held.includes(i),
      value: held.includes(i) ? 1 : 0,
    })),
    vibrationActuator: null,
  } as unknown as Gamepad;
}
it('removes radial drift, preserves analog speed and bounds diagonals and invalid values', () => {
  expect(gamepadStick(0.1, -0.1)).toEqual({ x: 0, y: 0 });
  expect(gamepadStick(0.59, 0).x).toBeCloseTo(0.5);
  expect(Math.hypot(...Object.values(gamepadStick(1, 1)))).toBeCloseTo(1);
  expect(gamepadStick(NaN, 0)).toEqual({ x: 0, y: 0 });
});
it('requires neutral on attach/resume and emits button presses only once', () => {
  const reader = new GamepadReader();
  expect(reader.sample(pad([0, 0, 0, 0], [0]))!.pressed[0]).toBe(false);
  reader.sample(pad());
  expect(reader.sample(pad([0, 0, 0, 0], [0]))!.pressed[0]).toBe(true);
  expect(reader.sample(pad([0, 0, 0, 0], [0]))!.pressed[0]).toBe(false);
  reader.reset();
  expect(reader.sample(pad([1, 0, 0, 0], [7]))!.buttons[7]).toBe(false);
  reader.sample(pad());
  expect(reader.sample(pad([1, 0, 0, 0], [7]))!.move.x).toBe(1);
  expect(reader.sample(null)).toBeNull();
  expect(reader.sample(pad([0, 0, 0, 0], [7], 'replacement'))!.buttons[7]).toBe(
    false,
  );
});
