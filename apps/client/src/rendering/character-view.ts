import * as THREE from 'three';
import { grabHands, lootCarryYaw } from '@sh/shared';
import type {
  Vector3,
  CharacterSnapshot,
  CombatEvent,
  CombatStateSnapshot,
} from '@sh/shared';
import { createCharacterModel, RIG } from './character/model';
import { CharacterAnimation } from './character-animation';
import { CharacterGestures } from './character-gestures';
import type { GestureContext } from './character-gestures';
import { gripHands } from './grip-hands';

/** Total forward lean of a sprint; the physical torso already supplies most of it. */
const RUN_LEAN = 0.75;
/** Head tilt that keeps the eyes looking ahead while the torso leans. */
const RUN_LOOK_UP = 0.55;
/** Resting opening of arms and legs, as in the drawing's loose stance. */
const ARMS_OPEN = 0.32;
const LEGS_OPEN = 0.13;
/** Shrunk away; an exact zero would break the bone's matrix. */
const HIDDEN = 0.001;
const DOWN = new THREE.Vector3(0, -1, 0);

/** The main character. Squash/stretch never changes colliders. */
export function createCharacterView(scene: THREE.Scene, color = '#a800ff') {
  const model = createCharacterModel(color);
  const { mesh, bones } = model;
  const root = bones.body;
  root.name = 'character-body';
  scene.add(mesh, ...model.loose);
  const eyes = [bones['eye-left'], bones['eye-right']];
  const cheeks = [bones['cheek-left'], bones['cheek-right']];
  const uppers = [
    bones['arm-left'],
    bones['arm-right'],
    bones['leg-left'],
    bones['leg-right'],
  ];
  const ends = [
    bones['hand-left'],
    bones['hand-right'],
    bones['foot-left'],
    bones['foot-right'],
  ];
  const animation = new CharacterAnimation();
  const gestures = new CharacterGestures();
  const up = new THREE.Vector3(0, 1, 0);
  const carryHands = [new THREE.Vector3(), new THREE.Vector3()];
  const leanRotation = new THREE.Quaternion();
  const leanEuler = new THREE.Euler();
  const heading = new THREE.Quaternion();
  const forward = new THREE.Vector3();
  const torsoUp = new THREE.Vector3();
  const torsoRight = new THREE.Vector3();
  const reach = new THREE.Vector3();
  const sprint = new THREE.Quaternion();
  let wag = 0;
  return {
    get animationMode() {
      return String(root.userData.animation ?? 'idle');
    },
    setVisible(visible: boolean) {
      mesh.visible = visible;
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
      root.userData.animation = motion.mode;
      const body = snapshot.body;
      root.position.copy(body.position);
      root.quaternion.copy(body.rotation);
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
      const run = passive || supports ? 0 : motion.run;
      heading.setFromAxisAngle(up, snapshot.facing);
      forward.set(0, 0, 1).applyQuaternion(heading);
      torsoUp.copy(up).applyQuaternion(root.quaternion);
      torsoRight.set(1, 0, 0).applyQuaternion(root.quaternion);
      const upright = torsoUp.y;
      if (passive)
        // The capsule is rounder than the character: lay the body on the floor.
        root.position.y -=
          0.14 * (1 - Math.abs(upright)) * (1 - Math.abs(torsoRight.y));
      else
        root.position.y +=
          motion.bob + gesture.bob - Math.max(0, 1 - stretch) * 0.45;
      const lean = motion.lean + (fartPose?.lean ?? 0);
      const runLean =
        run *
        Math.max(
          0,
          RUN_LEAN - lean - Math.atan2(torsoUp.dot(forward), upright),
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
      bones.head.rotation.x = -run * RUN_LOOK_UP;
      mesh.boundingSphere!.center.copy(root.position);

      wag += Math.min(dt, 0.05) * (3 + motion.gait * 11);
      bones.tail.rotation.set(0, Math.sin(wag) * 0.45, 0);
      const open = THREE.MathUtils.clamp((motion.mouth - 1) / 3, 0, 1);
      bones.maw.scale.set(
        Math.max(HIDDEN, Math.min(1, open * 1.6)),
        Math.max(HIDDEN, open),
        Math.max(HIDDEN, Math.min(1, open * 3)),
      );
      bones.mouth.scale.setScalar(gesture.smile ? 1.3 : 1);
      for (const eye of eyes) eye.scale.y = Math.max(0.05, gesture.eyes);
      for (const cheek of cheeks)
        cheek.scale.setScalar(Math.max(HIDDEN, gesture.cheek));

      // Feet stay on the floor while the torso bobs, leans and squashes.
      const planted =
        !passive && snapshot.grounded && !snapshot.grip && upright > 0.85;
      const floor = body.position.y + RIG.sole + Math.max(0, gesture.bob);
      for (let index = 0; index < 4; index++) {
        const upper = uppers[index]!,
          end = ends[index]!;
        const side = index % 2 ? 1 : -1;
        const arm = index < 2;
        const joint = arm ? RIG.shoulder : RIG.hip;
        const length = arm ? RIG.arm : RIG.leg;
        upper.position
          .set(side * joint.x, joint.y, 0)
          .multiply(root.scale)
          .applyQuaternion(root.quaternion)
          .add(root.position);
        if (arm && supports) {
          end.position.copy(supports[index]!);
          end.quaternion.copy(heading);
          reach.copy(end.position).sub(upper.position).normalize();
          upper.quaternion.setFromUnitVectors(DOWN, reach);
          continue;
        }
        upper.quaternion.copy(snapshot.limbs[index]?.rotation ?? body.rotation);
        const swing = motion.swing[index]!;
        if (!passive) {
          // Small kinematic offsets blend with physical limb motion; downed bodies stay ragdoll.
          upper.rotateX(
            swing +
              (fartPose?.limbSwing ?? 0) * side +
              (arm ? gesture.arms : gesture.kick * side),
          );
          upper.rotateZ(
            side *
              (arm
                ? ARMS_OPEN + (motion.spread + gesture.spread) * 0.9
                : LEGS_OPEN + (motion.spread + gesture.spread) * 0.25),
          );
          if (run > 0.001) {
            // Arms trail straight back; legs stride under the hips despite the lean.
            if (arm) reach.set(side * 0.22, 0.2 + swing * 0.12, -1);
            else reach.set(side * 0.05, -Math.cos(swing), -Math.sin(swing));
            reach.normalize().applyQuaternion(heading);
            upper.quaternion.slerp(sprint.setFromUnitVectors(DOWN, reach), run);
          }
        }
        end.quaternion.copy(upper.quaternion);
        end.position
          .set(0, -length, 0)
          .applyQuaternion(upper.quaternion)
          .add(upper.position);
        if (snapshot.state === 'downed')
          end.position.y = Math.max(
            end.position.y,
            body.position.y - snapshot.config.radius + 0.07,
          );
        if (!planted || arm) continue;
        const kick = Math.abs(gesture.kick) * Math.max(0, side * gesture.kick);
        const lift = motion.lift[index - 2]! + kick * 0.3;
        end.position.y = floor + RIG.ankle + lift;
        end.quaternion
          .copy(heading)
          .multiply(
            leanRotation.setFromEuler(leanEuler.set(lift * 2.5, side * 0.2, 0)),
          );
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
      scene.remove(mesh, ...model.loose);
      model.dispose();
    },
  };
}
