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

/** One small picture per character and player colour. */
export function createSkinTexture(
  color: string,
  look: Look = 'cat',
): THREE.DataTexture {
  const snow = look === 'snowman';
  const colors = snow ? snowPalette() : palette(color);
  const light = `#${new THREE.Color(color)
    .lerp(new THREE.Color('#ffffff'), 0.4)
    .getHexString()}`;
  const parsed = new Map<string, readonly [number, number, number]>();
  const rgb = (hex: string) => {
    let value = parsed.get(hex);
    if (!value) {
      const n = parseInt(hex.slice(1), 16);
      value = [n >> 16, (n >> 8) & 255, n & 255];
      parsed.set(hex, value);
    }
    return value;
  };
  const sample = (px: number, py: number): string => {
    if (px < HALF && py < HALF)
      return colors[
        SWATCHES[Math.floor(px / 32) + 4 * Math.floor(py / 32)] ?? 'body'
      ];
    const x = ((px % HALF) - HALF / 2) / (HALF / 2 - 4),
      y = ((py % HALF) - HALF / 2) / (HALF / 2 - 4);
    if (snow)
      return px < HALF ? scarf(x, scarfColor(color)) : carrot(y, colors.claw);
    if (py < HALF) return eye(x, y);
    return px < HALF ? belly(x, y, light) : stripe(0.5 + x / 2);
  };
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const at = (y * SIZE + x) * 4;
      for (const [dx, dy] of [
        [0.25, 0.25],
        [0.75, 0.25],
        [0.25, 0.75],
        [0.75, 0.75],
      ]) {
        const value = rgb(sample(x + dx!, y + dy!));
        for (let c = 0; c < 3; c++) data[at + c]! += value[c]! / 4;
      }
      data[at + 3] = 255;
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
