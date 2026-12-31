import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { blend, ellipsoid, limb, meshField } from './sdf-mesh';
import type { Field } from './sdf-mesh';
import { createSkinTexture, pictureUv, swatchUv } from './skin';
import type { Swatch } from './skin';

/**
 * The main character, modelled from the front, side and back views Adrian provided.
 * Metres, facing +Z, origin at the centre of the physical capsule (soles at
 * -0.7). One skinned mesh and one texture: a single draw call per player.
 */
export const RIG = {
  neck: 0.38,
  shoulder: { x: 0.14, y: 0.29 },
  hip: { x: 0.08, y: -0.1 },
  arm: 0.38,
  leg: 0.5,
  /** Ankle above the sole. */
  ankle: 0.1,
  sole: -0.7,
} as const;

/** Grid cells in metres, and how finely round pieces are cut. */
const DETAIL = {
  /** The local player and the podium. */
  full: { body: 0.046, arm: 0.04, leg: 0.044, hair: 0.028, round: 0.8 },
  /** Everybody else: seen from further away, up to twelve at a time. */
  light: { body: 0.066, arm: 0.052, leg: 0.056, hair: 0.04, round: 0.5 },
} as const;
export type Detail = keyof typeof DETAIL;
type Cut = (typeof DETAIL)[Detail];
const cuts = (cut: Cut, segments: number) =>
  Math.max(4, Math.round(segments * cut.round));

const REST = {
  body: [null, 0, 0, 0],
  head: ['body', 0, RIG.neck, 0],
  'eye-left': ['head', -0.155, 0.59, 0.12],
  'eye-right': ['head', 0.155, 0.59, 0.12],
  mouth: ['head', 0, 0.49, 0.14],
  maw: ['head', 0, 0.455, 0.12],
  'cheek-left': ['head', -0.17, 0.47, 0.1],
  'cheek-right': ['head', 0.17, 0.47, 0.1],
  tail: ['body', 0, -0.06, -0.12],
  'arm-left': [null, -RIG.shoulder.x, RIG.shoulder.y, 0],
  'arm-right': [null, RIG.shoulder.x, RIG.shoulder.y, 0],
  'hand-left': [null, -RIG.shoulder.x, RIG.shoulder.y - RIG.arm, 0],
  'hand-right': [null, RIG.shoulder.x, RIG.shoulder.y - RIG.arm, 0],
  'leg-left': [null, -RIG.hip.x, RIG.hip.y, 0],
  'leg-right': [null, RIG.hip.x, RIG.hip.y, 0],
  'knee-left': [null, -RIG.hip.x, RIG.hip.y - RIG.leg / 2, 0],
  'knee-right': [null, RIG.hip.x, RIG.hip.y - RIG.leg / 2, 0],
  'foot-left': [null, -RIG.hip.x, RIG.hip.y - RIG.leg, 0],
  'foot-right': [null, RIG.hip.x, RIG.hip.y - RIG.leg, 0],
} as const;
export type BoneName = keyof typeof REST;
const NAMES = Object.keys(REST) as BoneName[];

const torso = limb([0, 0.36, 0], [0, 0.02, 0], 0.158, 0.174, 0.78);
const head = blend(
  0.06,
  ellipsoid([0, 0.55, 0], [0.23, 0.165, 0.155]),
  ...[-1, 1].map((side) =>
    limb([side * 0.185, 0.5, 0], [side * 0.225, 0.705, -0.01], 0.118, 0.086),
  ),
);
const bodyField = blend(0.06, torso, head);

/** Depth of the front of `field` at a point of the drawing. */
function front(field: Field, x: number, y: number): number {
  let z = 0.5;
  for (let i = 0; i < 60 && z > -0.2; i++) z -= field(x, y, z) * 0.8;
  return z;
}

type Skin = (p: THREE.Vector3) => readonly [BoneName, BoneName, number];
const only =
  (bone: BoneName): Skin =>
  () => [bone, bone, 0];

/** Adds texture coordinates and bone weights, and keeps only what is merged. */
function finish(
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
    bones.push(NAMES.indexOf(a), NAMES.indexOf(b), 0, 0);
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
const box = (...v: [number, number, number, number, number, number]) =>
  new THREE.Box3(
    new THREE.Vector3(v[0], v[1], v[2]),
    new THREE.Vector3(v[3], v[4], v[5]),
  );
const ball = (
  x: number,
  y: number,
  z: number,
  r: readonly [number, number, number],
  detail: number,
) =>
  new THREE.SphereGeometry(1, detail, Math.max(3, Math.ceil(detail * 0.7)))
    .scale(...r)
    .translate(x, y, z);
const tube = (points: number[][], radius: number, segments: number) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
    segments,
    radius,
    4,
  );

