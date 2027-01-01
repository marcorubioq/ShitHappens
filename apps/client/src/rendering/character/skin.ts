import * as THREE from 'three';
import { PARTICIPANT_COLORS } from '@sh/shared';
import type { Look } from '@sh/shared';

const SIZE = 256;
const HALF = SIZE / 2;
/** Flat colours, one 32-pixel square each along the bottom-left quarter. */
export const SWATCHES = [
  'body',
  'arm',
  'leg',
  'claw',
  'ink',
  'tongue',
  'cheek',
  'maw',
  'shine',
] as const;
export type Swatch = (typeof SWATCHES)[number];
/** The drawing's order, from the character's right to its left. */
const RAINBOW = [
  '#ff1e00',
  '#ff8a00',
  '#ffcf0a',
  '#4dff00',
  '#1fcfff',
  '#8b1fe8',
];
const INK = '#0b0710';

/** Texture coordinates of the middle of a flat colour. */
export function swatchUv(swatch: Swatch): [number, number] {
  const index = SWATCHES.indexOf(swatch);
  return [
    ((index % 4) * 32 + 16) / SIZE,
    (Math.floor(index / 4) * 32 + 16) / SIZE,
  ];
}
/** Maps -1..1 onto a picture, keeping clear of its neighbours. */
export function pictureUv(
  picture: 'eye' | 'belly' | 'hair',
  x: number,
  y: number,
): [number, number] {
  const u = picture === 'belly' ? 0 : HALF,
    v = picture === 'eye' ? 0 : HALF;
  const inset = (value: number) =>
    HALF / 2 + THREE.MathUtils.clamp(value, -1, 1) * (HALF / 2 - 4);
  return [(u + inset(x)) / SIZE, (v + inset(y)) / SIZE];
}

const segment = (
  x: number,
  y: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
) => {
  const dx = bx - ax,
    dy = by - ay;
  const t = THREE.MathUtils.clamp(
    ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy),
    0,
    1,
  );
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
};
const stripe = (t: number) =>
  RAINBOW[THREE.MathUtils.clamp(Math.floor(t * 6), 0, 5)]!;

function eye(x: number, y: number): string {
  // A button sewn on with a crooked cross.
  const holes = [
    [-0.3, 0.3],
    [0.3, 0.3],
    [-0.3, -0.3],
    [0.3, -0.3],
  ];
  if (holes.some(([hx, hy]) => Math.hypot(x - hx!, y - hy!) < 0.13)) return INK;
  if (
    segment(x, y, -0.3, 0.3, 0.3, -0.3) < 0.055 ||
    segment(x, y, 0.3, 0.3, -0.3, -0.3) < 0.055
  )
    return INK;
  return stripe(0.5 + (x * 0.45 - y * 0.9) * 0.52);
}
function cloud(x: number, y: number, cx: number): number {
  return Math.min(
    Math.hypot(x - cx + 0.13, y + 0.2) - 0.075,
    Math.hypot(x - cx, y + 0.17) - 0.1,
    Math.hypot(x - cx - 0.13, y + 0.2) - 0.075,
  );
}
function belly(px: number, py: number, light: string): string {
  const x = px / 1.4,
    y = py / 1.4;
  const clouds = Math.min(cloud(x, y, -0.33), cloud(x, y, 0.33));
  if (clouds < -0.025) return '#f4f1f7';
  if (clouds < 0.015) return INK;
  const radius = Math.hypot(x, y + 0.2);
  if (y > -0.2 && radius < 0.46) return stripe((0.46 - radius) / 0.46);
  return light;
}

