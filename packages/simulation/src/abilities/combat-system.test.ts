import RAPIER from '@dimforge/rapier3d-compat';
import { expect, it } from 'vitest';
import { DEFAULT_CHARACTER, NO_ABILITIES } from '@sh/shared';
import type {
  AbilityInput,
  CharacterConfig,
  CombatConfig,
  PlayerInput,
} from '@sh/shared';
import { createLabWorld } from '../physics/lab-world';
import { CharacterSimulation } from '../characters/character-simulation';
import { CombatGeometry } from './combat-geometry';
import { CombatSystem } from './combat-system';
import { LocalGameSession } from '../gameplay/local-game-session';

async function fixture(
  config: Partial<CombatConfig> = {},
  wall = false,
  physics: Partial<CharacterConfig> = {},
) {
  const characterConfig = {
    ...DEFAULT_CHARACTER,
    groundHalfExtent: 30,
    ...physics,
  };
  const world = await createLabWorld(characterConfig);
  if (wall)
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(2, 2, 0.15)
        .setTranslation(0, 2, 1.2)
        .setCollisionGroups(0x00020001),
    );
  const a = CharacterSimulation.attach(world, characterConfig, {
    id: 'a',
    position: { x: 0, y: 0.7, z: 0 },
  });
  const b = CharacterSimulation.attach(world, characterConfig, {
    id: 'b',
    position: { x: 0, y: 0.7, z: 2 },
  });
  const actors = [
    { id: 'a', character: a, respawning: false },
    { id: 'b', character: b, respawning: false },
  ];
  const combat = new CombatSystem(new CombatGeometry(world), config);
  let seq = 0;
  const step = (
    aa: Partial<AbilityInput> = {},
    bb: Partial<AbilityInput> = {},
    jump = false,
  ) => {
    const inputA: PlayerInput = {
      seq,
      moveX: 0,
      moveZ: 0,
      jumpPressed: jump,
      abilities: { ...NO_ABILITIES, ...aa },
    };
    const inputB: PlayerInput = {
      seq,
      moveX: 0,
      moveZ: 0,
      jumpPressed: false,
      abilities: { ...NO_ABILITIES, ...bb },
    };
    seq++;
    a.prepareStep(inputA, combat.control('a'));
    b.prepareStep(inputB, combat.control('b'));
    combat.step(
      1 / 60,
      actors,
      new Map([
        ['a', inputA],
        ['b', inputB],
      ]),
    );
    world.step();
    a.finishStep();
    b.finishStep();
  };
  for (let tick = 0; tick < 90; tick++) step();
  return {
    world,
    a,
    b,
    actors,
    combat,
    step,
    dispose() {
      a.dispose();
      b.dispose();
      world.free();
    },
  };
}

it('channels a continuous physical push, reduces control, stops and starts cooldown on release', async () => {
  const f = await fixture();
  try {
    for (let tick = 0; tick < 25; tick++) f.step({ peeHeld: true });
    expect(f.combat.snapshot().actors.a!.channeling).toBe(true);
    expect(f.combat.control('a').movementScale).toBe(0.45);
    expect(f.b.snapshot().body.velocity.z).toBeGreaterThan(1);
    f.step();
    const stopped = f.combat.snapshot();
    expect(stopped.actors.a!.channeling).toBe(false);
    expect(stopped.actors.a!.cooldowns.pee).toBeGreaterThan(1.9);
    expect(f.b.snapshot().body.velocity.z).toBeGreaterThan(0);
    for (let tick = 0; tick < 30; tick++) f.step({ peeHeld: true });
    expect(f.combat.snapshot().uses.a!.pee).toBe(1);
  } finally {
    f.dispose();
  }
});

it('caps held channels, blocks pee and vomit through a real Rapier wall', async () => {
  const f = await fixture({ peeMaxSeconds: 0.2 }, true);
  try {
    f.step({ peeHeld: true });
    expect(f.combat.snapshot().streams[0]!.end.z).toBeLessThan(1.1);
    for (let tick = 0; tick < 25; tick++) f.step({ peeHeld: true });
    expect(f.combat.snapshot().actors.a!.channeling).toBe(false);
    f.step({ vomitPressed: true });
    for (let tick = 0; tick < 25; tick++) f.step();
    expect(f.combat.snapshot().actors.b!.stunRemaining).toBe(0);
    expect(Math.abs(f.b.snapshot().body.velocity.z)).toBeLessThan(0.01);
  } finally {
    f.dispose();
  }
});

