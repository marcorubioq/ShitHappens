import { expect, it, vi } from 'vitest';
import { LocalGameSession } from '@sh/simulation';
import type { PeerMessage } from '@sh/shared';
import { PeerGame } from './peer-game';

it('sends full frames only when fixed data changes and keeps 20 Hz during the countdown', async () => {
  const session = await LocalGameSession.create({
    arena: 'loot',
    humans: 2,
    bots: 1,
    countdownSeconds: 3,
    match: { rounds: 1, roundSeconds: 60 },
  });
  const nothing = () => {};
  const game = new PeerGame({
    frame: nothing,
    lobby: nothing,
    closed: nothing,
  });
  const sent: { message: PeerMessage; reliable: boolean }[] = [];
  vi.spyOn(game.room, 'snapshot').mockReturnValue({
    role: 'host',
    phase: 'playing',
    code: '',
    message: '',
    settings: null,
    connected: true,
  });
  vi.spyOn(game.room, 'send').mockImplementation(
    (message, reliable = false) => {
      sent.push({ message, reliable });
    },
  );
  const summary = () =>
    sent.splice(0).map(({ message, reliable }) => ({
      type: message.type,
      full: 'frame' in message && message.frame.full,
      revision: 'frame' in message ? message.frame.revision : 0,
      reliable,
    }));
  try {
    game.broadcast(session.snapshot(), false, true);
    expect(summary()).toEqual([
      { type: 'start', full: true, revision: 1, reliable: true },
    ]);
    for (let step = 0; step < 60; step++) {
      session.step();
      game.stepped(session.snapshot());
    }
    expect(session.snapshot().tick).toBe(0);
    const countdown = summary();
    expect(countdown).toHaveLength(20);
    expect(countdown.every((f) => !f.full && !f.reliable)).toBe(true);
    session.setHumanControllers(['player-0']);
    game.broadcast(session.snapshot(), false);
    game.broadcast(session.snapshot(), false);
    expect(summary()).toEqual([
      { type: 'frame', full: true, revision: 2, reliable: true },
      { type: 'frame', full: false, revision: 2, reliable: false },
    ]);
  } finally {
    session.dispose();
  }
});
