import * as THREE from 'three';
import {
  mergeGeometries,
  mergeVertices,
} from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, box, cuts, finish, only, restPose, tube } from './parts';
import type { BoneName, Cut, Rig, Skin } from './parts';
import { blend, ellipsoid, limb, meshField } from './sdf-mesh';
import type { Field } from './sdf-mesh';
import { pictureUv } from './skin';

/**
 * Terry, the angel dog, modelled from the front, side and back views Adrian
 * drew, in the same style as the others: smooth shapes with black outlines, a
 * round golden head with floppy pink-lined ears, kawaii black eyes with white
 * glints, a cream muzzle and belly, hatched spots on the flank and the back,
 * arms held out with pink pads, little white wings, a fluffy tail and a halo.
 * The halo takes the player colour, gold for the first player.
 */
export const TERRY_RIG: Rig = {
  neck: 0.15,
  shoulder: { x: 0.13, y: -0.03 },
  hip: { x: 0.08, y: -0.39 },
  arm: 0.22,
  leg: 0.23,
  ankle: 0.08,
  sole: -0.7,
};
export type Egg = { c: readonly number[]; r: readonly number[] };
const HEAD: Egg = { c: [0, 0.3, 0.01], r: [0.25, 0.235, 0.22] };
const BODY: Egg = { c: [0, -0.2, 0], r: [0.16, 0.25, 0.145] };
const MUZZLE: Egg = { c: [0, 0.205, 0.195], r: [0.095, 0.072, 0.065] };
const EYE = { x: 0.098, y: 0.325 };
export const TERRY_REST = restPose(TERRY_RIG, {
  'eye-left': [-EYE.x, EYE.y, 0.2],
  'eye-right': [EYE.x, EYE.y, 0.2],
  mouth: [0, 0.18, 0.26],
  maw: [0, 0.18, 0.25],
  'cheek-left': [-0.16, 0.23, 0.17],
  'cheek-right': [0.16, 0.23, 0.17],
  tail: [0, -0.33, -0.13],
});

/** A smooth ellipsoid, cut fine enough that its outline stays clean. */
export const egg = ({ c, r }: Egg, cut: Cut, segments = 32) =>
  ball(c[0]!, c[1]!, c[2]!, [r[0]!, r[1]!, r[2]!], cuts(cut, segments));

/** Point and outward normal of an ellipsoid, seen from `dir`. */
export function surface({ c, r }: Egg, dir: readonly number[]) {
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
/** Lays a part modelled facing +Z onto an ellipsoid, facing out along `dir`. */
export function stick(
  geometry: THREE.BufferGeometry,
  shape: Egg,
  dir: readonly number[],
  lift = 0,
) {
  const { p, n } = surface(shape, dir);
  return geometry
    .applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n),
    )
    .translate(p.x + n.x * lift, p.y + n.y * lift, p.z + n.z * lift);
}
/** Moves every point onto an ellipsoid's surface, `lift` out from it. */
function hug(geometry: THREE.BufferGeometry, { c, r }: Egg, lift: number) {
  const position = geometry.getAttribute('position');
  const d = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    d.set(
      (position.getX(i) - c[0]!) / r[0]!,
      (position.getY(i) - c[1]!) / r[1]!,
      (position.getZ(i) - c[2]!) / r[2]!,
    ).normalize();
    const n = new THREE.Vector3(d.x / r[0]!, d.y / r[1]!, d.z / r[2]!)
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
/**
 * A patch that follows the body's curve, and the black line around it.
 * The patch reads its picture flat, as drawn.
 */
export function decal(
  shape: Egg,
  dir: readonly number[],
  rx: number,
  ry: number,
  segments: number,
  color: Parameters<typeof finish>[1] | 'picture',
  cut: Cut,
) {
  // Two rings of triangles, so the patch bends with the body.
  const indexed = new THREE.RingGeometry(0.0001, 1, segments, 2).scale(
    rx,
    ry,
    1,
  );
  const flatIndexed = indexed.getAttribute('position').clone();
  hug(stick(indexed, shape, dir), shape, 0.004);
  const ringSegments = cuts(cut, 16);
  const ring = new THREE.BufferGeometry().setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      Array.from({ length: ringSegments + 1 }, (_, i) => {
        const a = (i / ringSegments) * Math.PI * 2;
        return [Math.cos(a) * rx, Math.sin(a) * ry, 0];
      }).flat(),
      3,
    ),
  );
  hug(stick(ring, shape, dir), shape, 0.004);
  const ringPoints: number[][] = [];
  const rp = ring.getAttribute('position');
  for (let i = 0; i < rp.count; i++)
    ringPoints.push([rp.getX(i), rp.getY(i), rp.getZ(i)]);
  const uv =
    color === 'picture'
      ? (_: THREE.Vector3, i: number): [number, number] =>
          pictureUv('eye', flatIndexed.getX(i) / rx, flatIndexed.getY(i) / ry)
      : color;
  return [
    finish(indexed, uv, only('body')),
    finish(tube(ringPoints, 0.0065, ringSegments), 'ink', only('body')),
  ];
}
/** A flat disc facing +Z. */
export const disc = (rx: number, ry: number, segments: number, z = 0) =>
  new THREE.CircleGeometry(1, segments).scale(rx, ry, 1).translate(0, 0, z);
