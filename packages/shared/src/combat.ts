import type { Vector3 } from './index';

/** Reject near-apex vertical jitter; shared by authority, bots and HUD. */
export const HEAD_POOP_MIN_FALL_SPEED = 0.1;

export type Ability = 'pee' | 'vomit' | 'trap' | 'dash';
export interface AbilityInput {
  peeHeld: boolean;
  vomitPressed: boolean;
  vomitHeld?: boolean;
  trapPressed: boolean;
  headPoopArmed?: boolean;
  dashPressed: boolean;
}
export const NO_ABILITIES: Readonly<AbilityInput> = Object.freeze({
  peeHeld: false,
  vomitPressed: false,
  trapPressed: false,
  dashPressed: false,
});
export interface CombatConfig {
  peeRange: number;
  peeAcceleration: number;
  peeMaxSeconds: number;
  peeCooldown: number;
  peeMobility: number;
  peeWidth: number;
  headPoopRadius: number;
  headPoopReach: number;
  headPoopImpulse: number;
  headPoopBounceHeight: number;
  headPoopStun: number;
  vomitChargeSeconds: number;
  vomitMobility: number;
  vomitRange: number;
  vomitHalfAngle: number;
  vomitWindup: number;
  vomitStun: number;
  vomitCooldown: number;
  vomitImpulse: number;
  stunImmunity: number;
  trapWindup: number;
  trapLife: number;
  trapCooldown: number;
  trapLimit: number;
  trapRadius: number;
  trapArmSeconds: number;
  trapOwnerGrace: number;
  trapImpulse: number;
  trapHoldSeconds: number;
  dashSpeed: number;
  dashCooldown: number;
  dashRadius: number;
  dashKnockback: number;
  grabRange: number;
  grabHalfAngle: number;
  grabSeconds: number;
  grabCooldown: number;
  grabMissSeconds: number;
  grabEscapePresses: number;
  grabMobility: number;
  grabThrow: number;
  grabLift: number;
}
export const DEFAULT_COMBAT: Readonly<CombatConfig> = Object.freeze({
  peeRange: 6,
  peeAcceleration: 42,
  peeMaxSeconds: 2,
  peeCooldown: 2,
  peeMobility: 0.45,
  peeWidth: 0.45,
  headPoopRadius: 0.75,
  headPoopReach: 0.6,
  headPoopImpulse: 160,
  headPoopBounceHeight: 1.2,
  headPoopStun: 0.65,
  vomitChargeSeconds: 1.2,
  vomitMobility: 0.35,
  vomitRange: 3,
  vomitHalfAngle: 0.75,
  vomitWindup: 0.25,
  vomitStun: 0.8,
  vomitCooldown: 4,
  vomitImpulse: 200,
  stunImmunity: 0.9,
  trapWindup: 0.4,
  trapLife: 15,
  trapCooldown: 6,
  trapLimit: 2,
  trapRadius: 0.55,
  trapArmSeconds: 0.4,
  trapOwnerGrace: 1,
  trapImpulse: 160,
  trapHoldSeconds: 2,
  dashSpeed: 8,
  dashCooldown: 3,
  dashRadius: 2,
  dashKnockback: 500,
  grabRange: 1.6,
  grabHalfAngle: 1.2,
  grabSeconds: 2,
  grabCooldown: 4,
  grabMissSeconds: 0.8,
  grabEscapePresses: 8,
  grabMobility: 0.65,
  grabThrow: 560,
  grabLift: 260,
});
export const COMBAT_FIELDS: Record<
  keyof CombatConfig,
  readonly [string, string, number, number, number]
