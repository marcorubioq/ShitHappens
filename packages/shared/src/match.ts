export interface MatchConfig {
  rounds: number;
  roundSeconds: number;
}
export const DEFAULT_MATCH: Readonly<MatchConfig> = Object.freeze({
  rounds: 3,
  roundSeconds: 120,
});
export function validateMatch(config: MatchConfig): void {
  if (
    !Number.isInteger(config.rounds) ||
    config.rounds < 1 ||
    config.rounds > 9 ||
    !Number.isInteger(config.roundSeconds) ||
    config.roundSeconds < 30 ||
    config.roundSeconds > 600
  )
    throw new RangeError(
      'Configura de 1 a 9 rondas y de 30 a 600 segundos por ronda.',
    );
}
export interface ScoreEntry {
  id: string;
  name: string;
  color: string;
  kos: number;
  falls: number;
  roundKos: number;
  roundFalls: number;
  deliveries?: number;
  lootPoints?: number;
  place: number;
}
export interface MatchSnapshot {
  /** Local presentation only; never changes authority or ranking. */
  viewerId?: string;
  config: Readonly<MatchConfig>;
  phase: 'playing' | 'round-over' | 'finished';
  round: number;
  remainingSeconds: number;
  standings: ScoreEntry[];
}
