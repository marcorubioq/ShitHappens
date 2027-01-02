import * as THREE from 'three';
import { grabHands, lootCarryYaw } from '@sh/shared';
import type {
  Vector3,
  CharacterSnapshot,
  CombatEvent,
  CombatStateSnapshot,
  Look,
} from '@sh/shared';
import { createCharacterModel } from './character/model';
import type { Detail } from './character/parts';
import { CharacterAnimation } from './character-animation';
import { CharacterGestures } from './character-gestures';
import type { GestureContext } from './character-gestures';
import { gripHands } from './grip-hands';

/** How each body carries itself, on top of the shared animations. */
const STYLE = {
  cat: {
    /** Total forward lean of a sprint; the physical torso supplies most of it. */
    runLean: 0.75,
    /** Head tilt that keeps the eyes looking ahead while the torso leans. */
    lookUp: 0.55,
    /** Resting opening of arms and legs, as in the drawing's loose stance. */
    armsOpen: 0.32,
    legsOpen: 0.13,
    /** Ankles this much further apart than the hips. */
    stance: 0.055,
    /** Half a running stride, in metres. */
    stride: 0.34,
    /** How much of the shared foot lift suits the leg. */
    lift: 1,
    /** Extra thigh and shin that keeps a standing knee slightly bent. */
    slack: 0.006,
  },
  /** Stick arms held out and short legs, as drawn. */
  snowman: {
    runLean: 0.5,
    lookUp: 0.35,
    armsOpen: 1.25,
    legsOpen: 0.06,
    stance: 0.03,
    stride: 0.2,
    lift: 0.7,
    slack: 0.002,
  },
  /** Short legs under a big head, arms held out as in the back view. */
  dog: {
    runLean: 0.55,
    lookUp: 0.4,
    armsOpen: 0.9,
    legsOpen: 0.1,
    stance: 0.04,
    stride: 0.24,
    lift: 0.8,
    slack: 0.004,
  },
  /** A kid's easy stance in a loose hoodie. */
  hoodie: {
    runLean: 0.5,
    lookUp: 0.35,
    armsOpen: 0.5,
    legsOpen: 0.08,
    stance: 0.04,
    stride: 0.28,
    lift: 0.8,
    slack: 0.004,
  },
  /** A kid's easy stance, arms a little open. */
  mia: {
    runLean: 0.5,
    lookUp: 0.35,
    armsOpen: 0.45,
    legsOpen: 0.08,
    stance: 0.04,
    stride: 0.28,
    lift: 0.8,
    slack: 0.004,
  },
  /** A kid's easy stance, arms a little open. */
  rider: {
    runLean: 0.5,
    lookUp: 0.35,
    armsOpen: 0.5,
    legsOpen: 0.08,
    stance: 0.04,
    stride: 0.28,
    lift: 0.8,
    slack: 0.004,
  },
  /** Arms held out and long legs, as drawn. */
  boxcat: {
    runLean: 0.5,
    lookUp: 0.35,
    armsOpen: 1.15,
    legsOpen: 0.14,
    stance: 0.05,
    stride: 0.3,
    lift: 0.8,
    slack: 0.004,
  },
  /** Arms held straight out, as in all three views. */
  terry: {
    runLean: 0.55,
    lookUp: 0.4,
    armsOpen: 1.3,
    legsOpen: 0.1,
    stance: 0.04,
    stride: 0.24,
    lift: 0.8,
    slack: 0.004,
  },
  /** Arms held out wide and short legs, as drawn. */
  unicorn: {
    runLean: 0.55,
    lookUp: 0.4,
    armsOpen: 1.1,
    legsOpen: 0.12,
    stance: 0.045,
    stride: 0.24,
    lift: 0.8,
    slack: 0.004,
  },
} as const;
/** Shrunk away; an exact zero would break the bone's matrix. */
const HIDDEN = 0.001;

