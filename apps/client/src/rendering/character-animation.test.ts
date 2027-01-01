import * as THREE from 'three';
import { expect, it } from 'vitest';
import { DEFAULT_CHARACTER, DEFAULT_COMBAT } from '@sh/shared';
import type { CharacterSnapshot, CombatStateSnapshot } from '@sh/shared';
import { CharacterAnimation } from './character-animation';
import { createCharacterView } from './character-view';
import { CharacterGestures } from './character-gestures';
import { gripHands } from './grip-hands';

function body(): CharacterSnapshot {
  return {
    tick: 10,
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
    body: {
      id: 'player-0',
      position: { x: 0, y: 0.7, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
    limbs: [],
  };
}
const combat = (): CombatStateSnapshot => ({
  cooldowns: { pee: 0, vomit: 0, trap: 0, dash: 0 },
  channeling: false,
  channelRemaining: 0,
  windup: null,
  stunRemaining: 0,
  immunityRemaining: 0,
  airDashUsed: false,
});

it.each([
  'cat',
  'snowman',
  'dog',
  'unicorn',
  'terry',
  'boxcat',
  'rider',
  'mia',
  'hoodie',
] as const)(
  'runs with bent knees and feet along the heading as a %s',
  (look) => {
    for (const facing of [0, 1, Math.PI, -2]) {
      const scene = new THREE.Scene(),
        view = createCharacterView(scene, '#a800ff', 'light', look),
        snapshot = body();
      const forward = new THREE.Vector3(Math.sin(facing), 0, Math.cos(facing));
      snapshot.facing = facing;
      snapshot.body.rotation = {
        x: 0,
        y: Math.sin(facing / 2),
        z: 0,
        w: Math.cos(facing / 2),
      };
      snapshot.body.velocity = { x: forward.x * 7, y: 0, z: forward.z * 7 };
      snapshot.limbs = [0, 1, 2, 3].map((i) => ({
        ...structuredClone(snapshot.body),
        id: `limb-${i}`,
      }));
      for (let i = 0; i < 90; i++) {
        snapshot.tick++;
        view.update(snapshot, 1 / 60);
        for (const side of ['left', 'right']) {
          const bone = (name: string) =>
            scene.getObjectByName(`${name}-${side}`)!;
          const toes = new THREE.Vector3(0, 0, 1).applyQuaternion(
            bone('foot').quaternion,
          );
          toes.y = 0;
          expect(toes.normalize().dot(forward)).toBeGreaterThan(0.95);
          // The knee stays in front of the line from hip to ankle.
          const middle = bone('leg')
            .position.clone()
            .add(bone('foot').position)
            .multiplyScalar(0.5);
          expect(
            bone('knee').position.clone().sub(middle).dot(forward),
          ).toBeGreaterThanOrEqual(-1e-6);
        }
      }
      view.dispose();
      expect(scene.children).toHaveLength(0);
    }
  },
);

it('places both palms along every edge tangent and keeps their support fixed during strain', () => {
  for (const facing of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const scene = new THREE.Scene(),
      view = createCharacterView(scene),
      snapshot = body();
    snapshot.facing = facing;
    snapshot.state = 'hanging';
    snapshot.grip = { anchor: { x: 3, y: 0, z: -2 }, ready: false };
    snapshot.limbs = [0, 1].map((i) => ({
      ...structuredClone(snapshot.body),
      id: `arm-${i}`,
    }));
    const original = structuredClone(snapshot);
    const [a, b] = gripHands(snapshot)!;
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(0.4);
    expect(
      (a.x - b.x) * Math.sin(facing) + (a.z - b.z) * Math.cos(facing),
    ).toBeCloseTo(0);
    expect((a.x + b.x) / 2).toBe(3);
    expect((a.z + b.z) / 2).toBe(-2);
    for (let i = 0; i < 30; i++) view.update(snapshot, 1 / 60);
    expect(scene.getObjectByName('hand-left')!.position.toArray()).toEqual([
      a.x,
      a.y,
      a.z,
    ]);
    expect(scene.getObjectByName('hand-right')!.position.toArray()).toEqual([
      b.x,
      b.y,
      b.z,
    ]);
    expect(snapshot).toEqual(original);
    delete snapshot.grip;
    view.update(snapshot, 1 / 60);
    expect(
      scene.getObjectByName('hand-left')!.position.distanceTo(a as never),
    ).toBeGreaterThan(1);
    view.dispose();
    expect(scene.children).toHaveLength(0);
  }
});

it('adds braking, turning and edge balance without mutating physics or advancing while paused', () => {
  const gestures = new CharacterGestures(),
    snapshot = body();
  snapshot.body.velocity.z = 5;
  gestures.update(snapshot, 1 / 60);
  snapshot.body.velocity.z = 3;
  expect(gestures.update(snapshot, 1 / 60).name).toBe('brake');
  snapshot.facing = 0.1;
  expect(gestures.update(snapshot, 1 / 60).name).toBe('turn');
  const original = structuredClone(snapshot);
  const pose = structuredClone(
    gestures.update(snapshot, 1 / 60, undefined, { edge: true }),
  );
  expect(pose.name).toBe('edge');
  expect(pose.spread).toBeGreaterThan(0);
  expect(gestures.update(snapshot, 0)).toEqual(pose);
  expect(snapshot).toEqual(original);
});

it('reacts to directional impacts and suppresses the self-dash impact gesture', () => {
  const snapshot = body();
  for (const direction of [-1, 1]) {
    const gestures = new CharacterGestures();
    snapshot.body.velocity.x = 0;
    gestures.update(snapshot, 1 / 60);
    snapshot.state = 'unstable';
    snapshot.body.velocity.x = direction * 4;
    const pose = gestures.update(snapshot, 1 / 60);
    expect(pose.name).toBe('hit');
    expect(Math.sign(pose.roll)).toBe(-direction);
    gestures.reset();
    snapshot.body.velocity.x = 0;
    gestures.update(snapshot, 1 / 60);
    snapshot.body.velocity.x = direction * 4;
    expect(
      gestures.update(snapshot, 1 / 60, undefined, { selfDash: true }).name,
    ).not.toBe('hit');
  }
});

it('sequences hang, climb, rebound, KO and respawn reactions while allowing ragdoll', () => {
  const gestures = new CharacterGestures(),
    snapshot = body();
  expect(gestures.update(snapshot, 1 / 60, undefined, { kos: 2 }).name).toBe(
    'neutral',
  );
  expect(gestures.update(snapshot, 1 / 60, undefined, { kos: 3 }).name).toBe(
    'victory',
  );
  gestures.reset(true);
  expect(gestures.update(snapshot, 1 / 60).name).toBe('respawn');
  snapshot.grip = { anchor: { x: 0, y: 0, z: 0 }, ready: true };
  expect(gestures.update(snapshot, 1 / 60).name).toBe('hang');
  delete snapshot.grip;
  snapshot.body.velocity.y = 4;
  expect(gestures.update(snapshot, 1 / 60).name).toBe('climb');
  gestures.reset();
  gestures.update(snapshot, 1 / 60);
  snapshot.rebounding = true;
  gestures.update(snapshot, 1 / 60);
  const rebound = gestures.update(snapshot, 1 / 60);
  expect(rebound.name).toBe('rebound');
  expect(rebound.kick).toBeGreaterThan(0);
  snapshot.state = 'downed';
  const passive = gestures.update(snapshot, 1 / 60);
  expect([
    passive.lean,
    passive.roll,
    passive.twist,
    passive.bob,
    passive.arms,
    passive.kick,
    passive.spread,
  ]).toEqual([0, 0, 0, 0, 0, 0, 0]);
});

it('puffs cheeks during attack preparation and shows relief after pee', () => {
  const gestures = new CharacterGestures(),
    snapshot = body(),
    state = combat();
  state.windup = { ability: 'vomit', remaining: 0.3 };
  expect(gestures.update(snapshot, 1 / 60, state).cheek).toBeGreaterThan(0);
  state.windup = null;
  state.channeling = true;
  gestures.update(snapshot, 1 / 60, state);
  state.channeling = false;
  expect(gestures.update(snapshot, 1 / 60, state).name).toBe('relief');
});

it('keeps podium dance, jumping and simple idle distinct and freezes presentation at zero delta', () => {
  const snapshot = body();
  const original = structuredClone(snapshot);
  const dance = new CharacterGestures(),
    jump = new CharacterGestures(),
    idle = new CharacterGestures();
  let maximumJump = 0,
    maximumTwist = 0,
    maximumKick = 0;
  for (let frame = 0; frame < 150; frame++) {
    const a = dance.update(snapshot, 1 / 60, undefined, {
      celebration: 'dance',
    });
    const b = jump.update(snapshot, 1 / 60, undefined, { celebration: 'jump' });
    const c = idle.update(snapshot, 1 / 60, undefined, { celebration: 'idle' });
    maximumJump = Math.max(maximumJump, b.bob);
    maximumTwist = Math.max(maximumTwist, Math.abs(a.twist));
    maximumKick = Math.max(maximumKick, Math.abs(a.kick));
    expect(c.bob).toBe(0);
    expect(c.twist).toBe(0);
    expect(c.kick).toBe(0);
  }
  expect(maximumJump).toBeGreaterThan(0.35);
  expect(maximumTwist).toBeGreaterThan(0.15);
  expect(maximumKick).toBeGreaterThan(0.3);
  const pose = structuredClone(dance.update(snapshot, 0));
  expect(dance.update(snapshot, 0)).toEqual(pose);
  expect(snapshot).toEqual(original);
});

it('walks with alternating limbs based on speed, pauses exactly and never edits the snapshot', () => {
  const animation = new CharacterAnimation(),
    snapshot = body();
  snapshot.body.velocity.z = 4;
  const original = structuredClone(snapshot);
  for (let i = 0; i < 12; i++) animation.update(snapshot, 1 / 60);
  const pose = structuredClone(animation.update(snapshot, 1 / 60));
  expect(pose.mode).toBe('walk');
  expect(Math.abs(pose.swing[2]!)).toBeGreaterThan(0.1);
  expect(pose.swing[2]! * pose.swing[3]!).toBeLessThan(0);
  expect(animation.update(snapshot, 0)).toEqual(pose);
  expect(snapshot).toEqual(original);
  snapshot.body.velocity.z = 0;
  for (let i = 0; i < 60; i++) animation.update(snapshot, 1 / 60);
  expect(animation.update(snapshot, 1 / 60).gait).toBeLessThan(0.01);
});
it('sprints with both arms trailing behind only when running forward and free to act', () => {
  const pose = (vz: number, facing = 0, state?: CombatStateSnapshot) => {
    const animation = new CharacterAnimation(),
      snapshot = body();
    snapshot.facing = facing;
    snapshot.body.velocity.z = vz;
    for (let i = 0; i < 60; i++) animation.update(snapshot, 1 / 60, state);
    return animation.update(snapshot, 1 / 60, state);
  };
  expect(pose(6).mode).toBe('run');
  expect(pose(6).run).toBeGreaterThan(0.95);
  expect(pose(2.5).mode).toBe('walk');
  expect(pose(6, Math.PI / 2).run).toBeLessThan(0.01);
  expect(pose(6, Math.PI).run).toBeLessThan(0.01);
  expect(pose(6, 0, { ...combat(), channeling: true }).run).toBeLessThan(0.01);
  expect(pose(6, 0, { ...combat(), stunRemaining: 1 }).run).toBeLessThan(0.01);

  for (const facing of [0, Math.PI / 2, -2]) {
    const scene = new THREE.Scene(),
      view = createCharacterView(scene),
      snapshot = body();
    snapshot.facing = facing;
    snapshot.body.rotation = {
      x: 0,
      y: Math.sin(facing / 2),
      z: 0,
      w: Math.cos(facing / 2),
    };
    const ahead = new THREE.Vector3(Math.sin(facing), 0, Math.cos(facing));
    snapshot.body.velocity = { x: ahead.x * 6, y: 0, z: ahead.z * 6 };
    snapshot.limbs = [0, 1, 2, 3].map((i) => ({
      ...structuredClone(snapshot.body),
      id: `limb-${i}`,
    }));
    const original = structuredClone(snapshot);
    for (let i = 0; i < 60; i++) view.update(snapshot, 1 / 60);
    const root = scene.getObjectByName('character-body')!;
    const lean = new THREE.Vector3(0, 1, 0).applyQuaternion(root.quaternion);
    expect(lean.dot(ahead)).toBeGreaterThan(0.6);
    const arms = ['hand-left', 'hand-right'].map((name) =>
      scene.getObjectByName(name)!,
    );
    for (const arm of arms) {
      const shoulder = new THREE.Vector3(0, 0.2, 0)
        .applyQuaternion(root.quaternion)
        .add(root.position);
      expect(arm.position.clone().sub(shoulder).dot(ahead)).toBeLessThan(-0.2);
    }
    expect(snapshot).toEqual(original);
    view.dispose();
  }
});
it('reads takeoff, falling, landing, ragdoll and recovery as separate physical states', () => {
  const animation = new CharacterAnimation(),
    snapshot = body();
  animation.update(snapshot, 1 / 60);
  snapshot.grounded = false;
  snapshot.state = 'airborne';
  snapshot.jumps = 1;
  snapshot.body.velocity.y = 6;
  expect(animation.update(snapshot, 1 / 60).mode).toBe('takeoff');
  for (let i = 0; i < 15; i++) animation.update(snapshot, 1 / 60);
  expect(animation.update(snapshot, 1 / 60).mode).toBe('rise');
  snapshot.body.velocity.y = -6;
  expect(animation.update(snapshot, 1 / 60).mode).toBe('fall');
  snapshot.grounded = true;
  snapshot.body.velocity.y = 0;
  snapshot.state = 'grounded';
  for (let i = 0; i < 3; i++) animation.update(snapshot, 1 / 60);
  const landing = animation.update(snapshot, 1 / 60);
  expect(landing.mode).toBe('land');
  expect(landing.stretch).toBeLessThan(1);
  snapshot.state = 'downed';
  expect(animation.update(snapshot, 1 / 60).mode).toBe('ragdoll');
  snapshot.state = 'recovering';
  expect(animation.update(snapshot, 1 / 60).mode).toBe('recover');
  animation.reset();
  expect(animation.update(body(), 1 / 60).mode).toBe('idle');
});
it('animates channeling, vomit windup/burst and caca preparation, then lets hanging override attacks', () => {
  const animation = new CharacterAnimation(),
    snapshot = body(),
    state = combat();
  state.channeling = true;
  expect(animation.update(snapshot, 1 / 60, state).mode).toBe('pee');
  state.channeling = false;
  state.windup = { ability: 'vomit', remaining: DEFAULT_COMBAT.vomitWindup };
  expect(animation.update(snapshot, 1 / 60, state).mode).toBe('vomit');
  state.windup = null;
  const event = {
    id: 1,
    kind: 'vomit' as const,
    actorId: 'player-0',
    position: { x: 0, y: 1, z: 0 },
    direction: { x: 0, y: 0, z: 1 },
    remaining: 0.35,
  };
  for (let i = 0; i < 10; i++) animation.update(snapshot, 1 / 60, state, event);
  expect(
    animation.update(snapshot, 1 / 60, state, event).mouth,
  ).toBeGreaterThan(3);
  for (let i = 0; i < 60; i++) animation.update(snapshot, 1 / 60, state, event);
  state.windup = { ability: 'trap', remaining: 0.3 };
  expect(animation.update(snapshot, 1 / 60, state).mode).toBe('trap');
  snapshot.grip = { anchor: { x: 1, y: 0, z: 0 }, ready: false };
  snapshot.state = 'hanging';
  expect(animation.update(snapshot, 1 / 60, state).mode).toBe('hang');
});
it('hangs downed visual limbs from the body along their physical rotation and disposes scene objects', () => {
  const scene = new THREE.Scene(),
    view = createCharacterView(scene),
    snapshot = body();
  snapshot.state = 'downed';
  snapshot.grounded = true;
  snapshot.limbs = [
    {
      id: 'limb',
      position: { x: 2, y: 3, z: 4 },
      velocity: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
    },
  ];
  view.update(snapshot, 1 / 60, { stretch: 1.5, lean: 0.5, limbSwing: 1 });
  const root = scene.getObjectByName('character-body')!;
  expect(root.userData.animation).toBe('ragdoll');
  const shoulder = scene.getObjectByName('arm-left')!.position;
  const hand = scene.getObjectByName('hand-left')!.position;
  // A quarter turn around Z points the arm at +X, still joined to the torso.
  expect(shoulder.distanceTo(root.position)).toBeLessThan(0.4);
  expect(hand.x - shoulder.x).toBeCloseTo(0.38);
  expect(hand.y).toBeCloseTo(shoulder.y);
  view.dispose();
  expect(scene.children).toHaveLength(0);
});

it('runs in every direction without twisting feet or knees, even when the body leans', () => {
  const axis = (scene: THREE.Scene, name: string, v: THREE.Vector3) =>
    v.applyQuaternion(scene.getObjectByName(name)!.quaternion);
  for (let turn = 0; turn < 8; turn++)
    for (const lean of [0, 0.6]) {
      const facing = (turn / 8) * Math.PI * 2;
      const scene = new THREE.Scene(),
        view = createCharacterView(scene),
        snapshot = body();
      const ahead = new THREE.Vector3(Math.sin(facing), 0, Math.cos(facing));
      const right = new THREE.Vector3(Math.cos(facing), 0, -Math.sin(facing));
      const { x, y, z, w } = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(lean, facing, 0, 'YXZ'),
      );
      snapshot.facing = facing;
      snapshot.state = 'unstable';
      snapshot.body.rotation = { x, y, z, w };
      snapshot.body.position.y = 0.3 + 0.4 * Math.cos(lean);
      snapshot.body.velocity = { x: ahead.x * 6, y: 0, z: ahead.z * 6 };
      snapshot.limbs = [0, 1, 2, 3].map((i) => ({
        ...structuredClone(snapshot.body),
        id: `limb-${i}`,
      }));
      let highest = 0,
        bend = 0;
      for (let frame = 0; frame < 90; frame++) {
        view.update(snapshot, 1 / 60);
        for (const side of ['left', 'right']) {
          for (const part of ['leg', 'knee', 'foot'])
            expect(
              axis(scene, `${part}-${side}`, new THREE.Vector3(1, 0, 0)).dot(
                right,
              ),
            ).toBeGreaterThan(0.9);
          expect(
            axis(scene, `foot-${side}`, new THREE.Vector3(0, 0, 1)).dot(ahead),
          ).toBeGreaterThan(0.45);
          const hip = scene.getObjectByName(`leg-${side}`)!.position;
          const knee = scene.getObjectByName(`knee-${side}`)!.position;
          const foot = scene.getObjectByName(`foot-${side}`)!.position;
          expect(foot.y).toBeGreaterThan(0.08);
          highest = Math.max(highest, foot.y);
          // Knees only ever point forwards.
          const forwards = hip
            .clone()
            .add(foot)
            .multiplyScalar(-0.5)
            .add(knee)
            .dot(ahead);
          expect(forwards).toBeGreaterThan(-0.001);
          bend = Math.max(bend, forwards);
        }
      }
      expect(highest).toBeGreaterThan(0.2);
      expect(bend).toBeGreaterThan(0.08);
      view.dispose();
    }
});
