import type { BodySnapshot, Vector3 } from './index';
import type { AbilityInput } from './combat';

export type CharacterState =
  | 'grounded'
  | 'airborne'
  | 'unstable'
  | 'downed'
  | 'recovering'
  | 'fallen'
  | 'hanging';
export type RagdollMode = 'hybrid' | 'passive' | 'active';
/** World-space movement, already resolved against the local camera. */
export interface PlayerInput {
  seq: number;
  moveX: number;
  moveZ: number;
  jumpPressed: boolean;
  interactPressed?: boolean;
  grabPressed?: boolean;
  aim?: { x: number; z: number };
  abilities?: AbilityInput;
}
export interface CharacterConfig {
  gravity: number;
  fixedDelta: number;
  groundHalfExtent: number;
  friction: number;
  mass: number;
  radius: number;
  halfSegment: number;
  spawnHeight: number;
  speed: number;
  acceleration: number;
  braking: number;
  airControl: number;
  reboundAirControl: number;
  jumpCoyoteTime: number;
  jumpBufferTime: number;
  moveResponse: number;
  reversalBraking: number;
  jumpHeight: number;
  jumpGravityScale: number;
  aimTurnSpeed: number;
  turnStrength: number;
  turnDamping: number;
  maxTurnTorque: number;
  slopeBalance: number;
  balanceStrength: number;
  balanceDamping: number;
  maxTorque: number;
  linearDamping: number;
  angularDamping: number;
  recoverySeconds: number;
  downSeconds: number;
  impactGrace: number;
  limbStiffness: number;
  limbDamping: number;
  mode: RagdollMode;
}
export const DEFAULT_CHARACTER: Readonly<CharacterConfig> = Object.freeze({
  gravity: -16,
  fixedDelta: 1 / 60,
  groundHalfExtent: 10,
  friction: 0.15,
  mass: 60,
  radius: 0.3,
  halfSegment: 0.4,
  spawnHeight: 2,
  speed: 6.5,
  acceleration: 24,
  braking: 8,
  airControl: 0.1,
  reboundAirControl: 0.65,
  jumpCoyoteTime: 0.1,
  jumpBufferTime: 0.12,
  moveResponse: 9,
  reversalBraking: 1.25,
  jumpHeight: 1.32,
  jumpGravityScale: 1.4,
  aimTurnSpeed: 2,
  turnStrength: 90,
  turnDamping: 28,
  maxTurnTorque: 90,
  slopeBalance: 2,
  balanceStrength: 360,
  balanceDamping: 60,
  maxTorque: 360,
  linearDamping: 0.1,
  angularDamping: 0.5,
  recoverySeconds: 0.65,
  downSeconds: 0.7,
  impactGrace: 0.4,
  limbStiffness: 14,
  limbDamping: 2,
  mode: 'hybrid',
});
export const CHARACTER_RANGES: Readonly<
  Record<Exclude<keyof CharacterConfig, 'mode'>, readonly [number, number]>
