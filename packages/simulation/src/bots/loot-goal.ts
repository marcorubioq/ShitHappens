import { FACTORY_STATIONS } from '@sh/shared';
import type {
  FactoryStation,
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
  stations: readonly FactoryStation[] = FACTORY_STATIONS,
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
    const p = own.body.position;
    const distance = ({ position }: FactoryStation) =>
      Math.hypot(position.x - p.x, position.z - p.z);
    // Where stations take turns, only the open one is worth the trip.
    const open = loot.delivery
      ? stations.filter((s) => s.id === loot.delivery!.active)
      : stations;
    const station = [...open].sort((a, b) => distance(a) - distance(b))[0]!;
    return {
      kind: 'CarryLoot',
      position: {
        ...station.position,
        y: station.position.y + own.config.radius + own.config.halfSegment,
      },
      targetId: item.id,
    };
  }
  if (item.lastCarrierId === id && item.protectionRemaining > 0) return null;
  return {
    kind: 'SeekLoot',
    position: { ...item.position, y: item.position.y + 0.45 },
    targetId: item.id,
  };
}
