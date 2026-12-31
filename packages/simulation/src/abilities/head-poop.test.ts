import RAPIER from '@dimforge/rapier3d-compat';
import { expect, it } from 'vitest';
import { DEFAULT_CHARACTER, NO_ABILITIES } from '@sh/shared';
import type { PlayerInput, Vector3 } from '@sh/shared';
import { createLabWorld } from '../physics/lab-world';
import { CharacterSimulation } from '../characters/character-simulation';
import { CombatSystem } from './combat-system';
import { CombatGeometry } from './combat-geometry';
import { ArenaPhysics } from '../arena/arena-physics';

async function setup(position: Vector3, ceiling = false) {
  const world = await createLabWorld(DEFAULT_CHARACTER);
  const victim = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    id: 'victim',
    position: { x: 0, y: 0.7, z: 0 },
  });
  for (let i = 0; i < 90; i++) {
    victim.prepareStep();
    world.step();
    victim.finishStep();
  }
  if (ceiling)
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(1, 0.08, 1).setTranslation(0, 1.65, 0),
    );
  const attacker = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    id: 'attacker',
    position,
  });
  const hits: string[] = [];
  const combat = new CombatSystem(
    new CombatGeometry(world),
    { trapCooldown: 0.05, ...(ceiling ? { headPoopReach: 1.6 } : {}) },
    (v, a) => hits.push(`${a}>${v}`),
  );
  const actors = [
    { id: 'attacker', character: attacker, respawning: false },
    { id: 'victim', character: victim, respawning: false },
  ];
  let seq = 0;
  const step = (press = false, jump = false) => {
    const command: PlayerInput = {
      seq: seq++,
      moveX: 0,
      moveZ: 0,
      jumpPressed: jump,
      abilities: { ...NO_ABILITIES, headPoopArmed: press },
    };
    attacker.prepareStep(command, combat.control('attacker'));
    victim.prepareStep(undefined, combat.control('victim'));
    combat.step(1 / 60, actors, new Map([['attacker', command]]));
    world.step();
    attacker.finishStep();
    victim.finishStep();
  };
  step();
  return {
    world,
    attacker,
    victim,
    combat,
    actors,
    hits,
    step,
    dispose() {
      attacker.dispose();
      victim.dispose();
      world.free();
    },
  };
}

it('drops a head poop, knocks down and interrupts the victim, rebounds by impulse and credits the attacker', async () => {
  const f = await setup({ x: 0.5, y: 1.9, z: 0 });
  try {
    const before = f.attacker.snapshot().body.position;
    f.step(true);
    expect(f.hits).toEqual(['attacker>victim']);
    expect(f.victim.snapshot().state).toBe('downed');
    expect(f.combat.control('victim').stunned).toBe(true);
    expect(f.attacker.snapshot().jumps).toBe(1);
    expect(f.attacker.snapshot().body.velocity.y).toBeGreaterThan(6);
    expect(f.attacker.snapshot().body.position.y - before.y).toBeLessThan(0.2);
    expect(f.combat.snapshot().traps).toHaveLength(0);
    expect(f.combat.snapshot().actors.attacker!.airPoopUsed).toBe(true);
    expect(
      f.combat.snapshot().events.find((event) => event.kind === 'head-poop')
        ?.targetId,
    ).toBe('victim');
    for (let i = 0; i < 12; i++) f.step(true);
    expect(f.combat.snapshot().uses.attacker!.trap).toBe(1);
    expect(f.attacker.snapshot().jumps).toBe(1);
    expect(f.hits).toHaveLength(1);
    f.combat.clearActor('victim');
    expect(f.combat.snapshot().events).toHaveLength(0);
  } finally {
    f.dispose();
  }
});

it.each([
  { position: { x: 1.5, y: 1.9, z: 0 }, ceiling: false },
  { position: { x: 0.5, y: 0.8, z: 0 }, ceiling: false },
  { position: { x: 0.5, y: 4.5, z: 0 }, ceiling: false },
  { position: { x: 0.5, y: 2.7, z: 0 }, ceiling: true },
])(
  'does not rebound on a miss, below the head, outside reach or through a ceiling: %j',
  async ({ position, ceiling }) => {
    const f = await setup(position, ceiling);
    try {
      f.step(true);
      expect(f.hits).toHaveLength(0);
      expect(f.attacker.snapshot().jumps).toBe(0);
      expect(f.attacker.snapshot().body.velocity.y).toBeLessThan(1);
      expect(f.combat.snapshot().actors.attacker!.cooldowns.trap).toBe(0);
      expect(f.combat.snapshot().actors.attacker!.airPoopUsed).toBe(false);
    } finally {
      f.dispose();
    }
  },
);

