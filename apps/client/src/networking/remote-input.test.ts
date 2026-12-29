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

it('delivers pickup reliably exactly once', () => {
  const buffer = new RemoteInputBuffer();
  const input = {
    seq: 9,
    moveX: 0,
    moveZ: 0,
    jumpPressed: false,
    interactPressed: true,
  };
  buffer.receive(input, 0, true);
  expect(buffer.consume(10).interactPressed).toBe(true);
  buffer.receive(input, 20, true);
  expect(buffer.consume(30).interactPressed).toBe(false);
});
