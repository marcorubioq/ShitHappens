import { expect, it } from 'vitest';
import {
  decodePeerMessage,
  encodePeerMessage,
  fixedDataKey,
  NO_ABILITIES,
  PEER_VERSION,
} from '@sh/shared';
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
            frame: {
              seq: 0,
              epoch: 1,
              paused: false,
              revision: 1,
              full: true,
              snapshot: initial,
            },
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
        frame: {
          seq: 0,
          epoch: 1,
          paused: false,
          revision: 1,
          full: true,
          snapshot,
        },
      });
      if (typeof text !== 'string') throw new Error('Full frames are JSON');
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
          JSON.stringify({
            version: PEER_VERSION,
            type: 'ping',
            time: Date.now(),
          }),
        )?.type,
      ).toBe('ping');
      expect(decodePeerMessage('x'.repeat(60_001))).toBeNull();
      expect(
        decodePeerMessage(
          JSON.stringify({
            version: PEER_VERSION,
            type: 'input',
            epoch: 1,
            input: { seq: 1, moveX: 10, moveZ: 0, jumpPressed: false },
          }),
        ),
      ).toBeNull();
      expect(
        decodePeerMessage(
          JSON.stringify({
            version: PEER_VERSION,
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
        frame: {
          seq: 1,
          epoch: 1,
          paused: false,
          revision: 1,
          full: true,
          snapshot,
        },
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

it('trims a full loot room, restores it from the last full frame and ignores unknown revisions', async () => {
  const game = await LocalGameSession.create({
    arena: 'loot',
    humans: 10,
    bots: 3,
    countdownSeconds: 1,
    match: { rounds: 1, roundSeconds: 60 },
  });
  try {
    const frame = {
      seq: 0,
      epoch: 1,
      paused: false,
      revision: 1,
      full: true,
      snapshot: game.snapshot(),
    };
    const start = decodePeerMessage(
      encodePeerMessage({ type: 'start', frame }),
    );
    if (start?.type !== 'start') throw new Error('start rejected');
    for (let tick = 0; tick < 600; tick++) game.step();
    const snapshot = game.snapshot();
    expect(fixedDataKey(snapshot)).toBe(fixedDataKey(frame.snapshot));
    const next = { ...frame, seq: 1, full: false, snapshot };
    const wire = encodePeerMessage({ type: 'frame', frame: next });
    const whole = encodePeerMessage({
      type: 'frame',
      frame: { ...next, full: true },
    });
    console.log(JSON.stringify({ full: whole.length, trimmed: wire.length }));
    if (typeof wire === 'string') throw new Error('Trimmed frames are binary');
    // Two packets: a lost one must not cost most frames on a weak connection.
    expect(wire.length).toBeLessThan(2400);
    const result = decodePeerMessage(wire, start.frame);
    if (result?.type !== 'frame') throw new Error('frame rejected');
    const got = result.frame.snapshot;
    expect(got.options).toEqual(snapshot.options);
    expect(got.combat.config).toEqual(snapshot.combat.config);
    expect(got.loot!.config).toEqual(snapshot.loot!.config);
    expect(got.match!.standings).toEqual(snapshot.match!.standings);
    got.participants.forEach((p, i) => {
      const source = snapshot.participants[i]!;
      expect([p.id, p.name, p.color, p.isBot, p.character.state]).toEqual([
        source.id,
        source.name,
        source.color,
        source.isBot,
        source.character.state,
      ]);
      expect(p.character.config).toEqual(source.character.config);
      p.character.limbs.forEach((limb, j) => {
        const own = source.character.limbs[j]!;
        expect(limb.id).toBe(own.id);
        for (const axis of ['x', 'y', 'z'] as const)
          expect(
            Math.abs(limb.position[axis] - own.position[axis]),
          ).toBeLessThan(0.00051);
        for (const axis of ['x', 'y', 'z', 'w'] as const)
          expect(
            Math.abs(limb.rotation[axis] - own.rotation[axis]),
          ).toBeLessThan(0.0001);
      });
    });
    expect(decodePeerMessage(wire)).toEqual({ type: 'stale' });
    expect(decodePeerMessage(wire, { ...start.frame, revision: 2 })).toEqual({
      type: 'stale',
    });
    for (const size of [0, 3, 200, wire.length - 1])
      expect(decodePeerMessage(wire.slice(0, size), start.frame)).toBeNull();
    const otherVersion = wire.slice();
    otherVersion[0] = PEER_VERSION - 1;
    expect(decodePeerMessage(otherVersion, start.frame)).toBeNull();
    const broken = wire.slice();
    new DataView(broken.buffer).setFloat32(
      wire.length - 82 * snapshot.participants.length,
      NaN,
      true,
    );
    expect(decodePeerMessage(broken, start.frame)).toBeNull();
    game.setHumanControllers(
      snapshot.options.humanIds!.filter((id) => id !== 'player-7'),
    );
    expect(fixedDataKey(game.snapshot())).not.toBe(fixedDataKey(snapshot));
  } finally {
    game.dispose();
  }
});
