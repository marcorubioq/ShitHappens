import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, cuts, finish, only, restPose, tube } from './parts';
import type { BoneName, Cut, Rig, Skin } from './parts';
import { pictureUv } from './skin';
import { decal, disc, egg, stick } from './terry';
import type { Egg } from './terry';

/**
 * Adrian as a cartoon rider, in the same style as the others: a big round head
 * under a pink bike helmet with a lime green rim, long wavy dark hair, kawaii
 * black eyes with white glints, a white T-shirt with a small print, black
 * shorts, pink knee pads with purple patterned straps and pink trainers.
 * The helmet takes the player colour, pink for the first player.
 */
export const RIDER_RIG: Rig = {
  neck: 0.15,
  shoulder: { x: 0.125, y: 0.02 },
  hip: { x: 0.075, y: -0.32 },
  arm: 0.22,
  leg: 0.3,
  ankle: 0.08,
  sole: -0.7,
};
const HEAD: Egg = { c: [0, 0.43, 0.01], r: [0.25, 0.25, 0.23] };
const HELMET: Egg = { c: [0, 0.47, -0.005], r: [0.285, 0.265, 0.27] };
const BODY: Egg = { c: [0, -0.1, 0], r: [0.16, 0.24, 0.135] };
const EYE = { x: 0.092, y: 0.41 };
export const RIDER_REST = restPose(RIDER_RIG, {
  'eye-left': [-EYE.x, EYE.y, 0.22],
  'eye-right': [EYE.x, EYE.y, 0.22],
  mouth: [0, 0.32, 0.23],
  maw: [0, 0.32, 0.22],
  'cheek-left': [-0.15, 0.34, 0.19],
  'cheek-right': [0.15, 0.34, 0.19],
  tail: [0, -0.3, -0.12],
});

/** The dark brown of the hair, kept in the tongue swatch. */
const HAIR = 'tongue' as const;
/** The lime green helmet rim, a whole picture of one colour. */
const lime = (): [number, number] => pictureUv('hair', 0, 0);
/** Wraps the purple patterned fabric round a cylinder, by its own layout. */
function fabric(geometry: THREE.BufferGeometry) {
  const uv = geometry.getAttribute('uv').clone();
  return (_: THREE.Vector3, i: number): [number, number] =>
    pictureUv('eye', uv.getX(i) * 2 - 1, uv.getY(i) * 2 - 1);
}

function head(cut: Cut): THREE.BufferGeometry[] {
  const parts = [finish(egg(HEAD, cut, 28), 'arm', only('head'))];
  // The helmet: the top of a slightly bigger shell, cut off at the brow.
  const { c, r } = HELMET;
  const shell = new THREE.SphereGeometry(
    1,
    cuts(cut, 28),
    cuts(cut, 10),
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.46,
  )
    .scale(r[0]!, r[1]!, r[2]!)
    .rotateX(-0.12)
    .translate(c[0]!, c[1]!, c[2]!);
  parts.push(finish(shell, () => pictureUv('belly', 0, 0), only('head')));
  // The lime rim round its edge, with black lines on both sides.
  const edge: number[][] = [];
  const around = cuts(cut, 26);
  const rimAt = Math.PI * 0.46;
  for (let i = 0; i <= around; i++) {
    const a = (i / around) * Math.PI * 2;
    const p = new THREE.Vector3(
      Math.sin(rimAt) * Math.cos(a) * r[0]!,
      Math.cos(rimAt) * r[1]!,
      Math.sin(rimAt) * Math.sin(a) * r[2]!,
    )
      .applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.12)
      .add(new THREE.Vector3(c[0]!, c[1]!, c[2]!));
    edge.push([p.x, p.y, p.z]);
  }
  parts.push(finish(tube(edge, 0.02, around), lime, only('head')));
  for (const dy of [-0.021, 0.021])
    parts.push(
      finish(
        tube(
          edge.map(([x, y, z]) => [x!, y! + dy, z!]),
          0.006,
          around,
        ),
        'ink',
        only('head'),
      ),
    );
  // Vents running front to back over the top, as black lines.
  for (const x of [-0.1, 0, 0.1]) {
    const vent: number[][] = [];
    for (let k = 0; k <= 8; k++) {
      const t = -0.75 + (k / 8) * 1.5;
      const dir = new THREE.Vector3(x / r[0]!, Math.cos(t), Math.sin(t))
        .normalize()
        .applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.12);
      vent.push([
        c[0]! + dir.x * r[0]! * 1.012,
        c[1]! + dir.y * r[1]! * 1.012,
        c[2]! + dir.z * r[2]! * 1.012,
      ]);
    }
    parts.push(finish(tube(vent, 0.006, 10), 'ink', only('head')));
  }
  return parts;
}

