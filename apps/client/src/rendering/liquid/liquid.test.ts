import * as THREE from 'three';
import { expect, it } from 'vitest';
import { DEFAULT_CHARACTER, DEFAULT_COMBAT } from '@sh/shared';
import type { CombatSnapshot, ParticipantSnapshot } from '@sh/shared';
import { LiquidModel } from './model';
import type { LiquidEmitter, LiquidTrace } from './model';
import { LiquidCollision } from './collision';
import { createLiquidView } from './view';
import { createVomitView } from './vomit-view';

const emitter: LiquidEmitter = {
  id: 'player-0',
  generation: 0,
  origin: { x: 0, y: 0.48, z: 0.32 },
  direction: { x: 0, y: 0, z: 1 },
  velocity: { x: 0, y: 0, z: 0 },
  range: 4,
};
const noHit: LiquidTrace = () => null;
function actor(id = 'player-0'): ParticipantSnapshot {
  return {
    id,
    name: 'Tú',
    color: '#d9f76a',
    isBot: false,
    generation: 0,
    respawning: false,
    respawnRemaining: 0,
    falls: 0,
    bot: null,
    character: {
      tick: 1,
      body: {
        id,
        position: { x: 0, y: 0.7, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        velocity: { x: 0, y: 0, z: 0 },
      },
      limbs: [],
      state: 'grounded',
      grounded: true,
      tilt: 0,
      facing: 0,
      jumps: 0,
      force: { x: 0, y: 0, z: 0 },
      jointError: 0,
      bodies: 5,
      joints: 4,
      config: DEFAULT_CHARACTER,
    },
  };
}
function combat(): CombatSnapshot {
  return {
    config: DEFAULT_COMBAT,
    actors: {},
    traps: [],
    events: [],
    uses: {},
    streams: [
      {
        actorId: 'player-0',
        origin: { x: 0, y: 0.7, z: 0 },
        end: { x: 0, y: 0.7, z: 4 },
      },
    ],
  };
}

it('uses ballistic gravity while already-emitted liquid keeps its old trajectory during a turn', () => {
  const model = new LiquidModel({ rate: 120 });
  model.update(1 / 120, [emitter], noHit);
  const drop = model.particles[0]!;
  const start = { ...drop.position };
  const velocity = { ...drop.velocity };
  for (let i = 0; i < 24; i++)
    model.update(
      1 / 120,
      [{ ...emitter, direction: { x: 1, y: 0, z: 0 } }],
      noHit,
    );
  expect(drop.position.x).toBeCloseTo(start.x + velocity.x * 0.2, 8);
  expect(drop.position.z).toBeCloseTo(start.z + velocity.z * 0.2, 8);
  expect(drop.position.y).toBeCloseTo(
    start.y + velocity.y * 0.2 - (model.config.gravity * 0.2 ** 2) / 2,
    8,
  );
  expect(drop.velocity.y).toBeLessThan(0);
  expect(model.particles[24]!.velocity.x).toBeGreaterThan(7);
  expect(drop.velocity.z).toBeGreaterThan(7);
});

it('emits consistently at 60 and 144 Hz, stays bounded and freezes when dt is zero', () => {
  const counts: number[] = [];
  for (const fps of [60, 144]) {
    const model = new LiquidModel();
    for (let frame = 0; frame < fps; frame++)
      model.update(1 / fps, [emitter], noHit);
    counts.push(model.liveCount);
  }
  expect(counts[0]).toBe(counts[1]);
  expect(counts[0]).toBeGreaterThanOrEqual(189);
  const model = new LiquidModel({ capacity: 64 });
  for (let frame = 0; frame < 300; frame++)
    model.update(1 / 60, [emitter], noHit);
  expect(model.liveCount).toBeLessThanOrEqual(64);
  expect(model.particles).toHaveLength(64);
  const before = structuredClone(model.particles);
  model.update(0, [emitter], noHit);
  expect(model.particles).toEqual(before);
  model.update(0, [{ ...emitter, generation: 1 }], noHit);
  expect(model.liveCount).toBe(0);
  expect(() => model.update(NaN, [], noHit)).toThrow(RangeError);
});

it('hits the ground, creates finite splashes and drains naturally after release', () => {
  const model = new LiquidModel();
  const collision = new LiquidCollision(10);
  let sawSplash = false;
  let maximumHeight = emitter.origin.y;
  for (let frame = 0; frame < 60; frame++) {
    model.update(1 / 60, [emitter], collision.trace);
    for (const p of model.particles)
      if (p.active) {
        sawSplash ||= p.kind === 'splash';
        maximumHeight = Math.max(maximumHeight, p.position.y);
        expect(
          [...Object.values(p.position), ...Object.values(p.velocity)].every(
            Number.isFinite,
          ),
        ).toBe(true);
        expect(p.position.y).toBeGreaterThan(0);
      }
  }
  expect(maximumHeight).toBeGreaterThan(0.6);
  expect(sawSplash).toBe(true);
  expect(model.liveCount).toBeGreaterThan(0);
  for (let frame = 0; frame < 120; frame++)
    model.update(1 / 60, [], collision.trace);
  expect(model.liveCount).toBe(0);
});

it('clips against visible static walls and other capsules, excluding the emitter and empty space outside the arena', () => {
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 2, 2),
    new THREE.MeshBasicMaterial(),
  );
  wall.position.set(1, 1, 0);
  wall.updateMatrixWorld(true);
  const collision = new LiquidCollision(10, [wall]);
  const hit = collision.trace(
    { x: 0, y: 1, z: 0 },
    { x: 2, y: 1, z: 0 },
    'player-0',
    0.02,
  )!;
  expect(hit.point.x).toBeCloseTo(0.95, 5);
  expect(hit.normal.x).toBe(-1);
  const actors = new LiquidCollision(10);
  actors.setParticipants([actor('target')]);
  expect(
    actors.trace(
      { x: 0, y: 0.7, z: -0.5 },
      { x: 0, y: 0.7, z: -0.2 },
      'player-0',
      0.02,
    ),
  ).not.toBeNull();
  expect(
    actors.trace(
      { x: 0, y: 0.7, z: -0.5 },
      { x: 0, y: 0.7, z: -0.2 },
      'target',
      0.02,
    ),
  ).toBeNull();
  expect(
    actors.trace(
      { x: 12, y: 0.1, z: 0 },
      { x: 12, y: -0.1, z: 0 },
      'player-0',
      0.02,
    ),
  ).toBeNull();
  wall.geometry.dispose();
  wall.material.dispose();
});

