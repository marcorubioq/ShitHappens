import { expect, it } from 'vitest';
import { DEFAULT_BOTS, NO_ABILITIES } from '@sh/shared';
import { LocalGameSession } from '../gameplay/local-game-session';
import { BotBrain } from './bot-brain';
import { lootGoal } from './loot-goal';
import {
  FactoryNavigator,
  FACTORY_NAVIGATION,
  factoryCanTraverse,
  factorySteer,
} from '../arena/factory-navigation';

it('prefers free loot over remote combat and pursues its carrier once picked up', async () => {
  const game = await LocalGameSession.create({ arena: 'loot', bots: 1 });
  try {
    const s = game.snapshot(),
      own = s.participants[1]!.character,
      loot = s.loot!;
    own.body.position = { x: 3, y: 1.4, z: 0 };
    own.state = 'grounded';
    own.grounded = true;
    s.participants[0]!.character.body.position = { x: 3, y: 1.4, z: 8 };
    const brain = new BotBrain(
      'player-1',
      { ...DEFAULT_BOTS, reactionSeconds: 0 },
      1 / 60,
    );
    const input = brain.input(
      0,
      own,
      s.participants,
      () => true,
      21,
      false,
      undefined,
      undefined,
      loot,
    );
    expect(brain.debug().state).toBe('SeekLoot');
    expect(input.moveX).toBeLessThan(-0.5);
    expect(input.abilities).toMatchObject(NO_ABILITIES);
    loot.items[0]!.carrierId = 'player-0';
    loot.items[0]!.state = 'carried';
    for (let tick = 1; tick < 20; tick++)
      brain.input(
        tick,
        own,
        s.participants,
        () => true,
        21,
        false,
        undefined,
        undefined,
        loot,
      );
    expect(brain.debug().state).toBe('ChaseCarrier');
    expect(brain.debug().target).toBe('player-0');
    const carrying = lootGoal(
      'player-0',
      s.participants[0]!.character,
      s.participants,
      loot,
    )!;
    expect(carrying.kind).toBe('CarryLoot');
    expect(Number.isFinite(carrying.position.x)).toBe(true);
  } finally {
    game.dispose();
  }
});

it('routes around real covers and temporarily chooses another graph edge after lack of progress', () => {
  const from = { x: -17.92, y: 0.7, z: -10 },
    to = { x: -17.92, y: 0.7, z: -6 };
  expect(factoryCanTraverse(from, to)).toBe(false);
  const waypoint = factorySteer(from, to)!;
  expect(waypoint).not.toBeNull();
  expect(factoryCanTraverse(from, { ...waypoint, y: waypoint.y + 0.7 })).toBe(
    true,
  );
  const p = FACTORY_NAVIGATION.nodes.find((n) => n.x < -18 && n.z < -12)!;
  const origin = { ...p, y: p.y + 0.7 },
    destination = { x: 0, y: 1.4, z: 0 };
  const navigator = new FactoryNavigator();
  const initial = navigator.steer(origin, destination, 0, 1 / 60);
  let alternate = initial;
  for (let tick = 8; tick <= 64; tick += 8)
    alternate = navigator.steer(origin, destination, tick, 1 / 60);
  expect(navigator.changes).toBeGreaterThan(0);
  expect(alternate).not.toEqual(initial);
  navigator.reset();
  expect(navigator.changes).toBe(0);
});

it('three ordinary bots actively reach and collect the normal promptly', async () => {
  const game = await LocalGameSession.create({ arena: 'loot', bots: 3 });
  try {
    let pickupAt: number | null = null;
    for (let tick = 0; tick < 1200; tick++) {
      game.step();
      const s = game.snapshot();
      if (
        s.loot!.events.some(
          (e) => e.kind === 'picked-up' && e.actorId !== 'player-0',
        )
      ) {
        pickupAt = s.seconds;
        break;
      }
    }
    console.log('first loot-seeking bot pickup seconds', pickupAt);
    expect(pickupAt).not.toBeNull();
    expect(pickupAt!).toBeLessThan(20);
  } finally {
    game.dispose();
  }
});