/** Any of the characters. Squash/stretch never changes colliders. */
export function createCharacterView(
  scene: THREE.Scene,
  color = '#a800ff',
  detail: Detail = 'full',
  look: Look = 'cat',
) {
  const model = createCharacterModel(color, detail, look);
  const { mesh, bones, rig } = model;
  const style = STYLE[look];
  const legPart = rig.leg / 2 + style.slack;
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
  const knees = [bones['knee-left'], bones['knee-right']];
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
  const ankle = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const axisX = new THREE.Vector3();
  const axisY = new THREE.Vector3();
  const axisZ = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const axisFront = new THREE.Vector3();
  let wag = 0;
  /** 1 while the feet follow the floor, 0 while they hang from the legs. */
  let plant = 0;
  let fresh = true;
  /** Points a limb (-Y) along `direction` with its front towards `front`, never twisting. */
  function aim(
    out: THREE.Quaternion,
    direction: THREE.Vector3,
    front: THREE.Vector3,
  ) {
    axisY.copy(direction).normalize().negate();
    axisX.crossVectors(axisY, front).normalize();
    axisZ.crossVectors(axisX, axisY);
    return out.setFromRotationMatrix(basis.makeBasis(axisX, axisY, axisZ));
  }
  /** Arms swing around the shoulder's side axis, so their front turns with them. */
  function aimArm(out: THREE.Quaternion, direction: THREE.Vector3) {
    pole
      .copy(up)
      .multiplyScalar(direction.dot(forward))
      .addScaledVector(forward, -direction.y);
    if (pole.lengthSq() < 0.01) pole.copy(forward);
    return aim(out, direction, pole);
  }
  /** Hip and ankle are set: puts the knee between them, bending towards `front`. */
  function bendLeg(
    hip: THREE.Bone,
    knee: THREE.Bone,
    foot: THREE.Bone,
    front: THREE.Vector3,
  ) {
    reach.copy(foot.position).sub(hip.position);
    let distance = Math.max(0.05, reach.length());
    const limit = legPart * 2.08;
    if (distance > limit) {
      reach.multiplyScalar(limit / distance);
      foot.position.copy(hip.position).add(reach);
      distance = limit;
    }
    reach.normalize();
    const out = Math.sqrt(Math.max(0, legPart ** 2 - (distance / 2) ** 2));
    pole.copy(front).addScaledVector(reach, -front.dot(reach)).normalize();
    knee.position
      .copy(hip.position)
      .addScaledVector(reach, distance / 2)
      .addScaledVector(pole, out);
    aim(hip.quaternion, reach.copy(knee.position).sub(hip.position), pole);
    aim(knee.quaternion, reach.copy(foot.position).sub(knee.position), pole);
  }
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
          motion.bob +
          gesture.bob -
          Math.max(0, 1 - stretch) * 0.45 -
          run * 0.05;
      const lean = motion.lean + (fartPose?.lean ?? 0);
      const runLean =
        run *
        Math.max(
          0,
          style.runLean - lean - Math.atan2(torsoUp.dot(forward), upright),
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
      bones.head.rotation.x = -run * style.lookUp;
      mesh.boundingSphere!.center.copy(root.position);

      wag += Math.min(dt, 0.05) * (3 + motion.gait * 11);
      if (look === 'snowman')
        // The loose end of the scarf hangs down the chest and flaps on the run.
        bones.tail.rotation.set(
          -motion.gait * (0.25 + Math.sin(wag * 1.3) * 0.15),
          0,
          Math.sin(wag) * 0.05 * (1 + motion.gait),
        );
      else bones.tail.rotation.set(0, Math.sin(wag) * 0.45, 0);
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

      // Feet stay on the floor while the torso bobs, leans and squashes. The
      // capsule tilts a lot in a sprint, so only a real fall lets them go.
      const standing =
        !passive &&
        snapshot.grounded &&
        !snapshot.grip &&
        snapshot.state !== 'recovering' &&
        upright > 0.5;
      plant = fresh
        ? Number(standing)
        : THREE.MathUtils.clamp(plant + (standing ? dt : -dt) * 10, 0, 1);
      if (passive) plant = 0;
      fresh = false;
      const floor =
        body.position.y -
        snapshot.config.radius -
        snapshot.config.halfSegment * upright +
        Math.max(0, gesture.bob);
      for (let index = 0; index < 4; index++) {
        const upper = uppers[index]!,
          end = ends[index]!;
        const side = index % 2 ? 1 : -1;
        const arm = index < 2;
        const joint = arm ? rig.shoulder : rig.hip;
        const length = arm ? rig.arm : rig.leg;
        upper.position
          .set(side * joint.x, joint.y, 0)
          .multiply(root.scale)
          .applyQuaternion(root.quaternion)
          .add(root.position);
        if (arm && supports) {
          end.position.copy(supports[index]!);
          reach.copy(end.position).sub(upper.position).normalize();
          aimArm(upper.quaternion, reach);
          end.quaternion.copy(upper.quaternion);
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
                ? style.armsOpen + (motion.spread + gesture.spread) * 0.9
                : style.legsOpen + (motion.spread + gesture.spread) * 0.25),
          );
          if (arm && run > 0.001) {
            // Naruto run: both arms trail straight back.
            reach
              .set(side * 0.22, 0.2 + swing * 0.12, -1)
              .normalize()
              .applyQuaternion(heading);
            upper.quaternion.slerp(aimArm(sprint, reach), run);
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
        if (arm) continue;
        const front = axisFront.set(0, 0, 1).applyQuaternion(upper.quaternion);
        if (plant > 0) {
          // Steps run along the heading only: no sideways or twisted feet.
          const step = -Math.sin(swing) / Math.sin(0.85);
          const kick =
            Math.abs(gesture.kick) * Math.max(0, side * gesture.kick);
          const lift = (motion.lift[index - 2]! + kick * 0.3) * style.lift;
          const pitch =
            motion.gait *
              (Math.max(0, -step) * 0.65 - Math.max(0, step) * 0.2) +
            lift * 1.5;
          ankle
            .set(
              side * style.stance,
              0,
              step * style.stride + kick * 0.25 * style.lift,
            )
            .applyQuaternion(heading)
            .add(upper.position);
          // On tiptoe the ankle rises so the claws do not sink.
          ankle.y =
            floor + rig.ankle + lift + Math.max(0, Math.sin(pitch)) * 0.13;
          end.position.lerp(ankle, plant);
          sprint
            .copy(heading)
            .multiply(
              leanRotation.setFromEuler(leanEuler.set(pitch, side * 0.12, 0)),
            );
          end.quaternion.slerp(sprint, plant);
          front.lerp(forward, plant).normalize();
        }
        if (index === 3 && Math.abs(motion.kick) > 0.01 && !passive) {
          // The kicking leg leaves the floor: back at first, then straight ahead.
          const power = Math.abs(motion.kick);
          ankle
            .set(
              side * 0.02,
              motion.kick > 0 ? length * -0.12 : length * -0.7,
              motion.kick > 0 ? length * 1.05 : length * -0.75,
            )
            .applyQuaternion(heading)
            .add(upper.position);
          end.position.lerp(ankle, power);
          sprint
            .copy(heading)
            .multiply(
              leanRotation.setFromEuler(
                leanEuler.set(motion.kick > 0 ? -1.2 : 0.9, 0, 0),
              ),
            );
          end.quaternion.slerp(sprint, power);
        }
        bendLeg(upper, knees[index - 2]!, end, front);
      }
    },
    resetAnimation(respawn = false) {
      animation.reset();
      gestures.reset(respawn);
      fresh = true;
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
