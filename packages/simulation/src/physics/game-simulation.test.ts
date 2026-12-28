import { expect, it } from 'vitest';
import { GameSimulation } from './game-simulation';

it('runs real Rapier WASM in Node: gravity, contact, rest, reset, ownership and disposal', async () => {
  const sim = await GameSimulation.create();
  try {
    const initial = sim.snapshot();
    expect(initial.body.position.y).toBe(5);
    for (let i = 0; i < 20; i++) sim.step();
    expect(sim.snapshot().body.position.y).toBeLessThan(5);
    expect(sim.snapshot().body.velocity.y).toBeLessThan(0);
    let minimumY = Infinity;
    for (let i = 0; i < 580; i++) {
      sim.step();
      minimumY = Math.min(minimumY, sim.snapshot().body.position.y);
    }
    expect(minimumY).toBeGreaterThan(0.45);
    expect(sim.snapshot().body.position.y).toBeCloseTo(0.5, 2);
    expect(Math.abs(sim.snapshot().body.velocity.y)).toBeLessThan(0.01);
    expect(sim.snapshot().tick).toBe(600);
    const detached = sim.snapshot();
    detached.body.position.y = 999;
    expect(sim.snapshot().body.position.y).toBeLessThan(1);
    sim.reset();
    expect(sim.snapshot()).toEqual(initial);
    sim.step();
    expect(sim.snapshot().body.velocity.y).toBeLessThan(0);
  } finally {
    sim.dispose();
  }
  sim.dispose();
  expect(() => sim.step()).toThrow('disposed');
});

it('validates config before allocating the world', async () => {
  for (const overrides of [
    { gravity: NaN },
    { fixedDelta: 0 },
    { mass: -1 },
    { restitution: 2 },
    { spawnHeight: 0.2 },
  ]) {
    await expect(GameSimulation.create(overrides)).rejects.toThrow(RangeError);
  }
});
