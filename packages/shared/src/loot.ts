import type { CharacterSnapshot, Quaternion, Vector3 } from './index';

export const NORMAL_LOOT_POINTS = 5;

/** Configuration for the pooled normal collectible. */
export interface LootConfig {
  pickupRange: number;
  autoPickup: boolean;
  radius: number;
  mass: number;
  restitution: number;
  friction: number;
  carryHeight: number;
  carryForward: number;
  dropLift: number;
  dropForward: number;
  velocityTransfer: number;
  formerOwnerProtection: number;
  recoverySeconds: number;
  inaccessibleSeconds: number;
  maxSpeed: number;
}
export const DEFAULT_LOOT: Readonly<LootConfig> = Object.freeze({
  pickupRange: 1.35,
  autoPickup: false,
  radius: 0.25,
  mass: 1.5,
  restitution: 0.3,
  friction: 0.7,
  carryHeight: 1.02,
  carryForward: 0.06,
  dropLift: 1.5,
  dropForward: 1.2,
  velocityTransfer: 0.7,
  formerOwnerProtection: 0.5,
  recoverySeconds: 2,
  inaccessibleSeconds: 3,
  maxSpeed: 10,
});
export const LOOT_FIELDS: Record<
  Exclude<keyof LootConfig, 'autoPickup'>,
  readonly [string, string, number, number, number]
> = {
  pickupRange: ['Alcance de recogida', 'm', 0.5, 2, 0.05],
  radius: ['Radio fisico', 'm', 0.15, 0.35, 0.01],
  mass: ['Masa libre', 'kg', 0.5, 4, 0.1],
  restitution: ['Rebote', '0-1', 0, 0.6, 0.05],
  friction: ['Friccion', '0-1', 0.1, 1, 0.05],
  carryHeight: ['Altura sobre torso', 'm', 0.9, 1.3, 0.01],
  carryForward: ['Anclaje frontal', 'm', 0, 0.2, 0.01],
  dropLift: ['Salida vertical al caer', 'm/s', 0, 3, 0.1],
  dropForward: ['Salida frontal al caer', 'm/s', 0, 3, 0.1],
  velocityTransfer: ['Velocidad heredada', '0-1', 0, 1, 0.05],
  formerOwnerProtection: ['Bloqueo antiguo portador', 's', 0.2, 1.5, 0.05],
  recoverySeconds: ['Aviso de recuperacion', 's', 0.5, 5, 0.1],
  inaccessibleSeconds: ['Confirmar inaccesible', 's', 1, 10, 0.5],
  maxSpeed: ['Velocidad maxima libre', 'm/s', 4, 15, 0.5],
};
export function validateLoot(config: LootConfig): void {
  if (typeof config.autoPickup !== 'boolean')
    throw new RangeError('Invalid loot autoPickup');
  for (const key of Object.keys(LOOT_FIELDS) as (keyof typeof LOOT_FIELDS)[]) {
    const [, , min, max] = LOOT_FIELDS[key];
    if (!Number.isFinite(config[key]) || config[key] < min || config[key] > max)
      throw new RangeError(`Invalid loot config: ${key}`);
  }
}
export type LootState =
  'available' | 'carried' | 'dropped' | 'recovery_pending';
export interface LootItemSnapshot {
  id: string;
  type: 'normal';
  state: LootState;
  roundId: number;
  revision: number;
  carrierId: string | null;
  lastCarrierId: string | null;
  position: Vector3;
  rotation: Quaternion;
  velocity: Vector3;
  protectionRemaining: number;
  recoveryRemaining: number;
}
export interface LootEvent {
  id: number;
  itemId: string;
  kind: 'picked-up' | 'dropped' | 'recovering' | 'respawned' | 'delivered';
  actorId: string | null;
  remaining: number;
}
/** The station that takes the loot now, and the seconds until it changes. */
export interface DeliverySnapshot {
  active: string;
  remaining: number;
}
export interface LootSnapshot {
  config: Readonly<LootConfig>;
  items: LootItemSnapshot[];
  events: LootEvent[];
  targets: Record<string, string | null>;
  /** Only on maps whose stations take turns. */
  delivery?: DeliverySnapshot;
}
/** Stable upright anchor: visual squash/lean and the collectible never change mass. */
export function lootCarryPosition(
  character: CharacterSnapshot,
  config: Readonly<LootConfig>,
): Vector3 {
  const q = character.body.rotation;
  const x = 2 * (q.x * q.z + q.y * q.w),
    z = 1 - 2 * (q.x * q.x + q.y * q.y);
  const length = Math.hypot(x, z) || 1;
  const p = character.body.position;
  return {
    x: p.x + (x / length) * config.carryForward,
    y: p.y + config.carryHeight,
    z: p.z + (z / length) * config.carryForward,
  };
}

export function lootCarryYaw(character: CharacterSnapshot): number {
  const q = character.body.rotation;
  return Math.atan2(
    2 * (q.x * q.z + q.y * q.w),
    1 - 2 * (q.x * q.x + q.y * q.y),
  );
}
