import type { CharacterSnapshot } from './character';
import type { CombatConfig, CombatSnapshot } from './combat';
import type { ParticipantSnapshot } from './training';
import type { Vector3 } from './index';

const UNREACHABLE = ['downed', 'recovering', 'fallen', 'hanging'];

/** Distance to an enemy in front, or null. Callers still check static walls. */
export function grabDistance(
  own: CharacterSnapshot,
  target: CharacterSnapshot,
  config: Readonly<CombatConfig>,
): number | null {
  if (UNREACHABLE.includes(target.state)) return null;
  const from = own.body.position,
    to = target.body.position;
  const dx = to.x - from.x,
    dz = to.z - from.z;
  const distance = Math.hypot(dx, dz);
  if (distance > config.grabRange || Math.abs(to.y - from.y) > 0.9) return null;
  const ahead = dx * Math.sin(own.facing) + dz * Math.cos(own.facing);
  return ahead >= distance * Math.cos(config.grabHalfAngle) ? distance : null;
}

/** HUD hint: true while pressing the button would probably catch somebody. */
export function grabInReach(
  id: string,
  participants: readonly ParticipantSnapshot[],
  combat: CombatSnapshot,
): boolean {
  const own = participants.find((p) => p.id === id);
  if (!own) return false;
  return participants.some((p) => {
    const state = combat.actors[p.id];
    return (
      p.id !== id &&
      !p.respawning &&
      !state?.grabbedBy &&
      !(state?.immunityRemaining ?? 0) &&
      grabDistance(own.character, p.character, combat.config) !== null
    );
  });
}

/** Both hands on the sides of the held body, for drawing only. */
export function grabHands(own: Vector3, held: Vector3): [Vector3, Vector3] {
  const dx = held.x - own.x,
    dz = held.z - own.z;
  const length = Math.hypot(dx, dz) || 1;
  const x = dx / length,
    z = dz / length;
  const hand = (side: number) => ({
    x: held.x - x * 0.16 - z * side * 0.27,
    y: held.y + 0.12,
    z: held.z - z * 0.16 + x * side * 0.27,
  });
  // Same order as the arms: the left one is on the negative local X.
  return [hand(1), hand(-1)];
}