/** A black ring around a flat disc, the same size. */
export const rim = (
  rx: number,
  ry: number,
  thick: number,
  segments: number,
) => {
  const points: number[][] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    points.push([Math.cos(a) * rx, Math.sin(a) * ry, 0]);
  }
  return tube(points, thick, segments);
};
function head(cut: Cut): THREE.BufferGeometry[] {
  const round = cuts(cut, 16);
  const parts = [finish(egg(HEAD, cut), 'body', only('head'))];
  // The cream muzzle, with a black line where it meets the head.
  parts.push(finish(egg(MUZZLE, cut, 16), 'cheek', only('head')));
  const seam: number[][] = [];
  for (let i = 0; i <= round; i++) {
    const a = (i / round) * Math.PI * 2;
    // Walk out from the muzzle's centre until it dips under the skull.
    let lo = 0,
      hi = 1.4;
    for (let k = 0; k < 24; k++) {
      const m = (lo + hi) / 2;
      const x = Math.cos(a) * MUZZLE.r[0]! * m,
        y = MUZZLE.c[1]! + Math.sin(a) * MUZZLE.r[1]! * m;
      const q =
        1 - (x / MUZZLE.r[0]!) ** 2 - ((y - MUZZLE.c[1]!) / MUZZLE.r[1]!) ** 2;
      const mz = q > 0 ? MUZZLE.c[2]! + MUZZLE.r[2]! * Math.sqrt(q) : -1;
      const sq =
        1 - (x / HEAD.r[0]!) ** 2 - ((y - HEAD.c[1]!) / HEAD.r[1]!) ** 2;
      const sz = HEAD.c[2]! + HEAD.r[2]! * Math.sqrt(Math.max(sq, 0));
      if (mz > sz) lo = m;
      else hi = m;
    }
    const x = Math.cos(a) * MUZZLE.r[0]! * lo,
      y = MUZZLE.c[1]! + Math.sin(a) * MUZZLE.r[1]! * lo;
    const sq = 1 - (x / HEAD.r[0]!) ** 2 - ((y - HEAD.c[1]!) / HEAD.r[1]!) ** 2;
    seam.push([x, y, HEAD.c[2]! + HEAD.r[2]! * Math.sqrt(Math.max(sq, 0))]);
  }
  parts.push(finish(tube(seam, 0.0065, round), 'ink', only('head')));
  // Floppy ears hanging from the top of the head, pink inside.
  for (const side of [-1, 1]) {
    const place = (g: THREE.BufferGeometry) =>
      g
        .rotateZ(side * 0.55)
        .rotateY(side * 0.35)
        .translate(side * 0.235, 0.4, -0.01);
    parts.push(
      finish(
        place(ball(0, -0.06, 0, [0.075, 0.14, 0.035], cuts(cut, 14))),
        'body',
        only('head'),
      ),
      finish(
        place(ball(0, -0.07, 0.026, [0.048, 0.1, 0.014], cuts(cut, 8))),
        'claw',
        only('head'),
      ),
      finish(
        place(rim(0.075, 0.14, 0.006, cuts(cut, 14)).translate(0, -0.06, 0)),
        'ink',
        only('head'),
      ),
    );
  }
  // The golden halo floating above, with black lines on both edges.
  const ring = new THREE.TorusGeometry(0.125, 0.024, 4, cuts(cut, 24))
    .rotateX(Math.PI / 2 - 0.2)
    .translate(0, 0.735, 0);
  parts.push(finish(ring, () => pictureUv('belly', 0, 0), only('head')));
  for (const radius of [0.101, 0.149])
    parts.push(
      finish(
        new THREE.TorusGeometry(radius, 0.006, 3, cuts(cut, 16))
          .rotateX(Math.PI / 2 - 0.2)
          .translate(0, 0.735 + (radius - 0.125) * Math.sin(0.2), 0),
        'ink',
        only('head'),
      ),
    );
  return parts;
}