it('ignores respawning or already downed victims', async () => {
  for (const unavailable of ['respawning', 'downed']) {
    const f = await setup({ x: 0.5, y: 1.9, z: 0 });
    try {
      if (unavailable === 'respawning') f.actors[1]!.respawning = true;
      else
        f.victim.applyImpact({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, true);
      f.step(true);
      expect(f.hits).toHaveLength(0);
      expect(f.attacker.snapshot().jumps).toBe(0);
    } finally {
      f.dispose();
    }
  }
});

it('can knock a hanging victim off the lip with a downward hit, credits it and rebounds the attacker', async () => {
  const world = await createLabWorld(DEFAULT_CHARACTER, false);
  new ArenaPhysics(world);
  const attacker = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    id: 'a',
    position: { x: 16.65, y: 1.2, z: 3 },
  });
  const victim = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
    id: 'b',
    position: { x: 16.38, y: -0.4, z: 3 },
  });
  const actors = [
    { id: 'a', character: attacker, respawning: false },
    { id: 'b', character: victim, respawning: false },
  ];
  const hits: string[] = [];
  const combat = new CombatSystem(new CombatGeometry(world), {}, (v, a) =>
    hits.push(`${a}>${v}`),
  );
  let seq = 0;
  const step = (press = false) => {
    const command: PlayerInput = {
      seq: seq++,
      moveX: 0,
      moveZ: 0,
      jumpPressed: false,
      abilities: { ...NO_ABILITIES, headPoopArmed: press },
    };
    attacker.prepareStep(command, combat.control('a'));
    victim.prepareStep(undefined, combat.control('b'));
    combat.step(1 / 60, actors, new Map([['a', command]]));
    world.step();
    attacker.finishStep();
    victim.finishStep();
  };
  try {
    for (let i = 0; i < 3; i++) step();
    expect(
      victim.grabLedge({ x: 16.38, y: 0, z: 3 }, { x: -1, y: 0, z: 0 }),
    ).toBe(true);
    for (let i = 0; i < 8; i++) step();
    expect(victim.snapshot().grip).toBeDefined();
    for (let i = 0; i < 30 && hits.length === 0; i++) step(true);
    expect(victim.snapshot().grip).toBeUndefined();
    expect(victim.snapshot().state).toBe('downed');
    expect(victim.snapshot().body.velocity.y).toBeLessThan(0);
    expect(victim.snapshot().body.velocity.x).toBeGreaterThan(0.1);
    expect(attacker.snapshot().body.velocity.y).toBeGreaterThan(6);
    expect(hits).toEqual(['a>b']);
    expect(world.impulseJoints.len()).toBe(8);
  } finally {
    attacker.dispose();
    victim.dispose();
    world.free();
  }
});

it('gives a genuine second jump after a normal jump onto a nearby head', async () => {
  const f = await setup({ x: 0.65, y: 0.7, z: 0 });
  try {
    expect(f.attacker.snapshot().grounded).toBe(true);
    f.step(false, true);
    for (
      let i = 0;
      i < 25 && f.attacker.snapshot().body.velocity.y >= -0.1;
      i++
    )
      f.step();
    expect(f.attacker.snapshot().jumps).toBe(1);
    f.step(true);
    expect(f.hits).toHaveLength(1);
    expect(f.attacker.snapshot().jumps).toBe(2);
    expect(f.attacker.snapshot().body.velocity.y).toBeGreaterThan(6);
    expect(f.combat.snapshot().actors.attacker!.airDashUsed).toBe(false);
  } finally {
    f.dispose();
  }
});
it('only hits one victim and clears airborne usage on reset or a real landing', async () => {
  const f = await setup({ x: 0.5, y: 1.9, z: 0 });
  const other = CharacterSimulation.attach(f.world, DEFAULT_CHARACTER, {
    id: 'other',
    position: { x: -0.1, y: 0.7, z: 0 },
  });
  f.actors.push({ id: 'other', character: other, respawning: false });
  try {
    f.step(true);
    expect(f.hits).toHaveLength(1);
    expect(f.attacker.snapshot().jumps).toBe(1);
    f.attacker.reset({ x: 3, y: 0.7, z: 0 });
    for (let i = 0; i < 30; i++) f.step();
    expect(f.combat.snapshot().actors.attacker!.airPoopUsed).toBe(false);
    f.combat.reset();
    expect(f.combat.snapshot().events).toHaveLength(0);
    expect(f.combat.snapshot().actors).toEqual({});
  } finally {
    other.dispose();
    f.dispose();
  }
});

it('arming during ascent triggers automatically on descent and disarming prevents the hit', async () => {
  for (const keepArmed of [true, false]) {
    const f = await setup({ x: 0.65, y: 0.7, z: 0 });
    try {
      f.step(false, true);
      while (f.attacker.snapshot().body.velocity.y > 0.5) {
        f.step(true);
        expect(f.hits).toHaveLength(0);
        expect(f.combat.snapshot().actors.attacker!.cooldowns.trap).toBe(0);
        expect(f.combat.snapshot().actors.attacker!.airPoopUsed).toBe(false);
      }
      for (let i = 0; i < 20 && f.hits.length === 0; i++) f.step(keepArmed);
      expect(f.hits).toHaveLength(keepArmed ? 1 : 0);
      expect(f.attacker.snapshot().jumps).toBe(keepArmed ? 2 : 1);
      if (keepArmed) expect(f.attacker.snapshot().rebounding).toBe(true);
    } finally {
      f.dispose();
    }
  }
});

it('waits for head proximity during a high fall with R armed instead of firing from far above', async () => {
  const f = await setup({ x: 0.5, y: 4.5, z: 0 });
  try {
    for (let i = 0; i < 8; i++) f.step(true);
    expect(f.hits).toHaveLength(0);
    expect(f.combat.snapshot().actors.attacker!.cooldowns.trap).toBe(0);
    for (let i = 0; i < 60 && f.hits.length === 0; i++) f.step(true);
    expect(f.hits).toHaveLength(1);
    expect(f.attacker.snapshot().body.position.y).toBeLessThan(2.5);
    expect(f.attacker.snapshot().body.velocity.y).toBeGreaterThan(6);
    expect(f.attacker.snapshot().rebounding).toBe(true);
  } finally {
    f.dispose();
  }
});
