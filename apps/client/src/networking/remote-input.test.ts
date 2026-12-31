import { expect, it } from 'vitest';
import { NO_ABILITIES } from '@sh/shared';
import { RemoteInputBuffer } from './remote-input';

it('preserves held controls, consumes actions once, rejects replays and stops stale input', () => {
  const buffer = new RemoteInputBuffer();
  const command = {
    seq: 10,
    moveX: 1,
    moveZ: 0,
    jumpPressed: true,
    abilities: { ...NO_ABILITIES, dashPressed: true, peeHeld: true },
  };
  buffer.receive(command, 0, true);
  expect(buffer.consume(10)).toMatchObject({
    moveX: 1,
    jumpPressed: true,
    abilities: { dashPressed: true, peeHeld: true },
  });
  expect(buffer.consume(20)).toMatchObject({
    moveX: 1,
    jumpPressed: false,
    abilities: { dashPressed: false, peeHeld: true },
  });
  buffer.receive(command, 30, true);
  expect(buffer.consume(40).jumpPressed).toBe(false);
  expect(buffer.consume(300)).toMatchObject({
    moveX: 0,
    jumpPressed: false,
    abilities: NO_ABILITIES,
  });
  const sequence = buffer.consume(400).seq;
  buffer.clear();
  expect(buffer.consume(401).seq).toBeGreaterThan(sequence);
  expect(() => buffer.receive({ ...command, moveX: 2 }, 500)).toThrow(
    RangeError,
  );
});

it('delivers pickup and grab reliably exactly once', () => {
  const buffer = new RemoteInputBuffer();
  const input = {
    seq: 9,
    moveX: 0,
    moveZ: 0,
    jumpPressed: false,
    interactPressed: true,
    grabPressed: true,
  };
  buffer.receive(input, 0, true);
  expect(buffer.consume(10)).toMatchObject({
    interactPressed: true,
    grabPressed: true,
  });
  buffer.receive(input, 20, true);
  expect(buffer.consume(30)).toMatchObject({
    interactPressed: false,
    grabPressed: false,
  });
});

it('keeps a press through a slow host frame, but not held controls or old presses', () => {
  const buffer = new RemoteInputBuffer();
  const command = {
    seq: 1,
    moveX: 1,
    moveZ: 0,
    jumpPressed: true,
    interactPressed: true,
    aim: { x: 1, z: 0 },
    abilities: {
      ...NO_ABILITIES,
      dashPressed: true,
      peeHeld: true,
      vomitHeld: true,
    },
  };
  buffer.receive(command, 0, true);
  const late = buffer.consume(400);
  expect(late).toMatchObject({
    moveX: 0,
    jumpPressed: true,
    interactPressed: true,
    aim: { x: 1, z: 0 },
    abilities: { dashPressed: true, peeHeld: false },
  });
  expect(late.abilities?.vomitHeld).toBeFalsy();
  expect(buffer.consume(410)).toMatchObject({
    jumpPressed: false,
    interactPressed: false,
    abilities: NO_ABILITIES,
  });
  buffer.receive({ ...command, seq: 2 }, 1000, true);
  expect(buffer.consume(2100)).toMatchObject({
    jumpPressed: false,
    interactPressed: false,
    abilities: NO_ABILITIES,
  });
  // The expired press must not come back with later movement.
  buffer.receive({ ...command, seq: 3, jumpPressed: false }, 2110);
  expect(buffer.consume(2120)).toMatchObject({ moveX: 1, jumpPressed: false });
});
