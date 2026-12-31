import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, box, cuts, finish, front, only, restPose, tube } from './parts';
import type { BoneName, Cut, Point, Rig, Skin } from './parts';
import { blend, ellipsoid, limb, meshField } from './sdf-mesh';
import type { Field } from './sdf-mesh';
import { pictureUv } from './skin';

/**
 * The dog, modelled from the front, side and back views Adrian drew: a big
 * square head with long ears (the left one folded), a tiny hat, black collar,
 * brown spots and a backpack with a bone. The backpack takes the player colour.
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

/** Box with rounded edges: half sizes `h`, edge radius `r`. */
const roundBox =
  (c: readonly number[], h: readonly number[], r: number): Field =>
  (x, y, z) => {
    const qx = Math.abs(x - c[0]!) - h[0]! + r,
      qy = Math.abs(y - c[1]!) - h[1]! + r,
      qz = Math.abs(z - c[2]!) - h[2]! + r;
    return (
      Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) +
      Math.min(Math.max(qx, qy, qz), 0) -
      r
    );
  };

const torso = ellipsoid([0, -0.2, 0], [0.17, 0.24, 0.15]);
const skull = roundBox([0, 0.3, 0.01], [0.25, 0.2, 0.21], 0.08);
const ears = blend(
  0.03,
  // Right ear straight up, left ear bent outwards near the tip.
  limb([0.15, 0.44, -0.02], [0.18, 0.8, -0.03], 0.055, 0.045, 0.6),
  limb([-0.15, 0.44, -0.02], [-0.2, 0.67, -0.03], 0.055, 0.05, 0.6),
  limb([-0.2, 0.67, -0.03], [-0.33, 0.64, -0.03], 0.048, 0.04, 0.6),
);
const headField = blend(0.03, skull, ears);
const bodyField = blend(
  0.04,
  torso,
  limb([0, 0.0, 0], [0, 0.14, 0], 0.09, 0.09),
  headField,
);

function face(cut: Cut): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    const eye: BoneName = side < 0 ? 'eye-left' : 'eye-right';
    const z = front(skull, side * EYE.x, EYE.y);
    parts.push(
      finish(
        ball(side * EYE.x, EYE.y, z - 0.012, [0.085, 0.1, 0.03], cuts(cut, 14)),
        'ink',
        only(eye),
      ),
      finish(
        ball(
          side * EYE.x - 0.03,
          EYE.y + 0.04,
          z + 0.012,
          [0.02, 0.024, 0.008],
          cuts(cut, 8),
        ),
        'shine',
        only(eye),
      ),
    );
  }
  const nose = front(skull, 0, 0.23);
  parts.push(
    finish(
      ball(0, 0.23, nose, [0.03, 0.022, 0.018], cuts(cut, 8)),
      'ink',
      only('head'),
    ),
    finish(
      tube(
        [
          [-0.03, 0.2, nose - 0.004],
          [0, 0.19, nose + 0.002],
          [0.03, 0.2, nose - 0.004],
        ],
        0.007,
        cuts(cut, 12),
      ),
      'ink',
      only('mouth'),
    ),
    finish(
      ball(0, 0.18, nose - 0.01, [0.045, 0.03, 0.015], cuts(cut, 10)),
      'maw',
      only('maw'),
    ),
    // The brown patch on top of the head, towards the left ear.
    finish(
      ball(-0.07, 0.49, 0.08, [0.11, 0.03, 0.09], cuts(cut, 12)).rotateZ(0.05),
      'claw',
      only('head'),
    ),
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
  const felt = new THREE.LatheGeometry(profile, cuts(cut, 16))
    .rotateZ(-0.12)
    .translate(0.03, 0.495, 0);
  return [finish(felt, 'shine', only('head'))];
}

function collar(cut: Cut): THREE.BufferGeometry {
  const ring = new THREE.TorusGeometry(
    0.115,
    0.035,
    cuts(cut, 7),
    cuts(cut, 22),
  )
    .rotateX(Math.PI / 2)
    .translate(0, 0.075, 0);
  return finish(ring, 'ink', () => ['body', 'head', 0.4]);
}