function palette(color: string): Record<Swatch, string> {
  const base = new THREE.Color(color);
  const hex = (value: THREE.Color) => `#${value.getHexString()}`;
  return {
    body: color,
    arm: hex(base.clone().lerp(new THREE.Color('#ffffff'), 0.25)),
    leg: hex(base.clone().multiplyScalar(0.13)),
    claw: '#ffeb9c',
    ink: INK,
    tongue: '#ff2a12',
    cheek: hex(base.clone().lerp(new THREE.Color('#ff6f9c'), 0.35)),
    maw: '#3a0620',
    shine: '#ffffff',
  };
}
/** The snowman keeps the drawing's colours; only the scarf tells players apart. */
function snowPalette(): Record<Swatch, string> {
  return {
    body: '#eef3f8',
    arm: '#2b1a12',
    leg: '#dfe8f1',
    claw: '#e8773a',
    ink: INK,
    tongue: '#ff2a12',
    cheek: '#f7c3cf',
    maw: '#2a3040',
    shine: '#ffffff',
  };
}
/** The dog keeps the drawing's colours; only the backpack tells players apart. */
function dogPalette(): Record<Swatch, string> {
  return {
    body: '#f9ddb3',
    arm: '#f9ddb3',
    leg: '#f9ddb3',
    // The brown spots on the head, belly and flank.
    claw: '#7b5a3a',
    ink: INK,
    tongue: '#ff6f7d',
    cheek: '#f7c0a8',
    maw: '#3a1810',
    shine: '#ffffff',
  };
}
/** The unicorn cat keeps the drawing's colours; only the heart changes. */
function unicornPalette(): Record<Swatch, string> {
  return {
    body: '#ff5ccf',
    arm: '#ffb6e8',
    leg: '#8a0f5c',
    // The red backs of the ears.
    claw: '#ff2410',
    ink: INK,
    tongue: '#ff2a12',
    cheek: '#ff8fd6',
    maw: '#5a0b33',
    shine: '#ffffff',
  };
}
/** Terry keeps the drawing's colours; only the halo tells players apart. */
function terryPalette(): Record<Swatch, string> {
  return {
    body: '#fad291',
    // The brown nose.
    arm: '#8d5a45',
    leg: '#fad291',
    // Pink pads and the inside of the ears.
    claw: '#f6b2a6',
    ink: INK,
    tongue: '#ff6f7d',
    // The cream muzzle and belly.
    cheek: '#fff0d6',
    maw: '#4a2014',
    shine: '#ffffff',
  };
}
/** The girl in black keeps the video's colours; only the string tips change. */
function hoodiePalette(): Record<Swatch, string> {
  return {
    // The black hoodie.
    body: '#1d1a24',
    arm: '#e0a57f',
    // Dark trousers.
    leg: '#3a3744',
    // Lilac edges and trainers.
    claw: '#c8a2f2',
    ink: INK,
    // The dark hair.
    tongue: '#2a1a12',
    cheek: '#f58fa0',
    maw: '#5a1a22',
    shine: '#f2eef8',
  };
}
/** The first player's string tips are pink. */
const tipColor = (color: string) =>
  color === FIRST_PLAYER ? '#ff5cb8' : color;
/** Black cotton printed with little pink hearts and lilac stars. */
function hoodiePrint(x: number, y: number): string {
  const gx = (x + 1) * 3,
    gy = (y + 1) * 2;
  const cx = Math.floor(gx),
    cy = Math.floor(gy);
  const u = (gx - cx - 0.5) * 2.4,
    v = (gy - cy - 0.5) * 2.4;
  if ((cx + cy) % 2 === 0) {
    // A heart.
    const a = u * u + (v + 0.15) ** 2 - 0.35;
    if (a * a * a - u * u * (v + 0.15) ** 3 < 0) return '#ff7ab8';
  } else {
    // A five-pointed star.
    const r = Math.hypot(u, v),
      t = Math.atan2(u, v);
    const edge = 0.32 + 0.16 * Math.cos(5 * t);
    if (r < edge) return '#c8a2f2';
  }
  return '#1d1a24';
}

/** Mia keeps the photo's colours; only the bow in her hair changes. */
function miaPalette(): Record<Swatch, string> {
  return {
    // The white T-shirt.
    body: '#f6f4f0',
    arm: '#e3a983',
    // The blue jeans.
    leg: '#5d7fb3',
    // Pink shoes.
    claw: '#ff7fb6',
    ink: INK,
    // The long dark hair.
    tongue: '#2e1d14',
    cheek: '#f58fa0',
    maw: '#5a1a22',
    shine: '#ffffff',
  };
}
/** The first player wears a pink bow. */
const bowColor = (color: string) =>
  color === FIRST_PLAYER ? '#ff5cb8' : color;
/** White cotton printed with little pink cherries, six across, three down. */
function cherryPrint(x: number, y: number): string {
  const gx = (x + 1) * 3,
    gy = (y + 1) * 1.5;
  const u = gx - Math.floor(gx) - 0.5,
    v = gy - Math.floor(gy) - 0.5;
  // Two round cherries hanging from a forked stem.
  const fruit = Math.min(
    Math.hypot(u + 0.13, v + 0.12),
    Math.hypot(u - 0.13, v + 0.12),
  );
  if (fruit < 0.11) return '#ff6f9a';
  if (fruit < 0.14) return '#d43c6a';
  const stem = Math.min(
    Math.abs(u + 0.13 * (1 - (v + 0.12) / 0.34)) +
      (v < -0.08 || v > 0.22 ? 1 : 0),
    Math.abs(u - 0.13 * (1 - (v + 0.12) / 0.34)) +
      (v < -0.08 || v > 0.22 ? 1 : 0),
  );
  if (stem < 0.025) return '#d43c6a';
  return '#f6f4f0';
}

