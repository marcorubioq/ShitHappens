import * as THREE from 'three';
import { expect, it } from 'vitest';
import { LocalGameSession } from '../../../../../packages/simulation/src/gameplay/local-game-session';
import { createArenaFartView } from './arena-fart-view';

it('renders confirmed dashes from four arena actors once, freezes on pause and clears after reset', async () => {
  const session = await LocalGameSession.create({ bots: 3 });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 3, 8);
  const view = createArenaFartView(scene);
  try {
    const snapshot = session.snapshot();
    snapshot.combat.events = snapshot.participants.map((p, id) => ({
      id,
      kind: 'dash',
      actorId: p.id,
      position: { ...p.character.body.position },
      direction: { x: 0, y: 0, z: 1 },
      remaining: 0.35,
    }));
    view.update(snapshot.combat, snapshot.participants, 0, 1, camera);
    expect(view.count).toBe(0);
    view.update(snapshot.combat, snapshot.participants, 1 / 60, 2, camera);
    const first = view.count;
    expect(first).toBeGreaterThan(90);
    expect(view.pose('player-0')).toBeDefined();
    const mesh = scene.getObjectByName(
      'fart-gas-billboards',
    ) as THREE.InstancedMesh;
    const lines = scene.getObjectByName(
      'fart-speed-lines',
    ) as THREE.InstancedMesh;
    expect(lines.count).toBeGreaterThan(0);
    const before = mesh.instanceMatrix.array.slice();
    view.update(snapshot.combat, snapshot.participants, 0, 2, camera);
    expect(mesh.instanceMatrix.array).toEqual(before);
    expect(view.count).toBe(first);
    view.update(snapshot.combat, snapshot.participants, 1 / 60, 3, camera);
    expect(view.count - first).toBeLessThan(20);
    snapshot.combat.events = [];
    view.update(snapshot.combat, snapshot.participants, 0, 0, camera);
    expect(view.count).toBe(0);
    expect(view.pose('player-0')).toBeUndefined();
  } finally {
    view.dispose();
    session.dispose();
  }
  expect(scene.children).toHaveLength(0);
});

it('clears a respawning actor and bounds its scene resources through repeated dash events', async () => {
  const session = await LocalGameSession.create({ bots: 0 });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const view = createArenaFartView(scene);
  try {
    const snapshot = session.snapshot();
    const count = scene.children.length;
    for (let tick = 1; tick <= 40; tick++) {
      snapshot.combat.events = [
        {
          id: tick,
          kind: 'dash',
          actorId: 'player-0',
          position: { x: 0, y: 1, z: 0 },
          direction: { x: 0, y: 0, z: 1 },
          remaining: 0.35,
        },
      ];
      view.update(snapshot.combat, snapshot.participants, 1 / 60, tick, camera);
    }
    expect(view.count).toBeGreaterThan(100);
    expect(view.count).toBeLessThanOrEqual(2048);
    expect(scene.children).toHaveLength(count);
    snapshot.participants[0]!.respawning = true;
    snapshot.combat.events = [];
    view.update(snapshot.combat, snapshot.participants, 0, 41, camera);
    expect(view.count).toBe(0);
    snapshot.participants[0]!.respawning = false;
    snapshot.participants[0]!.generation++;
    view.update(snapshot.combat, snapshot.participants, 1 / 60, 42, camera);
    expect(view.count).toBe(0);
  } finally {
    view.dispose();
    session.dispose();
  }
});