function face(cut: Cut): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const round = cuts(cut, 22);
  for (const side of [-1, 1] as const) {
    const bone: BoneName = side < 0 ? 'eye-left' : 'eye-right';
    const x = side * EYE.x;
    const dir = [x / HEAD.r[0]!, (EYE.y - HEAD.c[1]!) / HEAD.r[1]!, 0.9];
    // A domed black eye with two white glints, like the first cat's.
    const dome = new THREE.SphereGeometry(
      1,
      round,
      3,
      0,
      Math.PI * 2,
      0,
      Math.PI / 2,
    )
      .rotateX(Math.PI / 2)
      .scale(0.068, 0.078, 0.022);
    parts.push(
      finish(stick(dome, HEAD, dir, -0.004), 'ink', only(bone)),
      finish(
        stick(
          disc(0.025, 0.027, 12, 0.022).translate(-0.02, 0.026, 0),
          HEAD,
          dir,
        ),
        'shine',
        only(bone),
      ),
      finish(
        stick(
          disc(0.011, 0.011, 8, 0.022).translate(0.024, -0.028, 0),
          HEAD,
          dir,
        ),
        'shine',
        only(bone),
      ),
    );
    // A little eyebrow arc above each eye.
    const brow = [-0.03, 0, 0.03].map((dx) => {
      const bx = x + dx,
        by = EYE.y + 0.105 + 0.012 * (1 - (dx / 0.03) ** 2);
      const q =
        1 - (bx / HEAD.r[0]!) ** 2 - ((by - HEAD.c[1]!) / HEAD.r[1]!) ** 2;
      return [bx, by, HEAD.c[2]! + HEAD.r[2]! * Math.sqrt(q) + 0.002];
    });
    parts.push(finish(tube(brow, 0.0055, 6), 'ink', only('head')));
  }
  // A brown nose on top of the muzzle, then the little ω mouth under it.
  const nose = new THREE.SphereGeometry(1, 10, 5)
    .scale(0.032, 0.02, 0.018)
    .rotateX(-0.5);
  parts.push(
    finish(stick(nose, MUZZLE, [0, 0.55, 1], -0.004), 'arm', only('head')),
  );
  const mz = (x: number, y: number) => {
    const q =
      1 - (x / MUZZLE.r[0]!) ** 2 - ((y - MUZZLE.c[1]!) / MUZZLE.r[1]!) ** 2;
    return MUZZLE.c[2]! + MUZZLE.r[2]! * Math.sqrt(Math.max(q, 0)) + 0.003;
  };
  const mouth = [
    [0, 0.218],
    [0, 0.2],
    [-0.012, 0.19],
    [-0.028, 0.196],
  ];
  for (const side of [-1, 1])
    parts.push(
      finish(
        tube(
          mouth.map(([x, y]) => [side * x!, y!, mz(side * x!, y!)]),
          0.0055,
          cuts(cut, 10),
        ),
        'ink',
        only('mouth'),
      ),
    );
  parts.push(
    finish(
      stick(disc(0.03, 0.02, 12, 0.002), MUZZLE, [0, -0.2, 1]),
      'maw',
      only('maw'),
    ),
  );
  return parts;
}

