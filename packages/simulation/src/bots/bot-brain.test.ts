import { expect, it } from 'vitest';
import { DEFAULT_BOTS } from '@sh/shared';
import { LocalGameSession } from '../gameplay/local-game-session';
import { BotBrain } from './bot-brain';

it('reacts after a delay, avoids a missing floor and never emits non-normalized movement', async () => {
  const session = await LocalGameSession.create({ bots: 1 });
  try {
    const participants = session.snapshot().participants;
    const own = structuredClone(participants[1]!.character);
    own.state = 'grounded';
    own.grounded = true;
    own.body.position = { x: 8.5, y: 0.7, z: 0 };
    const brain = new BotBrain('player-1', DEFAULT_BOTS, 1 / 60);
    const first = brain.input(0, own, participants, () => false, 10);
    expect(first.moveX).toBe(0);
    let command = first;
    for (let tick = 1; tick < 60; tick++) {
      command = brain.input(tick, own, participants, () => false, 10);
      expect(Math.hypot(command.moveX, command.moveZ)).toBeLessThanOrEqual(1);
      expect(command.jumpPressed).toBe(false);
    }
    expect(command.moveX).toBeLessThan(0);
    expect(brain.debug().state).toBe('AvoidEdge');
    expect(brain.debug().target).toBeNull();
    expect(brain.debug().decisions).toBe(8);
    own.state = 'downed';
    const recover = brain.input(61, own, participants, () => true, 10);
    expect(recover.moveX).toBe(0);
    expect(brain.debug().state).toBe('Recover');
  } finally {
    session.dispose();
  }
});
