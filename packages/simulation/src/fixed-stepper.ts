/** Drops excess wall time after a stall; never passes variable dt into physics. */
export class FixedStepper {
  private accumulator = 0;
  constructor(
    readonly delta = 1 / 60,
    readonly maxFrame = 0.25,
    readonly maxSteps = 8,
  ) {
    if (
      !Number.isFinite(delta) ||
      delta <= 0 ||
      !Number.isFinite(maxFrame) ||
      maxFrame < delta ||
      !Number.isInteger(maxSteps) ||
      maxSteps < 1
    ) {
      throw new RangeError('Invalid fixed step configuration');
    }
  }
  advance(elapsed: number, step: () => void): number {
    if (!Number.isFinite(elapsed) || elapsed < 0)
      throw new RangeError('Invalid frame delta');
    this.accumulator += Math.min(elapsed, this.maxFrame);
    let steps = 0;
    while (
      this.accumulator + Number.EPSILON >= this.delta &&
      steps < this.maxSteps
    ) {
      step();
      this.accumulator = Math.max(0, this.accumulator - this.delta);
      steps++;
    }
    if (steps === this.maxSteps) this.accumulator %= this.delta;
    return steps;
  }
  reset(): void {
    this.accumulator = 0;
  }
  /** Presentation-only fraction between the last two fixed physics states. */
  get alpha(): number {
    return Math.max(0, Math.min(1, this.accumulator / this.delta));
  }
}