function hair(cut: Cut): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  // A full mane behind the head down to the shoulders.
  parts.push(
    finish(
      ball(0, 0.32, -0.08, [0.27, 0.3, 0.2], cuts(cut, 20)),
      HAIR,
      only('head'),
    ),
  );
  // A wavy lock falling on each side of the face.
  for (const side of [-1, 1]) {
    const lock = new THREE.CatmullRomCurve3(
      Array.from({ length: 9 }, (_, k) => {
        const t = k / 8;
        return new THREE.Vector3(
          side * (0.235 + 0.025 * Math.sin(t * Math.PI * 3)),
          0.44 - t * 0.34,
          0.02 - t * 0.04,
        );
      }),
    );
    parts.push(
      finish(
        new THREE.TubeGeometry(lock, cuts(cut, 12), 0.05, cuts(cut, 9), false),
        HAIR,
        only('head'),
      ),
    );
  }
  // Bangs peeking out under the helmet's rim.
  for (const x of [-0.13, -0.045, 0.045, 0.13])
    parts.push(
      finish(
        stick(
          new THREE.SphereGeometry(1, 10, 6).scale(0.055, 0.04, 0.02),
          HEAD,
          [x / 0.25, 0.55, 0.85],
          0.004,
        ),
        HAIR,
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
  // A happy little smile.
  const smile: number[][] = [];
  for (let k = 0; k <= 8; k++) {
    const x = -0.038 + (k / 8) * 0.076;
    const y = 0.325 - 0.018 * (1 - (x / 0.038) ** 2);
    const q = 1 - (x / HEAD.r[0]!) ** 2 - ((y - HEAD.c[1]!) / HEAD.r[1]!) ** 2;
    smile.push([x, y, HEAD.c[2]! + HEAD.r[2]! * Math.sqrt(q) + 0.003]);
  }
  parts.push(
    finish(tube(smile, 0.007, cuts(cut, 12)), 'ink', only('mouth')),
    finish(
      stick(disc(0.028, 0.016, 12, 0.002), HEAD, [0, -0.45, 0.89]),
      'maw',
      only('maw'),
    ),
  );
  return parts;
}

function body(cut: Cut): THREE.BufferGeometry[] {
  const skin: Skin = (p) => [
    'body',
    'head',
    THREE.MathUtils.smoothstep(p.y, 0.1, 0.16),
  ];
  // A white T-shirt on top and black shorts below, split at the waist.
  const { c, r } = BODY;
  const shirt = new THREE.SphereGeometry(
    1,
    cuts(cut, 22),
    cuts(cut, 12),
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.62,
  )
    .scale(r[0]!, r[1]!, r[2]!)
    .translate(c[0]!, c[1]!, c[2]!);
  const shorts = new THREE.SphereGeometry(
    1,
    cuts(cut, 22),
    cuts(cut, 6),
    0,
    Math.PI * 2,
    Math.PI * 0.62,
    Math.PI * 0.38,
  )
    .scale(r[0]! * 1.02, r[1]! * 1.02, r[2]! * 1.02)
    .translate(c[0]!, c[1]!, c[2]!);
  return [
    finish(shirt, 'body', skin),
    finish(shorts, 'ink', only('body')),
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
    // The little print on the front of the T-shirt, outlined.
    ...decal(BODY, [0.15, 0.35, 1], 0.055, 0.06, cuts(cut, 14), 'cheek', cut),
  ];
}

function limbs(cut: Cut, side: -1 | 1): THREE.BufferGeometry[] {
  const name = side < 0 ? 'left' : 'right';
  const { shoulder, hip, arm, leg, sole } = RIDER_RIG;
  const sx = side * shoulder.x,
    wrist = shoulder.y - arm;
  const round = cuts(cut, 12);
  const armSkin: Skin = (p) => [
    `arm-${name}`,
    `hand-${name}`,
    THREE.MathUtils.smoothstep(shoulder.y - p.y, arm * 0.55, arm * 0.9),
  ];
  const hx = side * hip.x,
    knee = hip.y - leg / 2;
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
  const strap = new THREE.CylinderGeometry(
    0.058,
    0.058,
    0.1,
    round,
    1,
    true,
  ).translate(hx, knee + 0.01, 0);
  return [
    // A short white sleeve, then a soft arm and a round hand.
    finish(
      new THREE.CylinderGeometry(0.05, 0.058, 0.08, round, 1, true).translate(
        sx,
        shoulder.y - 0.03,
        0,
      ),
      'body',
      only(`arm-${name}`),
    ),
    finish(
      ball(sx, shoulder.y, 0, [0.058, 0.05, 0.058], round),
      'body',
      only(`arm-${name}`),
    ),
    finish(
      new THREE.CylinderGeometry(0.044, 0.05, arm, round, 3, true).translate(
        sx,
        shoulder.y - arm / 2,
        0,
      ),
      'arm',
      armSkin,
    ),
    finish(
      ball(sx, wrist, 0.005, [0.053, 0.052, 0.053], round),
      'arm',
      only(`hand-${name}`),
    ),
    // The leg, with a pink knee pad on its patterned strap.
    finish(
      new THREE.CylinderGeometry(0.045, 0.052, leg, round, 4, true).translate(
        hx,
        hip.y - leg / 2,
        0,
      ),
      'leg',
      legSkin,
    ),
    finish(strap, fabric(strap), only(`knee-${name}`)),
    finish(
      ball(hx, knee - 0.005, 0.045, [0.055, 0.05, 0.03], round),
      'claw',
      only(`knee-${name}`),
    ),
    // A pink trainer, its bottom on the ground.
    finish(
      ball(hx, sole + 0.045, 0.03, [0.065, 0.045, 0.1], round),
      'claw',
      only(`foot-${name}`),
    ),
    finish(
      new THREE.TorusGeometry(0.056, 0.006, 3, round)
        .rotateX(Math.PI / 2)
        .scale(1, 1, 1.5)
        .translate(hx, sole + 0.02, 0.03),
      'ink',
      only(`foot-${name}`),
    ),
  ];
}

export function buildRider(cut: Cut): THREE.BufferGeometry {
  const geometry = mergeGeometries([
    ...body(cut),
    ...head(cut),
    ...hair(cut),
    ...face(cut),
    ...limbs(cut, -1),
    ...limbs(cut, 1),
  ]);
  geometry.name = 'rider';
  return geometry;
}

/** Its rough inner body, which casts the shadow. */
export function buildRiderShadow(): THREE.BufferGeometry {
  const { shoulder, hip, arm, leg } = RIDER_RIG;
  const dark = (geometry: THREE.BufferGeometry, bone: BoneName) =>
    finish(geometry, 'ink', only(bone));
  const parts = [
    dark(ball(0, -0.1, 0, [0.15, 0.23, 0.12], 8), 'body'),
    dark(ball(0, 0.43, 0, [0.27, 0.27, 0.25], 8), 'head'),
    dark(ball(0, 0.3, -0.08, [0.25, 0.28, 0.18], 6), 'head'),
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
        ball(hx, (hip.y + knee) / 2, 0, [0.05, leg / 4, 0.05], 6),
        `leg-${name}`,
      ),
      dark(
        ball(hx, (knee + ankle) / 2, 0, [0.05, leg / 4, 0.05], 6),
        `knee-${name}`,
      ),
      dark(ball(hx, ankle - 0.03, 0.03, [0.06, 0.04, 0.09], 6), `foot-${name}`),
    );
  }
  return mergeGeometries(parts);
}
