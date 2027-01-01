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
import { decal, disc, egg } from './terry';
import type { Egg } from './terry';

/**
 * The box cat, modelled from the front, side and back views Adrian drew, in
 * the same style as the others: a square brown head with black lines on every
 * edge, two pointed ears on top and two floppy ones at the sides, big kawaii
 * eyes with white glints, a little nose and mouth, an oval body with white
 * patches on the chest and the back, arms held out, long legs and a fluffy
 * tail with a white tip. Its collar takes the player colour.
 */
export const BOXCAT_RIG: Rig = {
  neck: 0.15,
  shoulder: { x: 0.125, y: 0.02 },
  hip: { x: 0.075, y: -0.3 },
  arm: 0.22,
  leg: 0.32,
  ankle: 0.08,
  sole: -0.7,
};
/** Half sizes of the head, and the roundness of its edges. */
const HEAD = { c: [0, 0.315, 0.0], h: [0.27, 0.2, 0.2], r: 0.03 } as const;
const BODY: Egg = { c: [0, -0.1, 0], r: [0.15, 0.21, 0.13] };
const FACE_Z = HEAD.c[2] + HEAD.h[2];
const EYE = { x: 0.12, y: 0.37 };
export const BOXCAT_REST = restPose(BOXCAT_RIG, {
  'eye-left': [-EYE.x, EYE.y, FACE_Z],
  'eye-right': [EYE.x, EYE.y, FACE_Z],
  mouth: [0, 0.27, FACE_Z],
  maw: [0, 0.27, FACE_Z],
  'cheek-left': [-0.19, 0.3, FACE_Z],
  'cheek-right': [0.19, 0.3, FACE_Z],
  tail: [0, -0.25, -0.12],
});

/** A box with softly rounded edges, smooth enough to keep a clean outline. */
function roundedBox(cut: Cut) {
  const [hx, hy, hz] = HEAD.h;
  const n = Math.max(2, cuts(cut, 6));
  const geometry = new THREE.BoxGeometry(2 * hx, 2 * hy, 2 * hz, n, n, n);
  const position = geometry.getAttribute('position');
  const p = new THREE.Vector3(),
    q = new THREE.Vector3();
  const inner = new THREE.Vector3(hx - HEAD.r, hy - HEAD.r, hz - HEAD.r);
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    q.copy(p).clamp(inner.clone().negate(), inner);
    p.sub(q).setLength(HEAD.r).add(q);
    position.setXYZ(i, p.x + HEAD.c[0], p.y + HEAD.c[1], p.z + HEAD.c[2]);
  }
  geometry.computeVertexNormals();
  return geometry;
}
/** Black lines along all twelve edges of the head. */
function edges(): THREE.BufferGeometry[] {
  const [hx, hy, hz] = HEAD.h;
  const o = HEAD.r * (1 - Math.SQRT1_2);
  const [ex, ey, ez] = [hx - o, hy - o, hz - o];
  const [lx, ly, lz] = [hx - HEAD.r, hy - HEAD.r, hz - HEAD.r];
  const [cx, cy, cz] = HEAD.c;
  const lines: number[][][] = [];
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      lines.push(
        [
          [-lx, a * ey, b * ez],
          [lx, a * ey, b * ez],
        ],
        [
          [a * ex, -ly, b * ez],
          [a * ex, ly, b * ez],
        ],
        [
          [a * ex, b * ey, -lz],
          [a * ex, b * ey, lz],
        ],
      );
  return lines.map((line) =>
    finish(
      tube(
        line.map(([x, y, z]) => [x! + cx, y! + cy, z! + cz]),
        0.0075,
        1,
      ),
      'ink',
      only('head'),
    ),
  );
}
/** Reverses the winding of every triangle. */
function flipFaces(geometry: THREE.BufferGeometry) {
  const index = geometry.getIndex()!;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    index.setX(i, index.getX(i + 1));
    index.setX(i + 1, a);
  }
  const normal = geometry.getAttribute('normal');
  for (let i = 0; i < normal.count; i++)
    normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
}
/** A flat triangle with a black outline, facing +Z. */
function flap(
  points: readonly (readonly [number, number])[],
  depth: number,
  color: Parameters<typeof finish>[1],
) {
  const shape = new THREE.Shape(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
  );
  const solid = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
  }).translate(0, 0, -depth / 2);
  solid.deleteAttribute('uv');
  solid.deleteAttribute('normal');
  const indexed = mergeVertices(solid);
  indexed.computeVertexNormals();
  // A thin black line round both faces, one straight piece per side.
  const lines: THREE.BufferGeometry[] = [];
  for (const z of [-depth / 2, depth / 2])
    points.forEach(([x, y], k) => {
      const [nx, ny] = points[(k + 1) % points.length]!;
      lines.push(
        new THREE.TubeGeometry(
          new THREE.LineCurve3(
            new THREE.Vector3(x, y, z),
            new THREE.Vector3(nx, ny, z),
          ),
          1,
          0.0065,
          4,
          false,
        ),
      );
    });
  const border = mergeGeometries(lines);
  border.deleteAttribute('uv');
  return { solid: indexed, border, color };
}

