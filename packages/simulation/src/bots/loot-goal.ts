import {
  FACTORY_LOOT_MARKERS,
  factoryHeight,
  factoryWalkable,
} from '@sh/shared';
import type {
  CharacterSnapshot,
  LootSnapshot,
  ParticipantSnapshot,
  Vector3,
} from '@sh/shared';

export const LOOT_BOT_TUNING = Object.freeze({
  defensiveRange: 2.4,
  evasionRange: 3.5,
  safeCarryRadius: 2.5,
  stuckSeconds: 0.9,
  minimumProgress: 0.3,
  avoidSeconds: 3,
});
export interface LootGoal {
  kind: 'SeekLoot' | 'ChaseCarrier' | 'CarryLoot';
  position: Vector3;
  targetId: string;
}
/** Perceived present state only: no predictions of future spawns or hidden advantages. */
export function lootGoal(
  id: string,
  own: CharacterSnapshot,
  others: readonly ParticipantSnapshot[],
  loot?: LootSnapshot,
): LootGoal | null {
  const item = loot?.items[0];
  if (!item || item.state === 'recovery_pending') return null;
  if (item.carrierId && item.carrierId !== id) {
    const carrier = others.find(
      (p) => p.id === item.carrierId && !p.respawning,
    );
    return carrier
      ? {
          kind: 'ChaseCarrier',
          position: carrier.character.body.position,
          targetId: carrier.id,
        }
      : null;
  }
  if (item.carrierId === id) {
    // L2 has no deliveries. Seek space on the central patio rather than camping the toilet.
    const p = own.body.position;
    const threats = others.filter((a) => a.id !== id && !a.respawning);
    const candidates = FACTORY_LOOT_MARKERS.map((n) => ({
      ...n,
      y: n.y + 0.7,
    }));
    candidates.sort((a, b) => {
      const score = (v: Vector3) =>
        Math.min(
          8,
          ...threats.map((t) =>
            Math.hypot(
              t.character.body.position.x - v.x,
              t.character.body.position.z - v.z,
            ),
          ),
        ) -
        0.12 * Math.hypot(v.x - p.x, v.z - p.z);
      return score(b) - score(a);
    });
    let position = candidates[0]!;
    const nearest = threats.sort(
      (a, b) =>
        Math.hypot(
          a.character.body.position.x - p.x,
          a.character.body.position.z - p.z,
        ) -
        Math.hypot(
          b.character.body.position.x - p.x,
          b.character.body.position.z - p.z,
        ),
    )[0];
    if (
      nearest &&
      Math.hypot(
        nearest.character.body.position.x - p.x,
        nearest.character.body.position.z - p.z,
      ) < LOOT_BOT_TUNING.evasionRange
    ) {
      const dx = p.x - nearest.character.body.position.x,
        dz = p.z - nearest.character.body.position.z,
        length = Math.hypot(dx, dz) || 1;
      const x = p.x + (dx / length) * LOOT_BOT_TUNING.safeCarryRadius,
        z = p.z + (dz / length) * LOOT_BOT_TUNING.safeCarryRadius;
      const y = factoryHeight(x, z, p.y + 0.4);
      if (y !== null && factoryWalkable(x, z, y, 0.8))
        position = { x, y: y + 0.7, z };
    }
    return { kind: 'CarryLoot', position, targetId: item.id };
  }
  if (item.lastCarrierId === id && item.protectionRemaining > 0) return null;
  return {
    kind: 'SeekLoot',
    position: { ...item.position, y: item.position.y + 0.45 },
    targetId: item.id,
  };
}
