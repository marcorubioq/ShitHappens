import { validateMatch } from '@sh/shared';
import type {
  MatchConfig,
  MatchSnapshot,
  ParticipantSnapshot,
  ScoreEntry,
} from '@sh/shared';

/** Fixed-tick local match lifecycle. World pauses between rounds and on results. */
export class RoundMatch {
  private ticks = 0;
  private round = 1;
  private phase: MatchSnapshot['phase'] = 'playing';
  private readonly totals = new Map<string, { kos: number; falls: number }>();
  readonly config: Readonly<MatchConfig>;
  constructor(
    config: MatchConfig,
    private readonly dt: number,
  ) {
    validateMatch(config);
    this.config = Object.freeze({ ...config });
  }
  get playing() {
    return this.phase === 'playing';
  }
  step(players: readonly ParticipantSnapshot[]) {
    if (!this.playing) return;
    this.ticks++;
    if (this.ticks < Math.round(this.config.roundSeconds / this.dt)) return;
    for (const p of players) {
      const previous = this.totals.get(p.id) ?? { kos: 0, falls: 0 };
      this.totals.set(p.id, {
        kos: previous.kos + (p.kos ?? 0),
        falls: previous.falls + p.falls,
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
      const total = this.totals.get(p.id) ?? { kos: 0, falls: 0 };
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        kos: total.kos + (this.playing ? (p.kos ?? 0) : 0),
        falls: total.falls + (this.playing ? p.falls : 0),
        roundKos: p.kos ?? 0,
        roundFalls: p.falls,
        place: 0,
      };
    });
    // Stable lobby order only places identical results visually; equal scores share their rank.
    standings.sort(
      (a, b) =>
        b.kos - a.kos ||
        a.falls - b.falls ||
        players.findIndex((p) => p.id === a.id) -
          players.findIndex((p) => p.id === b.id),
    );
    standings.forEach((p, i) => {
      const previous = standings[i - 1];
      p.place =
        previous && p.kos === previous.kos && p.falls === previous.falls
          ? previous.place
          : i + 1;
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
