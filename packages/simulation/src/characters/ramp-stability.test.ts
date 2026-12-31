import { expect, it } from 'vitest';
import { DEFAULT_CHARACTER, FACTORY_SURFACES, factoryHeight } from '@sh/shared';
import { createLabWorld } from '../physics/lab-world';
import { FactoryArenaPhysics } from '../arena/factory-arena-physics';
import { CharacterSimulation } from './character-simulation';
import { CombatSystem } from '../abilities/combat-system';
import { CombatGeometry } from '../abilities/combat-geometry';

for (const part of FACTORY_SURFACES.filter((p) => p.role === 'ramp'))
  for (const direction of [-1, 1])
    it(`walks ${part.id} in direction ${direction} without an automatic knockdown`, async () => {
      const world = await createLabWorld(DEFAULT_CHARACTER, false);
      new FactoryArenaPhysics(world);
      const axis = part.slopeX !== 0 ? 'x' : 'z',
        other = axis === 'x' ? 'z' : 'x';
      const min = Math.min(...part.polygon.map((p) => p[axis === 'x' ? 0 : 1])),
        max = Math.max(...part.polygon.map((p) => p[axis === 'x' ? 0 : 1]));
      const center =
        part.polygon.reduce((v, p) => v + p[other === 'x' ? 0 : 1], 0) /
        part.polygon.length;
      const begin = direction > 0 ? min - 0.45 : max + 0.45,
        end = direction > 0 ? max + 0.4 : min - 0.4;
      const p = { x: 0, y: 0, z: 0 };
      p[axis] = begin;
      p[other] = center;
      p.y = factoryHeight(p.x, p.z)! + 0.7;
      const actor = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
        position: p,
      });

      let downed = 0,
        peakTilt = 0,
        arrived = false;
      try {
        for (let seq = 0; seq < 600; seq++) {
          const s = actor.snapshot();
          const travel = seq < 60 ? 0 : direction;
          if (
            seq >= 60 &&
            (direction > 0
              ? s.body.position[axis] >= end
              : s.body.position[axis] <= end)
          ) {
            arrived = true;
            break;
          }
          actor.prepareStep({
            seq,
            moveX: axis === 'x' ? travel : 0,
            moveZ: axis === 'z' ? travel : 0,
            jumpPressed: false,
          });
          world.step();
          actor.finishStep();
          const current = actor.snapshot();
          if (current.state === 'downed' || current.state === 'recovering')
            downed++;
          peakTilt = Math.max(peakTilt, current.tilt);
        }
        expect({ downed, arrived, peakTilt }).toMatchObject({
          downed: 0,
          arrived: true,
        });
      } finally {
        actor.dispose();
        world.free();
      }
    });

it('poop on a station ramp holds the victim in place without knocking it down', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER, false);
  new FactoryArenaPhysics(world);
  const x = 5.25,
    y = factoryHeight(x, -14)! + 0.7;
  const owner = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    id: 'owner',
    position: { x, y, z: -13 },
  });
  const victim = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    id: 'victim',
    position: { x, y, z: -16 },
  });
  const actors = [
    { id: 'owner', character: owner, respawning: false },
    { id: 'victim', character: victim, respawning: false },
  ];
  const combat = new CombatSystem(new CombatGeometry(world), {
    trapWindup: 0.01,
    trapArmSeconds: 0.05,
  });
  let seq = 0;
  const step = (plant = false) => {
    const command = {
      seq: seq++,
      moveX: 0,
      moveZ: 0,
      jumpPressed: false,
      abilities: {
        peeHeld: false,
        vomitPressed: false,
        trapPressed: plant,
        dashPressed: false,
      },
    };
    owner.prepareStep(command);
    victim.prepareStep(undefined, combat.control('victim'));
    combat.step(1 / 60, actors, new Map([['owner', command]]));
    world.step();
    owner.finishStep();
    victim.finishStep();
  };
  try {
    for (let n = 0; n < 90; n++) step();
    step(true);
    for (let n = 0; n < 8; n++) step();
    const trap = combat.snapshot().traps[0]!;
    expect(trap).toBeDefined();
    victim.reset({ ...trap.position, y: trap.position.y + 0.7 });
    step();
    expect(
      combat.snapshot().events.some((e) => e.kind === 'trap-trigger'),
    ).toBe(true);
    const start = victim.snapshot().body.position;
    for (let n = 0; n < 110; n++) {
      step();
      expect(victim.snapshot().state).not.toBe('downed');
    }
    const end = victim.snapshot().body.position;
    expect(Math.hypot(end.x - start.x, end.z - start.z)).toBeLessThan(0.3);
  } finally {
    owner.dispose();
    victim.dispose();
    world.free();
  }
});
