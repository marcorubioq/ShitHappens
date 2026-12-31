import { expect, it } from 'vitest';
import { DEFAULT_BOTS, DEFAULT_MATCH } from '@sh/shared';
import { LocalGameSession } from '@sh/simulation';
import { initialConfig, minimumCapacity, roomSettings } from './catalog';
it('preserves configured capacity as humans replace bots and protects sparse human slots', () => {
  const config = {
    arena: 'loot' as const,
    capacity: 13,
    botConfig: { ...DEFAULT_BOTS },
    match: { ...DEFAULT_MATCH },
  };
  expect(roomSettings(config, 1).bots).toBe(12);
  expect(roomSettings(config, 10).bots).toBe(3);
  expect(minimumCapacity(['player-0', 'player-9'])).toBe(10);
  expect(() =>
    roomSettings({ ...config, capacity: 2 }, 2, ['player-0', 'player-9']),
  ).toThrow('slots');
  expect(
    roomSettings({ ...config, capacity: 10 }, 2, ['player-0', 'player-9']).bots,
  ).toBe(8);
  expect(() => roomSettings({ ...config, capacity: 14 }, 1)).toThrow();
  expect(() => roomSettings(config, 11)).toThrow();
  expect(() =>
    roomSettings({ ...config, match: { rounds: 0, roundSeconds: 90 } }, 1),
  ).toThrow('1 a 9');
});
it('initializes from real session and room settings without overwriting their values', async () => {
  const game = await LocalGameSession.create({ bots: 0 });
  try {
    const snapshot = game.snapshot(),
      config = initialConfig(snapshot, null);
    expect(config.capacity).toBe(13);
    expect(config.arena).toBe('vertical');
    const settings = {
      capacity: 10,
      bots: 6,
      arena: 'loot' as const,
      botConfig: { ...DEFAULT_BOTS },
      match: { rounds: 2, roundSeconds: 90 },
    };
    const online = initialConfig(snapshot, settings);
    expect(online.capacity).toBe(10);
    expect(online.match).toEqual(settings.match);
    online.match.rounds = 5;
    online.botConfig.seed = 999;
    expect(settings.match.rounds).toBe(2);
    expect(settings.botConfig.seed).toBe(DEFAULT_BOTS.seed);
  } finally {
    game.dispose();
  }
});
