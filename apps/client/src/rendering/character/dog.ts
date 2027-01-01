import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, cuts, finish, only, restPose, tube } from './parts';
import type { BoneName, Cut, Rig, Skin } from './parts';
import { pictureUv } from './skin';

/**
 * The dog, modelled from the front, side and back views Adrian drew: a big
 * square head with long ears (the left one folded), a tiny hat, black collar,
 * brown spots and a backpack with a bone. Every shape is smooth, with black
 * lines on the spots, like the other characters. The backpack takes the
 * player colour.
 */
export const DOG_RIG: Rig = {
  neck: 0.15,
  shoulder: { x: 0.13, y: -0.02 },
  hip: { x: 0.08, y: -0.36 },
  arm: 0.24,
  leg: 0.26,
  ankle: 0.08,
  sole: -0.7,
};
const EYE = { x: 0.11, y: 0.33 };
export const DOG_REST = restPose(DOG_RIG, {
  'eye-left': [-EYE.x, EYE.y, 0.2],
  'eye-right': [EYE.x, EYE.y, 0.2],
  mouth: [0, 0.2, 0.22],
  maw: [0, 0.2, 0.21],
  'cheek-left': [-0.17, 0.24, 0.18],
  'cheek-right': [0.17, 0.24, 0.18],
  tail: [0, -0.32, -0.13],
});

type Egg = { c: readonly number[]; r: readonly number[] };
const HEAD = { c: [0, 0.3, 0.01], h: [0.25, 0.2, 0.21], r: 0.08 } as const;
const BODY: Egg = { c: [0, -0.2, 0], r: [0.17, 0.24, 0.15] };
const FACE_Z = HEAD.c[2] + HEAD.h[2];

/**
 * A box with round edges, made from a finely cut box pushed out onto its
 * rounded surface, so it shades smoothly.
 */
export function roundedBox(
  c: readonly number[],
  h: readonly number[],
  r: number,
  segments: number,
) {
  const geometry = new THREE.BoxGeometry(
    2 * h[0]!,
    2 * h[1]!,
    2 * h[2]!,
    segments,
    segments,
    segments,
  );
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const p = new THREE.Vector3(),
    q = new THREE.Vector3();
  const inner = new THREE.Vector3(h[0]! - r, h[1]! - r, h[2]! - r);
  const outer = inner.clone().negate();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    q.copy(p).clamp(outer, inner);
    p.sub(q);
    // The normal of a rounded box points away from its inner box.
    const n = p.lengthSq() > 0 ? p.clone().normalize() : p.set(0, 0, 1);
    normal.setXYZ(i, n.x, n.y, n.z);
    p.copy(n).multiplyScalar(r).add(q);
    position.setXYZ(i, p.x + c[0]!, p.y + c[1]!, p.z + c[2]!);
  }
  return geometry;
}

/** Point and outward normal of an ellipsoid, seen from `dir`. */
function surface({ c, r }: Egg, dir: readonly number[]) {
  const d = new THREE.Vector3(
    dir[0]! / r[0]!,
    dir[1]! / r[1]!,
    dir[2]! / r[2]!,
  ).normalize();
  const p = new THREE.Vector3(
    c[0]! + d.x * r[0]!,
    c[1]! + d.y * r[1]!,
    c[2]! + d.z * r[2]!,
  );
  const n = new THREE.Vector3(
    d.x / r[0]!,
    d.y / r[1]!,
    d.z / r[2]!,
  ).normalize();
  return { p, n };
}
/** Moves every point onto an ellipsoid's surface, `lift` out from it. */
function hug(geometry: THREE.BufferGeometry, { c, r }: Egg, lift: number) {
  const position = geometry.getAttribute('position');
  const d = new THREE.Vector3(),
    n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    d.set(
      (position.getX(i) - c[0]!) / r[0]!,
      (position.getY(i) - c[1]!) / r[1]!,
      (position.getZ(i) - c[2]!) / r[2]!,
    ).normalize();
    n.set(d.x / r[0]!, d.y / r[1]!, d.z / r[2]!)
      .normalize()
      .multiplyScalar(lift);
    position.setXYZ(
      i,
      c[0]! + d.x * r[0]! + n.x,
      c[1]! + d.y * r[1]! + n.y,
      c[2]! + d.z * r[2]! + n.z,
    );
  }
  position.needsUpdate = true;
  return geometry;
}
/** A round patch that follows the body's curve, with a black line round it. */
function spot(
  dir: readonly number[],
  rx: number,
  ry: number,
  cut: Cut,
): THREE.BufferGeometry[] {
  const { p, n } = surface(BODY, dir);
  const turn = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    n,
  );
  const place = (g: THREE.BufferGeometry, lift: number) =>
    hug(g.applyQuaternion(turn).translate(p.x, p.y, p.z), BODY, lift);
  const segments = cuts(cut, 20);
  const patch = place(
    new THREE.RingGeometry(0.0001, 1, segments, 2).scale(rx, ry, 1),
    0.004,
  );
  const ring = new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: segments + 1 }, (_, i) => {
      const a = (i / segments) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * rx, Math.sin(a) * ry, 0);
    }),
  );
  place(ring, 0.005);
  const rp = ring.getAttribute('position');
  const points = Array.from({ length: rp.count }, (_, i) => [
    rp.getX(i),
    rp.getY(i),
    rp.getZ(i),
  ]);
  return [
    finish(patch, 'claw', only('body')),
    finish(tube(points, 0.0065, segments), 'ink', only('body')),
  ];
}