it('vomit has windup, stuns, cancels a channel and protects against continuous restunning', async () => {
  const f = await fixture({
    vomitCooldown: 0.05,
    vomitWindup: 0.02,
    vomitStun: 0.2,
    stunImmunity: 0.5,
    vomitImpulse: 0,
  });
  try {
    f.step({}, { peeHeld: true });
    expect(f.combat.snapshot().actors.b!.channeling).toBe(true);
    f.step({ vomitPressed: true }, { peeHeld: true });
    expect(f.combat.snapshot().actors.a!.windup).not.toBeNull();
    expect(f.combat.snapshot().actors.b!.stunRemaining).toBe(0);
    for (let tick = 0; tick < 3; tick++) f.step({}, { peeHeld: true });
    expect(f.combat.snapshot().actors.b!.stunRemaining).toBeGreaterThan(0);
    expect(f.combat.snapshot().actors.b!.channeling).toBe(false);
    let longest = 0;
    let consecutive = 0;
    let protectedTicks = 0;
    for (let tick = 0; tick < 180; tick++) {
      f.step({ vomitPressed: true }, { peeHeld: true });
      const s = f.combat.snapshot().actors.b!;
      if (s.stunRemaining > 0) consecutive++;
      else {
        longest = Math.max(longest, consecutive);
        consecutive = 0;
        if (s.immunityRemaining > 0) protectedTicks++;
      }
    }
    expect(Math.max(longest, consecutive)).toBeLessThanOrEqual(14);
    expect(protectedTicks).toBeGreaterThan(60);
    expect(f.combat.snapshot().uses.a!.vomit).toBeGreaterThan(10);
  } finally {
    f.dispose();
  }
});

it('plants on ground, respects owner grace and limit, triggers once and expires', async () => {
  const f = await fixture({
    trapWindup: 0.01,
    trapCooldown: 0.05,
    trapLife: 0.5,
    trapArmSeconds: 0.05,
  });
  try {
    for (let tick = 0; tick < 15; tick++) f.step({ trapPressed: true });
    expect(f.combat.snapshot().traps).toHaveLength(2);
    expect(f.a.snapshot().state).not.toBe('downed');
    const trap = f.combat.snapshot().traps[0]!;
    f.b.reset({ x: trap.position.x, y: 0.7, z: trap.position.z });
    f.step();
    expect(f.combat.snapshot().traps.length).toBeLessThan(2);
    expect(f.combat.control('b')).toMatchObject({
      stunned: true,
      rooted: true,
    });
    const hits = f.combat
      .snapshot()
      .events.filter((event) => event.kind === 'trap-trigger').length;
    // One trap holds; the overlapping one cannot immediately chain the same victim.
    expect(hits).toBe(1);
    f.step();
    expect(
      f.combat
        .snapshot()
        .events.filter((event) => event.kind === 'trap-trigger'),
    ).toHaveLength(hits);
    for (let tick = 0; tick < 60; tick++) f.step();
    expect(f.combat.snapshot().traps).toHaveLength(0);
    f.combat.clearActor('a');
    expect(f.combat.snapshot().actors.a).toBeUndefined();
  } finally {
    f.dispose();
  }
});

it('limits an aerial dash until landing, uses impulse and cannot cross a wall', async () => {
  const f = await fixture({ dashCooldown: 0.05 }, false, {
    jumpHeight: 3,
    jumpGravityScale: 1,
  });
  try {
    f.b.reset({ x: 20, y: 0.7, z: 0 });
    f.step({}, {}, true);
    expect(f.a.snapshot().grounded).toBe(false);
    f.step({ dashPressed: true });
    const initialSpeed = f.a.snapshot().body.velocity.z;
    expect(initialSpeed).toBeGreaterThan(f.combat.config.dashSpeed * 0.8);
    for (let tick = 0; tick < 15; tick++) f.step({ dashPressed: true });
    expect(f.a.snapshot().grounded).toBe(false);
    expect(f.combat.snapshot().uses.a!.dash).toBe(1);
    for (let tick = 0; tick < 160; tick++) f.step();
    expect(f.a.snapshot().grounded).toBe(true);
    f.step({ dashPressed: true });
    expect(f.combat.snapshot().uses.a!.dash).toBe(2);
  } finally {
    f.dispose();
  }
  const wall = await fixture({}, true);
  try {
    wall.step({ dashPressed: true });
    for (let tick = 0; tick < 60; tick++) wall.step();
    expect(wall.a.snapshot().body.position.z).toBeLessThan(1.1);
    expect(wall.b.snapshot().body.position.z).toBeCloseTo(2, 1);
  } finally {
    wall.dispose();
  }
});

