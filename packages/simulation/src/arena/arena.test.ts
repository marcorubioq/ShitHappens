import RAPIER from '@dimforge/rapier3d-compat';
import { expect, it } from 'vitest';
import {
  DEFAULT_CHARACTER,
  arenaHeight,
  arenaLedge,
  ARENA_HOLES,
  ARENA_EXTENT,
  ARENA_ICE,
  ARENA_BOXES,
  ARENA_NODES,
  ARENA_LINKS,
  arenaWalkable,
  ARENA_SPRING,
  ARENA_SPAWNS,
  DEFAULT_BOTS,
} from '@sh/shared';

import { ArenaPhysics } from './arena-physics';
import { createLabWorld } from '../physics/lab-world';
import { CharacterSimulation } from '../characters/character-simulation';
import { arenaRoute, arenaSteer } from './arena-navigation';
import { KoTracker } from './ko-tracker';
import { BotBrain } from '../bots/bot-brain';

it('matches the enlarged arena surfaces and leaves every hole physically open', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER, false);
  new ArenaPhysics(world);
  try {
    world.step();
    expect(ARENA_EXTENT).toBe(16);
    expect(ARENA_BOXES).toHaveLength(0);
    expect(arenaHeight(0, 0)).toBe(0);
    expect(
      world.castRay(
        new RAPIER.Ray({ x: -4.5, y: 1.2, z: 3 }, { x: 1, y: 0, z: 0 }),
        9,
        true,
      ),
    ).toBeNull();
    expect(ARENA_NODES.every((n) => n.y === 0)).toBe(true);
    expect(
      ARENA_LINKS.every(
        ([a, b]) =>
          a >= 0 && b >= 0 && a < ARENA_NODES.length && b < ARENA_NODES.length,
      ),
    ).toBe(true);
    expect(
      arenaLedge({ x: 5.3, y: 2.1, z: 3 }, { x: 0, y: -2, z: 0 }),
    ).toBeNull();
    expect(
      arenaLedge({ x: 2.3, y: 4.6, z: 0 }, { x: 0, y: -2, z: 0 }),
    ).toBeNull();
    for (const h of ARENA_HOLES) {
      const x = (h.minX + h.maxX) / 2,
        z = (h.minZ + h.maxZ) / 2;
      expect(arenaHeight(x, z)).toBeNull();
      expect(
        world.castRay(
          new RAPIER.Ray({ x, y: 8, z }, { x: 0, y: -1, z: 0 }),
          20,
          true,
        ),
      ).toBeNull();
    }
    for (const p of [
      { x: 0, z: 0 },
      { x: 4, z: 3 },
      { x: 12, z: 12 },
      { x: -12, z: -3.5 },
    ]) {
      const hit = world.castRay(
        new RAPIER.Ray({ ...p, y: 8 }, { x: 0, y: -1, z: 0 }),
        20,
        true,
      )!;
      expect(8 - hit.timeOfImpact).toBeCloseTo(arenaHeight(p.x, p.z)!, 3);
    }
    expect(arenaHeight(17, 0)).toBeNull();
  } finally {
    world.free();
  }
});
it('falls through an interior hole without a hidden collider or floor', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER, false);
  new ArenaPhysics(world);
  const c = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    position: { x: 8, y: 1.5, z: 0 },
  });
  try {
    for (let i = 0; i < 150; i++) {
      c.prepareStep();
      world.step();
      c.finishStep();
    }
    expect(c.snapshot().body.position.y).toBeLessThan(-8);
    expect(c.snapshot().state).toBe('fallen');
  } finally {
    c.dispose();
    world.free();
  }
});
it('holds a ledge physically, unlocks climbing after three seconds and releases on attacks', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER, false);
  new ArenaPhysics(world);
  const c = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    position: { x: 16.3, y: -0.4, z: 3 },
  });
  let seq = 0;
  const step = (jump = false) => {
    c.prepareStep({ seq: seq++, moveX: 0, moveZ: 0, jumpPressed: jump });
    world.step();
    c.finishStep();
  };
  try {
    for (let i = 0; i < 3; i++) step();
    expect(c.grabLedge({ x: 16.38, y: 0, z: 3 }, { x: -1, y: 0, z: 0 })).toBe(
      true,
    );
    for (let i = 0; i < 20; i++) step();
    expect(c.snapshot().state).toBe('hanging');
    expect(c.snapshot().grip?.ready).toBe(false);
    // An early press waits for the half second instead of being lost.
    step(true);
    expect(c.snapshot().grip).toBeDefined();
    for (let i = 0; i < 8; i++) step();
    expect(c.snapshot().grip).toBeDefined();
    for (let i = 0; i < 2; i++) step();
    expect(c.snapshot().grip).toBeUndefined();
    let highest = 0;
    for (let i = 0; i < 90; i++) {
      step();
      highest = Math.max(highest, c.snapshot().body.position.y);
    }
    expect(highest).toBeGreaterThan(1);
    expect(c.snapshot().body.position.x).toBeLessThan(16);
    c.reset({ x: 16.3, y: -0.4, z: 3 });
    for (let i = 0; i < 3; i++) step();
    c.grabLedge({ x: 16.38, y: 0, z: 3 }, { x: -1, y: 0, z: 0 });
    c.addCombatForce({ x: 720, y: 0, z: 0 });
    expect(c.snapshot().grip).toBeUndefined();
    c.reset({ x: 16.3, y: -0.4, z: 3 });
    for (let i = 0; i < 3; i++) step();
    c.grabLedge({ x: 16.38, y: 0, z: 3 }, { x: -1, y: 0, z: 0 });
    c.applyImpact({ x: 100, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, false);
    expect(c.snapshot().grip).toBeUndefined();
    expect(world.impulseJoints.len()).toBe(4);
  } finally {
    c.dispose();
    world.free();
  }
});
it('launches from the trampoline once per contact and reduces traction only on ice', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER, false);
  const arena = new ArenaPhysics(world);
  const c = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    position: { x: ARENA_SPRING.x, y: 1.4, z: ARENA_SPRING.z },
  });
  let max = 0;
  try {
    for (let i = 0; i < 120; i++) {
      c.prepareStep();
      arena.step(1 / 60, [{ id: 'player', character: c, respawning: false }]);
      world.step();
      c.finishStep();
      max = Math.max(max, c.snapshot().body.position.y);
    }
    expect(max).toBeGreaterThan(3);
    expect(arena.traction({ x: ARENA_ICE.x, y: 0.7, z: ARENA_ICE.z })).toBe(
      0.12,
    );
    expect(arena.traction({ x: 0, y: 5.7, z: 0 })).toBe(1);
    expect(ARENA_SPAWNS.every((p) => !arena.dangerous(p))).toBe(true);
  } finally {
    c.dispose();
    world.free();
  }
});
it('routes around holes through an open center with no floating upper nodes or ledges', () => {
  const path = arenaRoute({ x: -12, y: 0.7, z: 0 }, { x: 12, y: 0.7, z: 0 });
  expect(path.length).toBeGreaterThan(2);
  expect(path.every((p) => p.y === 0 && arenaWalkable(p.x, p.z, 0))).toBe(true);
  expect(
    arenaSteer({ x: -3, y: 0.7, z: 3 }, { x: 0, y: 0.7, z: 3 }),
  ).toBeNull();
  expect(
    arenaLedge({ x: 16.3, y: -0.4, z: 0 }, { x: 1, y: -2, z: 0 }),
  ).not.toBeNull();
  expect(
    arenaLedge({ x: 15.7, y: 0.5, z: 0 }, { x: 1, y: -2, z: 0 }),
  ).toBeNull();
  expect(
    arenaLedge({ x: 16.3, y: -0.4, z: 0 }, { x: 1, y: 2, z: 0 }),
  ).toBeNull();
});
it('the rotating bar transfers contact motion into a dynamic character', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER, false),
    arena = new ArenaPhysics(world);
  const c = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    position: { x: 4.3, y: 0.7, z: 0.5 },
  });
  try {
    let peak = 0;
    for (let i = 0; i < 180; i++) {
      c.prepareStep(undefined, { stunned: true });
      arena.step(1 / 60, [{ id: 'c', character: c, respawning: false }]);
      world.step();
      c.finishStep();
      const v = c.snapshot().body.velocity;
      peak = Math.max(peak, Math.hypot(v.x, v.z));
    }
    expect(peak).toBeGreaterThan(1);
  } finally {
    c.dispose();
    world.free();
  }
});
it('ice preserves more sliding distance than ordinary ground after the same impulse', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER, false),
    arena = new ArenaPhysics(world);
  const ice = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
      position: { x: ARENA_ICE.x, y: 0.8, z: ARENA_ICE.z },
    }),
    normal = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
      position: { x: -12, y: 0.8, z: ARENA_ICE.z },
    });
  try {
    for (let i = 0; i < 60; i++) {
      ice.prepareStep();
      normal.prepareStep();
      world.step();
      ice.finishStep();
      normal.finishStep();
    }
    ice.applyImpact({ x: 0, y: 0, z: 200 }, { x: 0, y: 0, z: 0 }, false);
    normal.applyImpact({ x: 0, y: 0, z: 200 }, { x: 0, y: 0, z: 0 }, false);
    for (let i = 0; i < 60; i++) {
      ice.prepareStep(undefined, {
        traction: arena.traction(ice.snapshot().body.position),
      });
      normal.prepareStep();
      world.step();
      ice.finishStep();
      normal.finishStep();
    }
    expect(
      ice.snapshot().body.position.z - normal.snapshot().body.position.z,
    ).toBeGreaterThan(0.4);
  } finally {
    ice.dispose();
    normal.dispose();
    world.free();
  }
});
it('a bot can enter the former central block footprint on the real base floor', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER, false);
  new ArenaPhysics(world);
  const c = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    id: 'player-1',
    position: { x: -6, y: 1.2, z: 3 },
  });
  const brain = new BotBrain(
    'player-1',
    { ...DEFAULT_BOTS, reactionSeconds: 0 },
    1 / 60,
  );
  let nearest = Infinity;
  try {
    for (let i = 0; i < 900; i++) {
      const own = c.snapshot();
      const target = {
        ...own,
        body: { ...own.body, position: { x: 0, y: 0.7, z: 3 } },
      };
      c.prepareStep(
        brain.input(
          i,
          own,
          [
            {
              id: 'target',
              name: 'target',
              color: '#fff',
              isBot: false,
              character: target,
              bot: null,
              generation: 0,
              respawning: false,
              respawnRemaining: 0,
              falls: 0,
            },
          ],
          (x, z) => arenaWalkable(x, z, 0),
          ARENA_EXTENT,
          false,
          arenaSteer,
        ),
      );
      world.step();
      c.finishStep();
      const p = c.snapshot().body.position;
      nearest = Math.min(nearest, Math.hypot(p.x, p.z - 3));
      if (nearest < 1.8) break;
    }
    expect(nearest).toBeLessThan(1.8);
    for (let i = 0; i < 90; i++) {
      c.prepareStep();
      world.step();
      c.finishStep();
    }
    expect(c.snapshot().body.position.y).toBeCloseTo(0.7, 1);
    expect(c.snapshot().grounded).toBe(true);
  } finally {
    c.dispose();
    world.free();
  }
});
it('catches a lip from a full arm away and just past a corner, but not beyond', () => {
  const down = { x: 0, y: -2, z: 0 };
  expect(arenaLedge({ x: 17.1, y: -1.3, z: 0 }, down)).not.toBeNull();
  expect(arenaLedge({ x: 17.3, y: -0.4, z: 0 }, down)).toBeNull();
  expect(arenaLedge({ x: 16.5, y: -1.5, z: 0 }, down)).toBeNull();
  const corner = arenaLedge({ x: 16.4, y: -0.4, z: 16.3 }, down);
  expect(corner).not.toBeNull();
  expect(
    Math.max(Math.abs(corner!.anchor.x), Math.abs(corner!.anchor.z)),
  ).toBeCloseTo(16.38);
  expect(
    Math.min(Math.abs(corner!.anchor.x), Math.abs(corner!.anchor.z)),
  ).toBeCloseTo(15.7);
});
it('lets a fall through the middle of a hole kill', () => {
  const down = { x: 0, y: -2, z: 0 };
  expect(arenaLedge({ x: -8.5, y: -0.4, z: 0 }, down)).toBeNull();
  expect(arenaLedge({ x: -9.05, y: -0.4, z: 0 }, down)).toBeNull();
  expect(arenaLedge({ x: -9.2, y: -0.4, z: 0 }, down)).not.toBeNull();
});
it('grips interior hole lips toward solid ground and keeps spawns away from holes', () => {
  for (const h of ARENA_HOLES) {
    const grip = arenaLedge(
      { x: h.minX + 0.3, y: -0.4, z: (h.minZ + h.maxZ) / 2 },
      { x: 1, y: -2, z: 0 },
    );
    expect(grip).not.toBeNull();
    expect(grip!.inward.x).toBe(-1);
  }
  for (const p of ARENA_SPAWNS)
    expect(arenaWalkable(p.x, p.z, arenaHeight(p.x, p.z)!, 0.8)).toBe(true);
});
it('keeps a fall for the trap owner over later hits, until the window after getting loose ends', () => {
  const kos = new KoTracker();
  kos.hit('b', 'c', 0, 0);
  kos.trapped('b', 'a', 0, 3);
  kos.hit('b', 'c', 0, 2);
  kos.fall('b', 0, 8.9);
  expect([kos.score('a'), kos.score('c')]).toEqual([1, 0]);
  kos.clearLife('b');
  kos.trapped('b', 'a', 1, 12);
  kos.hit('b', 'c', 1, 18.5);
  kos.fall('b', 1, 19);
  expect([kos.score('a'), kos.score('c')]).toEqual([1, 1]);
  // Your own trap earns nothing and does not erase the rival who pushed you.
  kos.clearLife('b');
  kos.hit('b', 'c', 2, 20);
  kos.trapped('b', 'b', 2, 22);
  kos.fall('b', 2, 23);
  expect([kos.score('b'), kos.score('c')]).toEqual([0, 2]);
});
it('awards one KO to the last hostile hit only within the current life and six-second window', () => {
  const kos = new KoTracker();
  kos.hit('b', 'a', 0, 0);
  kos.hit('b', 'c', 0, 1);
  kos.fall('b', 0, 3);
  kos.fall('b', 0, 4);
  expect(kos.score('a')).toBe(0);
  expect(kos.score('c')).toBe(1);
  expect(kos.snapshot()).toHaveLength(1);
  kos.clearLife('b');
  kos.hit('b', 'a', 1, 4);
  kos.fall('b', 1, 11);
  expect(kos.score('a')).toBe(0);
  kos.hit('b', 'a', 1, 12);
  kos.fall('b', 2, 13);
  expect(kos.score('a')).toBe(0);
  kos.reset();
  expect(kos.snapshot()).toEqual([]);
  expect(kos.score('c')).toBe(0);
});
