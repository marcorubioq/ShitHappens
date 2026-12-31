import RAPIER from '@dimforge/rapier3d-compat';
import { expect, it } from 'vitest';
import {
  DEFAULT_CHARACTER,
  DEFAULT_LOOT,
  FACTORY_LOOT_MARKERS,
  FACTORY_STATIONS,
  validateLoot,
} from '@sh/shared';
import type { PlayerInput } from '@sh/shared';
import { createLabWorld } from '../physics/lab-world';
import { CharacterSimulation } from '../characters/character-simulation';
import { FactoryArenaPhysics } from '../arena/factory-arena-physics';
import { LootSystem } from './loot-system';
import { LocalGameSession } from './local-game-session';

async function fixture(config = {}) {
  const world = await createLabWorld(DEFAULT_CHARACTER, false);
  new FactoryArenaPhysics(world);
  const a = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    id: 'a',
    position: { x: 0, y: 1.4, z: -0.85 },
  });
  const b = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    id: 'b',
    position: { x: 0, y: 1.4, z: 0.85 },
  });
  const actors = [
    { id: 'a', character: a, respawning: false },
    { id: 'b', character: b, respawning: false },
  ];
  const loot = new LootSystem(world, [], config);
  let seq = 0;
  const step = (
    aa = false,
    bb = false,
    commands?: ReadonlyMap<string, PlayerInput | undefined>,
  ) => {
    const inputs =
      commands ??
      new Map(
        actors.map((p, i) => [
          p.id,
          {
            seq,
            moveX: 0,
            moveZ: 0,
            jumpPressed: false,
            interactPressed: i === 0 ? aa : bb,
          },
        ]),
      );
    seq++;
    for (const p of actors) p.character.prepareStep(inputs.get(p.id));
    loot.beforeStep();
    world.step();
    for (const p of actors) p.character.finishStep();
    loot.afterStep(1 / 60, actors, inputs);
  };
  for (let n = 0; n < 60; n++) step();
  return {
    world,
    a,
    b,
    actors,
    loot,
    step,
    dispose() {
      loot.dispose();
      a.dispose();
      b.dispose();
      world.free();
    },
  };
}
it('picks once, resolves simultaneous F by stable actor ID and disables physical load while carried', async () => {
  const f = await fixture();
  try {
    expect(f.actors.map((p) => f.loot.occupies(p))).toEqual([true, true]);
    f.step(true, true);
    expect(f.actors.map((p) => f.loot.occupies(p))).toEqual([true, false]);
    const s = f.loot.snapshot(f.actors);
    expect(s.items).toHaveLength(1);
    expect(s.items[0]!.carrierId).toBe('a');
    expect(s.events.filter((e) => e.kind === 'picked-up')).toHaveLength(1);
    const mass = f.a.snapshot().config.mass;
    for (let n = 0; n < 20; n++) f.step(true, true);
    expect(f.loot.snapshot(f.actors).items[0]!.carrierId).toBe('a');
    expect(f.a.snapshot().config.mass).toBe(mass);
    expect(f.world.bodies.len()).toBe(12); // Includes the single pooled rotor body.
  } finally {
    f.dispose();
  }
});
it('keeps cargo on small impacts and drops it on knockdown with inherited momentum and owner-only protection', async () => {
  const f = await fixture();
  try {
    f.step(true);
    f.a.applyImpact({ x: 20, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, false);
    f.step();
    expect(f.loot.snapshot(f.actors).items[0]!.state).toBe('carried');
    f.a.applyImpact({ x: 180, y: 30, z: 0 }, { x: 0, y: 0, z: 0 }, true);
    f.step();
    const item = f.loot.snapshot(f.actors).items[0]!;
    expect(item.state).toBe('dropped');
    expect(item.carrierId).toBeNull();
    expect(item.velocity.x).toBeGreaterThan(1);
    expect(item.protectionRemaining).toBeGreaterThan(0);
    f.b.reset({ ...item.position, y: item.position.y + 0.2 });
    f.step(false, true);
    expect(f.loot.snapshot(f.actors).items[0]!.carrierId).toBe('b');
  } finally {
    f.dispose();
  }
});
it('drops cargo when hanging or respawning, and resets one clean entity per round', async () => {
  for (const reason of ['hanging', 'respawning']) {
    const f = await fixture();
    try {
      f.step(true);
      if (reason === 'hanging') {
        const p = f.a.snapshot().body.position;
        f.world.forEachRigidBody((body) => {
          if (body.mass() > 50) body.setLinvel({ x: 0, y: -1, z: 0 }, true);
        });
        expect(
          f.a.grabLedge(
            { x: p.x, y: p.y + 0.3, z: p.z - 0.2 },
            { x: 0, y: 0, z: 1 },
          ),
        ).toBe(true);
      } else f.actors[0]!.respawning = true;
      f.loot.afterStep(1 / 60, f.actors, new Map());
      expect(f.loot.snapshot(f.actors).items[0]!.state).toBe('dropped');
      const old = f.loot.snapshot(f.actors).items[0]!.id;
      f.loot.endRound();
      expect(f.loot.snapshot(f.actors).items[0]!.carrierId).toBeNull();
      f.a.releaseLedge();
      f.loot.reset([]);
      const s = f.loot.snapshot([]);
      expect(s.items).toHaveLength(1);
      expect(s.items[0]!.id).not.toBe(old);
      expect(s.items[0]!.state).toBe('available');
      expect(f.world.bodies.len()).toBe(12); // Two articulated actors, cargo and rotor.
    } finally {
      f.dispose();
    }
  }
});
it('recovers unreachable/out-of-bounds cargo but preserves a reachable lower shelf indefinitely', async () => {
  const f = await fixture({ recoverySeconds: 0.5, inaccessibleSeconds: 1 });
  try {
    let body: RAPIER.RigidBody | undefined;
    f.world.forEachRigidBody((b) => {
      if (Math.abs(b.mass() - DEFAULT_LOOT.mass) < 0.01) body = b;
    });
    expect(body).toBeDefined();
    body!.setTranslation({ x: 10.5, y: -1.8, z: 10.08 }, true);
    body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
    for (let n = 0; n < 240; n++) f.step();
    expect(f.loot.snapshot(f.actors).items[0]!.state).toBe('available');
    expect(f.loot.snapshot(f.actors).items[0]!.position.y).toBeLessThan(-1.7);
    body!.setTranslation({ x: 30, y: -9, z: 0 }, true);
    f.step();
    expect(f.loot.snapshot(f.actors).items[0]!.state).toBe('recovery_pending');
    for (let n = 0; n < 40; n++) f.step();
    expect(f.loot.snapshot(f.actors).items[0]!.state).toBe('available');
    expect(f.loot.snapshot(f.actors).items).toHaveLength(1);
  } finally {
    f.dispose();
  }
});
it('rejects invalid config, distant or blocked pickup and stale repeated interaction input', async () => {
  expect(() => validateLoot({ ...DEFAULT_LOOT, maxSpeed: Infinity })).toThrow();
  const f = await fixture();
  try {
    f.a.reset({ x: 5, y: 1.4, z: 0 });
    f.step(true);
    expect(f.loot.snapshot(f.actors).items[0]!.carrierId).toBeNull();
    const p = FACTORY_LOOT_MARKERS[0]!;
    f.a.reset({ x: 0, y: 1.4, z: -0.8 });
    f.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.6, 0.7, 0.05).setTranslation(p.x, 1.4, -0.4),
    );
    f.step(true);
    expect(f.loot.snapshot(f.actors).items[0]!.carrierId).toBeNull();
  } finally {
    f.dispose();
  }
});
it('keeps the original map free of loot, and exposes exactly one normal on factory sessions', async () => {
  const original = await LocalGameSession.create({
    arena: 'vertical',
    bots: 0,
  });
  const factory = await LocalGameSession.create({ arena: 'loot', bots: 0 });
  try {
    expect(original.snapshot().loot).toBeUndefined();
    expect(factory.snapshot().loot?.items).toHaveLength(1);
    factory.reset();
    expect(factory.snapshot().loot?.items).toHaveLength(1);
  } finally {
    original.dispose();
    factory.dispose();
  }
});

