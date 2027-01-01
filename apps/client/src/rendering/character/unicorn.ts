import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, box, cuts, finish, front, only, restPose, tube } from './parts';
import type { BoneName, Cut, Rig, Skin } from './parts';
import { blend, ellipsoid, limb, meshField } from './sdf-mesh';
import type { Field } from './sdf-mesh';
import { pictureUv } from './skin';

/**
 * The unicorn cat, modelled from the front, side and back views Adrian drew: a
 * big round light pink head with a winking eye, a big eye in a dark patch, a
 * rainbow horn and rainbow ears, a hot pink body with a heart, light pink arms,
 * plum legs and a curled tail. The heart takes the player colour.
 */
export const UNICORN_RIG: Rig = {
  neck: 0.15,
  shoulder: { x: 0.13, y: -0.03 },
  hip: { x: 0.08, y: -0.38 },
  arm: 0.24,
  leg: 0.24,
  ankle: 0.08,
  sole: -0.7,
};
/** The drawing's big open eye is on the character's left side (+x). */
const EYE = { x: 0.11, y: 0.32 };
export const UNICORN_REST = restPose(UNICORN_RIG, {
  'eye-left': [-EYE.x, EYE.y, 0.2],
  'eye-right': [EYE.x, EYE.y, 0.2],
  mouth: [0, 0.2, 0.22],
  maw: [0, 0.2, 0.21],
  'cheek-left': [-0.17, 0.24, 0.18],
  'cheek-right': [0.17, 0.24, 0.18],
  tail: [0, -0.34, -0.13],
});

const torso = ellipsoid([0, -0.2, 0], [0.17, 0.25, 0.15]);
const skull = ellipsoid([0, 0.3, 0.01], [0.27, 0.24, 0.23]);
const ear = (side: number): Field =>
  limb(
    [side * 0.15, 0.44, -0.02],
    [side * 0.22, 0.71, -0.03],
    0.085,
    0.018,
    0.55,
  );
const bodyField = blend(0.04, torso, limb([0, 0, 0], [0, 0.12, 0], 0.09, 0.09));

/** Rainbow bands, read upwards from the base of a horn or an ear. */
const rainbow = (p: THREE.Vector3, from: number, to: number) =>
  pictureUv('hair', 0, 1 - (2 * (p.y - from)) / (to - from));

function head(cut: Cut): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [
    // Head and ears apart, so one triangle never blends two colours.
    finish(
      meshField(skull, box(-0.32, 0.02, -0.28, 0.32, 0.58, 0.28), cut.body),
      'arm',
      only('head'),
    ),
    finish(
      meshField(
        blend(0.02, ear(-1), ear(1)),
        box(-0.34, 0.36, -0.14, 0.34, 0.78, 0.1),
        cut.hair,
      ),
      // Red backs of the ears, as in the back view.
      'claw',
      only('head'),
    ),
  ];
  // Rainbow inside each ear, facing forwards.
  for (const side of [-1, 1]) {
    const inner = ball(0, 0, 0, [0.055, 0.12, 0.02], cuts(cut, 12))
      .rotateZ(-side * 0.25)
      .translate(side * 0.185, 0.58, 0.03);
    parts.push(finish(inner, (p) => rainbow(p, 0.46, 0.7), only('head')));
  }
  const horn = new THREE.CylinderGeometry(0.004, 0.045, 0.24, cuts(cut, 12))
    .rotateX(-0.12)
    .translate(0, 0.66, 0.02);
  parts.push(finish(horn, (p) => rainbow(p, 0.54, 0.78), only('head')));
  return parts;
}

/** Lays a flat part onto the head at a point of the drawing, facing out. */
function onHead(geometry: THREE.BufferGeometry, x: number, y: number) {
  const z = front(skull, x, y);
  const normal = new THREE.Vector3(
    x / 0.27 ** 2,
    (y - 0.3) / 0.24 ** 2,
    (z - 0.01) / 0.23 ** 2,
  ).normalize();
  return geometry
    .applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        normal,
      ),
    )
    .translate(x, y, z);
}