function head(cut: Cut): THREE.BufferGeometry[] {
  const parts = [finish(roundedBox(cut), 'body', only('head')), ...edges()];
  const [hx, hy] = HEAD.h;
  const top = HEAD.c[1] + hy;
  const ears: { g: THREE.BufferGeometry; c: Parameters<typeof finish>[1] }[] =
    [];
  for (const side of [-1, 1]) {
    // A pointed ear standing on each top corner.
    const up = flap(
      [
        [-0.08, 0],
        [0.08, 0],
        [0.005, 0.245],
      ],
      0.035,
      'body',
    );
    const place = (g: THREE.BufferGeometry) =>
      g.rotateZ(-side * 0.18).translate(side * 0.16, top - 0.01, -0.02);
    ears.push(
      { g: place(up.solid), c: 'body' },
      { g: place(up.border), c: 'ink' },
    );
    // A floppy ear hanging out of each side, tip outwards and down.
    const down = flap(
      [
        [0, 0.02],
        [0, -0.13],
        [0.17, -0.09],
      ],
      0.03,
      'body',
    );
    const hang = (g: THREE.BufferGeometry) =>
      g
        .rotateZ(-0.55)
        .scale(side, 1, 1)
        .translate(side * (hx - 0.005), top - 0.03, -0.02);
    const solid = hang(down.solid);
    // Mirroring turns the left ear inside out, so flip its faces back.
    if (side < 0) flipFaces(solid);
    ears.push({ g: solid, c: 'body' }, { g: hang(down.border), c: 'ink' });
  }
  for (const { g, c } of ears) parts.push(finish(g, c, only('head')));
  // The collar, in the player colour, where the head meets the body.
  parts.push(
    finish(
      new THREE.TorusGeometry(0.08, 0.02, 6, cuts(cut, 20))
        .rotateX(Math.PI / 2)
        .translate(0, 0.125, 0),
      () => pictureUv('belly', 0, 0),
      only('head'),
    ),
  );
  return parts;
}

