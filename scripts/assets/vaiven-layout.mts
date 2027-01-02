/** Writes El vaivén's shapes as JSON for vaiven-model.py (Blender). */
import { writeFileSync } from 'node:fs';
import { VAIVEN_LAYOUT as layout } from '@sh/shared';

const output = process.argv[2];
if (!output) throw new Error('Usage: vaiven-layout.mts <layout.json>');
const { surfaces, solids, rotor, lifts, trampolines, cannons } = layout;
writeFileSync(
  output,
  JSON.stringify({ surfaces, solids, rotor, lifts, trampolines, cannons }),
);
