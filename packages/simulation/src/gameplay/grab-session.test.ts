import { expect, it } from 'vitest';
import { decodePeerMessage, encodePeerMessage } from '@sh/shared';
import type { PeerFrame } from '@sh/shared';
import { LocalGameSession } from './local-game-session';

it('credits a KO for kicking an enemy off the arena and replicates the grab', async () => {
  const session = await LocalGameSession.create({
    bots: 0,
    humans: 2,
    arena: 'flat',
  });
  try {
    const decode = (frame: PeerFrame, base: PeerFrame | null) => {
      const message = decodePeerMessage(
        encodePeerMessage({ type: 'frame', frame }),
        base,
      );
      if (message?.type !== 'frame') throw new Error('Rejected frame');
      return message.frame;
    };
    const frame = (full: boolean): PeerFrame => ({
      seq: 1,
      epoch: 1,
      paused: false,
      revision: 1,
      full,
      snapshot: session.snapshot(),
    });
    const base = decode(frame(true), null);
    let replicated = false;
    let outward = { x: 0, z: 0 };
    for (let seq = 0; seq < 900; seq++) {
      const { participants, combat } = session.snapshot();
      if (participants[1]!.falls) break;
      const own = participants[0]!.character.body.position,
        other = participants[1]!.character.body.position;
      const grabbing = !!combat.actors['player-0']?.grab;
      if (grabbing && !replicated) {
        replicated = true;
        const { actors } = decode(frame(false), base).snapshot.combat;
        expect(actors['player-0']!.grab?.targetId).toBe('player-1');
        expect(actors['player-1']!.grabbedBy).toBe('player-0');
        const length = Math.hypot(other.x, other.z);
        outward = { x: other.x / length, z: other.z / length };
      }
      const dx = other.x - own.x,
        dz = other.z - own.z,
        gap = Math.hypot(dx, dz);
      // Walk to the enemy, then carry it to the closest rim and stop there.
      const nearRim = Math.max(Math.abs(own.x), Math.abs(own.z)) > 7.5;
      const move = grabbing
        ? nearRim
          ? { x: 0, z: 0 }
          : outward
        : replicated
          ? { x: 0, z: 0 }
          : { x: dx / gap, z: dz / gap };
      session.step({
        seq,
        moveX: move.x,
        moveZ: move.z,
        jumpPressed: false,
        grabPressed: gap < 1.4,
        ...(grabbing ? { aim: outward } : {}),
      });
    }
    const [holder, thrown] = session.snapshot().participants;
    expect(replicated).toBe(true);
    expect(thrown!.falls).toBe(1);
    expect(holder!.falls).toBe(0);
    expect(holder!.kos).toBe(1);
  } finally {
    session.dispose();
  }
});