function face(cut: Cut): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  // The big open eye, on the character's left: a white dome with a large
  // pupil and a glint, in a dark patch that is widest on the outer side.
  // Each layer stands a little proud of the one below, so none sinks into
  // the head when it is meshed coarsely or seen from the side.
  const eye = (
    geometry: THREE.BufferGeometry,
    swatch: 'ink' | 'shine',
  ): THREE.BufferGeometry =>
    finish(onHead(geometry, EYE.x, EYE.y), swatch, only('eye-right'));
  // Flat stacked discs, round even on the lighter model and cheap:
  // domes would cut through each other.
  const disc = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    segments = 24,
  ) =>
    new THREE.CircleGeometry(1, segments).scale(rx, ry, 1).translate(x, y, z);
  parts.push(
    eye(disc(0.018, -0.004, 0.004, 0.118, 0.112), 'ink'),
    eye(disc(0, 0, 0.012, 0.086, 0.088), 'shine'),
    eye(disc(0.014, -0.01, 0.02, 0.056, 0.06), 'ink'),
    eye(disc(-0.008, 0.022, 0.027, 0.018, 0.018, 12), 'shine'),
    eye(disc(0.034, -0.03, 0.027, 0.009, 0.009, 8), 'shine'),
  );
  // The winking eye: a thick closed line, laid on the head.
  parts.push(
    finish(
      onHead(
        tube(
          [
            [-0.065, 0.012, 0.004],
            [-0.02, 0.004, 0.012],
            [0.03, 0.01, 0.004],
          ],
          0.012,
          cuts(cut, 12),
        ),
        -EYE.x,
        EYE.y,
      ),
      'ink',
      only('eye-left'),
    ),
  );
  const nose = front(skull, 0, 0.24);
  parts.push(
    finish(
      ball(0, 0.24, nose, [0.018, 0.012, 0.01], cuts(cut, 8)),
      'ink',
      only('head'),
    ),
    // The ω mouth.
    finish(
      tube(
        [
          [-0.045, 0.21, nose - 0.006],
          [-0.024, 0.19, nose],
          [0, 0.205, nose + 0.002],
          [0.024, 0.19, nose],
          [0.045, 0.21, nose - 0.006],
        ],
        0.0065,
        cuts(cut, 16),
      ),
      'ink',
      only('mouth'),
    ),
    finish(
      ball(0, 0.19, nose - 0.01, [0.04, 0.025, 0.014], cuts(cut, 10)),
      'maw',
      only('maw'),
    ),
  );
  for (const side of [-1, 1] as const)
    parts.push(
      finish(
        ball(
          side * 0.17,
          0.24,
          front(skull, side * 0.17, 0.24) - 0.018,
          [0.045, 0.03, 0.03],
          cuts(cut, 10),
        ),
        'cheek',
        only(side < 0 ? 'cheek-left' : 'cheek-right'),
      ),
    );
  return parts;
}

function body(cut: Cut): THREE.BufferGeometry[] {
  return [
    finish(
      meshField(bodyField, box(-0.24, -0.5, -0.22, 0.24, 0.16, 0.22), cut.body),
      // The heart, painted in the player colour, sits on the chest.
      (p) =>
        p.z > 0.05
          ? pictureUv('belly', p.x / 0.11, (p.y + 0.16) / 0.11)
          : pictureUv('belly', 0.95, 0.95),
      (p) => ['body', 'head', THREE.MathUtils.smoothstep(p.y, 0.04, 0.12)],
    ),
    // The white striped patch on the right flank.
    finish(
      ball(0.155, -0.14, 0.02, [0.025, 0.055, 0.045], cuts(cut, 10)),
      'shine',
      only('body'),
    ),
    ...[-0.02, 0.01, 0.04].map((z) =>
      finish(
        new THREE.BoxGeometry(0.01, 0.07, 0.006).translate(0.178, -0.14, z),
        'ink',
        only('body'),
      ),
    ),
  ];
}

function tail(cut: Cut): THREE.BufferGeometry {
  // A spiral curl low on the back, as in the side and back views.
  const points: number[][] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16,
      a = t * Math.PI * 2.6,
      r = 0.09 * (1 - t * 0.75);
    points.push([
      0.02 + Math.sin(a) * r * 0.4,
      -0.32 + Math.sin(a) * r,
      -0.13 - 0.08 * Math.min(1, t * 3) - (1 - Math.cos(a)) * r * 0.6,
    ]);
  }
  return finish(tube(points, 0.022, cuts(cut, 24)), 'leg', only('tail'));
}

function limbs(cut: Cut, side: -1 | 1): THREE.BufferGeometry[] {
  const name = side < 0 ? 'left' : 'right';
  const { shoulder, hip, arm, leg, sole } = UNICORN_RIG;
  const sx = side * shoulder.x,
    wrist = shoulder.y - arm;
  const armField = blend(
    0.03,
    limb([sx, shoulder.y, 0], [sx, wrist + 0.03, 0], 0.058, 0.052),
    // Round mitten hands, as drawn.
    ellipsoid([sx, wrist - 0.005, 0.008], [0.072, 0.068, 0.064]),
  );
  const armSkin: Skin = (p) => [
    `arm-${name}`,
    `hand-${name}`,
    THREE.MathUtils.smoothstep(shoulder.y - p.y, arm * 0.6, arm * 0.9),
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
    finish(
      meshField(
        armField,
        box(sx - 0.12, wrist - 0.12, -0.12, sx + 0.12, shoulder.y + 0.1, 0.12),
        cut.arm,
      ),
      'arm',
      armSkin,
    ),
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
    dark(ball(0, -0.2, 0, [0.15, 0.22, 0.13], 8), 'body'),
    dark(ball(0, 0.3, 0, [0.25, 0.22, 0.21], 8), 'head'),
    dark(ball(0.185, 0.58, -0.02, [0.06, 0.12, 0.03], 6), 'head'),
    dark(ball(-0.185, 0.58, -0.02, [0.06, 0.12, 0.03], 6), 'head'),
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
      dark(ball(hx, ankle - 0.04, 0.03, [0.07, 0.04, 0.09], 6), `foot-${name}`),
    );
  }
  return mergeGeometries(parts);
}