/** A soft, tapering ear along `points`, closed with a round tip. */
function ear(points: number[][], from: number, to: number, cut: Cut) {
  const path = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
  );
  const segments = cuts(cut, 14),
    radial = cuts(cut, 12);
  const geometry = new THREE.TubeGeometry(path, segments, 1, radial, false);
  const position = geometry.getAttribute('position');
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const t = Math.floor(i / (radial + 1)) / segments;
    const centre = path.getPointAt(Math.min(t, 1));
    p.fromBufferAttribute(position, i).sub(centre);
    // Flattened front to back, like a real ear.
    p.setLength(THREE.MathUtils.lerp(from, to, t));
    p.z *= 0.55;
    position.setXYZ(i, centre.x + p.x, centre.y + p.y, centre.z + p.z);
  }
  geometry.computeVertexNormals();
  const end = path.getPointAt(1);
  return [
    finish(geometry, 'body', only('head')),
    finish(
      ball(end.x, end.y, end.z, [to, to, to * 0.55], cuts(cut, 12)),
      'body',
      only('head'),
    ),
  ];
}

function head(cut: Cut): THREE.BufferGeometry[] {
  return [
    finish(
      roundedBox(HEAD.c, HEAD.h, HEAD.r, cuts(cut, 10)),
      'body',
      only('head'),
    ),
    // Right ear straight up, left ear bent outwards near the tip.
    ...ear(
      [
        [0.15, 0.44, -0.02],
        [0.165, 0.62, -0.025],
        [0.18, 0.79, -0.03],
      ],
      0.055,
      0.042,
      cut,
    ),
    ...ear(
      [
        [-0.15, 0.44, -0.02],
        [-0.19, 0.62, -0.03],
        [-0.24, 0.68, -0.03],
        [-0.33, 0.64, -0.03],
      ],
      0.055,
      0.038,
      cut,
    ),
  ];
}

function face(cut: Cut): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const round = cuts(cut, 24);
  const z = FACE_Z;
  for (const side of [-1, 1] as const) {
    const eye: BoneName = side < 0 ? 'eye-left' : 'eye-right';
    const x = side * EYE.x;
    // A domed black eye with two white glints, like the first cat's.
    parts.push(
      finish(
        new THREE.SphereGeometry(1, round, 4, 0, Math.PI * 2, 0, Math.PI / 2)
          .rotateX(Math.PI / 2)
          .scale(0.08, 0.095, 0.025)
          .translate(x, EYE.y, z - 0.004),
        'ink',
        only(eye),
      ),
      finish(
        new THREE.CircleGeometry(1, 12)
          .scale(0.025, 0.029, 1)
          .translate(x - 0.027, EYE.y + 0.035, z + 0.0215),
        'shine',
        only(eye),
      ),
      finish(
        new THREE.CircleGeometry(1, 8)
          .scale(0.011, 0.011, 1)
          .translate(x + 0.03, EYE.y - 0.035, z + 0.0215),
        'shine',
        only(eye),
      ),
    );
  }
  parts.push(
    finish(
      ball(0, 0.235, z + 0.002, [0.03, 0.022, 0.016], cuts(cut, 12)),
      'ink',
      only('head'),
    ),
    finish(
      tube(
        [
          [-0.032, 0.205, z + 0.002],
          [-0.016, 0.192, z + 0.004],
          [0, 0.2, z + 0.004],
          [0.016, 0.192, z + 0.004],
          [0.032, 0.205, z + 0.002],
        ],
        0.0075,
        cuts(cut, 16),
      ),
      'ink',
      only('mouth'),
    ),
    finish(
      new THREE.CircleGeometry(1, 14)
        .scale(0.035, 0.022, 1)
        .translate(0, 0.182, z + 0.001),
      'maw',
      only('maw'),
    ),
  );
  // The brown patch on top of the head, towards the left ear, outlined.
  const top = HEAD.c[1] + HEAD.h[1];
  const around = cuts(cut, 18);
  const patch = new THREE.CircleGeometry(1, around)
    .scale(0.1, 0.08, 1)
    .rotateX(-Math.PI / 2)
    .translate(-0.07, top + 0.002, 0.06);
  const rim = Array.from({ length: around + 1 }, (_, i) => {
    const a = (i / around) * Math.PI * 2;
    return [-0.07 + Math.cos(a) * 0.1, top + 0.003, 0.06 - Math.sin(a) * 0.08];
  });
  parts.push(
    finish(patch, 'claw', only('head')),
    finish(tube(rim, 0.0065, around), 'ink', only('head')),
  );
  return parts;
}

