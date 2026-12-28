import { expect, it } from 'vitest';
import { DEFAULT_CHARACTER, FART_DEFAULTS } from '@sh/shared';
import type { CharacterSnapshot, Vector3 } from '@sh/shared';
import { FartAbility, type FartActor } from './fart-ability';

function actor(grounded = true) {
  const impulses: Vector3[] = [];
  const snapshot: CharacterSnapshot = {
    tick: 0,
    body: {
      id: 'test',
      position: { x: 0, y: 1, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
    limbs: [],
    state: grounded ? 'grounded' : 'airborne',
    grounded,
    tilt: 0,
    facing: 0,
    jumps: 0,
    force: { x: 0, y: 0, z: 0 },
    jointError: 0,
    bodies: 1,
    joints: 0,
    config: DEFAULT_CHARACTER,
  };
  const target: FartActor = {
    snapshot: () => snapshot,
    impulse: (value) => impulses.push(value),
  };
  return { target, snapshot, impulses };
}
it('anticipates, applies one impulse and quadratic falloff, and respects occlusion and cooldown', () => {
  const a = actor();
  const ability = new FartAbility(1);
  const values: Vector3[][] = [[], [], [], []];
  const targets = [1, 2, 4, -1].map((x, i) => ({
    position: { x, y: 1, z: 0 },
    impulse: (v: Vector3) => values[i]!.push(v),
  }));
  const config = { ...FART_DEFAULTS, knockbackRadius: 4 };
  expect(ability.request(0, a.target, config)).toBe(true);
  for (let i = 0; i < 10; i++)
    ability.step(1 / 60, [a.target], targets, config, (_from, to) => to.x > 0);
  expect(a.impulses).toHaveLength(0);
  for (let i = 0; i < 80; i++)
    ability.step(1 / 60, [a.target], targets, config, (_from, to) => to.x > 0);
  expect(a.impulses).toHaveLength(1);
  expect(a.impulses[0]!.z).toBe(config.propulsion);
  expect(values[0]![0]!.x).toBeCloseTo(config.knockback * 0.75 ** 2);
  expect(values[1]![0]!.x).toBeCloseTo(config.knockback * 0.5 ** 2);
  expect(values[2]).toHaveLength(0);
  expect(values[3]).toHaveLength(0);
  expect(ability.request(0, a.target, config)).toBe(false);
});
it('allows one airborne dash, restores on landing and rejects disabled air mode', () => {
  const a = actor(false);
  const ability = new FartAbility(1);
  expect(
    ability.request(0, a.target, { ...FART_DEFAULTS, aerialDash: false }),
  ).toBe(false);
  expect(ability.request(0, a.target, { ...FART_DEFAULTS })).toBe(true);
  for (let i = 0; i < 150; i++)
    ability.step(1 / 60, [a.target], [], { ...FART_DEFAULTS }, () => true);
  expect(ability.request(0, a.target, { ...FART_DEFAULTS })).toBe(false);
  a.snapshot.grounded = true;
  ability.step(1 / 60, [a.target], [], { ...FART_DEFAULTS }, () => true);
  expect(ability.request(0, a.target, { ...FART_DEFAULTS })).toBe(true);
  ability.reset();
  expect(ability.states[0]!.age).toBe(-1);
});
