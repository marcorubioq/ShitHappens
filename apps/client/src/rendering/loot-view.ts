import * as THREE from 'three';
import { lootCarryPosition, lootCarryYaw } from '@sh/shared';
import type { TrainingSnapshot } from '@sh/shared';

/** One pooled procedural placeholder, no gameplay authority or autonomous motion. */
export function createLootView(scene: THREE.Scene) {
  const root = new THREE.Group();
  root.name = 'normal-loot';
  scene.add(root);
  const body = new THREE.Group();
  root.add(body);
  const brown = new THREE.MeshStandardMaterial({
    color: '#854822',
    roughness: 0.65,
  });
  const white = new THREE.MeshStandardMaterial({
    color: '#fff7df',
    roughness: 0.7,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: '#21170f',
    roughness: 0.8,
  });
  const sphere = new THREE.SphereGeometry(1, 16, 10);
  for (const [y, r] of [
    [-0.12, 0.29],
    [0.04, 0.23],
    [0.18, 0.15],
  ]) {
    const coil = new THREE.Mesh(sphere, brown);
    coil.position.y = y!;
    coil.scale.set(r!, r! * 0.6, r!);
    body.add(coil);
  }
  const tip = new THREE.Mesh(sphere, brown);
  tip.position.set(0.04, 0.29, 0);
  tip.scale.set(0.07, 0.13, 0.07);
  tip.rotation.z = -0.45;
  body.add(tip);
  const eyes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(sphere, white);
    eye.position.set(side * 0.095, 0.05, 0.2);
    eye.scale.set(0.07, 0.085, 0.035);
    body.add(eye);
    eyes.push(eye);
    const pupil = new THREE.Mesh(sphere, dark);
    pupil.position.set(side * 0.095, 0.05, 0.231);
    pupil.scale.set(0.027, 0.045, 0.017);
    body.add(pupil);
  }
  const mouth = new THREE.Mesh(sphere, dark);
  mouth.position.set(0, -0.075, 0.255);
  mouth.scale.set(0.055, 0.02, 0.015);
  body.add(mouth);
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const ringGeometry = new THREE.RingGeometry(0.35, 0.4, 24);
  const ringMaterial = new THREE.MeshBasicMaterial({
    color: '#e4c98c',
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeometry, ringMaterial);
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);
  let tick = -1,
    elapsed = 0;
  return {
    update(snapshot: TrainingSnapshot, dt: number) {
      const item = snapshot.loot?.items[0];
      root.visible = !!item && item.state !== 'recovery_pending';
      ring.visible =
        !!item &&
        (item.state === 'recovery_pending' ||
          !!snapshot.loot?.targets[snapshot.participants[0]!.id]);
      if (!item) return;
      if (snapshot.tick < tick) elapsed = 0;
      elapsed += dt;
      tick = snapshot.tick;
      const carrier = snapshot.participants.find(
        (p) => p.id === item.carrierId,
      );
      const p = carrier
        ? lootCarryPosition(carrier.character, snapshot.loot!.config)
        : item.position;
      root.position.copy(p);
      if (carrier) {
        root.rotation.set(0, lootCarryYaw(carrier.character), 0);
        body.rotation.z = Math.sin(elapsed * 5) * 0.035;
      } else {
        root.quaternion.copy(item.rotation);
        body.rotation.z = 0;
      }
      const blink = Math.sin(elapsed * 1.9) > 0.995 ? 0.1 : 1;
      eyes.forEach((eye) => {
        eye.scale.y = 0.085 * blink;
      });
      mouth.scale.y = item.state === 'dropped' ? 0.06 : 0.02;
      ring.position.set(
        item.position.x,
        item.position.y - snapshot.loot!.config.radius + 0.018,
        item.position.z,
      );
      ring.scale.setScalar(item.state === 'recovery_pending' ? 1.3 : 1);
    },
    dispose() {
      scene.remove(root, ring);
      sphere.dispose();
      brown.dispose();
      white.dispose();
      dark.dispose();
      ringGeometry.dispose();
      ringMaterial.dispose();
    },
  };
}
