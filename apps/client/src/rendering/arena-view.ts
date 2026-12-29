import * as THREE from 'three';
import { createArenaTrapsView } from './arena-traps-view';
import {
  ARENA_BOXES,
  ARENA_FLOORS,
  ARENA_HOLES,
  ARENA_BAR,
  ARENA_ICE,
  ARENA_SPRING,
} from '@sh/shared';

export function createArenaView(scene: THREE.Scene) {
  const traps = createArenaTrapsView(scene);
  const meshes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] =
    [];
  const outlines: THREE.LineSegments[] = [];
  for (const box of [...ARENA_FLOORS, ...ARENA_BOXES]) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(box.half.x * 2, box.half.y * 2, box.half.z * 2),
      new THREE.MeshStandardMaterial({ color: box.color, roughness: 0.85 }),
    );
    mesh.position.copy(box.position);
    mesh.rotation.x = box.rotationX;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = box.id;
    scene.add(mesh);
    mesh.updateMatrixWorld(true);
    meshes.push(mesh);
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry),
      new THREE.LineBasicMaterial({
        color: '#c8d69c',
        transparent: true,
        opacity: 0.45,
      }),
    );
    outline.position.copy(mesh.position);
    outline.quaternion.copy(mesh.quaternion);
    scene.add(outline);
    outlines.push(outline);
  }
  for (const hole of ARENA_HOLES) {
    const points = [
      new THREE.Vector3(hole.minX, 0.018, hole.minZ),
      new THREE.Vector3(hole.maxX, 0.018, hole.minZ),
      new THREE.Vector3(hole.maxX, 0.018, hole.maxZ),
      new THREE.Vector3(hole.minX, 0.018, hole.maxZ),
    ];
    const lines = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(
        points.flatMap((p, i) => [p, points[(i + 1) % 4]!]),
      ),
      new THREE.LineBasicMaterial({ color: '#e3b36a' }),
    );
    scene.add(lines);
    outlines.push(lines);
  }
  const ice = new THREE.Mesh(
    new THREE.BoxGeometry(ARENA_ICE.hx * 2, 0.05, ARENA_ICE.hz * 2),
    new THREE.MeshStandardMaterial({
      color: '#8cbeb5',
      roughness: 0.1,
      metalness: 0.25,
    }),
  );
  ice.position.set(ARENA_ICE.x, ARENA_ICE.y, ARENA_ICE.z);
  ice.receiveShadow = true;
  scene.add(ice);
  meshes.push(ice);
  const spring = new THREE.Mesh(
    new THREE.CylinderGeometry(
      ARENA_SPRING.radius,
      ARENA_SPRING.radius,
      0.08,
      24,
    ),
    new THREE.MeshStandardMaterial({ color: '#d9a75c', roughness: 0.5 }),
  );
  spring.position.set(ARENA_SPRING.x, 0.04, ARENA_SPRING.z);
  scene.add(spring);
  meshes.push(spring);
  const springMark = new THREE.Mesh(
    new THREE.TorusGeometry(ARENA_SPRING.radius * 0.7, 0.035, 5, 32),
    new THREE.MeshStandardMaterial({ color: '#f5ebad' }),
  );
  springMark.rotation.x = -Math.PI / 2;
  springMark.position.set(ARENA_SPRING.x, 0.092, ARENA_SPRING.z);
  scene.add(springMark);
  meshes.push(springMark);
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(
      ARENA_BAR.halfLength * 2,
      ARENA_BAR.radius * 2,
      ARENA_BAR.radius * 2,
    ),
    new THREE.MeshStandardMaterial({ color: '#d88e65', roughness: 0.65 }),
  );
  bar.position.set(ARENA_BAR.x, ARENA_BAR.y, ARENA_BAR.z);
  bar.castShadow = true;
  scene.add(bar);
  meshes.push(bar);
  const pivot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.3, ARENA_BAR.y, 12),
    new THREE.MeshStandardMaterial({ color: '#795a45' }),
  );
  pivot.position.set(ARENA_BAR.x, ARENA_BAR.y / 2, ARENA_BAR.z);
  scene.add(pivot);
  meshes.push(pivot);
  const obstacles = meshes.filter(
    (m) => m !== bar && m !== springMark && m !== pivot,
  );
  return {
    obstacles,
    update(angle: number) {
      bar.rotation.y = angle;
      traps.update(angle);
    },
    dispose() {
      traps.dispose();
      for (const m of meshes) {
        scene.remove(m);
        m.geometry.dispose();
        m.material.dispose();
      }
      for (const o of outlines) {
        scene.remove(o);
        o.geometry.dispose();
        const materials = Array.isArray(o.material) ? o.material : [o.material];
        materials.forEach((m) => m.dispose());
      }
    },
  };
}
