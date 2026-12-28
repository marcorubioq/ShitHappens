import * as THREE from 'three';
import { expect, it } from 'vitest';
import { FART_DEFAULTS } from '@sh/shared';
import { FartVFX, buttSocket } from './fart-vfx';
import { FartBodyAnimation } from './body-animation';

it('places the butt socket behind the rotated lower torso', () => {
  const socket = buttSocket(
    { x: 2, y: 1, z: 3 },
    { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
  );
  expect(socket.position.x).toBeCloseTo(1.66);
  expect(socket.position.y).toBeCloseTo(0.72);
  expect(socket.backward.x).toBeCloseTo(-1);
});
it('pools four moving emitters, freezes on pause, leaves world-space trails and disposes', () => {
  const scene = new THREE.Scene();
  const vfx = new FartVFX(scene);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 3, 8);
  const sockets = Array.from({ length: 4 }, (_, i) =>
    buttSocket({ x: i * 2, y: 1, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }),
  );
  vfx.configure({ ...FART_DEFAULTS, density: 220 });
  sockets.forEach((s, i) => vfx.trigger(i, s));
  vfx.update(1 / 60, sockets, camera);
  expect(vfx.count).toBeGreaterThan(200);
  const mesh = scene.getObjectByName(
    'fart-gas-billboards',
  ) as THREE.InstancedMesh;
  const before = mesh.instanceMatrix.array.slice();
  vfx.update(0, sockets, camera);
  expect(mesh.instanceMatrix.array).toEqual(before);
  for (let i = 0; i < 35; i++) {
    sockets.forEach((s) => (s.position.z += 0.1));
    vfx.update(1 / 60, sockets, camera);
  }
  const matrix = new THREE.Matrix4();
  const p = new THREE.Vector3();
  let trail = false;
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    p.setFromMatrixPosition(matrix);
    if (p.z < 0) trail = true;
  }
  expect(trail).toBe(true);
  for (let i = 0; i < 60; i++) {
    sockets.forEach((s, n) => vfx.trigger(n, s));
    vfx.update(1 / 60, sockets, camera);
  }
  expect(vfx.count).toBeLessThanOrEqual(2048);
  expect([...mesh.instanceMatrix.array].every(Number.isFinite)).toBe(true);
  vfx.reset();
  expect(vfx.count).toBe(0);
  sockets.forEach((s, i) => vfx.trigger(i, s));
  for (let i = 0; i < 300; i++) vfx.update(1 / 60, sockets, camera);
  expect(vfx.count).toBe(0);
  let disposed = 0;
  mesh.geometry.addEventListener('dispose', () => disposed++);
  vfx.dispose();
  expect(disposed).toBe(1);
  expect(scene.children).toHaveLength(0);
});
it('compresses, stretches and recovers with a bounded damped visual spring', () => {
  const animation = new FartBodyAnimation();
  let pose = animation.update(0, 0, { ...FART_DEFAULTS });
  for (let i = 0; i < 20; i++)
    pose = animation.update(1 / 120, i / 120, { ...FART_DEFAULTS });
  expect(pose.stretch).toBeLessThan(1);
  for (let i = 20; i < 65; i++)
    pose = animation.update(1 / 120, i / 120, { ...FART_DEFAULTS });
  expect(pose.stretch).toBeGreaterThan(1);
  for (let i = 0; i < 600; i++)
    pose = animation.update(1 / 120, -1, { ...FART_DEFAULTS });
  expect(pose.stretch).toBeCloseTo(1, 3);
  const paused = { ...pose };
  expect(animation.update(0, -1, { ...FART_DEFAULTS })).toEqual(paused);
  animation.reset();
  expect(animation.update(0, -1, { ...FART_DEFAULTS }).stretch).toBe(1);
});
