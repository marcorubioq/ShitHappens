import { expect, it } from 'vitest';
import { decodePeerMessage, encodePeerMessage, NO_ABILITIES } from '@sh/shared';
import { LocalGameSession } from './local-game-session';

it.each([0, 2])(
  'controls two humans with %i bots and serializes bounded peer frames without mutating authority',
  async (bots) => {
    const session = await LocalGameSession.create({
      bots,
      humans: 2,
      arena: 'flat',
    });
    try {
      const initial = session.snapshot();
      expect(
        decodePeerMessage(
          encodePeerMessage({
            type: 'start',
            frame: { seq: 0, epoch: 1, paused: false, snapshot: initial },
          }),
        )?.type,
      ).toBe('start');
      for (let seq = 0; seq < 90; seq++)
        session.step(
          { seq, moveX: 0, moveZ: 0, jumpPressed: false },
          new Map([
            [
              'player-1',
              {
                seq,
                moveX: 1,
                moveZ: 0,
                jumpPressed: seq === 30,
                abilities: NO_ABILITIES,
              },
            ],
          ]),
        );
      const snapshot = session.snapshot(),
        original = structuredClone(snapshot);
      expect(snapshot.participants.filter((p) => !p.isBot)).toHaveLength(2);
      expect(snapshot.participants[1]!.character.jumps).toBe(1);
      const text = encodePeerMessage({
        type: 'start',
        frame: { seq: 0, epoch: 1, paused: false, snapshot },
      });
      const result = decodePeerMessage(text);
      expect(result?.type).toBe('start');
      if (result?.type === 'start')
        expect(result.frame.snapshot).toEqual(snapshot);
      expect(snapshot).toEqual(original);
      expect(text.length).toBeLessThan(60_000);
      const malformed = JSON.parse(text);
      malformed.frame.snapshot.participants[0].character.body.position = {
        a: 0,
        b: 0,
        c: 0,
      };
      expect(decodePeerMessage(JSON.stringify(malformed))).toBeNull();
      expect(
        decodePeerMessage(text.replace('"humans":2', '"humans":4')),
      ).toBeNull();
      expect(decodePeerMessage('{bad')).toBeNull();
      expect(
        decodePeerMessage(
          JSON.stringify({ version: 2, type: 'ping', time: Date.now() }),
        )?.type,
      ).toBe('ping');
      expect(decodePeerMessage('x'.repeat(60_001))).toBeNull();
      expect(
        decodePeerMessage(
          JSON.stringify({
            version: 2,
            type: 'input',
            epoch: 1,
            input: { seq: 1, moveX: 10, moveZ: 0, jumpPressed: false },
          }),
        ),
      ).toBeNull();
      expect(
        decodePeerMessage(
          JSON.stringify({
            version: 2,
            type: 'input',
            epoch: 1,
            input: { seq: 1, moveX: 0, moveZ: 0, jumpPressed: false },
          }),
        )?.type,
      ).toBe('input');
    } finally {
      session.dispose();
    }
  },
);

it.each(['flat', 'vertical', 'loot'] as const)(
  'replicates ten humans in %s and replaces a disconnected guest in place',
  async (arena) => {
    const game = await LocalGameSession.create({ arena, humans: 10, bots: 0 });
    try {
      const before = game.snapshot();
      expect(before.participants.filter((p) => !p.isBot)).toHaveLength(10);
      game.setHumanControllers(
        before.options.humanIds!.filter((id) => id !== 'player-7'),
      );
      const after = game.snapshot();
      expect(after.participants).toHaveLength(10);
      expect(after.participants[7]!.isBot).toBe(true);
      expect(after.participants[7]!.character).toEqual(
        before.participants[7]!.character,
      );
      for (let tick = 0; tick < 120; tick++) game.step();
      const snapshot = game.snapshot();
      const wire = encodePeerMessage({
        type: 'start',
        frame: { seq: 1, epoch: 1, paused: false, snapshot },
      });
      expect(decodePeerMessage(wire)?.type).toBe('start');
      expect(wire.length).toBeLessThan(120000);
      console.log(
        JSON.stringify({
          arena,
          players: snapshot.participants.length,
          bytes: wire.length,
        }),
      );
    } finally {
      game.dispose();
    }
  },
);