it('renders a continuous instanced surface, clears on reset and releases shared GPU resources', () => {
  const scene = new THREE.Scene();
  const view = createLiquidView(scene, 10);
  const snapshot = combat();
  const participants = [actor()];
  const before = structuredClone({ snapshot, participants });
  for (let tick = 0; tick < 30; tick++)
    view.update(snapshot, participants, 1 / 60, tick);
  const drops = scene.getObjectByName('urine-droplets') as THREE.InstancedMesh;
  const surface = scene.getObjectByName(
    'urine-continuous-surface',
  ) as THREE.InstancedMesh;
  expect(drops.count).toBeGreaterThan(60);
  expect(surface.count).toBeGreaterThan(30);
  expect(drops.count).toBeLessThanOrEqual(1536);
  expect(surface.count).toBeLessThanOrEqual(1540);
  expect({ snapshot, participants }).toEqual(before);
  let released = 0;
  drops.geometry.addEventListener('dispose', () => released++);
  surface.geometry.addEventListener('dispose', () => released++);
  view.update(
    { ...snapshot, streams: [] },
    [{ ...participants[0]!, generation: 1 }],
    0,
    0,
  );
  expect(drops.count).toBe(0);
  expect(surface.count).toBe(0);
  view.dispose();
  expect(scene.children).toHaveLength(0);
  expect(released).toBe(2);
});
it('preserves the accepted urine profile when spray settings are absent or neutral', () => {
  const original = new LiquidModel();
  const neutral = new LiquidModel();
  for (let frame = 0; frame < 20; frame++) {
    original.update(1 / 60, [emitter], noHit);
    neutral.update(1 / 60, [{ ...emitter, spread: 0, intensity: 1 }], noHit);
  }
  expect(neutral.particles).toEqual(original.particles);
});
it('emits a mottled, chunky vomit burst only once per event and leaves fading cosmetic splats', () => {
  const scene = new THREE.Scene();
  const view = createVomitView(scene, 10);
  const snapshot = {
    ...combat(),
    streams: [],
    events: [
      {
        id: 7,
        kind: 'vomit' as const,
        actorId: 'player-0',
        position: { x: 0, y: 0.7, z: 0 },
        direction: { x: 0, y: 0, z: 1 },
        remaining: 0.35,
      },
    ],
  };
  const participants = [actor()];
  const original = structuredClone({ snapshot, participants });
  const blobs = scene.getObjectByName('vomit-clumps') as THREE.InstancedMesh;
  const strings = scene.getObjectByName(
    'vomit-viscous-strings',
  ) as THREE.InstancedMesh;
  const splats = scene.getObjectByName(
    'vomit-ground-splats',
  ) as THREE.InstancedMesh;
  const food = scene.getObjectByName(
    'vomit-food-pieces',
  ) as THREE.InstancedMesh;
  try {
    for (let tick = 0; tick < 8; tick++)
      view.update(snapshot, participants, 1 / 60, tick);
    expect(blobs.count).toBeGreaterThan(20);
    expect(strings.count).toBeGreaterThan(0);
    const one = new THREE.Color();
    const two = new THREE.Color();
    blobs.getColorAt(0, one);
    blobs.getColorAt(1, two);
    expect(one.equals(two)).toBe(false);
    const matrices = blobs.instanceMatrix.array.slice();
    const count = blobs.count;
    view.update(snapshot, participants, 0, 8);
    expect(blobs.count).toBe(count);
    expect(blobs.instanceMatrix.array).toEqual(matrices);
    for (let tick = 8; tick < 55; tick++)
      view.update(snapshot, participants, 1 / 60, tick);
    expect(splats.count).toBeGreaterThan(0);
    expect(splats.count).toBeLessThanOrEqual(96);
    expect(food.count).toBeGreaterThan(0);
    // The same snapshot event stays visible deliberately; it must not replay a burst.
    for (let tick = 55; tick < 200; tick++)
      view.update(snapshot, participants, 1 / 60, tick);
    expect(blobs.count).toBe(0);
    expect(strings.count).toBe(0);
    expect(splats.count).toBe(0);
    expect(food.count).toBeGreaterThan(0);
    for (let tick = 200; tick < 320; tick++)
      view.update(snapshot, participants, 1 / 60, tick);
    expect(food.count).toBe(0);
    expect({ snapshot, participants }).toEqual(original);
  } finally {
    view.dispose();
  }
  expect(scene.children).toHaveLength(0);
});
it('budgets four simultaneous vomit bursts and clears them completely on reset', () => {
  const scene = new THREE.Scene();
  const view = createVomitView(scene, 10);
  const participants = Array.from({ length: 4 }, (_, i) => {
    const p = actor(`player-${i}`);
    p.character.body.position.x = i * 2 - 3;
    return p;
  });
  const snapshot = {
    ...combat(),
    streams: [],
    events: participants.map((p, i) => ({
      id: i,
      kind: 'vomit' as const,
      actorId: p.id,
      position: p.character.body.position,
      direction: { x: 0, y: 0, z: 1 },
      remaining: 0.35,
    })),
  };
  const blobs = scene.getObjectByName('vomit-clumps') as THREE.InstancedMesh;
  const strings = scene.getObjectByName(
    'vomit-viscous-strings',
  ) as THREE.InstancedMesh;
  const splats = scene.getObjectByName(
    'vomit-ground-splats',
  ) as THREE.InstancedMesh;
  let released = 0;
  const food = scene.getObjectByName(
    'vomit-food-pieces',
  ) as THREE.InstancedMesh;
  for (const mesh of [blobs, strings, splats, food])
    mesh.geometry.addEventListener('dispose', () => released++);
  for (let tick = 0; tick < 70; tick++) {
    view.update(snapshot, participants, 1 / 60, tick);
    expect(blobs.count).toBeLessThanOrEqual(1280);
    expect(strings.count).toBeLessThanOrEqual(1280);
    expect(splats.count).toBeLessThanOrEqual(96);
    expect(food.count).toBeLessThanOrEqual(192);
    expect([...blobs.instanceMatrix.array].every(Number.isFinite)).toBe(true);
  }
  view.update(
    { ...snapshot, events: [] },
    participants.map((p) => ({ ...p, generation: 1 })),
    0,
    0,
  );
  expect(blobs.count).toBe(0);
  expect(strings.count).toBe(0);
  expect(splats.count).toBe(0);
  view.dispose();
  expect(food.count).toBe(0);
  expect(released).toBe(4);
  expect(scene.children).toHaveLength(0);
});