function face(cut: Cut): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const round = cuts(cut, 24);
  const z = FACE_Z;
  for (const side of [-1, 1] as const) {
    const bone: BoneName = side < 0 ? 'eye-left' : 'eye-right';
    const x = side * EYE.x;
    // White eye, a big black pupil looking in, two glints and a black rim.
    const look = -side * 0.012;
    parts.push(
      finish(
        disc(0.072, 0.062, round, z + 0.002).translate(x, EYE.y, 0),
        'shine',
        only(bone),
      ),
      finish(
        new THREE.SphereGeometry(1, round, 3, 0, Math.PI * 2, 0, Math.PI / 2)
          .rotateX(Math.PI / 2)
          .scale(0.05, 0.056, 0.014)
          .translate(x + look, EYE.y - 0.002, z + 0.003),
        'ink',
        only(bone),
      ),
      finish(
        disc(0.016, 0.018, 10, z + 0.0185).translate(
          x + look - 0.016,
          EYE.y + 0.02,
          0,
        ),
        'shine',
        only(bone),
      ),
      finish(
        disc(0.008, 0.008, 8, z + 0.0185).translate(
          x + look + 0.018,
          EYE.y - 0.022,
          0,
        ),
        'shine',
        only(bone),
      ),
    );
    const ring: number[][] = [];
    for (let i = 0; i <= round; i++) {
      const a = (i / round) * Math.PI * 2;
      ring.push([
        x + Math.cos(a) * 0.072,
        EYE.y + Math.sin(a) * 0.062,
        z + 0.004,
      ]);
    }
    parts.push(finish(tube(ring, 0.007, round), 'ink', only(bone)));
    // A soft pink cheek under each eye.
    parts.push(
      finish(
        disc(0.035, 0.022, 12, z + 0.0015).translate(side * 0.19, 0.29, 0),
        'cheek',
        only(side < 0 ? 'cheek-left' : 'cheek-right'),
      ),
    );
  }
  // A small black nose, then the little mouth under it.
  parts.push(
    finish(
      new THREE.CircleGeometry(0.022, 3)
        .rotateZ(-Math.PI / 2)
        .scale(1, 0.75, 1)
        .translate(0, 0.305, z + 0.003),
      'ink',
      only('head'),
    ),
  );
  for (const side of [-1, 1])
    parts.push(
      finish(
        tube(
          [
            [0, 0.3, z + 0.004],
            [0, 0.283, z + 0.004],
            [side * 0.014, 0.274, z + 0.004],
            [side * 0.03, 0.283, z + 0.004],
          ],
          0.005,
          cuts(cut, 12),
        ),
        'ink',
        only('mouth'),
      ),
    );
  parts.push(
    finish(
      disc(0.025, 0.016, 10, z + 0.001).translate(0, 0.27, 0),
      'maw',
      only('maw'),
    ),
  );
  return parts;
}

function body(cut: Cut): THREE.BufferGeometry[] {
  return [
    finish(egg(BODY, cut, 24), 'body', (p) => [
      'body',
      'head',
      THREE.MathUtils.smoothstep(p.y, 0.1, 0.14),
    ]),
    // White patches on the chest and the back, as drawn.
    ...decal(BODY, [0.25, 0.35, 1], 0.045, 0.05, cuts(cut, 14), 'shine', cut),
    ...decal(BODY, [-0.1, 0.8, -1], 0.06, 0.065, cuts(cut, 14), 'shine', cut),
  ];
}

function tail(cut: Cut): THREE.BufferGeometry[] {
  // A big fluffy tail that sweeps back and up, white at the tip.
  const path = new THREE.CatmullRomCurve3(
    [
      [0.02, -0.25, -0.11],
      [0.05, -0.26, -0.23],
      [0.08, -0.12, -0.34],
      [0.11, 0.08, -0.33],
    ].map((p) => new THREE.Vector3(...p)),
  );
  const radius = (t: number) =>
    0.025 + 0.06 * Math.sin(Math.min(t, 0.92) * Math.PI * 0.62);
  /** The stretch of tail from `from` to `to`, as a tube of changing width. */
  const piece = (from: number, to: number, segments: number) => {
    const radial = cuts(cut, 8);
    const geometry = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(
        Array.from({ length: 8 }, (_, k) =>
          path.getPointAt(from + ((to - from) * k) / 7),
        ),
      ),
      segments,
      1,
      radial,
      false,
    );
    const position = geometry.getAttribute('position');
    const p = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      const t = from + ((to - from) * Math.floor(i / (radial + 1))) / segments;
      const centre = path.getPointAt(Math.min(t, 1));
      p.fromBufferAttribute(position, i).sub(centre).setLength(radius(t));
      position.setXYZ(i, centre.x + p.x, centre.y + p.y, centre.z + p.z);
    }
    return geometry;
  };
  const end = path.getPointAt(1);
  return [
    finish(piece(0, 0.78, cuts(cut, 13)), 'body', only('tail')),
    finish(piece(0.78, 1, cuts(cut, 4)), 'shine', only('tail')),
    // Close the tip with a round white puff and a few spiky tufts.
    finish(
      ball(end.x, end.y, end.z, [0.055, 0.055, 0.055], cuts(cut, 10)),
      'shine',
      only('tail'),
    ),
    ...[0, 1, 2, 3, 4].map((k) => {
      const a = (k / 5) * Math.PI * 2;
      const dir = new THREE.Vector3(
        Math.cos(a) * 0.8,
        1,
        Math.sin(a) * 0.8,
      ).normalize();
      return finish(
        new THREE.ConeGeometry(0.022, 0.07, 5)
          .translate(0, 0.07, 0)
          .applyQuaternion(
            new THREE.Quaternion().setFromUnitVectors(
              new THREE.Vector3(0, 1, 0),
              dir,
            ),
          )
          .translate(end.x, end.y - 0.015, end.z),
        'shine',
        only('tail'),
      );
    }),
  ];
}

