import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, box, cuts, finish, front, only, restPose, tube } from './parts';
import type { BoneName, Cut, Rig, Skin } from './parts';
import { blend, ellipsoid, limb, meshField } from './sdf-mesh';
import type { Field } from './sdf-mesh';
import { pictureUv } from './skin';

/**
 * The unicorn cat, modelled from the front, side and back views Adrian drew,
 * in the first cat's style: smooth shapes with clean edges, black outlines on
 * the features, kawaii black eyes with white glints, a round light pink head
 * with a rainbow horn and rainbow ears, a hot pink body with a heart, round
 * little arms, plum legs and a pig's curly tail. The heart takes the player
 * colour.
 */
export const UNICORN_RIG: Rig = {
  neck: 0.15,
  shoulder: { x: 0.13, y: -0.03 },
  hip: { x: 0.08, y: -0.38 },
  arm: 0.22,
  leg: 0.24,
  ankle: 0.08,
  sole: -0.7,
};
const HEAD = { c: [0, 0.3, 0.01], r: [0.27, 0.24, 0.23] } as const;
const BODY = { c: [0, -0.19, 0], r: [0.17, 0.26, 0.15] } as const;
const EYE = { x: 0.105, y: 0.31 };
export const UNICORN_REST = restPose(UNICORN_RIG, {
  'eye-left': [-EYE.x, EYE.y, 0.2],
  'eye-right': [EYE.x, EYE.y, 0.2],
  mouth: [0, 0.2, 0.22],
  maw: [0, 0.2, 0.21],
  'cheek-left': [-0.17, 0.235, 0.18],
  'cheek-right': [0.17, 0.235, 0.18],
  tail: [0, -0.33, -0.14],
});

const skull = ellipsoid(HEAD.c, HEAD.r);
const torso = ellipsoid(BODY.c, BODY.r);

/** A smooth ellipsoid, cut fine enough that its outline stays clean. */
const egg = (
  c: readonly number[],
  r: readonly number[],
  cut: Cut,
  segments = 32,
) => ball(c[0]!, c[1]!, c[2]!, [r[0]!, r[1]!, r[2]!], cuts(cut, segments));

/** Turns a part modelled facing +Z so it faces out of `field` at (x, y). */
function onSurface(
  geometry: THREE.BufferGeometry,
  field: Field,
  x: number,
  y: number,
  lift = 0,
) {
  const z = front(field, x, y);
  const e = 0.002;
  const normal = new THREE.Vector3(
    field(x + e, y, z) - field(x - e, y, z),
    field(x, y + e, z) - field(x, y - e, z),
    field(x, y, z + e) - field(x, y, z - e),
  ).normalize();
  return geometry
    .applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        normal,
      ),
    )
    .translate(x + normal.x * lift, y + normal.y * lift, z + normal.z * lift);
}
/** A flat disc facing +Z. */
const disc = (rx: number, ry: number, segments: number, z = 0) =>
  new THREE.CircleGeometry(1, segments).scale(rx, ry, 1).translate(0, 0, z);
/** Rainbow bands, read upwards from the base of a horn or an ear. */
const rainbow = (p: THREE.Vector3, from: number, to: number) =>
  pictureUv('hair', 0, 1 - (2 * (p.y - from)) / (to - from));