function wing(cut: Cut, side: -1 | 1): THREE.BufferGeometry[] {
  // The top edge sweeps out and up, the bottom edge is three feathery scallops.
  const outline: THREE.Vector2[] = [];
  const top = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.15, 0.09),
    new THREE.Vector2(0.3, 0.1),
  );
  outline.push(...top.getPoints(7));
  const tip = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(0.3, 0.1),
    new THREE.Vector2(0.33, 0.06),
    new THREE.Vector2(0.29, 0.03),
  );
  outline.push(...tip.getPoints(4).slice(1));
  const bumps = [
    [0.29, 0.03],
    [0.2, -0.01],
    [0.12, -0.04],
    [0.03, -0.06],
  ];
  for (let b = 0; b < 3; b++) {
    const [ax, ay] = bumps[b]!,
      [bx, by] = bumps[b + 1]!;
    const curve = new THREE.QuadraticBezierCurve(
      new THREE.Vector2(ax!, ay!),
      new THREE.Vector2((ax! + bx!) / 2 + 0.01, (ay! + by!) / 2 - 0.05),
      new THREE.Vector2(bx!, by!),
    );
    outline.push(...curve.getPoints(4).slice(1));
  }
  const shape = new THREE.Shape(outline);
  const depth = 0.018;
  const place = (g: THREE.BufferGeometry) =>
    g
      .scale(side * 1.3, 1.3, 1)
      .rotateY(side * 0.35)
      .rotateZ(side * 0.15)
      .translate(side * 0.05, 0.0, -0.13);
  let solid: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 4,
  }).translate(0, 0, -depth / 2);
  solid.deleteAttribute('uv');
  solid.deleteAttribute('normal');
  solid = mergeVertices(solid);
  solid.computeVertexNormals();
  if (side < 0) {
    // Mirroring turns the faces inside out, so flip them back.
    const index = solid.getIndex()!;
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      index.setX(i, index.getX(i + 1));
      index.setX(i + 1, a);
    }
  }
  const edge = outline.map((p) => [p.x, p.y, 0]);
  edge.push([0, 0, 0]);
  const border = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      edge.map((p) => new THREE.Vector3(...p)),
      false,
      'catmullrom',
      0,
    ),
    cuts(cut, 24),
    0.0115,
    4,
    false,
  );
  // Feather lines across the wing, like the drawing's strokes.
  const feathers = [
    [
      [0.07, 0.0, 0],
      [0.11, -0.02, 0],
    ],
    [
      [0.16, 0.03, 0],
      [0.2, 0.0, 0],
    ],
  ].map((line) => finish(place(tube(line, 0.005, 3)), 'ink', only('body')));
  return [
    finish(place(solid), 'shine', only('body')),
    finish(place(border), 'ink', only('body')),
    ...feathers,
  ];
}

function body(cut: Cut): THREE.BufferGeometry[] {
  return [
    finish(egg(BODY, cut, 24), 'body', (p) => [
      'body',
      'head',
      THREE.MathUtils.smoothstep(p.y, 0.03, 0.08),
    ]),
    // The cream belly with its black outline.
    ...decal(BODY, [0, -0.05, 1], 0.1, 0.14, cuts(cut, 24), 'cheek', cut),
    // Hatched spots on the flank and low on the back, as drawn.
    ...decal(BODY, [1, 0.25, 0.1], 0.055, 0.055, cuts(cut, 18), 'picture', cut),
    ...decal(
      BODY,
      [-0.35, -0.3, -1],
      0.06,
      0.06,
      cuts(cut, 18),
      'picture',
      cut,
    ),
    ...wing(cut, -1),
    ...wing(cut, 1),
  ];
}

function tail(cut: Cut): THREE.BufferGeometry[] {
  // It sweeps back from the rump and curls up, ending in a fluffy tuft.
  const path = new THREE.CatmullRomCurve3(
    [
      [0, -0.35, -0.12],
      [0.02, -0.38, -0.22],
      [0.04, -0.33, -0.31],
      [0.05, -0.22, -0.35],
    ].map((p) => new THREE.Vector3(...p)),
  );
  const segments = cuts(cut, 14);
  const radial = cuts(cut, 8);
  const tail = new THREE.TubeGeometry(path, segments, 1, radial, false);
  // Thick at the rump, thicker still at the tuft.
  const position = tail.getAttribute('position');
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const t = Math.floor(i / (radial + 1)) / segments;
    const centre = path.getPointAt(Math.min(t, 1));
    p.fromBufferAttribute(position, i).sub(centre);
    p.setLength(0.026 + 0.02 * Math.sin(t * Math.PI * 0.9) + 0.012 * t);
    position.setXYZ(i, centre.x + p.x, centre.y + p.y, centre.z + p.z);
  }
  const end = path.getPointAt(1);
  const tuft: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    const dir = new THREE.Vector3(
      Math.cos(a) * 0.6,
      1,
      Math.sin(a) * 0.6,
    ).normalize();
    tuft.push(
      finish(
        new THREE.ConeGeometry(0.018, 0.07, 6)
          .translate(0, 0.035, 0)
          .applyQuaternion(
            new THREE.Quaternion().setFromUnitVectors(
              new THREE.Vector3(0, 1, 0),
              dir,
            ),
          )
          .translate(end.x, end.y, end.z),
        'body',
        only('tail'),
      ),
    );
  }
  return [finish(tail, 'body', only('tail')), ...tuft];
}

