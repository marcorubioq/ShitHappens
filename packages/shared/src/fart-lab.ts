/** Standalone lab controls; they do not change the arena combat configuration. */
export interface FartLabConfig {
  propulsion: number;
  knockbackRadius: number;
  knockback: number;
  aerialDash: boolean;
  duration: number;
  density: number;
  startSize: number;
  endSize: number;
  expansion: number;
  turbulence: number;
  opacity: number;
  startColor: string;
  endColor: string;
  cloudLife: number;
  shockwave: number;
  squash: number;
  stiffness: number;
  damping: number;
  cameraShake: number;
  speedLines: boolean;
  distortion: boolean;
}
export const FART_DEFAULTS: Readonly<FartLabConfig> = Object.freeze({
  propulsion: 460,
  knockbackRadius: 3.5,
  knockback: 420,
  aerialDash: true,
  duration: 0.42,
  density: 100,
  startSize: 0.22,
  endSize: 0.85,
  expansion: 5.5,
  turbulence: 1.6,
  opacity: 0.5,
  startColor: '#cfda65',
  endColor: '#716440',
  cloudLife: 1.8,
  shockwave: 1,
  squash: 0.8,
  stiffness: 110,
  damping: 12,
  cameraShake: 0.35,
  speedLines: true,
  distortion: false,
});
export const FART_RANGES = {
  propulsion: [0, 1100, 10],
  knockbackRadius: [0.5, 6, 0.1],
  knockback: [0, 800, 10],
  duration: [0.1, 1, 0.01],
  density: [10, 220, 5],
  startSize: [0.05, 0.6, 0.01],
  endSize: [0.3, 2.5, 0.05],
  expansion: [1, 12, 0.1],
  turbulence: [0, 4, 0.1],
  opacity: [0.1, 1, 0.01],
  cloudLife: [0.4, 5, 0.1],
  shockwave: [0, 2, 0.1],
  squash: [0, 1, 0.05],
  stiffness: [30, 240, 5],
  damping: [2, 30, 0.5],
  cameraShake: [0, 1, 0.05],
} as const;
export type FartNumberKey = keyof typeof FART_RANGES;
export function validateFartConfig(value: unknown): FartLabConfig {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new RangeError('Preset inválido');
  const candidate = value as Record<string, unknown>;
  if (Object.keys(candidate).some((key) => !Object.hasOwn(FART_DEFAULTS, key)))
    throw new RangeError('Campo de preset desconocido');
  for (const [key, [min, max]] of Object.entries(FART_RANGES)) {
    const n = candidate[key];
    if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max)
      throw new RangeError(`Valor inválido: ${key}`);
  }
  for (const key of ['aerialDash', 'speedLines', 'distortion'])
    if (typeof candidate[key] !== 'boolean')
      throw new RangeError(`Valor inválido: ${key}`);
  for (const key of ['startColor', 'endColor'])
    if (
      typeof candidate[key] !== 'string' ||
      !/^#[0-9a-f]{6}$/i.test(candidate[key])
    )
      throw new RangeError(`Color inválido: ${key}`);
  return { ...candidate } as unknown as FartLabConfig;
}
export function importFartPreset(text: string): FartLabConfig {
  if (text.length > 12000) throw new RangeError('Preset demasiado grande');
  const value = JSON.parse(text) as { version?: unknown; config?: unknown };
  if (!value || value.version !== 1)
    throw new RangeError('Versión de preset incompatible');
  return validateFartConfig(value.config);
}
export function exportFartPreset(config: FartLabConfig): string {
  return JSON.stringify(
    { version: 1, config: validateFartConfig(config) },
    null,
    2,
  );
}
