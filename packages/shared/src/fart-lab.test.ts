import { expect, it } from 'vitest';
import {
  FART_DEFAULTS,
  exportFartPreset,
  importFartPreset,
  validateFartConfig,
} from './fart-lab';
it('round trips complete presets and rejects malformed, unsupported or out-of-range input', () => {
  expect(importFartPreset(exportFartPreset({ ...FART_DEFAULTS }))).toEqual(
    FART_DEFAULTS,
  );
  for (const text of ['null', '{}', '{"version":2}', '{bad', 'a'.repeat(12001)])
    expect(() => importFartPreset(text)).toThrow();
  for (const value of [
    null,
    [],
    {},
    { ...FART_DEFAULTS, density: Infinity },
    { ...FART_DEFAULTS, startColor: 'green' },
    { ...FART_DEFAULTS, unknown: 1 },
    { ...FART_DEFAULTS, aerialDash: 1 },
  ])
    expect(() => validateFartConfig(value)).toThrow();
});