function head(cut: Cut): THREE.BufferGeometry[] {
  const parts = [finish(egg(HEAD.c, HEAD.r, cut), 'arm', only('head'))];
  for (const side of [-1, 1]) {
    // A rounded cone, red on the outside as in the back view.
    const place = (g: THREE.BufferGeometry) =>
      g.rotateZ(-side * 0.32).translate(side * 0.165, 0.58, -0.03);
    const cone = new THREE.CylinderGeometry(0.014, 0.095, 0.3, cuts(cut, 20), 3)
      .scale(1, 1, 0.5)
      .translate(0, 0.02, 0);
    parts.push(finish(place(cone), 'claw', only('head')));
    // The rainbow inside, framed by a black line like the drawing.
    const inner = new THREE.CylinderGeometry(0.006, 0.062, 0.22, 3, 4)
      .rotateY(Math.PI / 6)
      .scale(1, 1, 0.12)
      .translate(0, -0.005, 0.045);
    parts.push(
      finish(place(inner), (p) => rainbow(p, 0.46, 0.7), only('head')),
    );
    const rim = tube(
      [
        [-0.062, -0.115, 0.047],
        [-0.028, 0.0, 0.05],
        [0, 0.105, 0.05],
        [0.028, 0.0, 0.05],
        [0.062, -0.115, 0.047],
      ],
      0.007,
      cuts(cut, 18),
    );
    parts.push(finish(place(rim), 'ink', only('head')));
  }
  const horn = new THREE.CylinderGeometry(0.004, 0.045, 0.24, cuts(cut, 14), 6)
    .rotateX(-0.12)
    .translate(0, 0.645, 0.02);
  parts.push(finish(horn, (p) => rainbow(p, 0.53, 0.76), only('head')));
  return parts;
}

function face(cut: Cut): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const round = Math.max(16, cuts(cut, 24));
  for (const side of [-1, 1] as const) {
    const bone: BoneName = side < 0 ? 'eye-left' : 'eye-right';
    const x = side * EYE.x;
    // A domed black eye, as on the first cat's buttons, with two white glints.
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
      .scale(0.066, 0.082, 0.02);
    parts.push(
      finish(onSurface(dome, skull, x, EYE.y, -0.004), 'ink', only(bone)),
      finish(
        onSurface(
          disc(0.024, 0.026, 12, 0.02).translate(-0.02, 0.03, 0),
          skull,
          x,
          EYE.y,
        ),
        'shine',
        only(bone),
      ),
      finish(
        onSurface(
          disc(0.011, 0.011, 8, 0.02).translate(0.024, -0.03, 0),
          skull,
          x,
          EYE.y,
        ),
        'shine',
        only(bone),
      ),
      finish(
        onSurface(disc(0.05, 0.034, 12), skull, side * 0.17, 0.225, 0.002),
        'cheek',
        only(side < 0 ? 'cheek-left' : 'cheek-right'),
      ),
    );
  }
  // A tiny nose, then the ω mouth in a thick line like the first cat's.
  parts.push(
    finish(
      onSurface(disc(0.017, 0.012, 10, 0.003), skull, 0, 0.245),
      'ink',
      only('head'),
    ),
  );
  const mouth = [
    [-0.048, 0.225],
    [-0.04, 0.205],
    [-0.02, 0.198],
    [0, 0.212],
    [0.02, 0.198],
    [0.04, 0.205],
    [0.048, 0.225],
  ].map(([x, y]) => [x!, y!, front(skull, x!, y!) + 0.004]);
  parts.push(
    finish(tube(mouth, 0.0085, cuts(cut, 24)), 'ink', only('mouth')),
    finish(
      onSurface(disc(0.035, 0.024, 12, 0.002), skull, 0, 0.19),
      'maw',
      only('maw'),
    ),
  );
  return parts;
}

function body(cut: Cut): THREE.BufferGeometry[] {
  const chest = { x: 0, y: -0.14 };
  // The heart sits on a thin patch painted with its own black outline.
  const patch = onSurface(
    disc(0.1, 0.1, cuts(cut, 24), 0.004),
    torso,
    chest.x,
    chest.y,
  );
  const flat = disc(0.1, 0.1, cuts(cut, 24)).getAttribute('position');
  const side = { x: 0.158, y: -0.13 };
  return [
    finish(egg(BODY.c, BODY.r, cut), 'body', (p) => [
      'body',
      'head',
      THREE.MathUtils.smoothstep(p.y, 0.03, 0.08),
    ]),
    finish(
      patch,
      (_, i) => pictureUv('belly', flat.getX(i) / 0.1, flat.getY(i) / 0.1),
      only('body'),
    ),
    // The white striped patch on the right flank.
    finish(
      onSurface(disc(0.045, 0.06, 16, 0.003), torso, side.x, side.y),
      'shine',
      only('body'),
    ),
    ...[-0.02, 0, 0.02].map((dz) =>
      finish(
        onSurface(
          new THREE.BoxGeometry(0.008, 0.07, 0.004).translate(dz, 0, 0.007),
          torso,
          side.x,
          side.y,
        ),
        'ink',
        only('body'),
      ),
    ),
  ];
}

