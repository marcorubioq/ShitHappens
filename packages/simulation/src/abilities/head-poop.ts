import type { CharacterSnapshot, CombatConfig, Vector3 } from '@sh/shared';
import { rotate } from '../characters/math';
import type { CombatGeometry } from './combat-geometry';

export interface HeadTarget {
  id: string;
  character: CharacterSnapshot;
  available: boolean;
}
export function headPosition(body: CharacterSnapshot): Vector3 {
  const offset = rotate(body.body.rotation, {
    x: 0,
    y: body.config.halfSegment + body.config.radius - 0.05,
    z: 0,
  });
  return {
    x: body.body.position.x + offset.x,
    y: body.body.position.y + offset.y,
    z: body.body.position.z + offset.z,
  };
}
/** Geometric contact preview; callers still enforce state, cooldown and static occlusion. */
export function headPoopContact(
  attacker: CharacterSnapshot,
  target: CharacterSnapshot,
  config: Readonly<CombatConfig>,
): Vector3 | null {
  if (['downed', 'recovering', 'fallen'].includes(target.state)) return null;
  const head = headPosition(target);
  const gap = attacker.body.position.y - 0.18 - head.y;
  const distance = Math.hypot(
    attacker.body.position.x - head.x,
    attacker.body.position.z - head.z,
  );
  return gap >= -0.12 &&
    gap <= config.headPoopReach &&
    distance <= config.headPoopRadius
    ? head
    : null;
}
/** A short vertical strike: no homing, no damage through floors, one victim at most. */
export function findHeadPoopTarget(
  attacker: CharacterSnapshot,
  targets: readonly HeadTarget[],
  config: Readonly<CombatConfig>,
  geometry: CombatGeometry,
): { id: string; head: Vector3 } | null {
  const origin = {
    ...attacker.body.position,
    y: attacker.body.position.y - 0.18,
  };
  let result: { id: string; head: Vector3 } | null = null;
  let nearest = Infinity;
  for (const target of targets) {
    if (!target.available) continue;
    const head = headPoopContact(attacker, target.character, config);
    if (!head) continue;
    const gap = origin.y - head.y;
    const distance = Math.hypot(origin.x - head.x, origin.z - head.z);
    if (!geometry.visible(origin, head)) continue;
    const score = Math.hypot(distance, Math.max(0, gap));
    if (score < nearest) {
      nearest = score;
      result = { id: target.id, head };
    }
  }
  return result;
}
