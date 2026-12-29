import { expect, it } from 'vitest';
import { LocalGameSession } from '@sh/simulation';
import { RespawnFraming } from './respawn-framing';
import { ChaseRig } from './chase-rig';

it('frames the arena during death and returns to the real spawn while preserving manual yaw', async () => {
  const session = await LocalGameSession.create({ bots: 0 });
  try {
    const human = session.snapshot().participants[0]!,
      framing = new RespawnFraming(),
      rig = new ChaseRig();
    human.character.body.position = { x: 15.8, y: 0.7, z: 2 };
    framing.update(human, 1 / 60, 16);
    rig.update(human.character.body.position, 1 / 60, {
      moveX: 0,
      moveZ: 0,
      facing: 0,
      grounded: true,
    });
    rig.manual(0.4);
    human.respawning = true;
    human.character.state = 'fallen';
    human.character.body.position = { x: 22, y: -50, z: 4 };
    const original = structuredClone(human);
    for (let i = 0; i < 60; i++) {
      const frame = framing.update(human, 1 / 60, 16);
      expect(frame.overview).toBe(true);
      expect(Math.abs(frame.position.x)).toBeLessThan(8);
      expect(frame.position.y).toBeGreaterThan(0);
      rig.update(frame.position, 1 / 60, {
        moveX: 0,
        moveZ: 0,
        facing: 0,
        grounded: false,
        overview: true,
      });
    }
    expect(rig.yaw).toBe(0.4);
    expect(human).toEqual(original);
    human.respawning = false;
    human.generation++;
    human.character.state = 'grounded';
    human.character.body.position = { x: -6, y: 1.4, z: 5 };
    const returned = framing.update(human, 1 / 60, 16);
    expect(returned.overview).toBe(false);
    expect(returned.relocating).toBe(true);
    expect(returned.position).toEqual(human.character.body.position);
  } finally {
    session.dispose();
  }
});