function spots(cut: Cut): THREE.BufferGeometry[] {
  const belly = front(torso, 0, -0.24);
  const cross = (angle: number) =>
    finish(
      new THREE.BoxGeometry(0.07, 0.013, 0.01)
        .rotateZ(angle)
        .translate(0, -0.24, belly + 0.022),
      'ink',
      only('body'),
    );
  return [
    finish(
      ball(0, -0.24, belly - 0.01, [0.085, 0.085, 0.03], cuts(cut, 12)),
      'claw',
      only('body'),
    ),
    cross(0.8),
    cross(-0.8),
    // The big spot on the right flank.
    finish(
      ball(0.15, -0.2, 0.0, [0.035, 0.11, 0.1], cuts(cut, 12)),
      'claw',
      only('body'),
    ),
  ];
}

/** The backpack, in the player colour, with the drawing's bone on its back. */
function backpack(cut: Cut): THREE.BufferGeometry[] {
  const centre = [0, -0.17, -0.2] as const;
  const pack = meshField(
    roundBox(centre, [0.15, 0.16, 0.065], 0.045),
    box(-0.2, -0.38, -0.3, 0.2, 0.04, -0.1),
    cut.arm,
  );
  const flap = meshField(
    roundBox([0, -0.06, -0.27], [0.13, 0.055, 0.018], 0.015),
    box(-0.18, -0.15, -0.32, 0.18, 0.03, -0.22),
    cut.arm,
  );
  const planar = (p: THREE.Vector3): [number, number] =>
    pictureUv('belly', -p.x / 0.15, (p.y - centre[1]) / 0.16);
  const straps = [-1, 1].map((side) =>
    finish(
      tube(
        [
          [side * 0.09, -0.06, -0.15],
          [side * 0.11, 0.02, -0.02],
          [side * 0.1, -0.05, 0.13],
        ],
        0.016,
        cuts(cut, 10),
      ),
      () => pictureUv('belly', 0.95, 0.95),
      only('body'),
    ),
  );
  return [
    finish(pack, planar, only('body')),
    finish(flap, () => pictureUv('belly', 0.95, 0.95), only('body')),
    ...straps,
  ];
}

function limbs(cut: Cut, side: -1 | 1): THREE.BufferGeometry[] {
  const name = side < 0 ? 'left' : 'right';
  const { shoulder, hip, arm, leg, sole } = DOG_RIG;
  const sx = side * shoulder.x,
    wrist = shoulder.y - arm;
  const armField = blend(
    0.03,
    limb([sx, shoulder.y, 0], [sx, wrist + 0.03, 0], 0.048, 0.042),
    ellipsoid([sx, wrist, 0.005], [0.058, 0.055, 0.058]),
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
    limb([hx, hip.y, 0], [hx, ankle, 0], 0.068, 0.072),
    ellipsoid([hx, ankle - 0.03, 0.035], [0.08, 0.06, 0.11]),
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
        box(sx - 0.1, wrist - 0.1, -0.1, sx + 0.1, shoulder.y + 0.08, 0.1),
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

function tail(cut: Cut): THREE.BufferGeometry {
  const points: Point[] = [
    [0, -0.32, -0.12],
    [0.02, -0.36, -0.22],
    [0.05, -0.3, -0.32],
    [0.07, -0.16, -0.36],
  ];
  return finish(
    tube(points as unknown as number[][], 0.03, cuts(cut, 14)),
    'body',
    only('tail'),
  );
}

export function buildDog(cut: Cut): THREE.BufferGeometry {
  const geometry = mergeGeometries([
    finish(
      meshField(bodyField, box(-0.4, -0.5, -0.3, 0.4, 0.88, 0.3), cut.body),
      'body',
      (p) => ['body', 'head', THREE.MathUtils.smoothstep(p.y, 0.05, 0.13)],
    ),
    ...face(cut),
    ...hat(cut),
    collar(cut),
    ...spots(cut),
    ...backpack(cut),
    tail(cut),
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