function face(cut: Cut): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (const [side, bone] of [
    [-1, 'eye-left'],
    [1, 'eye-right'],
  ] as const) {
    const x = side * 0.155,
      y = 0.59,
      z = front(bodyField, x, y);
    const place = (geometry: THREE.BufferGeometry) =>
      geometry.rotateY(side * 0.2).translate(x, y, z + 0.012);
    // Slightly domed button, then its thick black rim.
    const button = new THREE.SphereGeometry(
      0.078,
      cuts(cut, 24),
      2,
      0,
      Math.PI * 2,
      0,
      Math.PI / 2,
    )
      .rotateX(Math.PI / 2)
      .scale(1, 1, 0.22);
    const flat = button.getAttribute('position').clone();
    parts.push(
      finish(
        place(button),
        (_, i) => pictureUv('eye', flat.getX(i) / 0.078, flat.getY(i) / 0.078),
        only(bone),
      ),
      finish(
        place(
          new THREE.TorusGeometry(0.079, 0.011, 4, cuts(cut, 24)).scale(
            1,
            1,
            1.4,
          ),
        ),
        'ink',
        only(bone),
      ),
    );
    parts.push(
      finish(
        ball(
          side * 0.012,
          0.535,
          front(bodyField, 0.012, 0.535),
          [0.006, 0.006, 0.006],
          4,
        ),
        'ink',
        only('mouth'),
      ),
      finish(
        ball(
          side * 0.17,
          0.47,
          front(bodyField, side * 0.17, 0.47) - 0.02,
          [0.07, 0.06, 0.05],
          cuts(cut, 10),
        ),
        'cheek',
        only(side < 0 ? 'cheek-left' : 'cheek-right'),
      ),
    );
  }
  // The cat smile: a small "w" with curled ends.
  const smile = [
    [-0.052, 0.525],
    [-0.066, 0.51],
    [-0.062, 0.485],
    [-0.035, 0.475],
    [-0.01, 0.485],
    [0, 0.502],
    [0.01, 0.485],
    [0.035, 0.475],
    [0.062, 0.485],
    [0.066, 0.51],
    [0.052, 0.525],
  ].map(([x, y]) => [x!, y!, front(bodyField, x!, y!) + 0.003]);
  parts.push(
    finish(tube(smile, 0.0085, cuts(cut, 30)), 'ink', only('mouth')),
    finish(
      ball(
        0,
        0.462,
        front(bodyField, 0, 0.462) + 0.006,
        [0.019, 0.028, 0.014],
        cuts(cut, 8),
      ),
      'tongue',
      only('mouth'),
    ),
    finish(
      ball(
        0,
        0.455,
        front(bodyField, 0, 0.455) - 0.008,
        [0.075, 0.07, 0.02],
        cuts(cut, 14),
      ),
      'maw',
      only('maw'),
    ),
  );
  return parts;
}

function hair(cut: Cut): THREE.BufferGeometry {
  const locks = [-0.075, -0.028, 0.022, 0.07].map((x, i) =>
    limb(
      [x, 0.735, 0.12],
      [x * 1.15 - 0.01, [0.68, 0.65, 0.635, 0.67][i]!, 0.205],
      0.036,
      0.008,
    ),
  );
  const field = blend(
    0.025,
    ...[-0.062, 0, 0.062].map((x) =>
      ellipsoid([x, 0.735 - Math.abs(x) * 0.2, 0.04], [0.048, 0.065, 0.12]),
    ),
    ...locks,
  );
  return finish(
    meshField(field, box(-0.2, 0.56, -0.16, 0.2, 0.88, 0.31), cut.hair),
    (p) => pictureUv('hair', p.x / 0.115, 0),
    only('head'),
  );
}

function belly(cut: Cut): THREE.BufferGeometry[] {
  const c = [0, 0.095, 0.085],
    r = [0.115, 0.205, 0.095];
  const patch = ball(c[0]!, c[1]!, c[2]!, [r[0]!, r[1]!, r[2]!], cuts(cut, 20));
  // Where the patch meets the torso, the drawing has a black line.
  const line: number[][] = [];
  for (let i = 0; i < 40; i++) {
    const angle = (i / 40) * Math.PI * 2;
    let s = 1;
    for (; s > 0.5; s -= 0.01) {
      const x = Math.cos(angle) * r[0]! * s,
        y = c[1]! + Math.sin(angle) * r[1]! * s;
      if (c[2]! + r[2]! * Math.sqrt(1 - s * s) >= front(torso, x, y)) break;
    }
    const x = Math.cos(angle) * r[0]! * s,
      y = c[1]! + Math.sin(angle) * r[1]! * s;
    line.push([x, y, front(torso, x, y)]);
  }
  const outline = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      line.map((p) => new THREE.Vector3(...p)),
      true,
    ),
    cuts(cut, 40),
    0.009,
    4,
    true,
  );
  return [
    finish(
      patch,
      (p) => pictureUv('belly', p.x / 0.115, (p.y - c[1]!) / 0.115),
      only('body'),
    ),
    finish(outline, 'ink', only('body')),
  ];
}

