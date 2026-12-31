import RAPIER from '@dimforge/rapier3d-compat';
import { expect, it } from 'vitest';
import {
  FACTORY_CONFIG,
  FACTORY_SPAWNS,
  FACTORY_SURFACES,
  FACTORY_SOLIDS,
  factoryContains,
  FACTORY_STATIONS,
  factoryHeight,
  factoryTop,
  factoryWalkable,
  factoryLedge,
} from '@sh/shared';
import { createLabWorld } from '../physics/lab-world';
import { DEFAULT_CHARACTER } from '@sh/shared';
import { FactoryArenaPhysics } from './factory-arena-physics';
import { FACTORY_NAVIGATION, factorySteer } from './factory-navigation';
import { arenaRoute } from './arena-navigation';
import { LocalGameSession } from '../gameplay/local-game-session';
import { CharacterSimulation } from '../characters/character-simulation';

it('uses real octagonal corners, four open fall sectors and lower recoverable landings', () => {
  const H = FACTORY_CONFIG.height;
  expect(factoryHeight(0, 0)).toBeCloseTo(0.5 * H);
  expect(factoryHeight(4.9 * H, 3.9 * H)).toBeNull();
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      expect(factoryHeight(x * 5.5 * H, z * 5 * H)).toBeNull();
      expect(factoryHeight(x * 7.5 * H, z * 7.2 * H)).toBeCloseTo(-1.5 * H);
    }
  expect(factoryHeight(30, 0)).toBeNull();
  for (const p of FACTORY_SPAWNS)
    expect(factoryWalkable(p.x, p.z, p.y - 1.4, 0.5), JSON.stringify(p)).toBe(
      true,
    );
});

it('keeps the same floors and obstacles on spatial cell and polygon boundaries', () => {
  function referenceHeight(x: number, z: number, below: number) {
    let height: number | null = null;
    for (const part of FACTORY_SURFACES) {
      const y = factoryTop(part, x, z);
      if (y <= below + 0.05 && factoryContains(part, x, z))
        height = Math.max(height ?? -Infinity, y);
    }
    return height;
  }
  const samples = [...FACTORY_SURFACES, ...FACTORY_SOLIDS].flatMap((part) => [
    ...part.polygon,
  ]);
  for (let x = -24; x <= 24; x += 4)
    for (let z = -20; z <= 20; z += 4) samples.push([x, z]);
  for (const [x, z] of samples) {
    for (const below of [-2, 0, 0.7, 1.4, Infinity])
      expect(factoryHeight(x, z, below)).toBe(referenceHeight(x, z, below));
    const y = referenceHeight(x, z, Infinity);
    if (y === null) continue;
    const referenceWalkable = [
      [0, 0],
      [0.4, 0],
      [-0.4, 0],
      [0, 0.4],
      [0, -0.4],
    ].every(([dx = 0, dz = 0]) => {
      const px = x + dx,
        pz = z + dz;
      const height = referenceHeight(px, pz, y + 0.3);
      return (
        height !== null &&
        Math.abs(height - y) <= 0.3 &&
        !FACTORY_SOLIDS.some(
          (part) =>
            factoryContains(part, px, pz) && factoryTop(part, px, pz) > y + 0.2,
        )
      );
    });
    expect(factoryWalkable(x, z, y)).toBe(referenceWalkable);
  }
});

it('Rapier rays agree with the shared ramp surfaces and never find a hidden base', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER, false);
  try {
    new FactoryArenaPhysics(world);
    world.step();
    for (const part of FACTORY_SURFACES.filter((p) => p.role === 'ramp')) {
      const x =
        part.polygon.reduce((s, p) => s + p[0], 0) / part.polygon.length;
      const z =
        part.polygon.reduce((s, p) => s + p[1], 0) / part.polygon.length;
      const ray = world.castRay(
        new RAPIER.Ray({ x, y: 5, z }, { x: 0, y: -1, z: 0 }),
        10,
        true,
      );
      expect(ray, part.id).not.toBeNull();
      expect(5 - ray!.timeOfImpact, part.id).toBeCloseTo(
        factoryTop(part, x, z),
        3,
      );
    }
    expect(
      world.castRay(
        new RAPIER.Ray({ x: 8, y: 5, z: 7 }, { x: 0, y: -1, z: 0 }),
        20,
        true,
      ),
    ).toBeNull();
  } finally {
    world.free();
  }
});

