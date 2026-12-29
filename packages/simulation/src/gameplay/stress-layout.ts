import { ARENA_SPAWNS, arenaBaseSafe, arenaHazardAt } from '@sh/shared';
import type { CharacterConfig, Vector3 } from '@sh/shared';

/** Bits 0/1 are actor/ground; bits 2..14 isolate the 13 articulated actors. */
export function participantGroups(index: number, count: number): number {
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 13 ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= count
  )
    throw new RangeError('Invalid participant collision group');
  const bit = 1 << (index + 2);
  const actors = ((1 << (count + 2)) - 1) & ~3;
  return (((1 | bit) << 16) | (2 | (actors & ~bit))) >>> 0;
}

/** Extra test pads on the existing floor; original arena and hazards are unchanged. */
export function stressSpawnPoints(
  config: Readonly<CharacterConfig>,
  arena: boolean,
): Vector3[] {
  const pads: Vector3[] = arena
    ? ARENA_SPAWNS.filter((p) => !arenaHazardAt(p.x, p.z, 1)).map((p) => ({
        ...p,
      }))
    : [];
  const d = config.groundHalfExtent;
  for (const z of [-0.75, -0.4, 0, 0.4, 0.75])
    for (const x of [-0.75, -0.4, 0, 0.4, 0.75]) {
      const p = { x: x * d, y: arena ? 1.4 : config.spawnHeight, z: z * d };
      if (
        arena &&
        (!arenaBaseSafe(p.x, p.z, 1.5) || arenaHazardAt(p.x, p.z, 1))
      )
        continue;
      if (pads.every((other) => Math.hypot(p.x - other.x, p.z - other.z) >= 3))
        pads.push(p);
    }
  if (pads.length < 13)
    throw new RangeError('Not enough safe stress-test pads');
  return pads;
}
