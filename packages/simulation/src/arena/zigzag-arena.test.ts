import { expect, it } from 'vitest';
import { lootLayout, ZIGZAG_LAYOUT } from '@sh/shared';
import { factoryNavigation } from './factory-navigation';
import { arenaRoute, arenaSteer } from './arena-navigation';
import { LocalGameSession } from '../gameplay/local-game-session';

const H = 1.4;
const standing = (p: { x: number; y: number; z: number }) => ({
  ...p,
  y: p.y + 0.7,
});

it('is the third El Botín map', () => {
  expect(lootLayout('zigzag')).toBe(ZIGZAG_LAYOUT);
});

it('turns half a circle onto itself, so both teams get the same run', () => {
  const [west, east] = ZIGZAG_LAYOUT.stations;
  expect(east!.position.x).toBeCloseTo(-west!.position.x);
  expect(east!.position.z).toBeCloseTo(-west!.position.z);
  // Each team's toilet stands on its own base.
  expect(west!.position.x).toBeLessThan(0);
  expect(ZIGZAG_LAYOUT.height(west!.position.x, west!.position.z)).toBeCloseTo(
    west!.position.y,
  );
  for (const [x, z] of [
    [-7.5, -10],
    [-3, -6],
    [-5.2, -1.2],
    [-11, -4.2],
  ] as const)
    expect(ZIGZAG_LAYOUT.height(-x * H, -z * H)).toBeCloseTo(
      ZIGZAG_LAYOUT.height(x * H, z * H)!,
    );
});

it('stands every spawn and loot marker on open ground, clear of the propeller', () => {
  for (const p of ZIGZAG_LAYOUT.spawns) {
    const y = ZIGZAG_LAYOUT.height(p.x, p.z);
    expect(y, JSON.stringify(p)).not.toBeNull();
    expect(ZIGZAG_LAYOUT.walkable(p.x, p.z, y!)).toBe(true);
    expect(ZIGZAG_LAYOUT.rotorHazard(p.x, p.z, 0.5)).toBe(false);
  }
  for (const p of ZIGZAG_LAYOUT.lootMarkers) {
    expect(ZIGZAG_LAYOUT.walkable(p.x, p.z, p.y, 0.5)).toBe(true);
    expect(ZIGZAG_LAYOUT.rotorHazard(p.x, p.z, 0.5)).toBe(false);
  }
});

it('climbs the stepping stones half a character height at a time', () => {
  const tops = [0.5, 1, 1.5, 2, 2.5].map((top) => top * H);
  const stones = ZIGZAG_LAYOUT.surfaces.filter((p) =>
    p.id.startsWith('stone-west-'),
  );
  expect(stones.map((p) => p.top)).toEqual(tops.map((t) => expect.closeTo(t)));
  // Each step is lower than the raised jump.
  for (let i = 1; i < tops.length; i++)
    expect(tops[i]! - tops[i - 1]!).toBeLessThan(1.2);
});

it('lets bots walk from the centre to both bases by the narrow ramps', () => {
  const navigation = factoryNavigation(ZIGZAG_LAYOUT);
  for (const from of ZIGZAG_LAYOUT.spawns)
    for (const station of ZIGZAG_LAYOUT.stations) {
      const to = standing(station.position);
      const route = arenaRoute(
        { ...from, y: ZIGZAG_LAYOUT.height(from.x, from.z)! + 0.7 },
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

it('walks a dynamic character up the zigzag to a base without jumping', async () => {
  const game = await LocalGameSession.create({
    arena: 'loot',
    lootMap: 'zigzag',
    bots: 0,
  });
  try {
    const navigation = factoryNavigation(ZIGZAG_LAYOUT);
    const target = ZIGZAG_LAYOUT.stations[0]!.position;
    let closest = Infinity;
    for (let tick = 0; tick < 2400; tick++) {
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
    for (let tick = 2400; tick < 2580; tick++)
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

it('runs El Botín on the zigzag with bots and keeps bodies sound', async () => {
  const game = await LocalGameSession.create({
    arena: 'loot',
    lootMap: 'zigzag',
  });
  try {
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