function limbs(cut: Cut, side: -1 | 1): THREE.BufferGeometry[] {
  const name = side < 0 ? 'left' : 'right';
  const { shoulder, hip, arm, leg, sole } = TERRY_RIG;
  const sx = side * shoulder.x,
    wrist = shoulder.y - arm;
  // A soft arm ending in a round paw with a pink pad, held out as drawn.
  const upper = new THREE.CylinderGeometry(
    0.048,
    0.054,
    arm,
    cuts(cut, 16),
    4,
    true,
  ).translate(sx, shoulder.y - arm / 2, 0);
  const shoulderCap = ball(
    sx,
    shoulder.y,
    0,
    [0.054, 0.05, 0.054],
    cuts(cut, 10),
  );
  const paw = ball(sx, wrist - 0.005, 0, [0.062, 0.062, 0.058], cuts(cut, 12));
  const pad = ball(sx, wrist - 0.045, 0, [0.045, 0.028, 0.045], cuts(cut, 9));
  const armSkin: Skin = (p) => [
    `arm-${name}`,
    `hand-${name}`,
    THREE.MathUtils.smoothstep(shoulder.y - p.y, arm * 0.55, arm * 0.9),
  ];
  const hx = side * hip.x,
    ankle = hip.y - leg;
  const legField = blend(
    0.04,
    limb([hx, hip.y, 0], [hx, ankle, 0], 0.062, 0.066),
    ellipsoid([hx, ankle - 0.03, 0.025], [0.07, 0.055, 0.085]),
  );
  const flatLeg: Field = (x, y, z) => Math.max(legField(x, y, z), sole - y);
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
  // A pink sole at the tip of the foot.
  const sole2 = ball(
    hx,
    sole + 0.018,
    0.045,
    [0.052, 0.018, 0.05],
    cuts(cut, 9),
  );
  return [
    finish(upper, 'body', armSkin),
    finish(shoulderCap, 'body', only(`arm-${name}`)),
    finish(paw, 'body', only(`hand-${name}`)),
    finish(pad, 'claw', only(`hand-${name}`)),
    finish(
      meshField(
        flatLeg,
        box(hx - 0.14, sole - 0.06, -0.14, hx + 0.14, hip.y + 0.12, 0.2),
        cut.leg,
      ),
      'leg',
      legSkin,
    ),
    finish(sole2, 'claw', only(`foot-${name}`)),
  ];
}

export function buildTerry(cut: Cut): THREE.BufferGeometry {
  const geometry = mergeGeometries([
    ...body(cut),
    ...head(cut),
    ...face(cut),
    ...tail(cut),
    ...limbs(cut, -1),
    ...limbs(cut, 1),
  ]);
  geometry.name = 'terry';
  return geometry;
}

/** Its rough inner body, which casts the shadow. */
export function buildTerryShadow(): THREE.BufferGeometry {
  const { shoulder, hip, arm, leg } = TERRY_RIG;
  const dark = (geometry: THREE.BufferGeometry, bone: BoneName) =>
    finish(geometry, 'ink', only(bone));
  const parts = [
    dark(ball(0, -0.2, 0, [0.15, 0.24, 0.13], 8), 'body'),
    dark(ball(0, 0.3, 0.01, [0.24, 0.22, 0.2], 8), 'head'),
    dark(ball(0.26, 0.34, 0, [0.06, 0.12, 0.03], 6), 'head'),
    dark(ball(-0.26, 0.34, 0, [0.06, 0.12, 0.03], 6), 'head'),
    dark(ball(0.18, 0.03, -0.18, [0.15, 0.06, 0.02], 6), 'body'),
    dark(ball(-0.18, 0.03, -0.18, [0.15, 0.06, 0.02], 6), 'body'),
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
        ball(sx, (shoulder.y + wrist) / 2, 0, [0.045, arm / 2, 0.045], 6),
        `arm-${name}`,
      ),
      dark(ball(sx, wrist, 0, [0.06, 0.06, 0.06], 6), `hand-${name}`),
      dark(
        ball(hx, (hip.y + knee) / 2, 0, [0.06, leg / 4, 0.06], 6),
        `leg-${name}`,
      ),
      dark(
        ball(hx, (knee + ankle) / 2, 0, [0.06, leg / 4, 0.06], 6),
        `knee-${name}`,
      ),
      dark(ball(hx, ankle - 0.04, 0.03, [0.07, 0.04, 0.09], 6), `foot-${name}`),
    );
  }
  return mergeGeometries(parts);
}
