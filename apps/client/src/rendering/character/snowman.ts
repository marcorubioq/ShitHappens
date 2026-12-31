import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, box, cuts, finish, front, only, restPose } from './parts';
import type { BoneName, Cut, Point, Rig, Skin } from './parts';
import { blend, ellipsoid, limb, meshField } from './sdf-mesh';
import type { Field } from './sdf-mesh';
import { pictureUv } from './skin';

/**
 * The snowman, modelled from the front, side and back views Adrian provided:
 * pear body, bowler hat, carrot nose, red scarf, stick arms and stubby legs.
 * The hips are inside the body, so the short legs still have room for a knee.
 */
export const SNOWMAN_RIG: Rig = {
  neck: 0.2,
  shoulder: { x: 0.115, y: 0.09 },
  hip: { x: 0.105, y: -0.27 },
  arm: 0.38,
  leg: 0.33,
  ankle: 0.1,
  sole: -0.7,
};
const EYE = { x: 0.112, y: 0.45 };
export const SNOWMAN_REST = restPose(SNOWMAN_RIG, {
  'eye-left': [-EYE.x, EYE.y, 0.2],
  'eye-right': [EYE.x, EYE.y, 0.2],
  mouth: [0, 0.31, 0.2],
  maw: [0, 0.31, 0.2],
  'cheek-left': [-0.15, 0.35, 0.14],
  'cheek-right': [0.15, 0.35, 0.14],
  // The loose end of the scarf swings from here.
  tail: [0.085, 0.17, 0.19],
});

const torso = blend(
  0.14,
  limb([0, 0.06, 0], [0, -0.12, 0], 0.138, 0.172),
  ellipsoid([0, -0.2, 0], [0.215, 0.215, 0.215]),
);
const head = ellipsoid([0, 0.43, 0], [0.25, 0.22, 0.235]);
const bodyField = blend(0.05, torso, head);

/** A straight stick from `a` to `b`, thinner at the end. */
function twig(a: Point, b: Point, ra: number, rb: number) {
  const from = new THREE.Vector3(...a),
    along = new THREE.Vector3(...b).sub(from);
  const stick = new THREE.CylinderGeometry(rb, ra, along.length(), 5);
  return stick
    .applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        along.clone().normalize(),
      ),
    )
    .translate(...from.addScaledVector(along, 0.5).toArray());
}

function face(cut: Cut): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    const eye: BoneName = side < 0 ? 'eye-left' : 'eye-right';
    const place = (geometry: THREE.BufferGeometry) =>
      geometry
        .rotateY(side * 0.45)
        .translate(
          side * EYE.x,
          EYE.y,
          front(bodyField, side * EYE.x, EYE.y) - 0.004,
        );
    parts.push(
      finish(
        place(ball(0, 0, 0, [0.06, 0.064, 0.032], cuts(cut, 14))),
        'ink',
        only(eye),
      ),
      // Two glints, as drawn: the big one up and the small one down.
      finish(
        place(ball(0.014, 0.024, 0.026, [0.019, 0.019, 0.01], cuts(cut, 8))),
        'shine',
        only(eye),
      ),
      finish(
        place(ball(-0.02, -0.022, 0.026, [0.009, 0.009, 0.007], 4)),
        'shine',
        only(eye),
      ),
      finish(
        ball(
          side * 0.15,
          0.35,
          front(bodyField, side * 0.15, 0.35) - 0.02,
          [0.065, 0.055, 0.045],
          cuts(cut, 10),
        ),
        'cheek',
        only(side < 0 ? 'cheek-left' : 'cheek-right'),
      ),
    );
  }
  const length = 0.36,
    root = front(bodyField, 0, 0.395) - 0.02;
  parts.push(
    finish(
      new THREE.CylinderGeometry(0.007, 0.042, length, cuts(cut, 10)),
      (p) => pictureUv('hair', 0, (p.y / length) * 2),
      only('head'),
    )
      .rotateX(Math.PI / 2 - 0.06)
      .translate(0, 0.405, root + length / 2),
    finish(
      ball(
        0,
        0.31,
        front(bodyField, 0, 0.31) - 0.008,
        [0.07, 0.055, 0.02],
        cuts(cut, 14),
      ),
      'maw',
      only('maw'),
    ),
  );
  return parts;
}

