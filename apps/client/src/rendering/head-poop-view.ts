import * as THREE from 'three';
import type { CombatSnapshot, ParticipantSnapshot } from '@sh/shared';

/** Shared cosmetic geometry; no colliders or damage rules in the renderer. */
export function createHeadPoopView(scene: THREE.Scene) {
  const geometry = new THREE.SphereGeometry(0.2, 10, 6);
  const tipGeometry = new THREE.ConeGeometry(0.11, 0.19, 8);
  const material = new THREE.MeshStandardMaterial({
    color: '#754021',
    roughness: 0.82,
  });
  const hats = new Map<number, THREE.Group>();
  const position = new THREE.Vector3();
  return {
    update(
      snapshot: CombatSnapshot,
      participants: readonly ParticipantSnapshot[],
    ) {
      const events = snapshot.events
        .filter((event) => event.kind === 'head-poop')
        .slice(-64);
      for (const event of events) {
        let root = hats.get(event.id);
        if (!root) {
          root = new THREE.Group();
          for (let layer = 0; layer < 3; layer++) {
            const lump = new THREE.Mesh(geometry, material);
            const size = 1 - layer * 0.23;
            lump.scale.set(size, 0.55 * size, size);
            lump.position.set(Math.sin(layer * 2) * 0.035, layer * 0.12, 0);
            lump.castShadow = true;
            root.add(lump);
          }
          const tip = new THREE.Mesh(tipGeometry, material);
          tip.position.set(-0.025, 0.35, 0);
          tip.rotation.z = -0.3;
          root.add(tip);
          hats.set(event.id, root);
          scene.add(root);
        }
        root.visible = true;
        root.quaternion.identity();
        if (event.targetId) {
          const target = participants.find(
            (p) => p.id === event.targetId && !p.respawning,
          );
          if (!target) {
            root.visible = false;
            continue;
          }
          const body = target.character.body;
          root.quaternion.set(
            body.rotation.x,
            body.rotation.y,
            body.rotation.z,
            body.rotation.w,
          );
          root.position.set(
            0,
            target.character.config.halfSegment +
              target.character.config.radius +
              0.02,
            0,
          );
          root.position.applyQuaternion(root.quaternion);
          root.position.add(
            position.set(body.position.x, body.position.y, body.position.z),
          );
          const age = 2.5 - event.remaining;
          root.position.y += Math.max(0, 1 - age / 0.12) * 0.3;
          const fade = Math.min(1, event.remaining / 0.4);
          const squash =
            age < 0.25 ? 1 + Math.sin((age / 0.25) * Math.PI) * 0.3 : 1;
          root.scale.set(fade * squash, fade / squash, fade * squash);
        } else {
          const age = 0.35 - event.remaining;
          root.position.set(
            event.position.x,
            event.position.y - 4 * age - 8 * age * age,
            event.position.z,
          );
          root.rotation.set(age * 3, age * 2, 0.3);
          root.scale.setScalar(Math.min(1, event.remaining / 0.1));
        }
      }
      for (const [id, root] of hats) {
        if (!events.some((event) => event.id === id)) {
          scene.remove(root);
          hats.delete(id);
        }
      }
    },
    dispose() {
      for (const root of hats.values()) scene.remove(root);
      hats.clear();
      geometry.dispose();
      tipGeometry.dispose();
      material.dispose();
    },
  };
}
