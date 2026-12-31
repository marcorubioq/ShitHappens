import type { BodySnapshot, CharacterConfig, Vector3 } from '@sh/shared';
import { clampVector } from '../characters/math';

/** A wall, a fart or a fall that separates them this far ends the grab. */
export const HOLD_BREAK_DISTANCE = 2.2;
/** Clear of both capsules, so the held body does not shove its holder. */
const HOLD_DISTANCE = 0.9;
const HOLD_LIFT = 0.3;
/** Torso plus the four limbs that hang from it. */
const LIMB_MASS = 4;

/** Bounded force that carries the enemy in front, without writing its velocity. */
export function holdForce(
  holder: BodySnapshot,
  held: BodySnapshot,
  direction: Vector3,
  config: Readonly<CharacterConfig>,
): Vector3 {
  const mass = config.mass + LIMB_MASS;
  const wanted = clampVector(
    {
      x: holder.position.x + direction.x * HOLD_DISTANCE - held.position.x,
      y: holder.position.y + HOLD_LIFT - held.position.y,
      z: holder.position.z + direction.z * HOLD_DISTANCE - held.position.z,
    },
    0.8,
  );
  const force = clampVector(
    {
      x: (wanted.x * 10 + holder.velocity.x - held.velocity.x) * mass * 15,
      y: (wanted.y * 10 + holder.velocity.y - held.velocity.y) * mass * 15,
      z: (wanted.z * 10 + holder.velocity.z - held.velocity.z) * mass * 15,
    },
    mass * 80,
  );
  force.y -= mass * config.gravity;
  return force;
}