function hat(cut: Cut): THREE.BufferGeometry[] {
  const profile = [
    [0.19, -0.006],
    [0.335, -0.014],
    [0.35, 0.004],
    [0.33, 0.018],
    [0.225, 0.022],
    [0.222, 0.1],
    [0.195, 0.185],
    [0.12, 0.235],
    [0.0001, 0.242],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  // Worn tilted: the brim rises to the front and to its left.
  const wear = (geometry: THREE.BufferGeometry) =>
    geometry.rotateX(-0.1).rotateZ(0.11).translate(0, 0.555, -0.005);
  const felt = new THREE.LatheGeometry(profile, cuts(cut, 22));
  const position = felt.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const angle = Math.atan2(x, z);
    // A soft hat: wavy brim and a lumpy crown.
    const brim = THREE.MathUtils.smoothstep(Math.hypot(x, z), 0.24, 0.35);
    const lump = y > 0.05 ? 1 + 0.035 * Math.cos(angle * 3 + 0.6) : 1;
    position.setXYZ(
      i,
      x * lump,
      y + brim * 0.022 * Math.cos(angle * 2) + (lump - 1) * 0.35,
      z * lump,
    );
  }
  // The drawing's white streak on the right side of the crown.
  const streak = ball(0, 0, 0, [0.02, 0.055, 0.008], cuts(cut, 8))
    .rotateX(-0.17)
    .translate(0, 0.115, 0.216)
    .rotateY(-0.75);
  return [
    finish(wear(felt), 'ink', only('head')),
    finish(wear(streak), 'shine', only('head')),
  ];
}

function scarf(cut: Cut): THREE.BufferGeometry[] {
  const around = cuts(cut, 24) & ~3;
  const ring = new THREE.TorusGeometry(0.155, 0.052, cuts(cut, 7), around);
  const u = ring.getAttribute('uv').clone();
  ring.rotateX(Math.PI / 2).translate(0, 0.185, 0);
  // The picture goes there and back twice, so its ends always meet.
  const wave = (t: number) => 1 - 4 * Math.abs(((t * 2) % 1) - 0.5);
  const tail = new THREE.BoxGeometry(0.1, 0.32, 0.03, 1, 5, 1).translate(
    0.085,
    0.015,
    0,
  );
  const position = tail.getAttribute('position');
  const lie = (x: number, y: number) =>
    Math.max(front(torso, x, y) + 0.022, 0.192);
  for (let i = 0; i < position.count; i++)
    position.setZ(
      i,
      position.getZ(i) + lie(position.getX(i), position.getY(i)),
    );
  tail.computeVertexNormals();
  const fringe = [0.047, 0.072, 0.098, 0.123].map((x) =>
    finish(
      twig(
        [x, -0.14, lie(x, -0.14)],
        [x + (x - 0.085) * 0.3, -0.185, lie(x, -0.185)],
        0.015,
        0.004,
      ),
      () => pictureUv('belly', 0, 0),
      only('tail'),
    ),
  );
  return [
    finish(
      ring,
      (_, i) => pictureUv('belly', wave(u.getX(i)), 0),
      () => ['body', 'head', 0.35],
    ),
    finish(
      tail,
      (p) => pictureUv('belly', (p.y - 0.015) / 0.16, 0),
      only('tail'),
    ),
    ...fringe,
  ];
}

