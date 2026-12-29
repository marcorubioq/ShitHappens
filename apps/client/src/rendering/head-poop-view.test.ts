import * as THREE from 'three';
import { expect, it } from 'vitest';
import { LocalGameSession } from '../../../../packages/simulation/src/gameplay/local-game-session';
import { createHeadPoopView } from './head-poop-view';

it('attaches the head poop to the moving victim, reuses geometry, bounds effects and clears on reset', async () => {
  const session = await LocalGameSession.create({ bots: 0 });
  const scene = new THREE.Scene();
  const view = createHeadPoopView(scene);
  try {
    const snapshot = session.snapshot();
    snapshot.combat.events = [
      {
        id: 1,
        kind: 'head-poop',
        actorId: 'attacker',
        targetId: 'player-0',
        position: { x: 0, y: 1, z: 0 },
        direction: { x: 0, y: -1, z: 0 },
        remaining: 2,
      },
    ];
    view.update(snapshot.combat, snapshot.participants);
    expect(scene.children).toHaveLength(1);
    const root = scene.children[0]!;
    const before = root.position.clone();
    snapshot.participants[0]!.character.body.position.x += 3;
    view.update(snapshot.combat, snapshot.participants);
    expect(root.position.x - before.x).toBeCloseTo(3, 5);
    snapshot.combat.events = Array.from({ length: 70 }, (_, id) => ({
      ...snapshot.combat.events[0]!,
      id,
    }));
    view.update(snapshot.combat, snapshot.participants);
    expect(scene.children).toHaveLength(64);
    const a = scene.children[0]!.children[0] as THREE.Mesh;
    const b = scene.children[1]!.children[0] as THREE.Mesh;
    expect(a.geometry).toBe(b.geometry);
    expect(a.material).toBe(b.material);
    snapshot.combat.events = [];
    view.update(snapshot.combat, snapshot.participants);
    expect(scene.children).toHaveLength(0);
  } finally {
    view.dispose();
    session.dispose();
  }
});