function limbs(cut: Cut, side: -1 | 1): THREE.BufferGeometry[] {
  const name = side < 0 ? 'left' : 'right';
  const { shoulder, hip, arm, leg, sole } = RIG;
  const along = (
    from: BoneName,
    to: BoneName,
    top: number,
    length: number,
  ): Skin => {
    return (p) => [from, to, THREE.MathUtils.clamp((top - p.y) / length, 0, 1)];
  };
  const sx = side * shoulder.x,
    wrist = shoulder.y - arm;
  // The hand bends inwards, so it hangs down when the arms open.
  const armField = blend(
    0.04,
    limb([sx, shoulder.y, 0], [sx, wrist, 0], 0.05, 0.05),
    limb(
      [sx, wrist - 0.005, 0],
      [sx - side * 0.075, wrist - 0.02, 0.01],
      0.057,
      0.05,
    ),
  );
  const hx = side * hip.x,
    ankle = hip.y - leg;
  const toes = [-0.058, 0, 0.058];
  const legField = blend(
    0.03,
    limb([hx, hip.y + 0.02, 0], [hx, ankle, 0], 0.06, 0.08),
    // Kneecap, then the foot.
    ellipsoid([hx, hip.y - leg / 2, 0.028], [0.066, 0.062, 0.062]),
    ellipsoid([hx, ankle - 0.035, 0.035], [0.092, 0.07, 0.115]),
    ...toes.map((x) =>
      ellipsoid(
        [hx + x, ankle - 0.05, 0.135 - Math.abs(x) * 0.35],
        [0.036, 0.05, 0.055],
      ),
    ),
  );
  const flatLeg: Field = (x, y, z) => Math.max(legField(x, y, z), sole - y);
  // Each joint bends in a short stretch; thigh and shin stay solid.
  const legSkin: Skin = (p) => {
    const down = hip.y - p.y;
    return down < leg * 0.7
      ? [
          `leg-${name}`,
          `knee-${name}`,
          THREE.MathUtils.smoothstep(down, leg / 2 - 0.07, leg / 2 + 0.07),
        ]
      : [
          `knee-${name}`,
          `foot-${name}`,
          THREE.MathUtils.smoothstep(down, leg - 0.1, leg - 0.01),
        ];
  };
  return [
    finish(
      meshField(
        armField,
        box(sx - 0.2, wrist - 0.16, -0.13, sx + 0.2, shoulder.y + 0.13, 0.14),
        cut.arm,
      ),
      'arm',
      along(`arm-${name}`, `hand-${name}`, shoulder.y, arm),
    ),
    finish(
      meshField(
        flatLeg,
        box(hx - 0.17, sole - 0.08, -0.16, hx + 0.17, hip.y + 0.17, 0.27),
        cut.leg,
      ),
      'leg',
      legSkin,
    ),
    ...toes.map((x) =>
      finish(
        ball(
          hx + x,
          ankle - 0.056,
          0.172 - Math.abs(x) * 0.35,
          [0.024, 0.04, 0.034],
          cuts(cut, 8),
        ),
        'claw',
        only(`foot-${name}`),
      ),
    ),
  ];
}

function buildGeometry(cut: Cut): THREE.BufferGeometry {
  const tail = [
    [0, -0.075, -0.115],
    [0, -0.105, -0.165],
    [0.012, -0.085, -0.21],
    [0.03, -0.035, -0.215],
    [0.045, -0.01, -0.175],
    [0.05, -0.035, -0.15],
  ];
  const tip = tail.at(-1)!;
  const geometry = mergeGeometries([
    finish(
      meshField(bodyField, box(-0.46, -0.3, -0.29, 0.46, 0.94, 0.3), cut.body),
      'body',
      (p) => ['body', 'head', THREE.MathUtils.smoothstep(p.y, 0.3, 0.44)],
    ),
    ...belly(cut),
    ...face(cut),
    hair(cut),
    finish(tube(tail, 0.022, cuts(cut, 14)), 'leg', only('tail')),
    finish(
      ball(tip[0]!, tip[1]!, tip[2]!, [0.022, 0.022, 0.022], cuts(cut, 7)),
      'leg',
      only('tail'),
    ),
    ...limbs(cut, -1),
    ...limbs(cut, 1),
  ]);
  geometry.name = 'main-character';
  return geometry;
}