it('connects initial spawns, both stations and all recovery platforms by walkable graph edges', () => {
  const origin = { x: 0, y: 1.4, z: 0 };
  const targets = [
    ...FACTORY_SPAWNS.map((p) => ({ ...p, y: factoryHeight(p.x, p.z)! + 0.7 })),
    ...FACTORY_STATIONS.map((s) => ({ ...s.position, y: s.position.y + 0.7 })),
    ...FACTORY_SURFACES.filter(
      (s) => s.id.startsWith('recovery-') && s.role === 'floor',
    ).map((s) => ({
      x: s.polygon.reduce((v, p) => v + p[0], 0) / s.polygon.length,
      y: s.top + 0.7,
      z: s.polygon.reduce((v, p) => v + p[1], 0) / s.polygon.length,
    })),
  ];
  for (const to of targets) {
    const route = arenaRoute(origin, to, FACTORY_NAVIGATION);
    expect(route.length, JSON.stringify(to)).toBeGreaterThanOrEqual(1);
    expect(Math.hypot(route[0]!.x, route[0]!.z)).toBeLessThan(2);
    expect(
      Math.hypot(route.at(-1)!.x - to.x, route.at(-1)!.z - to.z),
    ).toBeLessThan(2.1);
  }
});

it('drives a dynamic character over a station ramp without teleportation or forced jumping', async () => {
  const game = await LocalGameSession.create({ arena: 'loot', bots: 0 });
  try {
    const target = FACTORY_STATIONS[0]!.position;
    let closest = Infinity;
    for (let tick = 0; tick < 1500; tick++) {
      const own = game.snapshot().participants[0]!.character.body.position;
      const waypoint =
        factorySteer(own, { ...target, y: target.y + 0.7 }) ?? target;
      const dx = waypoint.x - own.x,
        dz = waypoint.z - own.z,
        d = Math.hypot(dx, dz);
      closest = Math.min(
        closest,
        Math.hypot(own.x - target.x, own.z - target.z),
      );
      if (closest < 1) break;
      game.step({
        seq: tick,
        moveX: d > 0.1 ? dx / d : 0,
        moveZ: d > 0.1 ? dz / d : 0,
        jumpPressed: false,
      });
    }
    for (let tick = 1500; tick < 1680; tick++)
      game.step({ seq: tick, moveX: 0, moveZ: 0, jumpPressed: false });
    expect(closest).toBeLessThan(1);
    expect(game.snapshot().participants[0]!.falls).toBe(0);
    expect(
      game.snapshot().participants[0]!.character.body.position.y,
    ).toBeGreaterThan(target.y + 0.5);
  } finally {
    game.dispose();
  }
});

it('exposes graspable floor lips but does not grab internal joins', () => {
  const H = FACTORY_CONFIG.height;
  expect(
    factoryLedge(
      { x: 0, y: 0.5 * H - 0.2, z: 4 * H + 0.3 },
      { x: 0, y: -1, z: 0 },
    ),
  ).toBeNull(); // shortcut joins center
  expect(
    factoryLedge(
      { x: 2.5 * H, y: 0.5 * H - 0.2, z: 4 * H + 0.3 },
      { x: 0, y: -1, z: 0 },
    ),
  ).not.toBeNull();
});

it('hangs from walls only when pushing toward them, or when falling into a deep drop', () => {
  const H = FACTORY_CONFIG.height;
  const down = { x: 0, y: -1, z: 0 };
  // Cover standing on the west floor: its top is 1.4 m above solid ground.
  const beside = { x: -12.8 * H, y: 1.2, z: 5.3 * H - 0.4 };
  expect(factoryLedge(beside, down)).toBeNull();
  expect(factoryLedge(beside, down, { x: 0, z: -1 })).toBeNull();
  expect(factoryLedge(beside, down, { x: 0, z: 1 })?.anchor.y).toBeCloseTo(H);
  // The outer rail saves a fall outside, but never throws an inside player over it.
  const rail = 0.85 * H;
  expect(
    factoryLedge({ x: -15 * H - 0.4, y: rail - 0.2, z: 0 }, down)?.anchor.y,
  ).toBeCloseTo(rail);
  expect(
    factoryLedge({ x: -14.7 * H + 0.4, y: rail - 0.2, z: 0 }, down, {
      x: -1,
      z: 0,
    }),
  ).toBeNull();
});

it('never grips ground at the level a body already stands on', () => {
  const E = FACTORY_CONFIG;
  const wrong: string[] = [];
  for (let x = (-E.widthH * E.height) / 2; x < 21; x += 0.45)
    for (let z = (-E.depthH * E.height) / 2; z < 17; z += 0.45) {
      const ground = factoryHeight(x, z);
      if (ground === null) continue;
      if (
        FACTORY_SOLIDS.some(
          (p) => factoryContains(p, x, z) && factoryTop(p, x, z) > ground,
        )
      )
        continue;
      for (const above of [0.35, 0.7])
        for (const push of [
          undefined,
          { x: 1, z: 0 },
          { x: -1, z: 0 },
          { x: 0, z: 1 },
          { x: 0, z: -1 },
        ]) {
          const grip = factoryLedge(
            { x, y: ground + above, z },
            { x: 0, y: -1, z: 0 },
            push,
          );
          if (grip && grip.anchor.y < ground + 0.35)
            wrong.push(`${x.toFixed(2)},${z.toFixed(2)} +${above}`);
        }
    }
  expect(wrong).toEqual([]);
});

