import * as THREE from 'three';
import {
  FACTORY_CONFIG,
  FACTORY_LAYOUT,
  factoryVertices,
  factoryContains,
} from '@sh/shared';
import type { FactoryLayout } from '@sh/shared';
import type { FactoryPrism } from '@sh/shared';

/** Convex prisms share their exact vertices with the simulation. */
function geometry(part: FactoryPrism): THREE.BufferGeometry {
  const vertices = factoryVertices(part),
    n = part.polygon.length;
  let area = 0;
  part.polygon.forEach(([x, z], i) => {
    const [bx, bz] = part.polygon[(i + 1) % n]!;
    area += x * bz - bx * z;
  });
  const indices: number[] = [];
  const face = (a: number, b: number, c: number) => {
    indices.push(...(area > 0 ? [a, c, b] : [a, b, c]));
  };
  for (let i = 1; i < n - 1; i++) {
    face(0, i, i + 1);
    face(n, n + i + 1, n + i);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    face(i, n + i, j);
    face(j, n + i, n + j);
  }
  const result = new THREE.BufferGeometry();
  result.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  result.setIndex(indices);
  result.computeVertexNormals();
  return result;
}
export function createFactoryArenaView(
  scene: THREE.Scene,
  layout: FactoryLayout = FACTORY_LAYOUT,
  /** False leaves only the floors and walls, for maps with their own look. */
  fittings = true,
) {
  const FACTORY_ROTOR = layout.rotor;
  const group = new THREE.Group();
  group.name = 'factory-greybox';
  scene.add(group);
  const obstacles: THREE.Object3D[] = [];
  const outlines: THREE.LineSegments[] = [];
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const palette = new Map<string, THREE.MeshStandardMaterial>();
  const material = (color: string) => {
    let m = palette.get(color);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
      palette.set(color, m);
      materials.add(m);
    }
    return m;
  };
  for (const part of [...layout.surfaces, ...layout.solids]) {
    const g = geometry(part);
    geometries.add(g);
    const surfaceMaterial = material(part.color).clone();
    materials.add(surfaceMaterial);
    const mesh = new THREE.Mesh(g, surfaceMaterial);
    mesh.name = part.id;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    obstacles.push(mesh);
    const edges = new THREE.EdgesGeometry(g);
    geometries.add(edges);
    const lineMaterial = new THREE.LineBasicMaterial({
      color: '#414d54',
      transparent: true,
      opacity: 0.6,
    });
    materials.add(lineMaterial);
    const outline = new THREE.LineSegments(edges, lineMaterial);
    outlines.push(outline);
    group.add(outline);
  }
  const add = (
    g: THREE.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    name: string,
  ) => {
    geometries.add(g);
    const mesh = new THREE.Mesh(g, material(color));
    mesh.position.set(x, y, z);
    mesh.name = name;
    group.add(mesh);
    return mesh;
  };
  const H = FACTORY_CONFIG.height;
  for (const station of fittings ? layout.stations : []) {
    const { x, y, z } = station.position;
    const pad = add(
      new THREE.BoxGeometry(2 * H, 0.035, 2 * H),
      station.id === 'north' || station.id === 'west' ? '#81bf77' : '#8fa2b7',
      x,
      y + 0.025,
      z,
      `delivery-zone-${station.id}`,
    );
    pad.receiveShadow = true;
    // Non-solid toilet markers; delivery is resolved by the simulation.
    add(
      new THREE.CylinderGeometry(0.55, 0.4, 0.6, 12),
      '#e2e7e6',
      x,
      y + 0.3,
      z,
      `toilet-base-${station.id}`,
    );
    const bowl = add(
      new THREE.TorusGeometry(0.5, 0.15, 6, 16),
      '#f1f4ee',
      x,
      y + 0.75,
      z,
      `toilet-bowl-${station.id}`,
    );
    bowl.rotation.x = Math.PI / 2;
    add(
      new THREE.BoxGeometry(1.1, 1.2, 0.35),
      '#dce3e0',
      // The tank stands on the side away from the middle of the map.
      x + (Math.abs(x) > Math.abs(z) ? Math.sign(x) * 0.65 : 0),
      y + 0.6,
      z + (Math.abs(x) > Math.abs(z) ? 0 : Math.sign(z) * 0.65),
      `toilet-tank-${station.id}`,
    );
  }
  for (const [i, p] of (fittings ? layout.lootMarkers : []).entries()) {
    const mesh = add(
      new THREE.RingGeometry(0.32, 0.39, 24),
      '#e1d79b',
      p.x,
      p.y + 0.018,
      p.z,
      `future-spawn-${i}`,
    );
    mesh.rotation.x = -Math.PI / 2;
  }
  const rotor = new THREE.Group();
  rotor.name = 'factory-rotor';
  rotor.visible = fittings;
  rotor.position.set(FACTORY_ROTOR.x, FACTORY_ROTOR.y, FACTORY_ROTOR.z);
  group.add(rotor);
  for (let i = 0; i < FACTORY_ROTOR.blades; i++) {
    const blade = add(
      new THREE.BoxGeometry(
        FACTORY_ROTOR.length,
        FACTORY_ROTOR.halfHeight * 2,
        FACTORY_ROTOR.halfWidth * 2,
      ),
      '#f5c637',
      0,
      0,
      0,
      `rotor-blade-${i}`,
    );
    const a = (i * Math.PI * 2) / FACTORY_ROTOR.blades;
    blade.rotation.y = a;
    blade.position.set(
      (Math.cos(a) * FACTORY_ROTOR.length) / 2,
      0,
      (-Math.sin(a) * FACTORY_ROTOR.length) / 2,
    );
    blade.castShadow = true;
    rotor.add(blade);
  }
  const post = add(
    new THREE.CylinderGeometry(0.32, 0.42, 0.75, 12),
    '#777f83',
    FACTORY_ROTOR.x,
    FACTORY_ROTOR.floor + 0.375,
    FACTORY_ROTOR.z,
    'rotor-base',
  );
  post.visible = fittings;
  if (layout.id === 'factory') {
    const pipe = add(
      new THREE.CylinderGeometry(0.65, 0.65, 1.3, 12, 1, true),
      '#78858a',
      14.2 * H,
      1.3,
      0,
      'future-discharge-pipe',
    );
    pipe.rotation.z = Math.PI / 2;
    const discharge = add(
      new THREE.BoxGeometry(3.7 * H, 0.02, 1.2 * H),
      '#7cab67',
      12.8 * H,
      0.02,
      0,
      'future-discharge-zone',
    );
    discharge.receiveShadow = true;
  }
  // A local scale grid per planar surface avoids a phantom floor over the voids.
  for (const p of layout.surfaces.filter(
    (p) => fittings && p.slopeX === 0 && p.slopeZ === 0,
  )) {
    const minX = Math.min(...p.polygon.map((v) => v[0])),
      maxX = Math.max(...p.polygon.map((v) => v[0]));
    const minZ = Math.min(...p.polygon.map((v) => v[1])),
      maxZ = Math.max(...p.polygon.map((v) => v[1]));
    const vertices: number[] = [];
    for (let x = Math.ceil(minX / H) * H; x <= maxX; x += H)
      for (let z = Math.ceil(minZ / H) * H; z <= maxZ; z += H) {
        // Crosses are discrete markers, never extend outside their own polygon.
        if (
          x > minX + 0.1 &&
          x < maxX - 0.1 &&
          z > minZ + 0.1 &&
          z < maxZ - 0.1 &&
          factoryContains(p, x, z)
        )
          vertices.push(x - 0.06, p.top + 0.01, z, x + 0.06, p.top + 0.01, z);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometries.add(g);
    const m = new THREE.LineBasicMaterial({ color: '#77858b' });
    materials.add(m);
    group.add(new THREE.LineSegments(g, m));
  }
  group.updateMatrixWorld(true);
  return {
    obstacles,
    hideOutlines() {
      for (const outline of outlines) outline.visible = false;
    },
    update(angle: number) {
      rotor.rotation.y = angle;
    },
    dispose() {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
