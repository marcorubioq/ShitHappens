/** Seconds during which a hostile hit still earns the point for a fall. */
const CREDIT_SECONDS = 6;
/**
 * Last meaningful hostile hit expires, and each victim generation can KO once.
 * A trap keeps its credit over later hits until its own window ends.
 */
export class KoTracker {
  private readonly hits = new Map<
    string,
    { attacker: string; seconds: number; generation: number; trap: boolean }
  >();
  private readonly eliminated = new Set<string>();
  private readonly scores = new Map<string, number>();
  private events: {
    id: number;
    victim: string;
    attacker: string | null;
    seconds: number;
  }[] = [];
  private serial = 0;
  hit(victim: string, attacker: string, generation: number, seconds: number) {
    if (victim === attacker) return;
    const last = this.hits.get(victim);
    if (
      last?.trap &&
      last.generation === generation &&
      seconds - last.seconds <= CREDIT_SECONDS
    )
      return;
    this.hits.set(victim, { attacker, seconds, generation, trap: false });
  }
  /** `freed` is when the victim gets loose: the window starts there. */
  trapped(victim: string, owner: string, generation: number, freed: number) {
    if (victim !== owner)
      this.hits.set(victim, {
        attacker: owner,
        seconds: freed,
        generation,
        trap: true,
      });
  }
  /** A point earned by the hit itself, without waiting for a fall. */
  point(attacker: string) {
    this.scores.set(attacker, this.score(attacker) + 1);
  }
  fall(victim: string, generation: number, seconds: number) {
    const key = `${victim}:${generation}`;
    if (this.eliminated.has(key)) return;
    this.eliminated.add(key);
    const hit = this.hits.get(victim);
    const attacker =
      hit &&
      hit.generation === generation &&
      seconds - hit.seconds <= CREDIT_SECONDS
        ? hit.attacker
        : null;
    if (attacker) this.point(attacker);
    this.events.push({ id: this.serial++, victim, attacker, seconds });
    this.events = this.events.slice(-8);
    this.hits.delete(victim);
  }
  clearLife(victim: string) {
    this.hits.delete(victim);
    for (const key of this.eliminated)
      if (key.startsWith(`${victim}:`)) this.eliminated.delete(key);
  }
  score(id: string) {
    return this.scores.get(id) ?? 0;
  }
  snapshot() {
    return this.events.map((e) => ({ ...e }));
  }
  reset() {
    this.hits.clear();
    this.eliminated.clear();
    this.scores.clear();
    this.events = [];
    this.serial = 0;
  }
}