/** The tiny white hat between the ears. */
function hat(cut: Cut): THREE.BufferGeometry[] {
  const profile = [
    [0.0001, 0],
    [0.075, 0],
    [0.08, 0.01],
    [0.045, 0.014],
    [0.045, 0.05],
    [0.03, 0.07],
    [0.0001, 0.075],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const felt = new THREE.LatheGeometry(profile, cuts(cut, 20))
    .rotateZ(-0.12)
    .translate(0.03, 0.495, 0);
  return [finish(felt, 'shine', only('head'))];
}

function collar(cut: Cut): THREE.BufferGeometry {
  const ring = new THREE.TorusGeometry(
    0.115,
    0.035,
    cuts(cut, 10),
    cuts(cut, 28),
  )
    .rotateX(Math.PI / 2)
    .translate(0, 0.075, 0);
  return finish(ring, 'ink', () => ['body', 'head', 0.4]);
}

function body(cut: Cut): THREE.BufferGeometry[] {
  const belly = surface(BODY, [0, -0.15, 1]);
  const cross = (angle: number) =>
    finish(
      new THREE.BoxGeometry(0.07, 0.013, 0.008)
        .rotateZ(angle)
        .translate(belly.p.x, belly.p.y, belly.p.z + 0.008),
      'ink',
      only('body'),
    );
  const { c, r } = BODY;
  const neckSkin: Skin = (p) => [
    'body',
    'head',
    THREE.MathUtils.smoothstep(p.y, 0.0, 0.08),
  ];
  return [
    finish(
      ball(c[0]!, c[1]!, c[2]!, [r[0]!, r[1]!, r[2]!], cuts(cut, 28)),
      'body',
      neckSkin,
    ),
    // A short neck under the collar.
    finish(
      new THREE.CylinderGeometry(
        0.09,
        0.1,
        0.14,
        cuts(cut, 16),
        1,
        true,
      ).translate(0, 0.06, 0),
      'body',
      neckSkin,
    ),
    // The brown spot with a cross on the belly, and a big one on the right flank.
    ...spot([0, -0.15, 1], 0.08, 0.08, cut),
    cross(0.8),
    cross(-0.8),
    ...spot([1, 0.1, -0.1], 0.08, 0.1, cut),
  ];
}

/** The backpack, in the player colour, with the drawing's bone on its back. */
function backpack(cut: Cut): THREE.BufferGeometry[] {
  const centre = [0, -0.17, -0.2] as const;
  const h = [0.15, 0.16, 0.065] as const;
  const plain = (): [number, number] => pictureUv('belly', 0.95, 0.95);
  const pack = roundedBox(centre, h, 0.045, cuts(cut, 6));
  const flap = roundedBox([0, -0.06, -0.267], [0.13, 0.055, 0.018], 0.015, 3);
  // The bone, printed on a panel that covers the back of the backpack.
  const back = centre[2] - h[2] - 0.002;
  const panel = new THREE.PlaneGeometry(0.23, 0.22, 1, 1)
    .rotateY(Math.PI)
    .translate(0, centre[1] - 0.02, back);
  const straps = [-1, 1].map((side) =>
    finish(
      tube(
        [
          [side * 0.09, -0.06, -0.15],
          [side * 0.11, 0.02, -0.02],
          [side * 0.1, -0.05, 0.13],
        ],
        0.016,
        cuts(cut, 12),
      ),
      plain,
      only('body'),
    ),
  );
  return [
    finish(pack, plain, only('body')),
    finish(
      panel,
      (p) => pictureUv('belly', -p.x / 0.17, (p.y - centre[1] + 0.02) / 0.17),
      only('body'),
    ),
    finish(flap, plain, only('body')),
    ...straps,
  ];
}

function limbs(cut: Cut, side: -1 | 1): THREE.BufferGeometry[] {
  const name = side < 0 ? 'left' : 'right';
  const { shoulder, hip, arm, leg, sole } = DOG_RIG;
  const sx = side * shoulder.x,
    wrist = shoulder.y - arm;
  const armSkin: Skin = (p) => [
    `arm-${name}`,
    `hand-${name}`,
    THREE.MathUtils.smoothstep(shoulder.y - p.y, arm * 0.6, arm * 0.9),
  ];
  const hx = side * hip.x;
  const legSkin: Skin = (p) => {
    const down = hip.y - p.y;
    return down < leg * 0.7
      ? [
          `leg-${name}`,
          `knee-${name}`,
          THREE.MathUtils.smoothstep(down, leg / 2 - 0.05, leg / 2 + 0.05),
        ]
      : [
          `knee-${name}`,
          `foot-${name}`,
          THREE.MathUtils.smoothstep(down, leg - 0.07, leg - 0.01),
        ];
  };
  const round = cuts(cut, 12);
  return [
    finish(
      new THREE.CylinderGeometry(0.044, 0.05, arm, round, 4, true).translate(
        sx,
        shoulder.y - arm / 2,
        0,
      ),
      'arm',
      armSkin,
    ),
    finish(
      ball(sx, shoulder.y, 0, [0.05, 0.045, 0.05], round),
      'arm',
      only(`arm-${name}`),
    ),
    finish(
      ball(sx, wrist, 0.005, [0.058, 0.055, 0.058], round),
      'arm',
      only(`hand-${name}`),
    ),
    finish(
      new THREE.CylinderGeometry(0.068, 0.072, leg, round, 4, true).translate(
        hx,
        hip.y - leg / 2,
        0,
      ),
      'leg',
      legSkin,
    ),
    finish(
      ball(hx, hip.y, 0, [0.068, 0.05, 0.068], round),
      'leg',
      only(`leg-${name}`),
    ),
    // A round foot whose bottom sits exactly on the ground.
    finish(
      ball(hx, sole + 0.055, 0.035, [0.08, 0.055, 0.11], round),
      'leg',
      only(`foot-${name}`),
    ),
  ];
}

function tail(cut: Cut): THREE.BufferGeometry[] {
  const points = [
    [0, -0.32, -0.12],
    [0.02, -0.36, -0.22],
    [0.05, -0.3, -0.32],
    [0.07, -0.16, -0.36],
  ];
  const end = points[points.length - 1]!;
  return [
    finish(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
        cuts(cut, 16),
        0.03,
        cuts(cut, 10),
        false,
      ),
      'body',
      only('tail'),
    ),
    finish(
      ball(end[0]!, end[1]!, end[2]!, [0.03, 0.03, 0.03], cuts(cut, 10)),
      'body',
      only('tail'),
    ),
  ];
}