function limbs(cut: Cut, side: -1 | 1): THREE.BufferGeometry[] {
  const name = side < 0 ? 'left' : 'right';
  const { shoulder, hip, arm, leg, sole } = SNOWMAN_RIG;
  const sx = side * shoulder.x,
    wrist = shoulder.y - arm,
    elbow = shoulder.y - arm * 0.55;
  const armSkin: Skin = (p) => [
    `arm-${name}`,
    `hand-${name}`,
    THREE.MathUtils.clamp((shoulder.y - p.y) / arm, 0, 1),
  ];
  const knot: Point = [sx + side * 0.018, elbow, 0.006];
  const palm: Point = [sx, wrist, 0];
  const fingers: Point[] = [
    [sx - 0.075, wrist - 0.075, 0.015],
    [sx + 0.005, wrist - 0.125, -0.005],
    [sx + 0.08, wrist - 0.07, 0.015],
  ];
  const hx = side * hip.x,
    ankle = hip.y - leg;
  const legField = blend(
    0.04,
    limb([hx, hip.y, 0], [hx, ankle, 0], 0.08, 0.088),
    ellipsoid([hx, hip.y - leg / 2, 0.03], [0.068, 0.06, 0.066]),
    ellipsoid([hx, ankle - 0.03, 0.03], [0.1, 0.08, 0.125]),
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
          THREE.MathUtils.smoothstep(down, leg - 0.09, leg - 0.01),
        ];
  };
  const sticks = [
    twig([sx, shoulder.y + 0.03, 0], knot, 0.021, 0.019),
    twig(knot, palm, 0.021, 0.016),
    // A broken-off twig at the knot.
    twig(knot, [knot[0] + side * 0.035, elbow - 0.03, 0.01], 0.014, 0.008),
    ...fingers.map((tip) => twig(palm, tip, 0.014, 0.008)),
  ];
  return [
    ...sticks.map((stick) => finish(stick, 'arm', armSkin)),
    finish(
      meshField(
        flatLeg,
        box(hx - 0.18, sole - 0.08, -0.18, hx + 0.18, hip.y + 0.16, 0.24),
        cut.leg,
      ),
      'leg',
      legSkin,
    ),
  ];
}

export function buildSnowman(cut: Cut): THREE.BufferGeometry {
  const buttons = [-0.02, -0.185].map((y) =>
    finish(
      ball(
        -0.012,
        y,
        front(torso, 0, y) + 0.002,
        [0.036, 0.03, 0.016],
        cuts(cut, 9),
      ),
      'ink',
      only('body'),
    ),
  );
  const geometry = mergeGeometries([
    finish(
      meshField(
        bodyField,
        box(-0.34, -0.52, -0.34, 0.34, 0.74, 0.34),
        cut.body,
      ),
      'body',
      (p) => ['body', 'head', THREE.MathUtils.smoothstep(p.y, 0.15, 0.25)],
    ),
    ...buttons,
    ...face(cut),
    ...hat(cut),
    ...scarf(cut),
    ...limbs(cut, -1),
    ...limbs(cut, 1),
  ]);
  geometry.name = 'snowman';
  return geometry;
}

/** Its rough inner body, which casts the shadow. */
export function buildSnowmanShadow(): THREE.BufferGeometry {
  const { shoulder, hip, arm, leg } = SNOWMAN_RIG;
  const dark = (geometry: THREE.BufferGeometry, bone: BoneName) =>
    finish(geometry, 'ink', only(bone));
  const parts = [
    dark(ball(0, -0.17, 0, [0.19, 0.22, 0.19], 8), 'body'),
    dark(ball(0, 0.06, 0, [0.12, 0.14, 0.12], 6), 'body'),
    dark(ball(0, 0.43, 0, [0.22, 0.19, 0.2], 8), 'head'),
    // Hat brim, crown and carrot give the shadow its shape.
    dark(
      new THREE.CylinderGeometry(0.33, 0.33, 0.02, 12).translate(0, 0.56, 0),
      'head',
    ),
    dark(
      new THREE.CylinderGeometry(0.16, 0.2, 0.2, 8).translate(0, 0.67, 0),
      'head',
    ),
    dark(twig([0, 0.4, 0.2], [0, 0.42, 0.55], 0.035, 0.006), 'head'),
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
        twig([sx, shoulder.y, 0], [sx, wrist, 0], 0.018, 0.014),
        `arm-${name}`,
      ),
      ...[-0.07, 0.005, 0.075].map((x) =>
        dark(
          twig([sx, wrist, 0], [sx + x, wrist - 0.09, 0], 0.012, 0.007),
          `hand-${name}`,
        ),
      ),
      dark(twig([hx, hip.y, 0], [hx, knee, 0], 0.065, 0.065), `leg-${name}`),
      dark(twig([hx, knee, 0], [hx, ankle, 0], 0.065, 0.07), `knee-${name}`),
      dark(ball(hx, ankle - 0.04, 0.03, [0.08, 0.05, 0.1], 6), `foot-${name}`),
    );
  }
  return mergeGeometries(parts);
}