function limbs(cut: Cut, side: -1 | 1): THREE.BufferGeometry[] {
  const name = side < 0 ? 'left' : 'right';
  const { shoulder, hip, arm, leg, sole } = BOXCAT_RIG;
  const sx = side * shoulder.x,
    wrist = shoulder.y - arm;
  // A flat-ish arm, thick at the shoulder, held out as drawn.
  const upper = new THREE.CylinderGeometry(
    0.036,
    0.05,
    arm,
    cuts(cut, 14),
    3,
    true,
  )
    .scale(1, 1, 0.8)
    .translate(sx, shoulder.y - arm / 2, 0);
  const shoulderCap = ball(
    sx,
    shoulder.y,
    0,
    [0.05, 0.045, 0.04],
    cuts(cut, 10),
  );
  const paw = ball(sx, wrist, 0, [0.04, 0.03, 0.033], cuts(cut, 10));
  const armSkin: Skin = (p) => [
    `arm-${name}`,
    `hand-${name}`,
    THREE.MathUtils.smoothstep(shoulder.y - p.y, arm * 0.55, arm * 0.9),
  ];
  // Long legs that widen towards the foot.
  const hx = side * hip.x,
    ankle = hip.y - leg;
  const legField = blend(
    0.03,
    limb([hx, hip.y, 0], [hx + side * 0.03, ankle, 0], 0.05, 0.065),
    ellipsoid([hx + side * 0.03, ankle - 0.03, 0.02], [0.07, 0.05, 0.08]),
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
    finish(upper, 'body', armSkin),
    finish(shoulderCap, 'body', only(`arm-${name}`)),
    finish(paw, 'body', only(`hand-${name}`)),
    finish(
      meshField(
        flatLeg,
        box(hx - 0.15, sole - 0.06, -0.14, hx + 0.15, hip.y + 0.12, 0.2),
        cut.leg,
      ),
      'leg',
      legSkin,
    ),
  ];
}

export function buildBoxcat(cut: Cut): THREE.BufferGeometry {
  const geometry = mergeGeometries([
    ...body(cut),
    ...head(cut),
    ...face(cut),
    ...tail(cut),
    ...limbs(cut, -1),
    ...limbs(cut, 1),
  ]);
  geometry.name = 'boxcat';
  return geometry;
}
/** Its rough inner body, which casts the shadow. */
export function buildBoxcatShadow(): THREE.BufferGeometry {
  const { shoulder, hip, arm, leg } = BOXCAT_RIG;
  const dark = (geometry: THREE.BufferGeometry, bone: BoneName) =>
    finish(geometry, 'ink', only(bone));
  const parts = [
    dark(ball(0, -0.1, 0, [0.14, 0.2, 0.12], 8), 'body'),
    dark(
      new THREE.BoxGeometry(0.52, 0.35, 0.38).translate(0, 0.345, 0),
      'head',
    ),
    dark(ball(0.16, 0.6, -0.02, [0.06, 0.08, 0.02], 6), 'head'),
    dark(ball(-0.16, 0.6, -0.02, [0.06, 0.08, 0.02], 6), 'head'),
    dark(ball(0.02, -0.18, -0.27, [0.05, 0.12, 0.05], 6), 'tail'),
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
      dark(ball(sx, wrist, 0, [0.04, 0.04, 0.04], 6), `hand-${name}`),
      dark(
        ball(hx, (hip.y + knee) / 2, 0, [0.05, leg / 4, 0.05], 6),
        `leg-${name}`,
      ),
      dark(
        ball(hx, (knee + ankle) / 2, 0, [0.06, leg / 4, 0.06], 6),
        `knee-${name}`,
      ),
      dark(ball(hx, ankle - 0.04, 0.02, [0.07, 0.04, 0.08], 6), `foot-${name}`),
    );
  }
  return mergeGeometries(parts);
}
