import type { LookChoices } from './look';
import type { LootMap } from './factory-arena';
import type { CharacterSnapshot } from './index';
import type { LootConfig, LootSnapshot } from './loot';
import type { CombatSnapshot } from './combat';
import type { MatchConfig, MatchSnapshot } from './match';

export type BotState =
  | 'Chase'
  | 'Orbit'
  | 'AvoidEdge'
  | 'Recover'
  | 'Idle'
  | 'Respawning'
  | 'SeekLoot'
  | 'CarryLoot'
  | 'ChaseCarrier';
export interface BotConfig {
  decisionHz: number;
  reactionSeconds: number;
  aggression: number;
  edgeMargin: number;
  seed: number;
}
export const DEFAULT_BOTS: Readonly<BotConfig> = Object.freeze({
  decisionHz: 8,
  reactionSeconds: 0.2,
  aggression: 0.65,
  edgeMargin: 2.2,
  seed: 1337,
});
export function validateBots(config: BotConfig): void {
  const ranges: Record<keyof BotConfig, readonly [number, number]> = {
    decisionHz: [5, 10],
    reactionSeconds: [0, 1],
    aggression: [0, 1],
    edgeMargin: [1.5, 4],
    seed: [0, 4294967295],
  };
  for (const key of Object.keys(ranges) as (keyof BotConfig)[]) {
    const [min, max] = ranges[key];
    if (!Number.isFinite(config[key]) || config[key] < min || config[key] > max)
      throw new RangeError(`Invalid bot config: ${key}`);
  }
  if (!Number.isInteger(config.seed))
    throw new RangeError('Bot seed must be an integer');
}
export interface TrainingOptions {
  countdownSeconds?: number;
  lootConfig?: Partial<LootConfig>;
  humans?: number;
  humanIds?: readonly string[];
  looks?: LookChoices;
  match?: MatchConfig;
  arena?: 'flat' | 'vertical' | 'loot';
  /** Which map El Botín uses; La Fábrica when left out. */
  lootMap?: LootMap | undefined;
  bots: number;
  botConfig: BotConfig;
  killPlane: number;
  respawnSeconds: number;
}
export const DEFAULT_TRAINING: Readonly<TrainingOptions> = Object.freeze({
  bots: 12,
  botConfig: DEFAULT_BOTS,
  killPlane: -8,
  respawnSeconds: 2,
});
export const PARTICIPANT_COLORS = [
  '#a800ff', // The main character's own purple; the rest are its variants.
  '#fb947a',
  '#7acbfa',
  '#d9f76a',
] as const;
export interface BotDebug {
  routeChanges?: number;
  state: BotState;
  target: string | null;
  decisions: number;
}
export interface ParticipantSnapshot {
  kos?: number;
  deliveries?: number;
  id: string;
  name: string;
  color: string;
  isBot: boolean;
  character: CharacterSnapshot;
  bot: BotDebug | null;
  generation: number;
  respawning: boolean;
  respawnRemaining: number;
  falls: number;
}
export interface TrainingSnapshot {
  start?: { remainingSeconds: number; goSeconds: number };
  loot?: LootSnapshot;
  match?: MatchSnapshot;
  arena?: {
    barAngle: number;
    kos: {
      id: number;
      victim: string;
      attacker: string | null;
      seconds: number;
    }[];
  };
  combat: CombatSnapshot;
  tick: number;
  seconds: number;
  options: Readonly<TrainingOptions>;
  participants: ParticipantSnapshot[];
}
