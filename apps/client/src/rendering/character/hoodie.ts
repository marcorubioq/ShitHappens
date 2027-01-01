import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, cuts, finish, only, restPose, tube } from './parts';
import type { BoneName, Cut, Rig, Skin } from './parts';
import { pictureUv } from './skin';
import { disc, egg, stick } from './terry';
import type { Egg } from './terry';

/**
 * Anto, the girl in black, as a cartoon in the same style as the others: a big round
 * head with shoulder-length wavy dark hair and a fringe, kawaii black eyes
 * with white glints, an oversized black hoodie printed with little pink hearts
 * and stars, lilac edges so its outline reads on black, dark trousers and
 * lilac trainers. The tips of the hood's strings take the player colour.
 */
export const HOODIE_RIG: Rig = {
  neck: 0.15,
  shoulder: { x: 0.125, y: 0.02 },
  hip: { x: 0.075, y: -0.32 },
  arm: 0.22,
  leg: 0.3,
  ankle: 0.08,
  sole: -0.7,
};
const HEAD: Egg = { c: [0, 0.45, 0.01], r: [0.25, 0.255, 0.23] };
const SCALP: Egg = { c: [0, 0.47, -0.01], r: [0.27, 0.27, 0.255] };
const BODY: Egg = { c: [0, -0.1, 0], r: [0.16, 0.24, 0.135] };
const EYE = { x: 0.092, y: 0.415 };
export const HOODIE_REST = restPose(HOODIE_RIG, {
  'eye-left': [-EYE.x, EYE.y, 0.22],
  'eye-right': [EYE.x, EYE.y, 0.22],
  mouth: [0, 0.33, 0.23],
  maw: [0, 0.33, 0.22],
  'cheek-left': [-0.15, 0.35, 0.19],
  'cheek-right': [0.15, 0.35, 0.19],
  tail: [0, -0.3, -0.12],
});

/** The dark brown of the hair, kept in the tongue swatch. */
const HAIR = 'tongue' as const;
/** Reads the hoodie's print by a part's own layout, once round the part. */
function printed(geometry: THREE.BufferGeometry) {
  const uv = geometry.getAttribute('uv').clone();
  return (_: THREE.Vector3, i: number): [number, number] =>
    pictureUv('eye', uv.getX(i) * 2 - 1, uv.getY(i) * 2 - 1);
}
/** A point on an ellipsoid's surface, facing out along `dir`. */
function on({ c, r }: Egg, dir: THREE.Vector3, lift = 0) {
  const d = dir.clone().normalize();
  return new THREE.Vector3(
    c[0]! + d.x * (r[0]! + lift),
    c[1]! + d.y * (r[1]! + lift),
    c[2]! + d.z * (r[2]! + lift),
  );
}

function head(cut: Cut): THREE.BufferGeometry[] {
  const parts = [finish(egg(HEAD, cut, 26), 'arm', only('head'))];
  // Hair over the top and the back, open at the face.
  const { c, r } = SCALP;
  const cap = new THREE.SphereGeometry(
    1,
    cuts(cut, 24),
    cuts(cut, 10),
    Math.PI * 0.78,
    Math.PI * 1.44,
    0,
    Math.PI * 0.6,
  )
    .scale(r[0]!, r[1]!, r[2]!)
    .translate(c[0]!, c[1]!, c[2]!);
  const top = new THREE.SphereGeometry(
    1,
    cuts(cut, 24),
    cuts(cut, 4),
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.36,
  )
    .scale(r[0]!, r[1]!, r[2]!)
    .translate(c[0]!, c[1]!, c[2]!);
  parts.push(finish(cap, HAIR, only('head')), finish(top, HAIR, only('head')));
  // A full fringe across the forehead, in soft rounded strands.
  for (const x of [-0.16, -0.08, 0, 0.08, 0.16]) {
    const dir = new THREE.Vector3(x / 0.25, 0.62, 0.78);
    const p = on(HEAD, dir, 0.006);
    parts.push(
      finish(
        new THREE.SphereGeometry(1, 12, 8)
          .scale(0.055, 0.075, 0.03)
          .applyQuaternion(
            new THREE.Quaternion().setFromUnitVectors(
              new THREE.Vector3(0, 0, 1),
              dir.clone().normalize(),
            ),
          )
          .translate(p.x, p.y - 0.01, p.z),
        HAIR,
        only('head'),
      ),
    );
  }
  // A full wavy mane behind the head, down over the shoulders.
  parts.push(
    finish(
      ball(0, 0.36, -0.11, [0.27, 0.25, 0.17], cuts(cut, 16)),
      HAIR,
      only('head'),
    ),
  );
  for (const side of [-1, 1]) {
    const lock = new THREE.CatmullRomCurve3(
      Array.from({ length: 9 }, (_, k) => {
        const t = k / 8;
        return new THREE.Vector3(
          side * (0.235 + 0.035 * Math.sin(t * Math.PI * 4)),
          0.47 - t * 0.3,
          0.02 - t * 0.05,
        );
      }),
    );
    parts.push(
      finish(
        new THREE.TubeGeometry(lock, cuts(cut, 10), 0.055, cuts(cut, 8), false),
        HAIR,
        only('head'),
      ),
    );
  }
  return parts;
}