> = {
  peeRange: ['Alcance chorro', 'm', 1, 8, 0.1],
  peeAcceleration: ['Empuje chorro a 60 kg', 'm/s²', 1, 80, 0.5],
  peeMaxSeconds: ['Canal máximo', 's', 0.1, 4, 0.1],
  peeCooldown: ['Cooldown chorro', 's', 0.05, 10, 0.05],
  peeMobility: ['Movilidad con chorro', '0–1', 0.1, 1, 0.05],
  peeWidth: ['Anchura chorro', 'm', 0.1, 1, 0.05],
  headPoopRadius: ['Radio mojón aéreo', 'm', 0.3, 1.2, 0.05],
  headPoopReach: ['Caída mojón aéreo', 'm', 0.3, 3, 0.1],
  headPoopImpulse: ['Golpe mojón aéreo', 'N·s', 40, 400, 5],
  headPoopBounceHeight: ['Altura rebote mojón', 'm', 0.4, 2, 0.1],
  headPoopStun: ['Stun mojón aéreo', 's', 0.2, 1.2, 0.05],
  vomitChargeSeconds: ['Carga completa vomito', 's', 0.2, 3, 0.1],
  vomitMobility: ['Movilidad al cargar', '0o1', 0.1, 1, 0.05],
  vomitRange: ['Alcance vómito', 'm', 0.5, 5, 0.1],
  vomitHalfAngle: ['Semiángulo vómito', 'rad', 0.2, 1.5, 0.05],
  vomitWindup: ['Preparación vómito', 's', 0.01, 1, 0.01],
  vomitStun: ['Aturdimiento', 's', 0.1, 1.5, 0.05],
  vomitCooldown: ['Cooldown vómito', 's', 0.05, 10, 0.05],
  vomitImpulse: ['Impulso vómito', 'N·s', 0, 400, 5],
  stunImmunity: ['Inmunidad tras stun', 's', 0.3, 2, 0.05],
  trapWindup: ['Preparación trampa', 's', 0.01, 1, 0.01],
  trapLife: ['Duración trampa', 's', 0.3, 30, 0.1],
  trapCooldown: ['Cooldown trampa', 's', 0.05, 12, 0.05],
  trapLimit: ['Máximo trampas/jugador', 'u', 1, 2, 1],
  trapRadius: ['Radio trampa', 'm', 0.2, 1, 0.05],
  trapArmSeconds: ['Armado trampa', 's', 0.05, 1, 0.05],
  trapOwnerGrace: ['Gracia de dueño', 's', 0.5, 2, 0.05],
  trapImpulse: ['Impulso trampa a colgados', 'N·s', 50, 400, 5],
  trapHoldSeconds: ['Atrapado en trampa', 's', 0.5, 4, 0.1],
  dashSpeed: ['Impulso peo', 'm/s añadidos', 4, 15, 0.5],
  dashCooldown: ['Cooldown peo', 's', 0.05, 10, 0.05],
  dashRadius: ['Radio peo', 'm', 0.5, 4, 0.1],
  dashKnockback: ['Empuje radial peo', 'N·s', 0, 900, 5],
  grabRange: ['Alcance agarre', 'm', 0.8, 3, 0.1],
  grabHalfAngle: ['Semiángulo agarre', 'rad', 0.3, 3, 0.1],
  grabSeconds: ['Tiempo sujetando', 's', 0.5, 5, 0.1],
  grabCooldown: ['Cooldown agarre', 's', 0.05, 12, 0.05],
  grabMissSeconds: ['Expuesto al fallar agarre', 's', 0.2, 2, 0.05],
  grabEscapePresses: ['Toques para soltarse', 'u', 2, 20, 1],
  grabMobility: ['Movilidad al sujetar', '0–1', 0.1, 1, 0.05],
  grabThrow: ['Patada', 'N·s', 0, 1200, 10],
  grabLift: ['Patada vertical', 'N·s', 0, 600, 10],
};
export function validateCombat(config: CombatConfig): void {
  for (const key of Object.keys(COMBAT_FIELDS) as (keyof CombatConfig)[]) {
    const [, , min, max] = COMBAT_FIELDS[key];
    if (!Number.isFinite(config[key]) || config[key] < min || config[key] > max)
      throw new RangeError(`Invalid combat config: ${key} (${min}..${max})`);
  }
  if (!Number.isInteger(config.trapLimit))
    throw new RangeError('Trap limit must be an integer');
}
export interface CombatStateSnapshot {
  cooldowns: Record<Ability, number>;
  vomitCharging?: boolean;
  vomitCharge?: number;
  channeling: boolean;
  channelRemaining: number;
  windup: { ability: 'vomit' | 'trap'; remaining: number } | null;
  stunRemaining: number;
  /** Feet stuck in a trap; always within stunRemaining. */
  trappedRemaining?: number;
  immunityRemaining: number;
  airDashUsed: boolean;
  airPoopUsed?: boolean;
  /** Present only while holding somebody. */
  grab?: { targetId: string; remaining: number };
  /** Present only while somebody holds this actor. */
  grabbedBy?: string;
  grabCooldown?: number;
  /** Seconds left exposed after closing the arms on nobody. */
  grabMiss?: number;
  /** Progress from 0 to 1 of the held actor towards breaking free. */
  grabEscape?: number;
}
export interface TrapSnapshot {
  id: number;
  ownerId: string;
  position: Vector3;
  remaining: number;
  age: number;
}
export interface StreamSnapshot {
  actorId: string;
  origin: Vector3;
  end: Vector3;
}
export interface CombatEvent {
  id: number;
  kind:
    | 'vomit'
    | 'dash'
    | 'trap-trigger'
    | 'head-poop'
    | 'grab'
    | 'grab-miss'
    | 'grab-escape'
    | 'kick';
  targetId?: string;
  range?: number;
  actorId: string;
  position: Vector3;
  direction: Vector3;
  remaining: number;
}
export interface CombatSnapshot {
  config: Readonly<CombatConfig>;
  actors: Record<string, CombatStateSnapshot>;
  traps: TrapSnapshot[];
  streams: StreamSnapshot[];
  events: CombatEvent[];
  uses: Record<string, Record<Ability, number>>;
}
