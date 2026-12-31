import * as THREE from 'three';
import { ARENA_LAUNCHERS, ARENA_LAUNCHER_CONFIG } from '@sh/shared';

export function createArenaTrapsView(scene: THREE.Scene) {
  const root = new THREE.Group();
  root.name = 'arena-launch-plates';
  const radius = ARENA_LAUNCHER_CONFIG.radius;
  const plateGeometry = new THREE.CylinderGeometry(radius, radius, 0.07, 24);
  const rimGeometry = new THREE.TorusGeometry(radius * 0.88, 0.035, 5, 24);
  const arrowGeometry = new THREE.BufferGeometry();
  arrowGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [-0.16, 0, -0.13, 0, 0, 0.2, 0.16, 0, -0.13],
      3,
    ),
  );
  arrowGeometry.computeVertexNormals();
  const plateMaterial = new THREE.MeshStandardMaterial({
    color: '#a83e24',
    roughness: 0.6,
  });
  const markMaterial = new THREE.MeshStandardMaterial({
    color: '#ffdb70',
    emissive: '#e65713',
    emissiveIntensity: 0.4,
  });
  for (const pad of ARENA_LAUNCHERS) {
    const group = new THREE.Group();
    group.name = pad.id;
    group.position.set(pad.x, 0, pad.z);
    group.rotation.y = Math.atan2(pad.dx, pad.dz);
    const plate = new THREE.Mesh(plateGeometry, plateMaterial);
    plate.position.y = 0.035;
    plate.receiveShadow = true;
    group.add(plate);
    const rim = new THREE.Mesh(rimGeometry, markMaterial);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.085;
    group.add(rim);
    for (const z of [-0.4, 0, 0.4]) {
      const arrow = new THREE.Mesh(arrowGeometry, markMaterial);
      arrow.position.set(0, 0.09, z);
      group.add(arrow);
    }
    root.add(group);
  }
  scene.add(root);
  return {
    update(angle: number) {
      markMaterial.emissiveIntensity = 0.4 + Math.sin(angle * 2) * 0.15;
    },
    dispose() {
      scene.remove(root);
      plateGeometry.dispose();
      rimGeometry.dispose();
      arrowGeometry.dispose();
      plateMaterial.dispose();
      markMaterial.dispose();
    },
  };
}
