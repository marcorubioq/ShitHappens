import type { FartLabConfig } from '@sh/shared';
/** Bounded fixed-step damped spring; it only returns visual deformation. */
export class FartBodyAnimation {
  private stretch = 1;
  private velocity = 0;
  private accumulator = 0;
  update(dt: number, age: number, config: FartLabConfig) {
    this.accumulator += Math.min(dt, 0.05);
    const target =
      age < 0
        ? 1
        : age < 0.18
          ? 1 - Math.sin(((age / 0.18) * Math.PI) / 2) * 0.38 * config.squash
          : age < 0.18 + config.duration
            ? 1 + 0.42 * config.squash
            : 1;
    while (this.accumulator >= 1 / 120) {
      this.accumulator -= 1 / 120;
      this.velocity +=
        ((target - this.stretch) * config.stiffness -
          this.velocity * config.damping) /
        120;
      this.stretch = Math.max(
        0.55,
        Math.min(1.65, this.stretch + this.velocity / 120),
      );
    }
    const propulsion = age >= 0.18 && age < 0.18 + config.duration;
    return {
      stretch: this.stretch,
      lean: propulsion ? 0.32 * config.squash : (this.stretch - 1) * 0.35,
      limbSwing:
        Math.sin(Math.max(0, age) * 26) * Math.abs(this.stretch - 1) * 0.8,
    };
  }
  reset() {
    this.stretch = 1;
    this.velocity = this.accumulator = 0;
  }
}
