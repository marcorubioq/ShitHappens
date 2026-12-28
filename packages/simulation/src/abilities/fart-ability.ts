import type { CharacterSnapshot, FartLabConfig, Vector3 } from '@sh/shared';

export interface FartActor {
  snapshot(): CharacterSnapshot;
  impulse(value: Vector3, knockdown: boolean): void;
}
export interface FartTarget {
  position: Vector3;
  impulse(value: Vector3): void;
}
export interface FartPhase {
  age: number;
  fired: boolean;
  cooldown: number;
  aerialUsed: boolean;
}
/** Lab-only ability. No rendering, particles or frame-time dependence. */
export class FartAbility {
  readonly states: FartPhase[];
  constructor(count: number) {
    this.states = Array.from({ length: count }, () => ({
      age: -1,
      fired: false,
      cooldown: 0,
      aerialUsed: false,
    }));
  }
  request(index: number, actor: FartActor, config: FartLabConfig): boolean {
    const state = this.states[index];
    if (!state || state.cooldown > 0 || state.age >= 0) return false;
    const snapshot = actor.snapshot();
    if (['downed', 'recovering', 'fallen'].includes(snapshot.state))
      return false;
    if (!snapshot.grounded && (!config.aerialDash || state.aerialUsed))
      return false;
    state.age = 0;
    state.fired = false;
    state.cooldown = 1.7;
    if (!snapshot.grounded) state.aerialUsed = true;
    return true;
  }
  step(
    dt: number,
    actors: readonly FartActor[],
    targets: readonly FartTarget[],
    config: FartLabConfig,
    visible: (from: Vector3, to: Vector3) => boolean,
  ): number[] {
    const fired: number[] = [];
    for (const [index, state] of this.states.entries()) {
      const actor = actors[index]!;
      const snapshot = actor.snapshot();
      if (snapshot.grounded) state.aerialUsed = false;
      state.cooldown = Math.max(0, state.cooldown - dt);
      if (state.age < 0) continue;
      state.age += dt;
      if (!state.fired && state.age >= 0.18) {
        state.fired = true;
        if (!snapshot.grounded && !config.aerialDash) {
          state.age = -1;
          continue;
        }
        if (!snapshot.grounded) state.aerialUsed = true;
        const q = snapshot.body.rotation;
        const x = 2 * (q.x * q.z + q.y * q.w);
        const z = 1 - 2 * (q.x * q.x + q.y * q.y);
        const length = Math.hypot(x, z) || 1;
        // One bounded impulse, never continuous acceleration or a transform write.
        actor.impulse(
          {
            x: (x / length) * config.propulsion,
            y: config.propulsion * 0.1,
            z: (z / length) * config.propulsion,
          },
          false,
        );
        fired.push(index);
        const origin = snapshot.body.position;
        const repel = (target: FartTarget) => {
          const dx = target.position.x - origin.x;
          const dy = target.position.y - origin.y;
          const dz = target.position.z - origin.z;
          const distance = Math.hypot(dx, dy, dz);
          if (
            distance >= config.knockbackRadius ||
            !visible(origin, target.position)
          )
            return;
          const force =
            config.knockback * (1 - distance / config.knockbackRadius) ** 2;
          const horizontal = Math.hypot(dx, dz);
          target.impulse({
            x: (horizontal > 0.001 ? dx / horizontal : 1) * force,
            y: force * 0.22,
            z: (horizontal > 0.001 ? dz / horizontal : 0) * force,
          });
        };
        for (const [otherIndex, other] of actors.entries())
          if (otherIndex !== index)
            repel({
              position: other.snapshot().body.position,
              impulse: (value) => other.impulse(value, true),
            });
        for (const target of targets) repel(target);
      }
      if (state.age >= 0.18 + config.duration + 1.2) state.age = -1;
    }
    return fired;
  }
  reset(index?: number) {
    for (const [i, state] of this.states.entries())
      if (index === undefined || i === index)
        Object.assign(state, {
          age: -1,
          fired: false,
          cooldown: 0,
          aerialUsed: false,
        });
  }
}
