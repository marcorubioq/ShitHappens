import type {
  BotConfig,
  CharacterConfig,
  CharacterSnapshot,
  TrainingSnapshot,
  CombatConfig,
  Ability,
} from '@sh/shared';

export interface LabMetrics {
  fps: number;
  frameMs: number;
  stepMs: number;
  frames: number;
  cappedFrames: number;
}
export interface LabController {
  snapshot(): CharacterSnapshot;
  training(): TrainingSnapshot;
  menuOpen(): boolean;
  openMenu(): void;
  startTraining(
    bots: number,
    config?: BotConfig,
    arena?: 'flat' | 'vertical',
  ): Promise<void>;
  metrics(): LabMetrics;
  reset(): void;
  recenterCamera(): void;
  impact(): void;
  togglePause(): void;
  isPaused(): boolean;
  debugOpen(): boolean;
  toggleDebug(): void;
  showColliders(value: boolean): void;
  applyConfig(config: CharacterConfig): Promise<void>;
  applyCombatConfig(config: CombatConfig): Promise<void>;
  useAbility(ability: Exclude<Ability, 'pee'>): void;
  selectSkill(skill: Exclude<Ability, 'dash'>): void;
  selectedSkill(): Exclude<Ability, 'dash'> | null;
}