/** The rider keeps the photo's colours; only the helmet changes. */
function riderPalette(): Record<Swatch, string> {
  return {
    // The white T-shirt.
    body: '#f4f3ee',
    // Skin.
    arm: '#e8b48e',
    leg: '#e8b48e',
    // Pink knee pads and trainers.
    claw: '#ff5cb0',
    ink: INK,
    // The long dark hair.
    tongue: '#3a2418',
    cheek: '#f58fa0',
    maw: '#5a1a22',
    shine: '#ffffff',
  };
}
/** The first player wears the photo's pink helmet. */
const helmetColor = (color: string) =>
  color === FIRST_PLAYER ? '#ff5cb8' : color;
/** The knee pads' purple fabric, printed with pink and white dots. */
function kneeFabric(x: number, y: number): string {
  const gx = (x + 1) * 4,
    gy = (y + 1) * 4;
  const dx = gx - Math.round(gx),
    dy = gy - Math.round(gy);
  const dot = Math.hypot(dx, dy) < 0.22;
  return dot
    ? (Math.round(gx) + Math.round(gy)) % 2
      ? '#ffffff'
      : '#ff7ad1'
    : '#7b3fcf';
}

/** The box cat keeps the drawing's colours; only the collar changes. */
function boxcatPalette(): Record<Swatch, string> {
  return {
    body: '#b29774',
    arm: '#b29774',
    leg: '#b29774',
    claw: '#ffffff',
    ink: INK,
    tongue: '#ff6f7d',
    cheek: '#f0a79b',
    maw: '#3a1810',
    shine: '#ffffff',
  };
}
/** The first player wears a red collar. */
const collarColor = (color: string) =>
  color === FIRST_PLAYER ? '#e0263a' : color;
/** The first player wears the drawing's golden halo. */
const haloColor = (color: string) =>
  color === FIRST_PLAYER ? '#ffd81a' : color;
/** A round spot hatched with black lines, outlined by the model. */
function hatched(x: number, y: number): string {
  return Math.abs((((x + y) * 3.2 + 10) % 1) - 0.5) < 0.12 ? INK : '#e9b46a';
}

/** The first player wears the drawing's pink heart. */
const heartColor = (color: string) =>
  color === FIRST_PLAYER ? '#ff2fae' : color;
/** A soft heart on the hot pink chest. */
function heart(x: number, y: number, color: string): string {
  // The classic heart curve, drawn with a black outline like the features.
  const inside = (scale: number) => {
    const px = x * scale,
      py = y * scale + 0.15;
    const a = px * px + py * py - 1;
    return a * a * a - px * px * py * py * py < 0;
  };
  if (inside(1.42)) return color;
  if (inside(1.25)) return INK;
  return '#ff5ccf';
}
/** Rainbow bands split by thin black lines, for the horn and the ears. */
function inkedRainbow(y: number): string {
  const t = 0.5 + y / 2;
  const band = t * 6;
  const edge = Math.abs(band - Math.round(band));
  return edge < 0.09 && band > 0.5 && band < 5.5 ? INK : stripe(t);
}

/** The first player wears the drawing's green backpack. */
const packColor = (color: string) =>
  color === FIRST_PLAYER ? '#2fe02f' : color;
/** The back of the backpack: a white bone with an ink outline. */
function bone(x: number, y: number, color: string): string {
  const shape = Math.min(
    segment(x, y, -0.42, 0, 0.42, 0) - 0.07,
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sy) => Math.hypot(x - sx * 0.47, y - sy * 0.09) - 0.1),
    ),
  );
  if (shape < -0.035) return '#ffffff';
  if (shape < 0.01) return INK;
  return color;
}

/** Black knitting lines across the scarf, six per picture. */
const scarf = (x: number, color: string) =>
  Math.abs((((x + 1) * 3) % 1) - 0.5) < 0.11 ? INK : color;
/** Rings around the carrot, closer together towards the tip. */
const carrot = (y: number, color: string) =>
  [-0.62, -0.2, 0.16, 0.46, 0.7].some((ring) => Math.abs(y - ring) < 0.045)
    ? INK
    : color;

const FIRST_PLAYER = PARTICIPANT_COLORS[0];
/** The first player wears the drawing's red scarf. */
const scarfColor = (color: string) =>
  color === FIRST_PLAYER ? '#e0263a' : color;

