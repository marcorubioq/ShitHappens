import type {
  BotConfig,
  BotDebug,
  BotState,
  CharacterSnapshot,
  ParticipantSnapshot,
  PlayerInput,
  AbilityInput,
  Vector3,
} from '@sh/shared';

interface Command {
  jump?: boolean;
  due: number;
  x: number;
  z: number;
  state: BotState;
  target: string | null;
  aim?: { x: number; z: number };
  abilities?: AbilityInput;
}
export class BotBrain {
  private seq = 0;
  private decisions = 0;
  private nextDecision = 0;
  private queue: Command[] = [];
  private current: Command = {
    due: 0,
    x: 0,
    z: 0,
    state: 'Idle',
    target: null,
  };
  private readonly orbitSide: number;
  constructor(
    private readonly id: string,
    private readonly config: Readonly<BotConfig>,
    private readonly dt: number,
  ) {
    // Reproducible tie-breaking and orbit side; never influences physical stats.
    const index = Number(id.split('-').at(-1)) || 0;
    this.orbitSide = (config.seed + index * 17) % 2 ? 1 : -1;
  }
  input(
    tick: number,
    own: CharacterSnapshot,
    others: readonly ParticipantSnapshot[],
    hasGround: (x: number, z: number) => boolean,
    extent: number,
    stunned = false,
    navigate?: (from: Vector3, to: Vector3) => Vector3 | null,
  ): PlayerInput {
    if (own.grip) {
      return {
        seq: this.seq++,
        moveX: 0,
        moveZ: 0,
        jumpPressed: own.grip.ready,
      };
    }
    if (stunned || ['downed', 'recovering', 'fallen'].includes(own.state)) {
      this.queue = [];
      this.current = {
        due: tick,
        x: 0,
        z: 0,
        state: own.state === 'fallen' ? 'Respawning' : 'Recover',
        target: null,
      };
    } else if (tick >= this.nextDecision) {
      this.nextDecision =
        tick + Math.max(1, Math.round(1 / (this.config.decisionHz * this.dt)));
      const decision = this.decide(own, others, hasGround, extent, navigate);
      this.queue.push({
        ...decision,
        due: tick + Math.round(this.config.reactionSeconds / this.dt),
      });
      this.decisions++;
    }
    while (this.queue[0] && this.queue[0].due <= tick)
      this.current = this.queue.shift()!;
    const magnitude = Math.max(1, Math.hypot(this.current.x, this.current.z));
    const abilities = this.current.abilities
      ? { ...this.current.abilities }
      : undefined;
    if (this.current.abilities) {
      this.current.abilities.vomitPressed = false;
      this.current.abilities.trapPressed = false;
      this.current.abilities.dashPressed = false;
    }
    const jump = this.current.jump ?? false;
    this.current.jump = false;
    return {
      seq: this.seq++,
      moveX: this.current.x / magnitude,
      moveZ: this.current.z / magnitude,
      jumpPressed: jump,
      ...(this.current.aim ? { aim: this.current.aim } : {}),
      ...(abilities ? { abilities } : {}),
    };
  }
  private decide(
    own: CharacterSnapshot,
    others: readonly ParticipantSnapshot[],
    hasGround: (x: number, z: number) => boolean,
    extent: number,
    navigate?: (from: Vector3, to: Vector3) => Vector3 | null,
  ): Omit<Command, 'due'> {
    const p = own.body.position;
    const v = own.body.velocity;
    const alive = others.filter(
      (other) =>
        other.id !== this.id &&
        !other.respawning &&
        other.character.state !== 'fallen',
    );
    alive.sort(
      (a, b) =>
        Math.hypot(
          a.character.body.position.x - p.x,
          a.character.body.position.z - p.z,
        ) -
          Math.hypot(
            b.character.body.position.x - p.x,
            b.character.body.position.z - p.z,
          ) || a.id.localeCompare(b.id),
    );
    const target = alive[0];
    const waypoint = target && navigate?.(p, target.character.body.position);
    if (waypoint) {
      const dx = waypoint.x - p.x,
        dz = waypoint.z - p.z,
        d = Math.hypot(dx, dz) || 1;
      return {
        x: dx / d,
        z: dz / d,
        state: 'Chase',
        target: target!.id,
        aim: { x: dx / d, z: dz / d },
        jump: own.grounded && waypoint.y > p.y - 0.7 + 0.8 && d < 1.5,
      };
    }
    let x = 0;
    let z = 0;
    let state: BotState = 'Idle';
    if (target) {
      const tp = target.character.body.position;
      const dx = tp.x - p.x;
      const dz = tp.z - p.z;
      const distance = Math.hypot(dx, dz) || 1;
      if (distance > 1.25 + (1 - this.config.aggression) * 0.8) {
        x = dx / distance;
        z = dz / distance;
        state = 'Chase';
      } else {
        x = (-dz / distance) * this.orbitSide * 0.7;
        z = (dx / distance) * this.orbitSide * 0.7;
        state = 'Orbit';
      }
      for (const other of alive) {
        const dx = p.x - other.character.body.position.x;
        const dz = p.z - other.character.body.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.001 && d < 1.3) {
          x += (dx / d) * (1.3 - d) * 1.5;
          z += (dz / d) * (1.3 - d) * 1.5;
        }
      }
    }
    const length = Math.max(1, Math.hypot(x, z));
    x /= length;
    z /= length;
    const futureX = p.x + v.x * 0.4;
    const futureZ = p.z + v.z * 0.4;
    const safe = extent - (navigate ? 0.65 : this.config.edgeMargin);
    if (
      Math.abs(futureX) > safe ||
      Math.abs(futureZ) > safe ||
      !hasGround(p.x + x * 1.2, p.z + z * 1.2)
    ) {
      if (navigate) {
        const directions = [
          [0, 1],
          [0, -1],
          [1, 0],
          [-1, 0],
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ].map(([dx = 0, dz = 0]) => {
          const d = Math.hypot(dx, dz);
          return { x: dx / d, z: dz / d };
        });
        const escape = directions
          .filter((d) => hasGround(p.x + d.x * 1.2, p.z + d.z * 1.2))
          .sort(
            (a, b) =>
              b.x * x +
              b.z * z -
              0.08 * (b.x * v.x + b.z * v.z) +
              0.05 * b.z * this.orbitSide -
              (a.x * x +
                a.z * z -
                0.08 * (a.x * v.x + a.z * v.z) +
                0.05 * a.z * this.orbitSide),
          )[0];
        return {
          x: escape?.x ?? 0,
          z: escape?.z ?? 0,
          state: 'AvoidEdge',
          target: null,
        };
      }
      const distance = Math.hypot(p.x, p.z) || 1;
      return {
        x: -p.x / distance,
        z: -p.z / distance,
        state: 'AvoidEdge',
        target: null,
      };
    }
    if (!target) return { x, z, state, target: null };
    const dx = target.character.body.position.x - p.x;
    const dz = target.character.body.position.z - p.z;
    const distance = Math.hypot(dx, dz) || 1;
    const phase = this.decisions + Number(this.id.split('-').at(-1)) * 3;
    const abilities: AbilityInput = {
      peeHeld: distance < 4 && phase % 32 < 17,
      vomitPressed: distance < 2.5 && phase % 9 === 0,
      trapPressed: own.grounded && distance < 4 && phase % 19 === 0,
      dashPressed:
        distance > 2.8 &&
        distance < 6 &&
        phase % 13 === 0 &&
        hasGround(p.x + (dx / distance) * 3, p.z + (dz / distance) * 3),
    };
    const aim =
      Math.hypot(dx, dz) < 0.001
        ? { x: Math.sin(own.facing), z: Math.cos(own.facing) }
        : { x: dx / distance, z: dz / distance };
    return { x, z, state, target: target.id, aim, abilities };
  }
  debug(): BotDebug {
    return {
      state: this.current.state,
      target: this.current.target,
      decisions: this.decisions,
    };
  }
  reset(): void {
    this.seq = 0;
    this.decisions = 0;
    this.nextDecision = 0;
    this.queue = [];
    this.current = { due: 0, x: 0, z: 0, state: 'Idle', target: null };
  }
}
