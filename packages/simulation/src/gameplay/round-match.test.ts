import { expect, it } from 'vitest';
import { DEFAULT_MATCH, validateMatch } from '@sh/shared';
import type { ParticipantSnapshot } from '@sh/shared';
import { RoundMatch } from './round-match';
import { LocalGameSession } from './local-game-session';

it('holds the world and clock through 3-2-1 then starts the full round with GO, including reset', async () => {
  const game = await LocalGameSession.create({
    arena: 'loot',
    bots: 3,
    countdownSeconds: 3,
    match: { rounds: 1, roundSeconds: 180 },
  });
  try {
    const before = game.snapshot();
    for (let tick = 0; tick < 180; tick++) {
      game.step({ seq: tick, moveX: 1, moveZ: 0, jumpPressed: true });
      if (tick === 59) expect(game.snapshot().start!.remainingSeconds).toBe(2);
      if (tick === 119) expect(game.snapshot().start!.remainingSeconds).toBe(1);
    }
    const go = game.snapshot();
    expect(go.tick).toBe(0);
    expect(go.match!.remainingSeconds).toBe(180);
    expect(go.start!.remainingSeconds).toBe(0);
    expect(go.start!.goSeconds).toBe(0.6);
    expect(go.participants).toEqual(before.participants);
    game.step();
    expect(game.snapshot().tick).toBe(1);
    game.reset();
    expect(game.snapshot().start!.remainingSeconds).toBe(3);
  } finally {
    game.dispose();
  }
});

it('validates lobby settings and counts round scores exactly once, including shared places', async () => {
  for (const config of [
    { rounds: 0, roundSeconds: 120 },
    { rounds: 10, roundSeconds: 120 },
    { rounds: 1, roundSeconds: 29 },
    { rounds: 1, roundSeconds: 601 },
    { rounds: 1, roundSeconds: NaN },
  ])
    expect(() => validateMatch(config)).toThrow(RangeError);
  expect(() => validateMatch(DEFAULT_MATCH)).not.toThrow();
  const session = await LocalGameSession.create({ bots: 2 });
  try {
    const players: ParticipantSnapshot[] = session.snapshot().participants;
    const match = new RoundMatch({ rounds: 2, roundSeconds: 30 }, 1 / 60);
    players[0]!.kos = 2;
    players[0]!.falls = 2;
    players[1]!.kos = 2;
    players[1]!.falls = 1;
    const original = structuredClone(players);
    for (let tick = 0; tick < 1799; tick++) match.step(players);
    expect(match.snapshot(players).phase).toBe('playing');
    match.step(players);
    expect(match.snapshot(players).phase).toBe('round-over');
    expect(match.snapshot(players).standings[0]!.id).toBe('player-1');
    for (let i = 0; i < 50; i++) match.step(players);
    expect(match.snapshot(players).standings[0]!.kos).toBe(2);
    expect(match.nextRound()).toBe(true);
    for (const p of players) {
      p.kos = 0;
      p.falls = 0;
    }
    players[0]!.kos = 1;
    players[2]!.kos = 3;
    players[2]!.falls = 2;
    for (let tick = 0; tick < 1800; tick++) match.step(players);
    const final = match.snapshot(players);
    expect(final.phase).toBe('finished');
    expect(final.remainingSeconds).toBe(0);
    expect(final.standings.map((p) => [p.id, p.kos, p.falls, p.place])).toEqual(
      [
        ['player-0', 3, 2, 1],
        ['player-2', 3, 2, 1],
        ['player-1', 2, 1, 3],
      ],
    );
    expect(match.nextRound()).toBe(false);
    match.reset();
    for (const p of players) {
      p.kos = 0;
      p.falls = 0;
    }
    expect(match.snapshot(players).standings.every((p) => p.kos === 0)).toBe(
      true,
    );
    expect(original[0]!.kos).toBe(2);
  } finally {
    session.dispose();
  }
});

it('stops the physical world at round boundaries and resets lives, combat and totals for rematch', async () => {
  const session = await LocalGameSession.create({
    bots: 0,
    match: { rounds: 2, roundSeconds: 30 },
  });
  try {
    for (let tick = 0; tick < 1800; tick++) session.step();
    const end = session.snapshot();
    expect(end.tick).toBe(1800);
    expect(end.match!.phase).toBe('round-over');
    session.step({ seq: 5000, moveX: 1, moveZ: 0, jumpPressed: true });
    expect(session.snapshot()).toEqual(end);
    expect(session.nextRound()).toBe(true);
    expect(session.snapshot().match!.round).toBe(2);
    expect(session.snapshot().tick).toBe(0);
    expect(session.snapshot().participants[0]!.generation).toBe(1);
    expect(session.snapshot().combat.traps).toHaveLength(0);
    for (let tick = 0; tick < 1800; tick++) session.step();
    expect(session.snapshot().match!.phase).toBe('finished');
    session.reset();
    expect(session.snapshot().match!.phase).toBe('playing');
    expect(session.snapshot().match!.round).toBe(1);
    expect(session.snapshot().match!.remainingSeconds).toBe(30);
    expect(
      session
        .snapshot()
        .match!.standings.every((p) => p.kos === 0 && p.falls === 0),
    ).toBe(true);
  } finally {
    session.dispose();
  }
});

it('scores and ranks loot deliveries across rounds without counting them twice', async () => {
  const game = await LocalGameSession.create({ bots: 1 });
  try {
    const players = game.snapshot().participants;
    const match = new RoundMatch({ rounds: 2, roundSeconds: 30 }, 1, true);
    players[0]!.kos = 5;
    players[1]!.deliveries = 1;
    expect(match.snapshot(players).standings[0]).toMatchObject({
      id: 'player-1',
      place: 1,
      lootPoints: 5,
      deliveries: 1,
    });
    for (let tick = 0; tick < 31; tick++) match.step(players);
    expect(match.snapshot(players).standings[0]!.lootPoints).toBe(5);
    expect(match.nextRound()).toBe(true);
    players[0]!.kos = 0;
    players[1]!.deliveries = 0;
    expect(match.snapshot(players).standings[0]!.lootPoints).toBe(5);
    match.reset();
    expect(match.snapshot(players).standings[0]!.lootPoints).toBe(0);
  } finally {
    game.dispose();
  }
});
