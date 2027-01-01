import type {
  BotConfig,
  CharacterConfig,
  CharacterSnapshot,
  TrainingSnapshot,
  CombatConfig,
  LootConfig,
  Ability,
  MatchConfig,
  NetworkStatus,
  RoomSettings,
  Look,
  LootMap,
} from '@sh/shared';
import type { GamepadStatus } from '../input/gamepad-controls';
import type { TouchControls } from '../input/touch-controls';
import type { NetworkDiagnostics } from '../networking/peer-room';

export interface LabMetrics {
  fps: number;
  frameMs: number;
  stepMs: number;
  frames: number;
  cappedFrames: number;
  peakFrameMs?: number;
  remoteFrames?: { perSecond: number; longestGapMs: number };
}
export interface LabController {
  gamepad(): GamepadStatus;
  touch: TouchControls;
  hudRevision(): number;
  network(): NetworkStatus;
  networkDiagnostics?(): NetworkDiagnostics;
  createRoom(settings?: RoomSettings): Promise<void>;
  joinRoom(code: string): Promise<void>;
  leaveRoom(): void;
  configureRoom(settings: RoomSettings): void;
  resumeRoom(): void;
  look(): Look;
  chooseLook(look: Look): void;
  snapshot(): CharacterSnapshot;
  training(): TrainingSnapshot;
  menuOpen(): boolean;
  openMenu(): void;
  startTraining(
    bots: number,
    config?: BotConfig,
    arena?: 'flat' | 'vertical' | 'loot',
    match?: MatchConfig,
    lootMap?: LootMap,
  ): Promise<void>;
  metrics(): LabMetrics;
  reset(): void;
  nextRound(): void;
  rematch(): void;
  recenterCamera(): void;
  releaseMouse(): void;
  impact(): void;
  togglePause(): void;
  isPaused(): boolean;
  debugOpen(): boolean;
  toggleDebug(): void;
  showColliders(value: boolean): void;
  applyConfig(config: CharacterConfig): Promise<void>;
  applyCombatConfig(config: CombatConfig): Promise<void>;
  applyLootConfig(config: LootConfig): Promise<void>;
  useAbility(ability: Exclude<Ability, 'pee'>): void;
  selectSkill(skill: Exclude<Ability, 'dash'>): void;
  selectedSkill(): Exclude<Ability, 'dash'> | null;
}