> = {
  gravity: [-30, -1],
  fixedDelta: [1 / 120, 1 / 30],
  groundHalfExtent: [5, 30],
  friction: [0, 1],
  mass: [20, 120],
  radius: [0.2, 0.5],
  halfSegment: [0.2, 0.6],
  spawnHeight: [1.2, 8],
  speed: [1, 10],
  acceleration: [1, 40],
  braking: [0, 20],
  airControl: [0, 1],
  reboundAirControl: [0, 1],
  jumpCoyoteTime: [0, 0.2],
  jumpBufferTime: [0, 0.2],
  moveResponse: [1, 15],
  reversalBraking: [1, 2],
  jumpHeight: [0.2, 3],
  jumpGravityScale: [1, 3],
  aimTurnSpeed: [1, 3],
  turnStrength: [10, 180],
  turnDamping: [5, 60],
  maxTurnTorque: [10, 180],
  slopeBalance: [1, 3],
  balanceStrength: [0, 400],
  balanceDamping: [0, 80],
  maxTorque: [20, 400],
  linearDamping: [0, 3],
  angularDamping: [0, 5],
  recoverySeconds: [0.5, 3],
  downSeconds: [0.5, 3],
  impactGrace: [0.1, 1],
  limbStiffness: [0, 60],
  limbDamping: [0, 10],
};
export function validateCharacter(config: CharacterConfig): void {
  for (const key of Object.keys(CHARACTER_RANGES) as Exclude<
    keyof CharacterConfig,
    'mode'
  >[]) {
    const [min, max] = CHARACTER_RANGES[key];
    if (!Number.isFinite(config[key]) || config[key] < min || config[key] > max)
      throw new RangeError(`Invalid character config: ${key} (${min}..${max})`);
  }
  if (!['hybrid', 'passive', 'active'].includes(config.mode))
    throw new RangeError('Invalid ragdoll mode');
  if (config.spawnHeight <= config.radius + config.halfSegment)
    throw new RangeError('Spawn must be above capsule');
}
export function validateInput(input: PlayerInput): void {
  if (
    input.interactPressed !== undefined &&
    typeof input.interactPressed !== 'boolean'
  )
    throw new RangeError('Invalid interaction');
  if (input.grabPressed !== undefined && typeof input.grabPressed !== 'boolean')
    throw new RangeError('Invalid grab');
  if (
    input.abilities?.vomitHeld !== undefined &&
    typeof input.abilities.vomitHeld !== 'boolean'
  )
    throw new RangeError('Invalid vomitHeld');
  if (
    input.abilities?.headPoopArmed !== undefined &&
    typeof input.abilities.headPoopArmed !== 'boolean'
  )
    throw new RangeError('Invalid head poop selection');
  if (
    input.aim &&
    (!Number.isFinite(input.aim.x) ||
      !Number.isFinite(input.aim.z) ||
      Math.abs(Math.hypot(input.aim.x, input.aim.z) - 1) > 0.001)
  )
    throw new RangeError('Invalid aim');
  if (
    input.abilities &&
    ['peeHeld', 'vomitPressed', 'trapPressed', 'dashPressed'].some(
      (key) => typeof input.abilities![key as keyof AbilityInput] !== 'boolean',
    )
  )
    throw new RangeError('Invalid ability input');
  if (
    !Number.isSafeInteger(input.seq) ||
    input.seq < 0 ||
    !Number.isFinite(input.moveX) ||
    !Number.isFinite(input.moveZ) ||
    Math.hypot(input.moveX, input.moveZ) > 1.00001 ||
    typeof input.jumpPressed !== 'boolean'
  )
    throw new RangeError('Invalid player input');
}
export interface CharacterSnapshot {
  grip?: { anchor: Vector3; ready: boolean };
  rebounding?: boolean;
  tick: number;
  body: BodySnapshot;
  limbs: BodySnapshot[];
  state: CharacterState;
  grounded: boolean;
  tilt: number;
  facing: number;
  jumps: number;
  force: Vector3;
  jointError: number;
  bodies: number;
  joints: number;
  config: Readonly<CharacterConfig>;
}
export interface DebugPreset {
  version: 1;
  character: CharacterConfig;
}
export function parsePreset(text: string): CharacterConfig {
  const parsed: unknown = JSON.parse(text);
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !('version' in parsed) ||
    parsed.version !== 1 ||
    !('character' in parsed) ||
    !parsed.character ||
    typeof parsed.character !== 'object'
  )
    throw new RangeError('Expected preset version 1');
  const record = parsed.character as Record<string, unknown>;
  const expected = Object.keys(DEFAULT_CHARACTER);
  // Additive H1 tuning fields are optional in older version-1 presets.
  const additions = [
    'reboundAirControl',
    'jumpCoyoteTime',
    'jumpBufferTime',
    'moveResponse',
    'reversalBraking',
    'jumpGravityScale',
    'slopeBalance',
    'aimTurnSpeed',
    'turnStrength',
    'turnDamping',
    'maxTurnTorque',
  ];
  if (
    Object.keys(record).some((key) => !expected.includes(key)) ||
    expected.some((key) => !(key in record) && !additions.includes(key))
  )
    throw new RangeError('Preset config keys do not match version 1');
  const config = { ...DEFAULT_CHARACTER, ...record } as CharacterConfig;
  validateCharacter(config);
  return config;
}