it('extends the ballistic urine stream with the configured combat range while retaining its fall', () => {
  const reaches: number[] = [];
  for (const range of [4, DEFAULT_COMBAT.peeRange]) {
    const model = new LiquidModel();
    const collision = new LiquidCollision(10);
    let reach = 0;
    for (let tick = 0; tick < 120; tick++) {
      model.update(1 / 120, [{ ...emitter, range }], collision.trace);
      for (const p of model.particles) {
        if (p.active && p.kind === 'stream')
          reach = Math.max(reach, p.position.z);
      }
    }
    reaches.push(reach);
  }
  expect(reaches[1]!).toBeGreaterThan(reaches[0]! * 1.4);
  expect(reaches[1]!).toBeGreaterThan(5.5);
  expect(reaches[1]!).toBeLessThan(7);
});

it('prepares broad-phase bounds while preserving liquid contacts on transformed arena meshes', () => {
  const geometry = new THREE.BoxGeometry(12, 0.5, 12),
    material = new THREE.MeshBasicMaterial(),
    mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(2, 2, 1);
  mesh.rotation.z = 0.15;
  mesh.updateMatrixWorld(true);
  try {
    const ray = new THREE.Raycaster(
      new THREE.Vector3(2, 5, 1),
      new THREE.Vector3(0, -1, 0),
      0,
      6,
    );
    const expected = ray.intersectObject(mesh)[0]!;
    const collision = new LiquidCollision(20, [mesh], () => false);
    expect(geometry.boundingBox).not.toBeNull();
    const hit = collision.trace(
      { x: 2, y: 5, z: 1 },
      { x: 2, y: -1, z: 1 },
      'none',
      0.02,
    );
    expect(hit).not.toBeNull();
    expect(hit!.point.x).toBeCloseTo(expected.point.x);
    expect(hit!.point.y).toBeCloseTo(expected.point.y);
    expect(hit!.point.z).toBeCloseTo(expected.point.z);
    expect(
      collision.trace(
        { x: 2, y: 5, z: 1 },
        { x: 2.1, y: 5, z: 1 },
        'none',
        0.02,
      ),
    ).toBeNull();
  } finally {
    geometry.dispose();
    material.dispose();
  }
});

it('bounds collision queries per emitter independently of particle density', () => {
  const queryCounts = [30, 400].map((rate) => {
    const model = new LiquidModel({ rate });
    let queries = 0;
    for (let frame = 0; frame < 60; frame++) {
      model.update(1 / 60, [emitter], () => {
        queries++;
        return null;
      });
    }
    model.update(1 / 60, [], () => {
      throw new Error('Released droplets must not query collisions');
    });
    return queries;
  });
  expect(queryCounts[0]).toBe(queryCounts[1]);
  expect(queryCounts[1]).toBeLessThanOrEqual(200);
});
