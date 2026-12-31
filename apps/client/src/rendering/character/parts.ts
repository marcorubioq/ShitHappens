import * as THREE from 'three';
import type { Field } from './sdf-mesh';
import { swatchUv } from './skin';
import type { Swatch } from './skin';

/** Proportions of a character, in metres from the centre of the capsule. */
export interface Rig {
  readonly neck: number;
  readonly shoulder: { readonly x: number; readonly y: number };
  readonly hip: { readonly x: number; readonly y: number };
  readonly arm: number;
  readonly leg: number;
  /** Ankle above the sole. */
  readonly ankle: number;
  readonly sole: number;
}

/** Grid cells in metres, and how finely round pieces are cut. */
export const DETAIL = {
  /** The local player and the podium. */
  full: { body: 0.046, arm: 0.04, leg: 0.044, hair: 0.028, round: 0.8 },
  /** Everybody else: seen from further away, up to twelve at a time. */
  light: { body: 0.066, arm: 0.052, leg: 0.056, hair: 0.04, round: 0.5 },
} as const;
export type Detail = keyof typeof DETAIL;
export type Cut = (typeof DETAIL)[Detail];
export const cuts = (cut: Cut, segments: number) =>
  Math.max(4, Math.round(segments * cut.round));

/** Every character has the same bones, so they share all the animations. */
const PARENTS = {
  body: null,
  head: 'body',
  'eye-left': 'head',
  'eye-right': 'head',
  mouth: 'head',
  maw: 'head',
  'cheek-left': 'head',
  'cheek-right': 'head',
  tail: 'body',
  'arm-left': null,
  'arm-right': null,
  'hand-left': null,
  'hand-right': null,
  'leg-left': null,
  'leg-right': null,
  'knee-left': null,
  'knee-right': null,
  'foot-left': null,
  'foot-right': null,
} as const;
export type BoneName = keyof typeof PARENTS;
export const BONES = Object.keys(PARENTS) as BoneName[];
export const parentOf = (bone: BoneName): BoneName | null => PARENTS[bone];
export type Point = readonly [number, number, number];
type LimbBone = `${'arm' | 'hand' | 'leg' | 'knee' | 'foot'}-${string}`;
export type FaceBone = Exclude<BoneName, LimbBone | 'body' | 'head'>;

/** Where each bone sits in the modelled pose. */
export function restPose(
  rig: Rig,
  face: Record<FaceBone, Point>,
): Record<BoneName, Point> {
  const { shoulder, hip, arm, leg } = rig;
  return {
    ...face,
    body: [0, 0, 0],
    head: [0, rig.neck, 0],
    'arm-left': [-shoulder.x, shoulder.y, 0],
    'arm-right': [shoulder.x, shoulder.y, 0],
    'hand-left': [-shoulder.x, shoulder.y - arm, 0],
    'hand-right': [shoulder.x, shoulder.y - arm, 0],
    'leg-left': [-hip.x, hip.y, 0],
    'leg-right': [hip.x, hip.y, 0],
    'knee-left': [-hip.x, hip.y - leg / 2, 0],
    'knee-right': [hip.x, hip.y - leg / 2, 0],
    'foot-left': [-hip.x, hip.y - leg, 0],
    'foot-right': [hip.x, hip.y - leg, 0],
  };
}

/** Depth of the front of `field` at a point of the drawing. */
export function front(field: Field, x: number, y: number): number {
  let z = 0.5;
  for (let i = 0; i < 60 && z > -0.2; i++) z -= field(x, y, z) * 0.8;
  return z;
}

export type Skin = (p: THREE.Vector3) => readonly [BoneName, BoneName, number];
export const only =
  (bone: BoneName): Skin =>
  () => [bone, bone, 0];

/** Adds texture coordinates and bone weights, and keeps only what is merged. */
export function finish(
  geometry: THREE.BufferGeometry,
  uv: Swatch | ((p: THREE.Vector3, i: number) => [number, number]),
  skin: Skin,
): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const p = new THREE.Vector3();
  const uvs: number[] = [],
    bones: number[] = [],
    weights: number[] = [];
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    uvs.push(...(typeof uv === 'string' ? swatchUv(uv) : uv(p, i)));
    const [a, b, weight] = skin(p);
    bones.push(BONES.indexOf(a), BONES.indexOf(b), 0, 0);
    weights.push(1 - weight, weight, 0, 0);
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bones, 4));
  geometry.setAttribute(
    'skinWeight',
    new THREE.Float32BufferAttribute(weights, 4),
  );
  return geometry;
}
export const box = (...v: [number, number, number, number, number, number]) =>
  new THREE.Box3(
    new THREE.Vector3(v[0], v[1], v[2]),
    new THREE.Vector3(v[3], v[4], v[5]),
  );
export const ball = (
  x: number,
  y: number,
  z: number,
  r: readonly [number, number, number],
  detail: number,
) =>
  new THREE.SphereGeometry(1, detail, Math.max(3, Math.ceil(detail * 0.7)))
    .scale(...r)
    .translate(x, y, z);
export const tube = (points: number[][], radius: number, segments: number) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
    segments,
    radius,
    4,
  );
