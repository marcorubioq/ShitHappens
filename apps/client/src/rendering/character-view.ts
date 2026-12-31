import * as THREE from 'three';
import { grabHands, lootCarryYaw } from '@sh/shared';
import type {
  Vector3,
  CharacterSnapshot,
  CombatEvent,
  CombatStateSnapshot,
} from '@sh/shared';
import { CharacterAnimation } from './character-animation';
import { CharacterGestures } from './character-gestures';
import type { GestureContext } from './character-gestures';
import { gripHands } from './grip-hands';

/** Total forward lean of a sprint; the physical torso already supplies most of it. */
const RUN_LEAN = 0.75;
/** Head tilt that keeps the eyes looking ahead while the torso leans. */
const RUN_LOOK_UP = 0.2;
const HEAD_PIVOT = 0.275;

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
  const eyes: THREE.Mesh[] = [];
  const cheeks: THREE.Mesh[] = [];
  const cheekGeometry = new THREE.SphereGeometry(0.07, 10, 6);
  const cheekMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).lerp(new THREE.Color('#df8b7b'), 0.2),
    roughness: 0.7,
  });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), white);
    eye.position.set(side * 0.12, 0.28, 0.3);
    face.add(eye);
    eyes.push(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), dark);
    pupil.position.set(side * 0.12, 0.28, 0.36);
    face.add(pupil);
    eyes.push(pupil);
    const cheek = new THREE.Mesh(cheekGeometry, cheekMaterial);
    cheek.position.set(side * 0.21, 0.15, 0.26);
    cheek.visible = false;
    cheeks.push(cheek);
    face.add(cheek);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.03), dark);
  mouth.position.set(0, 0.12, 0.34);
  face.add(mouth);
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.065, 0.012, 5, 14, Math.PI),
    dark,
  );
  smile.position.copy(mouth.position);
  smile.position.z += 0.01;
  smile.rotation.z = Math.PI;
  smile.visible = false;
  face.add(smile);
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
  const handGeometry = new THREE.SphereGeometry(0.09, 10, 7);
  const hands = [-1, 1].map((side) => {
    const hand = new THREE.Mesh(handGeometry, skin);
    hand.name = side < 0 ? 'grip-hand-left' : 'grip-hand-right';
    hand.visible = false;
    hand.castShadow = true;
    hand.scale.set(1, 0.55, 1.1);
    scene.add(hand);
    return hand;
  });
  scene.add(root);
  root.name = 'character-body';
  const animation = new CharacterAnimation();
  const gestures = new CharacterGestures();
  const up = new THREE.Vector3(0, 1, 0);
  const shoulder = new THREE.Vector3();
  const carryHands = [new THREE.Vector3(), new THREE.Vector3()];
  const reach = new THREE.Vector3();
  const visualRotation = new THREE.Quaternion();
  const visualOffset = new THREE.Vector3();
  const leanRotation = new THREE.Quaternion();
  const leanEuler = new THREE.Euler();
  const heading = new THREE.Quaternion();
  const forward = new THREE.Vector3();
  const torsoUp = new THREE.Vector3();
  const joint = new THREE.Vector3();
  const limbAxis = new THREE.Vector3();
  const limbRotation = new THREE.Quaternion();
  /** Blends one limb from its usual pose to a sprint pose hanging from its joint. */
  function sprintLimb(
    mesh: THREE.Mesh,
    index: number,
    run: number,
    swing: number,
  ) {
    const side = index % 2 ? 1 : -1;
    const arm = index < 2;
    joint
      .set(side * (arm ? 0.33 : 0.16), arm ? 0.2 : -0.3, 0)
      .multiply(root.scale)
      .applyQuaternion(root.quaternion)
      .add(root.position);
    // Arms trail straight back; legs stride under the hips despite the lean.
    if (arm) limbAxis.set(side * 0.2, 0.2 + swing * 0.12, -1);
    else limbAxis.set(0, -Math.cos(swing * 1.4), Math.sin(swing * 1.4));
    limbAxis.normalize().applyQuaternion(heading);
    const length = arm ? 1.65 : 1.5;
    joint.addScaledVector(limbAxis, (arm ? 0.19 : 0.14) * length);
    limbRotation.setFromUnitVectors(up, limbAxis.negate());
    mesh.position.lerp(joint, run);
    mesh.quaternion.slerp(limbRotation, run);
    mesh.scale.y = 1 + (length - 1) * run;
  }
  let simpleShadows = false;
  return {
    setSimpleShadows(value: boolean) {
      if (simpleShadows === value) return;
      simpleShadows = value;
      face.traverse((object) => {
        if (object instanceof THREE.Mesh) object.castShadow = !value;
      });
      for (const mesh of [...limbs, ...hands, shorts]) mesh.castShadow = !value;
    },
    get animationMode() {
      return String(root.userData.animation ?? 'idle');
    },
    setVisible(visible: boolean) {
      root.visible = visible;
      for (const limb of limbs) limb.visible = visible;
      if (!visible) for (const hand of hands) hand.visible = false;
    },
    update(
      snapshot: CharacterSnapshot,
      dt: number,
      pose?: { stretch: number; lean: number; limbSwing: number },
      combat?: CombatStateSnapshot,
      event?: CombatEvent,
      context: GestureContext = {},
      carried?: Vector3,
      held?: Vector3,
    ) {
      const motion = animation.update(snapshot, dt, combat, event);
      const gesture = gestures.update(snapshot, dt, combat, context);
      if (carried)
        carryHands.forEach((hand, index) =>
          hand
            .set(index === 0 ? -0.24 : 0.24, -0.14, 0)
            .applyAxisAngle(up, lootCarryYaw(snapshot))
            .add(carried),
        );
      const carrySupports = carried ? carryHands : null;
      const supports =
        gripHands(snapshot) ??
        (held ? grabHands(snapshot.body.position, held) : carrySupports);
      root.userData.gesture = gesture.name;
      hands.forEach((hand, index) => {
        hand.visible = !!supports && root.visible;
        if (supports) {
          hand.position.copy(supports[index]!);
          hand.rotation.y = snapshot.facing;
        }
      });
      root.userData.animation = motion.mode;
      root.position.copy(snapshot.body.position);
      root.quaternion.copy(snapshot.body.rotation);
      const passive =
        snapshot.state === 'downed' || snapshot.state === 'fallen';
      const fartPose = passive || snapshot.grip ? undefined : pose;
      const stretch = passive
        ? 1
        : THREE.MathUtils.clamp(
            motion.stretch * (fartPose?.stretch ?? 1),
            0.65,
            1.4,
          );
      if (!passive)
        root.position.y +=
          motion.bob + gesture.bob - Math.max(0, 1 - stretch) * 0.45;
      const run = passive || supports ? 0 : motion.run;
      heading.setFromAxisAngle(up, snapshot.facing);
      forward.set(0, 0, 1).applyQuaternion(heading);
      torsoUp.copy(up).applyQuaternion(root.quaternion);
      const lean = motion.lean + (fartPose?.lean ?? 0);
      const runLean =
        run *
        Math.max(
          0,
          RUN_LEAN - lean - Math.atan2(torsoUp.dot(forward), torsoUp.y),
        );
      const lookUp = run * RUN_LOOK_UP;
      face.rotation.x = -lookUp;
      face.position.set(
        0,
        HEAD_PIVOT * (1 - Math.cos(lookUp)),
        HEAD_PIVOT * Math.sin(lookUp),
      );
      leanRotation.setFromEuler(
        leanEuler.set(
          lean + gesture.lean + runLean,
          gesture.twist,
          motion.roll + gesture.roll,
        ),
      );
      if (!passive) root.quaternion.multiply(leanRotation);
      root.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
      // Scale the whole visual torso so eyes/shorts follow compression, never the collider.
      body.scale.setScalar(1);
      mouth.visible = !gesture.smile;
      smile.visible = gesture.smile;
      mouth.scale.set(1 + (motion.mouth - 1) * 0.12, motion.mouth, 1);
      for (const eye of eyes) eye.scale.y = gesture.eyes;
      cheeks.forEach((cheek) => {
        cheek.visible = gesture.cheek > 0.02;
        cheek.scale.set(
          1 + gesture.cheek * 0.7,
          1 + gesture.cheek * 0.3,
          0.35 + gesture.cheek * 0.7,
        );
      });
      for (const [index, limb] of snapshot.limbs.entries()) {
        const mesh = limbs[index];
        if (!mesh) continue;
        mesh.scale.setScalar(1);
        mesh.position.copy(limb.position);
        mesh.quaternion.copy(limb.rotation);
        if (supports && index < 2) {
          shoulder
            .set(index === 0 ? -0.32 : 0.32, 0.2, 0)
            .applyQuaternion(root.quaternion)
            .add(root.position);
          reach.copy(supports[index]!).sub(shoulder);
          const length = reach.length();
          mesh.position.copy(shoulder).addScaledVector(reach, 0.5);
          mesh.quaternion.setFromUnitVectors(up, reach.normalize());
          mesh.scale.y = THREE.MathUtils.clamp(length / 0.38, 0.6, 1.8);
          continue;
        }
        if (passive) continue;
        // Small kinematic visual offsets blend with physical limb motion; downed bodies stay ragdoll.
        visualRotation.copy(snapshot.body.rotation).invert();
        visualOffset
          .copy(limb.position)
          .sub(snapshot.body.position)
          .applyQuaternion(visualRotation);
        const side = index % 2 ? 1 : -1;
        if (index < 2)
          visualOffset.z -= Math.sin(motion.swing[index]!) * 0.07 * motion.gait;
        if (index >= 2) {
          if (snapshot.grounded)
            visualOffset.y -= 0.07 * motion.gait + motion.bob;
          visualOffset.z += Math.sin(motion.swing[index]!) * 0.12;
          visualOffset.y +=
            Math.max(0, Math.sin(motion.swing[index]!)) * 0.1 * motion.gait;
        }
        visualOffset.x += side * motion.spread * (index < 2 ? 0.1 : 0.04);
        visualOffset
          .multiply(root.scale)
          .applyQuaternion(root.quaternion)
          .add(root.position);
        mesh.position.copy(visualOffset);
        mesh.rotateX(
          motion.swing[index]! +
            (fartPose?.limbSwing ?? 0) * side +
            (index < 2 ? gesture.arms : gesture.kick * side),
        );
        mesh.rotateZ(
          -side * (motion.spread + gesture.spread) * (index < 2 ? 0.65 : 0.2),
        );
        if (run > 0.001) sprintLimb(mesh, index, run, motion.swing[index]!);
      }
    },
    resetAnimation(respawn = false) {
      animation.reset();
      gestures.reset(respawn);
    },
    get gestureMode() {
      return String(root.userData.gesture ?? 'neutral');
    },
    dispose() {
      const geometries = new Set<THREE.BufferGeometry>();
      for (const object of [root, ...limbs, ...hands])
        object.traverse((child) => {
          if (child instanceof THREE.Mesh) geometries.add(child.geometry);
        });
      geometries.forEach((geometry) => geometry.dispose());
      skin.dispose();
      dark.dispose();
      white.dispose();
      cheekMaterial.dispose();
      scene.remove(root, ...limbs, ...hands);
    },
  };
}