function tail(cut: Cut): THREE.BufferGeometry {
  // A pig's corkscrew: tight turns that drift back from the rump.
  const points: number[][] = [];
  for (let i = 0; i <= 28; i++) {
    const t = i / 28,
      a = t * Math.PI * 5,
      r = 0.042 * (1 - t * 0.35);
    points.push([
      Math.cos(a) * r - r,
      -0.33 + Math.sin(a) * r + t * 0.03,
      -0.13 - t * 0.13,
    ]);
  }
  return finish(tube(points, 0.019, cuts(cut, 48)), 'leg', only('tail'));
}

function limbs(cut: Cut, side: -1 | 1): THREE.BufferGeometry[] {
  const name = side < 0 ? 'left' : 'right';
  const { shoulder, hip, arm, leg, sole } = UNICORN_RIG;
  const sx = side * shoulder.x,
    wrist = shoulder.y - arm;
  // A soft little arm ending in a round paw, smooth like the head.
  const upper = new THREE.CylinderGeometry(
    0.05,
    0.056,
    arm,
    cuts(cut, 16),
    4,
    true,
  ).translate(sx, shoulder.y - arm / 2, 0);
  const shoulderCap = ball(
    sx,
    shoulder.y,
    0,
    [0.056, 0.05, 0.056],
    cuts(cut, 14),
  );
  const paw = ball(
    sx,
    wrist - 0.01,
    0.01,
    [0.072, 0.066, 0.064],
    cuts(cut, 16),
  );
  const armSkin: Skin = (p) => [
    `arm-${name}`,
    `hand-${name}`,
    THREE.MathUtils.smoothstep(shoulder.y - p.y, arm * 0.55, arm * 0.9),
  ];
  const hx = side * hip.x,
    ankle = hip.y - leg;
  const legField = blend(
    0.04,
    limb([hx, hip.y, 0], [hx, ankle, 0], 0.065, 0.07),
    ellipsoid([hx, ankle - 0.03, 0.03], [0.075, 0.055, 0.095]),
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
  return [
    finish(upper, 'arm', armSkin),
    finish(shoulderCap, 'arm', only(`arm-${name}`)),
    finish(paw, 'arm', only(`hand-${name}`)),
    finish(
      meshField(
        flatLeg,
        box(hx - 0.14, sole - 0.06, -0.14, hx + 0.14, hip.y + 0.12, 0.2),
        cut.leg,
      ),
      'leg',
      legSkin,
    ),
  ];
}

export function buildUnicorn(cut: Cut): THREE.BufferGeometry {
  const geometry = mergeGeometries([
    ...body(cut),
    ...head(cut),
    ...face(cut),
    tail(cut),
    ...limbs(cut, -1),
    ...limbs(cut, 1),
  ]);
  geometry.name = 'unicorn';
  return geometry;
}

/** Its rough inner body, which casts the shadow. */
export function buildUnicornShadow(): THREE.BufferGeometry {
  const { shoulder, hip, arm, leg } = UNICORN_RIG;
  const dark = (geometry: THREE.BufferGeometry, bone: BoneName) =>
    finish(geometry, 'ink', only(bone));
  const parts = [
    dark(ball(0, -0.19, 0, [0.15, 0.24, 0.13], 8), 'body'),
    dark(ball(0, 0.3, 0, [0.25, 0.22, 0.21], 8), 'head'),
    dark(ball(0.2, 0.6, -0.03, [0.06, 0.12, 0.03], 6), 'head'),
    dark(ball(-0.2, 0.6, -0.03, [0.06, 0.12, 0.03], 6), 'head'),
    dark(ball(0, 0.64, 0.02, [0.035, 0.1, 0.035], 6), 'head'),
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