it('climbs from below the floor over the rail that stands on its lip', async () => {
  const H = FACTORY_CONFIG.height;
  const world = await createLabWorld(DEFAULT_CHARACTER, false);
  new FactoryArenaPhysics(world);
  const c = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    position: { x: -8 * H, y: -0.4, z: -12 * H - 0.6 },
  });
  try {
    let seq = 0;
    let caught = 0;
    for (let tick = 0; tick < 150; tick++) {
      c.prepareStep({ seq: seq++, moveX: 0, moveZ: 0, jumpPressed: tick > 5 });
      world.step();
      c.finishStep();
      const body = c.snapshot().body;
      const grip = factoryLedge(body.position, body.velocity);
      if (grip && c.grabLedge(grip.anchor, grip.inward, grip.clear)) {
        caught++;
        expect(grip.anchor.y).toBe(0);
        expect(grip.clear).toBeCloseTo(0.85 * H);
      }
    }
    expect(caught).toBe(1);
    expect(c.snapshot().body.position.z).toBeGreaterThan(-12 * H);
    expect(c.snapshot().body.position.y).toBeGreaterThan(0.5);
  } finally {
    c.dispose();
    world.free();
  }
});

it('walks up from a lower recovery shelf using the same dynamic controller', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER, false);
  new FactoryArenaPhysics(world);
  const H = FACTORY_CONFIG.height;
  const actor = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    id: 'recovery',
    position: { x: 7.5 * H, y: -1.5 * H + 0.7, z: 7.2 * H },
  });
  let closest = Infinity;
  try {
    const target = { x: 7.5 * H, y: 0.1875 * H + 0.7, z: 0 };
    for (let seq = 0; seq < 1200; seq++) {
      const p = actor.snapshot().body.position;
      const waypoint = factorySteer(p, target) ?? target;
      const dx = waypoint.x - p.x,
        dz = waypoint.z - p.z,
        d = Math.hypot(dx, dz);
      closest = Math.min(closest, Math.hypot(p.x - target.x, p.z - target.z));
      if (closest < 0.8 && p.y > 0.5) break;
      actor.prepareStep({
        seq,
        moveX: seq < 60 ? 0 : dx / Math.max(d, 1),
        moveZ: seq < 60 ? 0 : dz / Math.max(d, 1),
        jumpPressed: false,
      });
      world.step();
      actor.finishStep();
    }
    expect(closest).toBeLessThan(0.8);
    expect(actor.snapshot().body.position.y).toBeGreaterThan(0.5);
  } finally {
    actor.dispose();
    world.free();
  }
});

it('measures the running jump used to size greybox connections', async () => {
  const actor = await CharacterSimulation.create({ groundHalfExtent: 30 });
  try {
    for (let seq = 0; seq < 120; seq++)
      actor.step({ seq, moveX: 0, moveZ: 1, jumpPressed: false });
    const start = actor.snapshot().body.position;
    let rise = 0,
      flight = 0,
      range = 0;
    for (let seq = 120; seq < 240; seq++) {
      actor.step({ seq, moveX: 0, moveZ: 1, jumpPressed: seq === 120 });
      const s = actor.snapshot();
      rise = Math.max(rise, s.body.position.y - start.y);
      flight++;
      range = s.body.position.z - start.z;
      if (seq > 120 && s.grounded) break;
    }
    console.log('factory running jump', {
      heightM: rise,
      rangeM: range,
      flightSeconds: flight / 60,
    });
    expect(rise).toBeGreaterThan(0.9);
    expect(rise).toBeLessThan(1.3);
    expect(range).toBeGreaterThan(2.5);
    expect(range).toBeLessThan(5);
  } finally {
    actor.dispose();
  }
});

it('supports shared human controllers and advances three ordinary bot inputs without corrupting bodies', async () => {
  const online = await LocalGameSession.create({
    arena: 'loot',
    humans: 2,
    bots: 2,
  });
  expect(online.snapshot().participants.filter((p) => !p.isBot)).toHaveLength(
    2,
  );
  online.dispose();
  const game = await LocalGameSession.create({ arena: 'loot' });
  try {
    expect(game.options.bots).toBe(3);
    expect(game.options.respawnSeconds).toBe(3);
    let peak = 0;
    const start = performance.now();
    for (let tick = 0; tick < 300; tick++) {
      game.step();
      for (const p of game.snapshot().participants) {
        expect(Number.isFinite(p.character.body.position.y)).toBe(true);
        peak = Math.max(peak, p.character.jointError);
      }
    }
    console.log('factory 5s bot smoke', {
      wallMs: performance.now() - start,
      peakJointErrorM: peak,
    });
    expect(peak).toBeLessThan(0.3);
    expect(
      game.snapshot().participants.filter((p) => (p.bot?.decisions ?? 0) > 0),
    ).toHaveLength(3);
  } finally {
    game.dispose();
  }
});
