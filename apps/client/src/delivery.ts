import { lootLayout } from '@sh/shared';
import type { TrainingSnapshot } from '@sh/shared';

/** One letter and colour per end, the same in the world and on screen. */
export const ENDS: Readonly<Record<string, { letter: string; color: string }>> =
  {
    west: { letter: 'A', color: '#4be37a' },
    east: { letter: 'B', color: '#ff9838' },
  };
/** Where the loot goes now, and whether that is about to change. */
export function deliveryInfo(s: TrainingSnapshot) {
  const delivery = s.loot?.delivery;
  const { alternate, stations } = lootLayout(s.options.lootMap);
  if (!delivery || !alternate) return null;
  const next = stations.find((t) => t.id !== delivery.active)!.id;
  return {
    active: delivery.active,
    next,
    remaining: delivery.remaining,
    share: Math.max(0, Math.min(1, delivery.remaining / alternate.seconds)),
    warning: delivery.remaining <= alternate.warning,
  };
}