export function buildDog(cut: Cut): THREE.BufferGeometry {
  const geometry = mergeGeometries([
    ...body(cut),
    ...head(cut),
    ...face(cut),
    ...hat(cut),
    collar(cut),
    ...backpack(cut),
    ...tail(cut),
    ...limbs(cut, -1),
    ...limbs(cut, 1),
  ]);
  geometry.name = 'dog';
  return geometry;
}

/** Its rough inner body, which casts the shadow. */
export function buildDogShadow(): THREE.BufferGeometry {
  const { shoulder, hip, arm, leg } = DOG_RIG;
  const dark = (geometry: THREE.BufferGeometry, bone: BoneName) =>
    finish(geometry, 'ink', only(bone));
  const parts = [
    dark(ball(0, -0.2, 0, [0.15, 0.22, 0.13], 8), 'body'),
    dark(ball(0, -0.17, -0.2, [0.13, 0.14, 0.06], 6), 'body'),
    dark(
      new THREE.BoxGeometry(0.46, 0.36, 0.38).translate(0, 0.3, 0.01),
      'head',
    ),
    dark(ball(0.165, 0.62, -0.02, [0.045, 0.17, 0.03], 6), 'head'),
    dark(ball(-0.22, 0.6, -0.02, [0.09, 0.1, 0.03], 6), 'head'),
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
      dark(
        ball(sx, (shoulder.y + wrist) / 2, 0, [0.04, arm / 2, 0.04], 6),
        `arm-${name}`,
      ),
      dark(ball(sx, wrist, 0, [0.05, 0.05, 0.05], 6), `hand-${name}`),
      dark(
        ball(hx, (hip.y + knee) / 2, 0, [0.06, leg / 4, 0.06], 6),
        `leg-${name}`,
      ),
      dark(
        ball(hx, (knee + ankle) / 2, 0, [0.06, leg / 4, 0.06], 6),
        `knee-${name}`,
      ),
      dark(ball(hx, ankle - 0.04, 0.035, [0.07, 0.04, 0.1], 6), `foot-${name}`),
    );
  }
  return mergeGeometries(parts);
}