/** A rough inner body that casts the shadow, so the full one is drawn once. */
function buildShadow(): THREE.BufferGeometry {
  const rod = (from: number[], to: number[], radius: number, skin: Skin) => {
    const a = new THREE.Vector3(...from),
      b = new THREE.Vector3(...to);
    const geometry = new THREE.CylinderGeometry(
      radius,
      radius,
      a.distanceTo(b),
      6,
      1,
    )
      .applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          b.clone().sub(a).normalize(),
        ),
      )
      .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return finish(geometry, 'ink', skin);
  };
  const { shoulder, hip, arm, leg } = RIG;
  const parts = [
    finish(ball(0, 0.17, 0, [0.15, 0.32, 0.11], 8), 'ink', only('body')),
    finish(ball(0, 0.55, 0, [0.21, 0.14, 0.13], 8), 'ink', only('head')),
    finish(ball(0, 0.73, 0.05, [0.08, 0.05, 0.1], 6), 'ink', only('head')),
  ];
  for (const [side, name] of [
    [-1, 'left'],
    [1, 'right'],
  ] as const) {
    const sx = side * shoulder.x,
      hx = side * hip.x,
      wrist = shoulder.y - arm,
      knee = hip.y - leg / 2,
      ankle = hip.y - leg;
    parts.push(
      finish(
        ball(side * 0.205, 0.61, 0, [0.09, 0.17, 0.09], 6),
        'ink',
        only('head'),
      ),
      rod([sx, shoulder.y, 0], [sx, wrist, 0], 0.04, only(`arm-${name}`)),
      finish(
        ball(sx - side * 0.04, wrist, 0, [0.07, 0.045, 0.045], 6),
        'ink',
        only(`hand-${name}`),
      ),
      rod([hx, hip.y, 0], [hx, knee, 0], 0.055, only(`leg-${name}`)),
      rod([hx, knee, 0], [hx, ankle, 0], 0.06, only(`knee-${name}`)),
      finish(
        ball(hx, ankle - 0.04, 0.05, [0.075, 0.05, 0.12], 6),
        'ink',
        only(`foot-${name}`),
      ),
    );
  }
  return mergeGeometries(parts);
}

let shadowGeometry: THREE.BufferGeometry | null = null;
const geometries: Partial<Record<Detail, THREE.BufferGeometry>> = {};
const textures = new Map<string, THREE.DataTexture>();

/** Bones that hang from the scene are posed in world space, like the physics. */
export function createCharacterModel(color: string, detail: Detail = 'full') {
  // Built once and reused by every player, room and podium.
  const geometry = (geometries[detail] ??= buildGeometry(DETAIL[detail]));
  let map = textures.get(color);
  if (!map) textures.set(color, (map = createSkinTexture(color)));
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = 'character';
  mesh.receiveShadow = true;
  const shade = (shadowGeometry ??= buildShadow());
  const shadow = new THREE.SkinnedMesh(
    shade,
    // Invisible to the camera; only the light's own pass draws it.
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  );
  shadow.name = 'character-shadow';
  shadow.castShadow = true;
  mesh.add(shadow);
  const bones = {} as Record<BoneName, THREE.Bone>;
  const loose: THREE.Bone[] = [];
  for (const name of NAMES) {
    const [parent, x, y, z] = REST[name];
    const bone = (bones[name] = new THREE.Bone());
    bone.name = name;
    bone.position.set(x, y, z);
    if (parent) {
      const [, px, py, pz] = REST[parent];
      bone.position.sub(new THREE.Vector3(px, py, pz));
      bones[parent].add(bone);
    } else loose.push(bone);
  }
  for (const bone of loose) bone.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(NAMES.map((name) => bones[name]));
  mesh.bind(skeleton, new THREE.Matrix4());
  shadow.bind(skeleton, new THREE.Matrix4());
  // Moved along with the body: Three.js would measure it only once.
  mesh.boundingSphere = shadow.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(),
    1.6,
  );
  return {
    mesh,
    bones,
    loose,
    dispose() {
      // Frees the GPU copies; anyone still drawing them uploads them again.
      geometry.dispose();
      shade.dispose();
      (shadow.material as THREE.Material).dispose();
      map.dispose();
      material.dispose();
      skeleton.dispose();
    },
  };
}