it('does not reuse stale F requests and supports optional auto pickup under the same rules', async () => {
  const f = await fixture();
  try {
    f.a.reset({ x: 5, y: 1.4, z: 0 });
    const command = {
      seq: 999,
      moveX: 0,
      moveZ: 0,
      jumpPressed: false,
      interactPressed: true,
    };
    const commands = new Map([['a', command]]);
    f.step(false, false, commands);
    f.a.reset({ x: 0, y: 1.4, z: -0.8 });
    f.step(false, false, commands);
    expect(f.loot.snapshot(f.actors).items[0]!.carrierId).toBeNull();
    f.step(false, false, new Map([['a', { ...command, seq: 1000 }]]));
    expect(f.loot.snapshot(f.actors).items[0]!.carrierId).toBe('a');
  } finally {
    f.dispose();
  }
  const auto = await fixture({ autoPickup: true });
  try {
    expect(auto.loot.snapshot(auto.actors).items[0]!.carrierId).toBe('a');
  } finally {
    auto.dispose();
  }
});

it('recovers permanently embedded cargo with a bounded pool and clamps excessive free speed', async () => {
  const f = await fixture({ inaccessibleSeconds: 1, recoverySeconds: 0.5 });
  try {
    let body: RAPIER.RigidBody | undefined;
    f.world.forEachRigidBody((b) => {
      if (Math.abs(b.mass() - DEFAULT_LOOT.mass) < 0.01) body = b;
    });
    body!.setLinvel({ x: 100, y: 0, z: 0 }, true);
    f.loot.beforeStep();
    expect(Math.hypot(...Object.values(body!.linvel()))).toBeLessThanOrEqual(
      DEFAULT_LOOT.maxSpeed + 0.001,
    );
    const wall = f.world.createCollider(
      RAPIER.ColliderDesc.cuboid(1, 1, 1).setTranslation(0, 1.2, 0),
    );
    f.world.step();
    for (let n = 0; n < 65; n++) {
      // Arrange a persistent geometry penetration without allowing the solver to eject it.
      body!.setTranslation({ x: 0, y: 1.2, z: 0 }, true);
      body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
      f.loot.afterStep(1 / 60, f.actors, new Map());
    }
    expect(f.loot.snapshot(f.actors).items[0]!.state).toBe('recovery_pending');
    f.world.removeCollider(wall, true);
    for (let n = 0; n < 40; n++) f.step();
    expect(f.loot.snapshot(f.actors).items[0]!.state).toBe('available');
    expect(f.world.bodies.len()).toBe(12); // Includes the single pooled rotor body.
  } finally {
    f.dispose();
  }
});