it('rejects invalid tuning and inputs and clears all combat state on restart', async () => {
  const f = await fixture();
  try {
    expect(
      () =>
        new CombatSystem(new CombatGeometry(f.world), { vomitStun: Infinity }),
    ).toThrow(RangeError);
    expect(
      () => new CombatSystem(new CombatGeometry(f.world), { trapLimit: 3 }),
    ).toThrow(RangeError);
    f.step({ dashPressed: true });
    f.combat.reset();
    expect(f.combat.snapshot().actors).toEqual({});
    expect(f.combat.snapshot().events).toEqual([]);
    expect(f.combat.snapshot().uses).toEqual({});
    expect(() =>
      f.a.prepareStep({
        seq: 999,
        moveX: 0,
        moveZ: 0,
        jumpPressed: false,
        aim: { x: NaN, z: 0 },
      }),
    ).toThrow(RangeError);
  } finally {
    f.dispose();
  }
});
it('keeps vomit inside its cone and range and refuses a trap without ground', async () => {
  const f = await fixture({ vomitWindup: 0.01 });
  try {
    for (const position of [
      { x: 0, y: 0.7, z: -2 },
      { x: 2, y: 0.7, z: 0.2 },
      { x: 0, y: 0.7, z: 4 },
    ]) {
      f.combat.reset();
      f.b.reset(position);
      f.step({ vomitPressed: true });
      f.step();
      expect(f.combat.snapshot().actors.b!.stunRemaining).toBe(0);
    }
    f.combat.reset();
    f.a.reset({ x: 40, y: 0.7, z: 0 });
    for (let tick = 0; tick < 40; tick++) f.step({ trapPressed: true });
    expect(f.combat.snapshot().traps).toHaveLength(0);
  } finally {
    f.dispose();
  }
});
it('measures about four metres of grounded dash without teleporting', async () => {
  const session = await LocalGameSession.create({ bots: 0 });
  try {
    for (let tick = 0; tick < 120; tick++) session.step();
    const start = session.snapshot().participants[0]!.character.body.position;
    let maxDistance = 0;
    for (let tick = 0; tick < 120; tick++) {
      session.step({
        seq: tick,
        moveX: 0,
        moveZ: 0,
        jumpPressed: false,
        abilities: { ...NO_ABILITIES, dashPressed: tick === 0 },
      });
      const position =
        session.snapshot().participants[0]!.character.body.position;
      const distance = Math.hypot(position.x - start.x, position.z - start.z);
      if (tick === 0) expect(distance).toBeLessThan(0.2);
      maxDistance = Math.max(maxDistance, distance);
    }
    expect(maxDistance).toBeGreaterThan(3.5);
    expect(maxDistance).toBeLessThan(4.5);
    console.log(JSON.stringify({ groundedDashMaxDistanceM: maxDistance }));
  } finally {
    session.dispose();
  }
});

it('reaches a target beyond the old four metres but respects the new six metre limit', async () => {
  for (const distance of [5.5, 6.5]) {
    const f = await fixture();
    try {
      f.b.reset({ x: 0, y: 0.7, z: distance });
      for (let i = 0; i < 30; i++) f.step();
      for (let i = 0; i < 10; i++) f.step({ peeHeld: true });
      if (distance < 6)
        expect(f.b.snapshot().body.velocity.z).toBeGreaterThan(0.5);
      else {
        expect(Math.abs(f.b.snapshot().body.velocity.z)).toBeLessThan(0.01);
        expect(f.combat.snapshot().streams[0]!.end.z).toBeCloseTo(6, 1);
      }
    } finally {
      f.dispose();
    }
  }
});

it('dashes in movement intent immediately when reversing, without waiting for torso rotation', async () => {
  const f = await fixture();
  try {
    const command: PlayerInput = {
      seq: 1000,
      moveX: -1,
      moveZ: 0,
      jumpPressed: false,
      abilities: { ...NO_ABILITIES, dashPressed: true },
    };
    const before = f.a.snapshot().body.velocity;
    f.a.prepareStep(command, f.combat.control('a', command));
    f.combat.step(1 / 60, f.actors, new Map([['a', command]]));
    const event = f.combat.snapshot().events.find((e) => e.kind === 'dash')!;
    expect(event.direction).toEqual({ x: -1, y: 0, z: 0 });
    expect(f.a.snapshot().body.velocity.x - before.x).toBeLessThan(-7);
    expect(Math.abs(f.a.snapshot().body.velocity.z - before.z)).toBeLessThan(
      0.01,
    );
  } finally {
    f.dispose();
  }
});

