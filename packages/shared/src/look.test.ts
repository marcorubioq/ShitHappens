import { expect, it } from 'vitest';
import { lookOf, validateLooks } from './look';
import { decodePeerMessage, encodePeerMessage } from './peer';

it('uses the chosen character and alternates the rest', () => {
  const looks = { 'player-0': 'snowman' } as const;
  expect(lookOf(looks, 'player-0')).toBe('snowman');
  expect(lookOf(looks, 'player-1')).toBe('snowman');
  expect(lookOf(looks, 'player-2')).toBe('dog');
  expect(lookOf(looks, 'player-3')).toBe('unicorn');
  expect(lookOf(looks, 'player-4')).toBe('terry');
  expect(lookOf(looks, 'player-5')).toBe('boxcat');
  expect(lookOf(looks, 'player-6')).toBe('rider');
  expect(lookOf(looks, 'player-7')).toBe('mia');
  expect(lookOf(looks, 'player-8')).toBe('hoodie');
  expect(lookOf(looks, 'player-9')).toBe('cat');
  expect(lookOf(undefined, 'player-0')).toBe('cat');
});
it('rejects unknown characters and participants', () => {
  expect(() => validateLooks(undefined)).not.toThrow();
  expect(() => validateLooks({ 'player-3': 'cat' })).not.toThrow();
  for (const bad of [null, 'cat', { 'player-0': 'dragon' }, { other: 'cat' }])
    expect(() => validateLooks(bad)).toThrow();
  const look = { type: 'look', look: 'snowman' } as const;
  expect(decodePeerMessage(encodePeerMessage(look))).toEqual(look);
  expect(
    decodePeerMessage(
      encodePeerMessage({ type: 'look', look: 'dragon' as never }),
    ),
  ).toBeNull();
});
