import * as THREE from 'three';
import { expect, it } from 'vitest';
import { ChaseRig } from './chase-rig';
import { ObstacleFader } from './obstacle-fader';
const idle = { moveX: 0, moveZ: 0, facing: 0, grounded: true };
it('starts behind and never rotates automatically when reversing or strafing', () => {
  const rig = new ChaseRig();
  rig.update({ x: 0, y: 0.7, z: 0 }, 0, idle);
  expect(rig.yaw).toBe(Math.PI);
  for (let i = 0; i < 120; i++)
    rig.update({ x: 0, y: 0.7, z: 0 }, 1 / 60, {
      ...idle,
      facing: Math.sin(i) * 2,
    });
  expect(rig.yaw).toBe(Math.PI);
  for (let i = 0; i < 120; i++) {
    rig.update({ x: i / 20, y: 0.7, z: 0 }, 1 / 60, {
      ...idle,
      moveX: Math.sin(i),
      moveZ: Math.cos(i),
      facing: i,
    });
    expect(rig.yaw).toBe(Math.PI);
  }
  rig.manual(0.6);
  for (let i = 0; i < 200; i++)
    rig.update({ x: 0, y: 0.7, z: 0 }, 1 / 60, { ...idle, moveZ: -1 });
  expect(rig.yaw).toBe(0.6);
});
it('preserves manual orbit, smooths jump height, frames hanging and recenters only on request', () => {
  const rig = new ChaseRig();
  rig.update({ x: 0, y: 0.7, z: 0 }, 0, idle);
  rig.manual(0.4);
  rig.update({ x: 0, y: 0.7, z: 0 }, 0.05, { ...idle, moveZ: 1 });
  expect(rig.yaw).toBe(0.4);
  const y = rig.target.y;
  rig.update({ x: 0, y: 1.8, z: 0 }, 0.05, { ...idle, grounded: false });
  expect(rig.target.y - y).toBeLessThan(0.2);
  for (let i = 0; i < 100; i++)
    rig.update({ x: 0, y: -0.58, z: 0 }, 1 / 60, {
      ...idle,
      moveZ: -1,
      hanging: { x: 0, y: 0, z: 0 },
    });
  expect(rig.yaw).toBe(0.4);
  expect(rig.target.y).toBeCloseTo(0.12, 2);
  rig.recenter();
  for (let i = 0; i < 65; i++) {
    rig.update({ x: 0, y: 0.7, z: 0 }, 1 / 60, idle);
  }
  expect(rig.yaw).toBeCloseTo(Math.PI, 1);
  rig.reset();
  rig.update({ x: 2, y: 3.2, z: 1 }, 0, { ...idle, facing: Math.PI });
  expect(rig.target.x).toBe(2);
  expect(Math.cos(rig.yaw)).toBeCloseTo(1);
});
it('fades occluding terrain and restores its exact original material settings', () => {
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 0.2),
    new THREE.MeshStandardMaterial(),
  );
  wall.position.set(0, 1, 2);
  wall.updateMatrixWorld(true);
  const fader = new ObstacleFader();
  const target = new THREE.Vector3(0, 1, 0),
    camera = new THREE.Vector3(0, 1, 5);
  for (let i = 0; i < 40; i++) fader.update(target, camera, [wall], 1 / 60);
  expect(wall.material.opacity).toBeLessThan(0.21);
  expect(wall.material.depthWrite).toBe(false);
  expect(camera.z).toBe(5);
  fader.reset();
  expect(wall.material.opacity).toBe(1);
  expect(wall.material.transparent).toBe(false);
  expect(wall.material.depthWrite).toBe(true);
  wall.geometry.dispose();
  wall.material.dispose();
});