type Paint = (px: number, py: number) => string;
const parsed = new Map<string, readonly [number, number, number]>();
function rgb(hex: string) {
  let value = parsed.get(hex);
  if (!value) {
    const n = parseInt(hex.slice(1), 16);
    value = [n >> 16, (n >> 8) & 255, n & 255];
    parsed.set(hex, value);
  }
  return value;
}
/** Paints one quarter, averaging four samples per pixel for soft edges. */
function paint(data: Uint8Array, u: number, v: number, sample: Paint) {
  const centred = (value: number) => (value - HALF / 2) / (HALF / 2 - 4);
  for (let y = 0; y < HALF; y++)
    for (let x = 0; x < HALF; x++) {
      const at = ((y + v) * SIZE + x + u) * 4;
      let r = 0,
        g = 0,
        b = 0;
      for (let i = 0; i < 4; i++) {
        const value = rgb(
          sample(
            centred(x + 0.25 + (i & 1) / 2),
            centred(y + 0.25 + (i >> 1) / 2),
          ),
        );
        r += value[0];
        g += value[1];
        b += value[2];
      }
      data[at] = r / 4;
      data[at + 1] = g / 4;
      data[at + 2] = b / 4;
      data[at + 3] = 255;
    }
}
/** The pictures that no player colour changes, painted once per character. */
const common: Partial<Record<Look, Uint8Array>> = {};
function commonPictures(look: Look): Uint8Array {
  const data = new Uint8Array(SIZE * SIZE * 4);
  if (look === 'snowman')
    paint(data, HALF, HALF, (_, y) => carrot(y, snowPalette().claw));
  else if (look === 'dog') {
    /* The dog draws no eye, hair or carrot pictures. */
  } else if (look === 'terry') paint(data, HALF, 0, hatched);
  else if (look === 'mia') paint(data, HALF, 0, cherryPrint);
  else if (look === 'hoodie') paint(data, HALF, 0, hoodiePrint);
  else if (look === 'rider') {
    paint(data, HALF, 0, kneeFabric);
    paint(data, HALF, HALF, () => '#c6ff2e');
  } else if (look === 'boxcat') {
    /* The box cat draws no eye, hair or carrot pictures. */
  } else if (look === 'unicorn')
    // Rainbow bands for the horn and the inside of the ears.
    paint(data, HALF, HALF, (_, y) => inkedRainbow(y));
  else {
    paint(data, HALF, 0, eye);
    paint(data, HALF, HALF, (x) => stripe(0.5 + x / 2));
  }
  return data;
}

/** One small picture per character and player colour. */
export function createSkinTexture(
  color: string,
  look: Look = 'cat',
): THREE.DataTexture {
  const data = (common[look] ??= commonPictures(look)).slice();
  const colors =
    look === 'snowman'
      ? snowPalette()
      : look === 'dog'
        ? dogPalette()
        : look === 'unicorn'
          ? unicornPalette()
          : look === 'terry'
            ? terryPalette()
            : look === 'boxcat'
              ? boxcatPalette()
              : look === 'rider'
                ? riderPalette()
                : look === 'mia'
                  ? miaPalette()
                  : look === 'hoodie'
                    ? hoodiePalette()
                    : palette(color);
  for (let y = 0; y < HALF; y++)
    for (let x = 0; x < HALF; x++) {
      const index = Math.floor(x / 32) + 4 * Math.floor(y / 32);
      data.set(rgb(colors[SWATCHES[index] ?? 'body']), (y * SIZE + x) * 4);
      data[(y * SIZE + x) * 4 + 3] = 255;
    }
  if (look === 'snowman') {
    const wool = scarfColor(color);
    paint(data, 0, HALF, (x) => scarf(x, wool));
  } else if (look === 'unicorn') {
    const love = heartColor(color);
    paint(data, 0, HALF, (x, y) => heart(x, y, love));
  } else if (look === 'hoodie') {
    const tip = tipColor(color);
    paint(data, 0, HALF, () => tip);
  } else if (look === 'mia') {
    const bow = bowColor(color);
    paint(data, 0, HALF, () => bow);
  } else if (look === 'rider') {
    const helmet = helmetColor(color);
    paint(data, 0, HALF, () => helmet);
  } else if (look === 'boxcat') {
    const collar = collarColor(color);
    paint(data, 0, HALF, () => collar);
  } else if (look === 'terry') {
    const halo = haloColor(color);
    paint(data, 0, HALF, () => halo);
  } else if (look === 'dog') {
    const pack = packColor(color);
    paint(data, 0, HALF, (x, y) => bone(x, y, pack));
  } else {
    const light = `#${new THREE.Color(color)
      .lerp(new THREE.Color('#ffffff'), 0.4)
      .getHexString()}`;
    paint(data, 0, HALF, (x, y) => belly(x, y, light));
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
