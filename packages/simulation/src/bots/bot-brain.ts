import {
  DEFAULT_COMBAT,
  HEAD_POOP_MIN_FALL_SPEED,
  dashDirection,
} from '@sh/shared';
import type {
  BotConfig,
  BotDebug,
  BotState,
  CharacterSnapshot,
  ParticipantSnapshot,
  PlayerInput,
  AbilityInput,
  Vector3,
  CombatConfig,
  CombatStateSnapshot,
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
    private readonly combat: Readonly<CombatConfig> = DEFAULT_COMBAT,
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
    combatState?: CombatStateSnapshot,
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
      const decision = this.decide(
        own,
        others,
        hasGround,
        extent,
        navigate,
        combatState,
      );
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
    combatState?: CombatStateSnapshot,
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
    if (!target) return { x: 0, z: 0, state: 'Idle', target: null };
    const tp = target.character.grip
      ? {
          ...target.character.grip.anchor,
          y: target.character.grip.anchor.y + 0.08,
        }
      : target.character.body.position;
    const dx = tp.x - p.x,
      dz = tp.z - p.z;
    const distance = Math.hypot(dx, dz) || 1;
    const waypoint = navigate?.(p, target.character.body.position);
    const routeDistance = waypoint
      ? Math.hypot(waypoint.x - p.x, waypoint.z - p.z)
      : Infinity;
    const levelChange = !!waypoint && Math.abs(waypoint.y - (p.y - 0.7)) > 0.8;
    const intentionalTransition = levelChange && routeDistance < 2.2;
    let jump =
      own.grounded &&
      !!waypoint &&
      waypoint.y > p.y - 0.7 + 0.8 &&
      routeDistance < 1.5;
    let x = dx / distance,
      z = dz / distance;
    let state: BotState = 'Chase';
    if (waypoint) {
      const length = routeDistance || 1;
      x = (waypoint.x - p.x) / length;
      z = (waypoint.z - p.z) / length;
    } else if (distance <= 1.25 + (1 - this.config.aggression) * 0.8) {
      x = (-dz / distance) * this.orbitSide * 0.7;
      z = (dx / distance) * this.orbitSide * 0.7;
      state = 'Orbit';
    }
    if (!waypoint)
      for (const other of alive) {
        const ox = p.x - other.character.body.position.x,
          oz = p.z - other.character.body.position.z;
        const d = Math.hypot(ox, oz);
        if (d > 0.001 && d < 1.3) {
          x += (ox / d) * (1.3 - d) * 1.5;
          z += (oz / d) * (1.3 - d) * 1.5;
        }
      }
    const magnitude = Math.max(1, Math.hypot(x, z));
    x /= magnitude;
    z /= magnitude;
    const safe = extent - (navigate ? 0.65 : this.config.edgeMargin);
    if (
      Math.abs(p.x + v.x * 0.4) > safe ||
      Math.abs(p.z + v.z * 0.4) > safe ||
      (!intentionalTransition && !hasGround(p.x + x * 1.2, p.z + z * 1.2))
    ) {
      state = 'AvoidEdge';
      jump = false;
      if (navigate) {
        const escape = [
          [0, 1],
          [0, -1],
          [1, 0],
          [-1, 0],
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ]
          .map(([dx = 0, dz = 0]) => {
            const length = Math.hypot(dx, dz);
            return { x: dx / length, z: dz / length };
          })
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
        x = escape?.x ?? 0;
        z = escape?.z ?? 0;
      } else {
        const length = Math.hypot(p.x, p.z) || 1;
        x = -p.x / length;
        z = -p.z / length;
      }
    }
    const phase = this.decisions + Number(this.id.split('-').at(-1)) * 3;
    const sameLevel = Math.abs(tp.y - p.y) < 1;
    const headTarget = !['downed', 'recovering', 'fallen'].includes(
      target.character.state,
    );
    const canHeadAttack =
      !combatState?.airPoopUsed && (combatState?.cooldowns.trap ?? 0) === 0;
    const approachingHead =
      !waypoint &&
      state !== 'AvoidEdge' &&
      sameLevel &&
      headTarget &&
      canHeadAttack &&
      distance < 2 &&
      phase % 32 < 10 &&
      hasGround(p.x + (dx / distance) * 0.8, p.z + (dz / distance) * 0.8);
    if (approachingHead && own.grounded) {
      x = dx / distance;
      z = dz / distance;
    }
    if (
      !waypoint &&
      state !== 'AvoidEdge' &&
      sameLevel &&
      headTarget &&
      own.grounded &&
      approachingHead &&
      distance < 1.15 &&
      hasGround(p.x + (dx / distance) * 0.7, p.z + (dz / distance) * 0.7)
    )
      jump = true;
    const dash = dashDirection(x, z, own.facing);
    const safeDash =
      state !== 'AvoidEdge' &&
      [0.5, 1, 1.5, 2, 2.5, 3].every((t) =>
        hasGround(p.x + dash.x * t, p.z + dash.z * t),
      );
    const abilities: AbilityInput = {
      peeHeld: sameLevel && distance < this.combat.peeRange && phase % 32 < 17,
      vomitPressed:
        sameLevel && distance < this.combat.vomitRange && phase % 9 === 0,
      trapPressed: own.grounded && distance < 4 && phase % 19 === 0,
      headPoopArmed:
        canHeadAttack &&
        !own.grounded &&
        own.body.velocity.y < -HEAD_POOP_MIN_FALL_SPEED,
      dashPressed:
        sameLevel &&
        distance > 2.8 &&
        distance < this.combat.peeRange &&
        phase % 13 === 0 &&
        safeDash,
    };
    const aim =
      Math.hypot(dx, dz) < 0.001
        ? { x: Math.sin(own.facing), z: Math.cos(own.facing) }
        : { x: dx / distance, z: dz / distance };
    return { x, z, state, target: target.id, aim, abilities, jump };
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