function face(cut: Cut): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const round = cuts(cut, 22);
  for (const side of [-1, 1] as const) {
    const bone: BoneName = side < 0 ? 'eye-left' : 'eye-right';
    const dir = [
      (side * EYE.x) / HEAD.r[0]!,
      (EYE.y - HEAD.c[1]!) / HEAD.r[1]!,
      0.92,
    ];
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
      .scale(0.06, 0.07, 0.02);
    parts.push(
      finish(stick(dome, HEAD, dir, -0.004), 'ink', only(bone)),
      finish(
        stick(
          disc(0.022, 0.024, 12, 0.02).translate(-0.018, 0.024, 0),
          HEAD,
          dir,
        ),
        'shine',
        only(bone),
      ),
      finish(
        stick(disc(0.01, 0.01, 8, 0.02).translate(0.02, -0.026, 0), HEAD, dir),
        'shine',
        only(bone),
      ),
      finish(
        stick(disc(0.045, 0.028, 12), HEAD, [side * 0.62, -0.32, 0.72], 0.002),
        'cheek',
        only(side < 0 ? 'cheek-left' : 'cheek-right'),
      ),
    );
  }
  // A small, sweet smile.
  const smile: number[][] = [];
  for (let k = 0; k <= 8; k++) {
    const x = -0.032 + (k / 8) * 0.064;
    const y = 0.335 - 0.015 * (1 - (x / 0.032) ** 2);
    const q = 1 - (x / HEAD.r[0]!) ** 2 - ((y - HEAD.c[1]!) / HEAD.r[1]!) ** 2;
    smile.push([x, y, HEAD.c[2]! + HEAD.r[2]! * Math.sqrt(q) + 0.003]);
  }
  parts.push(
    finish(tube(smile, 0.007, cuts(cut, 12)), 'ink', only('mouth')),
    finish(
      stick(disc(0.026, 0.016, 12, 0.002), HEAD, [0, -0.45, 0.89]),
      'maw',
      only('maw'),
    ),
  );
  return parts;
}

/** A thin lilac edge round a ring, so black clothes keep their outline. */
function piping(
  centre: readonly [number, number, number],
  rx: number,
  rz: number,
  segments: number,
  skin: Skin,
  thick = 0.012,
): THREE.BufferGeometry {
  const points = Array.from({ length: segments + 1 }, (_, i) => {
    const a = (i / segments) * Math.PI * 2;
    return [
      centre[0] + Math.cos(a) * (rx + 0.004),
      centre[1],
      centre[2] + Math.sin(a) * (rz + 0.004),
    ];
  });
  return finish(tube(points, thick, segments), 'claw', skin);
}

function body(cut: Cut): THREE.BufferGeometry[] {
  const skin: Skin = (p) => [
    'body',
    'head',
    THREE.MathUtils.smoothstep(p.y, 0.1, 0.16),
  ];
  // An oversized black hoodie down over the hips, dark trousers below.
  const { c, r } = BODY;
  const hemAt = Math.PI * 0.72;
  const hoodie = new THREE.SphereGeometry(
    1,
    cuts(cut, 24),
    cuts(cut, 12),
    0,
    Math.PI * 2,
    0,
    hemAt,
  )
    .scale(r[0]! * 1.04, r[1]!, r[2]! * 1.06)
    .translate(c[0]!, c[1]!, c[2]!);
  const trousers = new THREE.SphereGeometry(
    1,
    cuts(cut, 20),
    cuts(cut, 4),
    0,
    Math.PI * 2,
    hemAt - 0.05,
    Math.PI - hemAt + 0.05,
  )
    .scale(r[0]!, r[1]!, r[2]!)
    .translate(c[0]!, c[1]!, c[2]!);
  const hemY = c[1]! + r[1]! * Math.cos(hemAt);
  const hemR = Math.sin(hemAt);
  // The hood, folded down behind the neck.
  const hood = new THREE.TorusGeometry(
    0.1,
    0.05,
    cuts(cut, 8),
    cuts(cut, 14),
    Math.PI,
  )
    .rotateX(Math.PI / 2)
    .rotateY(Math.PI)
    .scale(1.2, 1, 0.9)
    .translate(0, 0.13, -0.02);
  const tips = () => pictureUv('belly', 0, 0);
  return [
    finish(hoodie, printed(hoodie), skin),
    piping(
      [0, hemY, c[2]!],
      r[0]! * 1.04 * hemR,
      r[2]! * 1.06 * hemR,
      cuts(cut, 24),
      () => ['body', 'body', 0],
    ),
    finish(trousers, 'leg', only('body')),
    finish(hood, 'body', only('body')),
    // The neck.
    finish(
      new THREE.CylinderGeometry(
        0.06,
        0.07,
        0.12,
        cuts(cut, 14),
        1,
        true,
      ).translate(0, 0.17, 0),
      'arm',
      skin,
    ),
    // The hood's strings, hanging down the chest, with coloured tips.
    ...[-1, 1].flatMap((side) => {
      const x = side * 0.04;
      return [
        finish(
          tube(
            [
              [x, 0.13, 0.11],
              [x * 1.1, 0.07, 0.135],
              [x * 1.2, 0.0, 0.145],
            ],
            0.006,
            6,
          ),
          'shine',
          only('body'),
        ),
        finish(
          ball(x * 1.2, -0.01, 0.145, [0.012, 0.018, 0.012], 8),
          tips,
          only('body'),
        ),
      ];
    }),
  ];
}