it('grants a brief protection after standing up so nearby traps cannot restart recovery immediately', async () => {
  const f = await fixture();
  try {
    f.a.applyImpact({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, true);
    let recovered = false;
    for (let tick = 0; tick < 180; tick++) {
      f.step();
      const body = f.a.snapshot();
      if (!['downed', 'recovering'].includes(body.state) && body.grounded) {
        f.step();
        expect(f.combat.snapshot().actors.a!.immunityRemaining).toBeGreaterThan(
          0.7,
        );
        recovered = true;
        break;
      }
    }
    expect(recovered).toBe(true);
  } finally {
    f.dispose();
  }
});

it('makes default pee pressure meaningfully stronger while retaining physical force, range and cooldown', async () => {
  const measurements: { speed: number; distance: number }[] = [];
  for (const config of [{ peeAcceleration: 12 }, {}]) {
    const f = await fixture(config);
    try {
      const start = f.b.snapshot().body.position.z;
      for (let i = 0; i < 30; i++) f.step({ peeHeld: true });
      measurements.push({
        speed: f.b.snapshot().body.velocity.z,
        distance: f.b.snapshot().body.position.z - start,
      });
      expect(f.combat.snapshot().config.peeRange).toBe(6);
      expect(f.combat.snapshot().config.peeCooldown).toBe(2);
      expect(f.combat.snapshot().config.peeMaxSeconds).toBe(2);
    } finally {
      f.dispose();
    }
  }
  expect(measurements[1]!.speed).toBeGreaterThan(measurements[0]!.speed * 1.5);
  expect(measurements[1]!.distance).toBeGreaterThan(
    measurements[0]!.distance * 1.5,
  );
  console.log(
    JSON.stringify({
      previousPeePush: measurements[0],
      strongerPeePush: measurements[1],
    }),
  );
});

it('holds vomit without firing, caps charge, slows movement and releases a stronger longer burst', async () => {
  const f = await fixture();
  try {
    f.step({ vomitPressed: true, vomitHeld: true });
    for (let tick = 0; tick < 100; tick++) f.step({ vomitHeld: true });
    expect(
      f.combat.snapshot().events.filter((e) => e.kind === 'vomit'),
    ).toHaveLength(0);
    expect(f.combat.actorState('a').vomitCharge).toBe(1);
    expect(f.combat.control('a').movementScale).toBe(0.35);
    f.b.reset({ x: 0, y: 0.7, z: 4.5 });
    f.step({ vomitHeld: false });
    for (let tick = 0; tick < 16; tick++) f.step();
    expect(
      f.combat.snapshot().events.find((e) => e.kind === 'vomit')?.range,
    ).toBe(6);
    expect(f.b.snapshot().body.velocity.z).toBeGreaterThan(4);
    expect(f.combat.actorState('a').cooldowns.vomit).toBeGreaterThan(3);
  } finally {
    f.dispose();
  }
});

it('a poop holds a stationary victim standing for two seconds, then lets go with brief protection', async () => {
  const f = await fixture({ trapWindup: 0.01, trapArmSeconds: 0.05 });
  try {
    f.step({ trapPressed: true });
    for (let tick = 0; tick < 5; tick++) f.step();
    const trap = f.combat.snapshot().traps[0]!;
    f.b.reset({ x: trap.position.x, y: 0.7, z: trap.position.z });
    f.step();
    for (let tick = 0; tick < 118; tick++) {
      f.step();
      expect(f.b.snapshot().state).not.toBe('downed');
      expect(f.combat.control('b').rooted).toBe(true);
    }
    for (let tick = 0; tick < 4; tick++) f.step();
    expect(f.combat.control('b')).toMatchObject({
      stunned: false,
      rooted: false,
    });
    expect(f.combat.actorState('b').immunityRemaining).toBeGreaterThan(0.7);
  } finally {
    f.dispose();
  }
});

it('pushes a nearby enemy over three metres with a dash without knocking them down', async () => {
  const f = await fixture();
  try {
    // Behind the attacker, so only the radial push moves the target.
    f.b.reset({ x: 0, y: 0.7, z: -1.5 });
    for (let tick = 0; tick < 30; tick++) f.step();
    const start = f.b.snapshot().body.position.z;
    f.step({ dashPressed: true });
    for (let tick = 0; tick < 120; tick++) {
      f.step();
      expect(f.b.snapshot().state).not.toBe('downed');
    }
    const pushed = start - f.b.snapshot().body.position.z;
    expect(pushed).toBeGreaterThan(3);
    expect(pushed).toBeLessThan(4.5);
  } finally {
    f.dispose();
  }
});
