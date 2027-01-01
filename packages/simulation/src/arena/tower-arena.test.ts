import { expect, it } from 'vitest';
import {
  DEFAULT_BOTS,
  DEFAULT_MATCH,
  FACTORY_LAYOUT,
  lootLayout,
  TOWER_LAYOUT,
  validateRoomSettings,
} from '@sh/shared';
import { factoryNavigation, FactoryNavigator } from './factory-navigation';
import { arenaRoute, arenaSteer } from './arena-navigation';
import { LocalGameSession } from '../gameplay/local-game-session';

const standing = (p: { x: number; y: number; z: number }) => ({
  ...p,
  y: p.y + 0.7,
});

it('picks La Fábrica unless the tower is asked for', () => {
  expect(lootLayout()).toBe(FACTORY_LAYOUT);
  expect(lootLayout('factory')).toBe(FACTORY_LAYOUT);
  expect(lootLayout('tower')).toBe(TOWER_LAYOUT);
  expect(factoryNavigation(TOWER_LAYOUT)).not.toBe(factoryNavigation());
});

it('stands every spawn and loot marker on open ground', () => {
  for (const p of TOWER_LAYOUT.spawns) {
    const y = TOWER_LAYOUT.height(p.x, p.z);
    expect(y, JSON.stringify(p)).not.toBeNull();
    expect(TOWER_LAYOUT.walkable(p.x, p.z, y!)).toBe(true);
  }
  for (const p of TOWER_LAYOUT.lootMarkers)
    expect(TOWER_LAYOUT.walkable(p.x, p.z, p.y, 0.5), JSON.stringify(p)).toBe(
      true,
    );
});

it('puts the bases above the walkways and the tower top above the bases', () => {
  const [west, east] = TOWER_LAYOUT.stations;
  expect(west!.position.x).toBeLessThan(0);
  expect(east!.position.x).toBeCloseTo(-west!.position.x);
  const walkway = TOWER_LAYOUT.height(-5.6 * 1.4, 0)!;
  const top = TOWER_LAYOUT.height(0, 0)!;
  expect(walkway).toBeGreaterThan(0.5);
  expect(west!.position.y).toBeGreaterThan(walkway);
  expect(top).toBeGreaterThan(west!.position.y);
  expect(TOWER_LAYOUT.rotor.floor).toBeCloseTo(top);
});

it('lets bots walk from every spawn to both bases by ramps', () => {
  const navigation = factoryNavigation(TOWER_LAYOUT);
  for (const from of TOWER_LAYOUT.spawns)
    for (const station of TOWER_LAYOUT.stations) {
      const to = standing(station.position);
      const route = arenaRoute(
        { ...from, y: TOWER_LAYOUT.height(from.x, from.z)! + 0.7 },
        to,
        navigation,
      );
      expect(
        route.length,
        `${JSON.stringify(from)} ${station.id}`,
      ).toBeGreaterThanOrEqual(1);
      expect(
        Math.hypot(route.at(-1)!.x - to.x, route.at(-1)!.z - to.z),
      ).toBeLessThan(2.1);
      expect(Math.abs(route.at(-1)!.y - station.position.y)).toBeLessThan(0.3);
    }
});

it('grabs the tower lip from a walkway jump', () => {
  const H = 1.4;
  const top = TOWER_LAYOUT.height(0, 0)!;
  // Falling just outside the tower's west face, below its lip.
  const grip = TOWER_LAYOUT.ledge(
    { x: -2.2 * H - 0.35, y: top - 0.6, z: 0 },
    { x: 1, y: -1, z: 0 },
    { x: 1, z: 0 },
  );
  expect(grip).not.toBeNull();
  expect(grip!.anchor.y).toBeCloseTo(top);
  expect(grip!.inward.x).toBeGreaterThan(0.9);
});

it('runs El Botín on the tower with bots and keeps bodies sound', async () => {
  const game = await LocalGameSession.create({
    arena: 'loot',
    lootMap: 'tower',
  });
  try {
    expect(game.options.lootMap).toBe('tower');
    let peak = 0;
    for (let tick = 0; tick < 300; tick++) {
      game.step();
      for (const p of game.snapshot().participants) {
        expect(Number.isFinite(p.character.body.position.y)).toBe(true);
        peak = Math.max(peak, p.character.jointError);
      }
    }
    expect(peak).toBeLessThan(0.3);
    expect(game.snapshot().loot?.items).toHaveLength(1);
  } finally {
    game.dispose();
  }
});

it('steers a bot navigator over the tower graph', () => {
  const navigator = new FactoryNavigator(TOWER_LAYOUT);
  const from = { x: -12 * 1.4, y: 0.7, z: -9 * 1.4 };
  const to = standing(TOWER_LAYOUT.stations[0]!.position);
  expect(navigator.steer(from, to, 0, 1 / 60)).not.toBeNull();
});

it('walks a dynamic character up the ramps to a base without jumping', async () => {
  const game = await LocalGameSession.create({
    arena: 'loot',
    lootMap: 'tower',
    bots: 0,
  });
  try {
    const navigation = factoryNavigation(TOWER_LAYOUT);
    const target = TOWER_LAYOUT.stations[0]!.position;
    let closest = Infinity;
    for (let tick = 0; tick < 1800; tick++) {
      const own = game.snapshot().participants[0]!.character.body.position;
      const waypoint = arenaSteer(own, standing(target), navigation) ?? target;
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
    for (let tick = 1800; tick < 1980; tick++)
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

it('accepts only known maps in room settings', () => {
  const settings = {
    bots: 3,
    arena: 'loot' as const,
    botConfig: DEFAULT_BOTS,
    match: DEFAULT_MATCH,
  };
  expect(() =>
    validateRoomSettings({ ...settings, lootMap: 'tower' }),
  ).not.toThrow();
  expect(() =>
    validateRoomSettings({ ...settings, lootMap: 'castle' as never }),
  ).toThrow();
});

it('never lets the loot carrier catch a ramp edge, on either map', () => {
  let found = 0;
  for (const layout of [FACTORY_LAYOUT, TOWER_LAYOUT])
    for (const ramp of layout.surfaces.filter((p) => p.role === 'ramp')) {
      const poly = ramp.polygon;
      const cx = poly.reduce((n, v) => n + v[0], 0) / poly.length;
      const cz = poly.reduce((n, v) => n + v[1], 0) / poly.length;
      for (let i = 0; i < poly.length; i++) {
        const [ax, az] = poly[i]!,
          [bx, bz] = poly[(i + 1) % poly.length]!;
        const mx = (ax + bx) / 2,
          mz = (az + bz) / 2;
        const len = Math.hypot(mx - cx, mz - cz);
        const nx = (cx - mx) / len,
          nz = (cz - mz) / len;
        const lip = ramp.top + ramp.slopeX * mx + ramp.slopeZ * mz;
        const position = { x: mx - nx * 0.35, y: lip - 0.5, z: mz - nz * 0.35 };
        const velocity = { x: 0, y: -2, z: 0 };
        const push = { x: nx, z: nz };
        const free = layout.ledge(position, velocity, push);
        if (!free || Math.abs(free.anchor.y - lip) > 0.05) continue;
        found++;
        const carried = layout.ledge(position, velocity, undefined, false);
        expect(
          carried === null || Math.abs(carried.anchor.y - lip) > 0.05,
          `${layout.id} ${ramp.id}`,
        ).toBe(true);
      }
    }
  // The check must have met real ramp lips to mean anything.
  expect(found).toBeGreaterThan(0);
});