function limbs(cut: Cut, side: -1 | 1): THREE.BufferGeometry[] {
  const name = side < 0 ? 'left' : 'right';
  const { shoulder, hip, arm, leg, sole } = HOODIE_RIG;
  const sx = side * shoulder.x,
    wrist = shoulder.y - arm;
  const round = cuts(cut, 12);
  const armSkin: Skin = (p) => [
    `arm-${name}`,
    `hand-${name}`,
    THREE.MathUtils.smoothstep(shoulder.y - p.y, arm * 0.55, arm * 0.9),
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
  // A long, loose sleeve down to a lilac cuff, then the hand.
  const sleeve = new THREE.CylinderGeometry(
    0.052,
    0.064,
    arm,
    round,
    3,
    true,
  ).translate(sx, shoulder.y - arm / 2, 0);
  const length = hip.y - (sole + 0.035);
  const trouser = new THREE.CylinderGeometry(
    0.058,
    0.066,
    length,
    round,
    4,
    true,
  ).translate(hx, hip.y - length / 2, 0);
  return [
    finish(sleeve, printed(sleeve), armSkin),
    finish(
      ball(sx, shoulder.y, 0, [0.062, 0.054, 0.062], round),
      'body',
      only(`arm-${name}`),
    ),
    piping(
      [sx, wrist + 0.012, 0],
      0.064,
      0.064,
      round,
      () => [`hand-${name}`, `hand-${name}`, 0],
      0.01,
    ),
    finish(
      ball(sx, wrist - 0.02, 0.005, [0.048, 0.048, 0.048], round),
      'arm',
      only(`hand-${name}`),
    ),
    finish(trouser, 'leg', legSkin),
    finish(
      ball(hx, hip.y, 0, [0.065, 0.05, 0.065], round),
      'leg',
      only(`leg-${name}`),
    ),
    // A black line at the cuff, then a lilac trainer on the ground.
    finish(
      new THREE.TorusGeometry(0.066, 0.005, 3, round)
        .rotateX(Math.PI / 2)
        .translate(hx, sole + 0.036, 0),
      'ink',
      only(`foot-${name}`),
    ),
    finish(
      ball(hx, sole + 0.04, 0.035, [0.06, 0.04, 0.095], round),
      'claw',
      only(`foot-${name}`),
    ),
  ];
}

export function buildHoodie(cut: Cut): THREE.BufferGeometry {
  const geometry = mergeGeometries([
    ...body(cut),
    ...head(cut),
    ...face(cut),
    ...limbs(cut, -1),
    ...limbs(cut, 1),
  ]);
  geometry.name = 'hoodie';
  return geometry;
}

/** Its rough inner body, which casts the shadow. */
export function buildHoodieShadow(): THREE.BufferGeometry {
  const { shoulder, hip, arm, leg } = HOODIE_RIG;
  const dark = (geometry: THREE.BufferGeometry, bone: BoneName) =>
    finish(geometry, 'ink', only(bone));
  const parts = [
    dark(ball(0, -0.1, 0, [0.15, 0.23, 0.12], 8), 'body'),
    dark(ball(0, 0.46, 0, [0.27, 0.27, 0.25], 8), 'head'),
    dark(ball(0, 0.3, -0.08, [0.25, 0.3, 0.18], 6), 'head'),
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
      dark(ball(sx, wrist, 0, [0.045, 0.045, 0.045], 6), `hand-${name}`),
      dark(
        ball(hx, (hip.y + knee) / 2, 0, [0.06, leg / 4, 0.06], 6),
        `leg-${name}`,
      ),
      dark(
        ball(hx, (knee + ankle) / 2, 0, [0.07, leg / 4, 0.07], 6),
        `knee-${name}`,
      ),
      dark(ball(hx, ankle - 0.03, 0.03, [0.06, 0.04, 0.09], 6), `foot-${name}`),
    );
  }
  return mergeGeometries(parts);
}