it('carrying preserves full movement, jumping and attack inputs in a real session', async () => {
  const game = await LocalGameSession.create({
    arena: 'loot',
    bots: 0,
    lootConfig: { autoPickup: true },
  });
  try {
    // Traverse from the authored starting pad with ordinary camera-independent PlayerInput.
    const { factorySteer } = await import('../arena/factory-navigation');
    let carried = false;
    for (let seq = 0; seq < 1200; seq++) {
      const state = game.snapshot(),
        p = state.participants[0]!.character.body.position;
      if (state.loot!.items[0]!.carrierId) {
        carried = true;
        break;
      }
      const item = state.loot!.items[0]!;
      const target = { ...item.position, y: item.position.y + 0.45 };
      const waypoint = factorySteer(p, target) ?? target;
      const dx = waypoint.x - p.x,
        dz = waypoint.z - p.z,
        d = Math.max(1, Math.hypot(dx, dz));
      game.step({ seq, moveX: dx / d, moveZ: dz / d, jumpPressed: false });
    }
    expect(carried).toBe(true);
    const start = game.snapshot().participants[0]!.character;
    for (let n = 0; n < 40; n++)
      game.step({
        seq: 2000 + n,
        moveX: 1,
        moveZ: 0,
        jumpPressed: n === 1,
        abilities: {
          peeHeld: true,
          vomitPressed: false,
          trapPressed: false,
          dashPressed: false,
        },
      });
    const state = game.snapshot();
    expect(state.participants[0]!.character.jumps).toBeGreaterThan(start.jumps);
    expect(state.combat.uses['player-0']!.pee).toBe(1);
    expect(state.loot!.items[0]!.carrierId).toBe('player-0');
    expect(state.participants[0]!.character.config.speed).toBe(
      DEFAULT_CHARACTER.speed,
    );
  } finally {
    game.dispose();
  }
});

it.each([0, 1])('deposits once at station %i', async (index) => {
  const f = await fixture();
  try {
    const actor = f.actors[index]!;
    const station = FACTORY_STATIONS[index]!;
    f.step(index === 0, index === 1);
    expect(f.loot.snapshot(f.actors).items[0]!.carrierId).toBe(actor.id);

    const halfHeight = DEFAULT_CHARACTER.radius + DEFAULT_CHARACTER.halfSegment;
    actor.character.reset({
      ...station.position,
      y: station.position.y + halfHeight + 1,
    });
    f.step();
    expect(f.loot.deliveryCount(actor.id)).toBe(0);

    actor.character.reset({
      ...station.position,
      y: station.position.y + halfHeight + 0.05,
    });
    for (let tick = 0; tick < 20; tick++) f.step();
    const delivered = f.loot.snapshot(f.actors);
    expect(delivered.items[0]!.carrierId).toBeNull();
    expect(delivered.items[0]!.state).toBe('recovery_pending');
    const events = delivered.events.filter((e) => e.kind === 'delivered');
    expect(events).toEqual([expect.objectContaining({ actorId: actor.id })]);
    expect(f.loot.deliveryCount(actor.id)).toBe(1);
    expect(f.loot.deliveryCount(f.actors[1 - index]!.id)).toBe(0);

    for (let tick = 0; tick < 150; tick++) f.step();
    expect(f.loot.deliveryCount(actor.id)).toBe(1);
    expect(f.loot.snapshot(f.actors).items[0]!.state).toBe('available');
    f.loot.reset(f.actors);
    expect(f.loot.deliveryCount(actor.id)).toBe(0);
  } finally {
    f.dispose();
  }
});
