import { NORMAL_LOOT_POINTS, validateMatch } from '@sh/shared';
import type {
  MatchConfig,
  MatchSnapshot,
  ParticipantSnapshot,
  ScoreEntry,
} from '@sh/shared';

const emptyTotals = { kos: 0, falls: 0, deliveries: 0 };

/** Fixed-tick local match lifecycle. World pauses between rounds and on results. */
export class RoundMatch {
  private ticks = 0;
  private round = 1;
  private phase: MatchSnapshot['phase'] = 'playing';
  private readonly totals = new Map<
    string,
    { kos: number; falls: number; deliveries: number }
  >();
  readonly config: Readonly<MatchConfig>;
  constructor(
    config: MatchConfig,
    private readonly dt: number,
    private readonly scoreLoot = false,
  ) {
    validateMatch(config);
    this.config = Object.freeze({ ...config });
  }
  get playing() {
    return this.phase === 'playing';
  }
  step(
    players: readonly (Pick<ParticipantSnapshot, 'id' | 'falls' | 'kos'> & {
      deliveries?: number | undefined;
    })[],
  ) {
    if (!this.playing) return;
    this.ticks++;
    if (this.ticks < Math.round(this.config.roundSeconds / this.dt)) return;
    for (const p of players) {
      const previous = this.totals.get(p.id) ?? emptyTotals;
      this.totals.set(p.id, {
        kos: previous.kos + (p.kos ?? 0),
        falls: previous.falls + p.falls,
        deliveries: previous.deliveries + (p.deliveries ?? 0),
      });
    }
    this.phase = this.round === this.config.rounds ? 'finished' : 'round-over';
  }
  nextRound(): boolean {
    if (this.phase !== 'round-over') return false;
    this.round++;
    this.ticks = 0;
    this.phase = 'playing';
    return true;
  }
  reset() {
    this.ticks = 0;
    this.round = 1;
    this.phase = 'playing';
    this.totals.clear();
  }
  snapshot(players: readonly ParticipantSnapshot[]): MatchSnapshot {
    const standings: ScoreEntry[] = players.map((p) => {
      const total = this.totals.get(p.id) ?? emptyTotals;
      const kos = total.kos + (this.playing ? (p.kos ?? 0) : 0);
      const deliveries =
        total.deliveries + (this.playing ? (p.deliveries ?? 0) : 0);
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        kos,
        ...(this.scoreLoot
          ? { deliveries, lootPoints: deliveries * NORMAL_LOOT_POINTS + kos }
          : {}),
        falls: total.falls + (this.playing ? p.falls : 0),
        roundKos: p.kos ?? 0,
        roundFalls: p.falls,
        place: 0,
      };
    });
    const compare = (a: ScoreEntry, b: ScoreEntry) =>
      this.scoreLoot
        ? (b.lootPoints ?? 0) - (a.lootPoints ?? 0) ||
          (b.deliveries ?? 0) - (a.deliveries ?? 0)
        : b.kos - a.kos || a.falls - b.falls;
    // Stable lobby order places tied results visually.
    standings.sort(compare);
    standings.forEach((p, i) => {
      const previous = standings[i - 1];
      const tied = previous && compare(previous, p) === 0;
      p.place = tied ? previous.place : i + 1;
    });
    return {
      config: this.config,
      phase: this.phase,
      round: this.round,
      remainingSeconds: Math.max(
        0,
        this.config.roundSeconds - this.ticks * this.dt,
      ),
      standings,
    };
  }
}
