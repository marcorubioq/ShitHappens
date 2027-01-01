import * as THREE from 'three';
import { expect, it } from 'vitest';
import { createCharacterModel, RIG } from './model';

it.each([
  ['cat', 'full', 6000],
  ['cat', 'light', 3100],
  ['snowman', 'full', 6000],
  ['snowman', 'light', 3100],
  ['dog', 'full', 6000],
  ['dog', 'light', 3100],
  ['unicorn', 'full', 6000],
  ['unicorn', 'light', 3100],
  ['terry', 'full', 6000],
  ['terry', 'light', 3100],
  ['boxcat', 'full', 6000],
  ['boxcat', 'light', 3100],
  ['rider', 'full', 6000],
  ['rider', 'light', 3100],
  ['mia', 'full', 6000],
  ['mia', 'light', 3100],
  ['hoodie', 'full', 6000],
  ['hoodie', 'light', 3100],
] as const)(
  'builds one cheap %s %s mesh that fits the physical capsule',
  (look, detail, triangles) => {
    const { mesh, bones, dispose } = createCharacterModel(
      '#a800ff',
      detail,
      look,
    );
    const geometry = mesh.geometry;
    const position = geometry.getAttribute('position');
    // Skinning is paid per triangle, twice with shadows: thirteen can be on screen.
    expect(geometry.getIndex()!.count / 3).toBeLessThan(triangles);
    expect([...position.array].every(Number.isFinite)).toBe(true);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    expect(min.y).toBeCloseTo(RIG.sole, 1);
    expect(max.y).toBeGreaterThan(0.74);
    expect(max.y).toBeLessThan(0.86);
    const weight = geometry.getAttribute('skinWeight');
    for (let i = 0; i < weight.count; i++)
      expect(weight.getX(i) + weight.getY(i)).toBeCloseTo(1);
    // The rest pose must leave every vertex where it was modelled.
    const p = new THREE.Vector3(),
      q = new THREE.Vector3();
    for (let i = 0; i < position.count; i += 97) {
      p.fromBufferAttribute(position, i);
      mesh.applyBoneTransform(i, q.copy(p));
      expect(q.distanceTo(p)).toBeLessThan(1e-5);
    }
    expect(bones.body.getObjectByName('head')).toBe(bones.head);
    dispose();
  },
);

it.each([
  'snowman',
  'dog',
  'unicorn',
  'terry',
  'boxcat',
  'rider',
  'mia',
  'hoodie',
] as const)(
  'dresses the %s apart from the cat, with the same bones',
  (look) => {
    const cat = createCharacterModel('#a800ff'),
      other = createCharacterModel('#a800ff', 'full', look);
    expect(other.mesh.geometry).not.toBe(cat.mesh.geometry);
    expect(Object.keys(other.bones)).toEqual(Object.keys(cat.bones));
    for (const model of [cat, other]) model.dispose();
  },
);

it('shares the shape between players and changes only the colours', () => {
  const a = createCharacterModel('#a800ff'),
    b = createCharacterModel('#7acbfa'),
    c = createCharacterModel('#a800ff');
  expect(b.mesh.geometry).toBe(a.mesh.geometry);
  const map = (model: typeof a) =>
    (model.mesh.material as THREE.MeshStandardMaterial).map;
  expect(map(c)).toBe(map(a));
  expect(map(b)).not.toBe(map(a));
  for (const model of [a, b, c]) model.dispose();
});
