import * as THREE from 'three';
import type { CharacterSnapshot } from '@sh/shared';

/** Original procedural placeholder. Squash/stretch never changes colliders. */
export function createCharacterView(scene: THREE.Scene, color = '#d9f76a') {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.55,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: '#202b1b',
    roughness: 0.8,
  });
  const white = new THREE.MeshStandardMaterial({
    color: '#f6f4dd',
    roughness: 0.7,
  });
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.34, 0.55, 8, 16),
    skin,
  );
  root.add(body);
  const face = new THREE.Group();
  root.add(face);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), white);
    eye.position.set(side * 0.12, 0.28, 0.3);
    face.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), dark);
    pupil.position.set(side * 0.12, 0.28, 0.36);
    face.add(pupil);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.03), dark);
  mouth.position.set(0, 0.12, 0.34);
  face.add(mouth);
  const shorts = new THREE.Mesh(new THREE.SphereGeometry(0.345, 16, 12), dark);
  shorts.scale.set(1, 0.55, 1);
  shorts.position.y = -0.24;
  root.add(shorts);
  const limbs = Array.from({ length: 4 }, (_, i) => {
    const mesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.09, i < 2 ? 0.2 : 0.1, 6, 10),
      i < 2 ? skin : dark,
    );
    scene.add(mesh);
    return mesh;
  });
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  limbs.forEach((mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
  scene.add(root);
  let squash = 1;
  const visualRotation = new THREE.Quaternion();
  const visualOffset = new THREE.Vector3();
  const leanRotation = new THREE.Quaternion();
  return {
    setVisible(visible: boolean) {
      root.visible = visible;
      for (const limb of limbs) limb.visible = visible;
    },
    update(
      snapshot: CharacterSnapshot,
      dt: number,
      pose?: { stretch: number; lean: number; limbSwing: number },
    ) {
      root.position.copy(snapshot.body.position);
      root.quaternion.copy(snapshot.body.rotation);
      root.scale.setScalar(1);
      if (pose) {
        leanRotation.setFromAxisAngle(new THREE.Vector3(1, 0, 0), pose.lean);
        root.quaternion.multiply(leanRotation);
        root.scale.set(
          1 / Math.sqrt(pose.stretch),
          pose.stretch,
          1 / Math.sqrt(pose.stretch),
        );
      }
      // The physical torso owns heading; its joints bring all limbs along.
      // A second local yaw would rotate the face twice and detach its direction.
      const desired = snapshot.grounded
        ? 1
        : THREE.MathUtils.clamp(
            1 + snapshot.body.velocity.y * 0.018,
            0.88,
            1.12,
          );
      squash += (desired - squash) * (1 - Math.exp(-15 * dt));
      body.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
      for (const [index, limb] of snapshot.limbs.entries()) {
        limbs[index]?.position.copy(limb.position);
        limbs[index]?.quaternion.copy(limb.rotation);
        if (snapshot.grip && index < 2 && limbs[index]) {
          limbs[index]!.position.copy(snapshot.grip.anchor);
          limbs[index]!.position.x += (index === 0 ? -1 : 1) * 0.16;
          limbs[index]!.scale.y = 1.25;
        } else if (limbs[index]) limbs[index]!.scale.y = 1;
        if (pose && limbs[index]) {
          visualRotation.copy(snapshot.body.rotation).invert();
          visualOffset
            .copy(limb.position)
            .sub(snapshot.body.position)
            .applyQuaternion(visualRotation);
          visualOffset
            .multiply(root.scale)
            .applyQuaternion(root.quaternion)
            .add(snapshot.body.position);
          limbs[index]!.position.copy(visualOffset);
          limbs[index]!.rotateX(pose.limbSwing * (index % 2 ? -1 : 1));
        }
      }
    },
    dispose() {
      const geometries = new Set<THREE.BufferGeometry>();
      for (const object of [root, ...limbs])
        object.traverse((child) => {
          if (child instanceof THREE.Mesh) geometries.add(child.geometry);
        });
      geometries.forEach((geometry) => geometry.dispose());
      skin.dispose();
      dark.dispose();
      white.dispose();
      scene.remove(root, ...limbs);
    },
  };
}
