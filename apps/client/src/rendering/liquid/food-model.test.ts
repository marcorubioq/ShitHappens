import { expect, it } from 'vitest';
import { FoodModel } from './food-model';
import { LiquidModel, type LiquidEmitter } from './model';
import { arenaHeight, arenaBaseSafe, ARENA_EXTENT } from '@sh/shared';
import { LiquidCollision } from './collision';

const emitter: LiquidEmitter = {
  id: 'food',
  generation: 0,
  origin: { x: 0, y: 0.83, z: 0 },
  direction: { x: 0, y: 0, z: 1 },
  velocity: { x: 0, y: 0, z: 0 },
  range: 2.5,
};
it('lets liquid and food fall through real arena holes instead of bouncing on an invisible floor', () => {
  const collision = new LiquidCollision(ARENA_EXTENT, [], arenaBaseSafe);
  expect(
    collision.trace(
      { x: 8, y: 0.1, z: 0 },
      { x: 8, y: -0.1, z: 0 },
      'food',
      0.02,
    ),
  ).toBeNull();
  expect(
    collision.trace(
      { x: 12, y: 0.1, z: 0 },
      { x: 12, y: -0.1, z: 0 },
      'food',
      0.02,
    ),
  ).not.toBeNull();
  const food = new FoodModel(ARENA_EXTENT, arenaHeight);
  food.update(0.05, [{ ...emitter, origin: { x: 8, y: 0.83, z: 0 } }]);
  for (let i = 0; i < 120; i++) food.update(1 / 60, []);
  const pieces = food.pieces.filter((p) => p.active);
  expect(pieces.length).toBeGreaterThan(0);
  expect(pieces.every((p) => p.y < -2 && p.bounces === 0)).toBe(true);
});
it('gives the tubular spray depth in both axes without changing the default urine profile', () => {
  const model = new LiquidModel({ gravity: 16, lift: 1 });
  model.update(
    1 / 60,
    [{ ...emitter, roundSpray: true, spread: 0.11 }],
    () => null,
  );
  const live = model.particles.filter((p) => p.active);
  const x = live.map((p) => p.position.x);
  const y = live.map((p) => p.position.y);
  expect(Math.max(...x) - Math.min(...x)).toBeGreaterThan(0.005);
  expect(Math.max(...y) - Math.min(...y)).toBeGreaterThan(0.005);
});
it('bounces food, settles it for seconds, pauses and expires without replaying emission', () => {
  const model = new FoodModel(10);
  for (let i = 0; i < 20; i++) model.update(1 / 60, [emitter]);
  const piece = model.pieces.find((p) => p.active)!;
  let bounced = false;
  for (let i = 0; i < 110; i++) {
    model.update(1 / 60, []);
    if (piece.bounces > 0 && piece.vy > 0) bounced = true;
  }
  expect(bounced).toBe(true);
  expect(piece.active).toBe(true);
  expect(piece.settled).toBe(true);
  expect(piece.bounces).toBeGreaterThan(1);
  expect(piece.y).toBeCloseTo(piece.radius + 0.012);
  const paused = structuredClone(model.pieces);
  model.update(0, []);
  expect(model.pieces).toEqual(paused);
  for (let i = 0; i < 180; i++) model.update(1 / 60, []);
  expect(model.pieces.some((p) => p.active)).toBe(false);
});
it('caps repeated food emissions, clears owners and lets pieces fall outside platform bounds', () => {
  const model = new FoodModel(0.1);
  for (let i = 0; i < 400; i++) model.update(1 / 60, [emitter]);
  expect(model.pieces).toHaveLength(192);
  expect(
    model.pieces.some((p) => p.active && p.y < -1 && p.bounces === 0),
  ).toBe(true);
  expect(model.pieces.every((p) => Number.isFinite(p.y))).toBe(true);
  model.reset('food');
  expect(model.pieces.some((p) => p.active)).toBe(false);
  model.update(1 / 30, [emitter]);
  model.reset();
  expect(model.pieces.some((p) => p.active)).toBe(false);
});
