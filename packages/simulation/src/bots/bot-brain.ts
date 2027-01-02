import { FACTORY_STATIONS } from '@sh/shared';
import type { FactoryStation } from '@sh/shared';
import { lootGoal, LOOT_BOT_TUNING } from './loot-goal';
import {
  DEFAULT_COMBAT,
  HEAD_POOP_MIN_FALL_SPEED,
  dashDirection,
  grabDistance,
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
  LootSnapshot,
} from '@sh/shared';

interface Command {
  jump?: boolean;
  grab?: boolean;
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
  private heldTicks = 0;
  private timesHeld = 0;
  private readonly orbitSide: number;
  constructor(
    private readonly id: string,
    private readonly config: Readonly<BotConfig>,
    private readonly dt: number,
    private readonly combat: Readonly<CombatConfig> = DEFAULT_COMBAT,
    private readonly decisionPhase = 0,
    private readonly stations: readonly FactoryStation[] = FACTORY_STATIONS,
  ) {
    // Reproducible tie-breaking and orbit side; never influences physical stats.
    const index = Number(id.split('-').at(-1)) || 0;
    this.orbitSide = (config.seed + index * 17) % 2 ? 1 : -1;
    this.nextDecision = this.phase();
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
    loot?: LootSnapshot,
  ): PlayerInput {
    if (combatState?.grabbedBy) {
      if (this.heldTicks++ === 0) this.timesHeld++;
    } else this.heldTicks = 0;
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
      const interval = Math.max(
        1,
        Math.round(1 / (this.config.decisionHz * this.dt)),
      );
      // Keep the configured cadence, but avoid running every bot on the same tick.
      this.nextDecision =
        tick +
        interval +
        ((this.phase() - (tick % interval) + interval) % interval);
      const decision = this.decide(
        own,
        others,
        hasGround,
        extent,
        navigate,
        combatState,
        loot,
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
    const grab = this.heldTicks > 0 ? this.struggles() : !!this.current.grab;
    this.current.grab = false;
    return {
      seq: this.seq++,
      moveX: this.current.x / magnitude,
      moveZ: this.current.z / magnitude,
      jumpPressed: jump,
      ...(this.current.aim ? { aim: this.current.aim } : {}),
      ...(abilities ? { abilities } : {}),
      ...(grab ? { grabPressed: true } : {}),
    };
  }
  /** About 4.3 to 6.7 presses per second: some bots break free and some do not. */
  private struggles(): boolean {
    const index = Number(this.id.split('-').at(-1)) || 0;
    const every =
      9 + ((this.config.seed + index * 17 + this.timesHeld * 5) % 6);
    return this.heldTicks % Math.round(every / 60 / this.dt) === 0;
  }
  private decide(
    own: CharacterSnapshot,
    others: readonly ParticipantSnapshot[],
    hasGround: (x: number, z: number) => boolean,
    extent: number,
    navigate?: (from: Vector3, to: Vector3) => Vector3 | null,
    combatState?: CombatStateSnapshot,
    loot?: LootSnapshot,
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
    const goal = lootGoal(this.id, own, others, loot, this.stations);
    const target =
      goal?.kind === 'ChaseCarrier'
        ? (alive.find((p) => p.id === goal.targetId) ?? alive[0])
        : alive[0];
    if (!target && !goal) return { x: 0, z: 0, state: 'Idle', target: null };
    const tp = target?.character.grip
      ? {
          ...target.character.grip.anchor,
          y: target.character.grip.anchor.y + 0.08,
        }
      : (target?.character.body.position ?? own.body.position);
    const dx = tp.x - p.x,
      dz = tp.z - p.z;
    const distance = Math.hypot(dx, dz) || 1;
    const destination = goal?.position ?? target!.character.body.position;
    const moveDx = destination.x - p.x,
      moveDz = destination.z - p.z,
      moveDistance = Math.hypot(moveDx, moveDz) || 1;
    const waypoint = navigate?.(p, destination);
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
    let x = moveDx / moveDistance,
      z = moveDz / moveDistance;
    let state: BotState = goal?.kind ?? 'Chase';
    if (waypoint) {
      const length = routeDistance || 1;
      x = (waypoint.x - p.x) / length;
      z = (waypoint.z - p.z) / length;
    } else if (!goal && distance <= 1.25 + (1 - this.config.aggression) * 0.8) {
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
    if (goal && !waypoint && Math.hypot(moveDx, moveDz) < 0.55) {
      x = 0;
      z = 0;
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
    const headTarget =
      !!target &&
      !['downed', 'recovering', 'fallen'].includes(target.character.state);
    const canHeadAttack =
      !combatState?.airPoopUsed && (combatState?.cooldowns.trap ?? 0) === 0;
    const approachingHead =
      !waypoint &&
      !goal &&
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
      !goal &&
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
    const fight =
      !!target &&
      (!goal ||
        goal.kind === 'ChaseCarrier' ||
        distance < LOOT_BOT_TUNING.defensiveRange);
    const abilities: AbilityInput = {
      peeHeld:
        fight &&
        sameLevel &&
        distance < this.combat.peeRange &&
        phase % 32 < 17,
      vomitPressed:
        fight &&
        sameLevel &&
        distance < this.combat.vomitRange &&
        phase % 9 === 0,
      trapPressed: fight && own.grounded && distance < 4 && phase % 19 === 0,
      headPoopArmed:
        !goal &&
        canHeadAttack &&
        !own.grounded &&
        own.body.velocity.y < -HEAD_POOP_MIN_FALL_SPEED,
      dashPressed:
        fight &&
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
    const grab =
      fight &&
      sameLevel &&
      grabDistance(own, target.character, this.combat) !== null &&
      !combatState?.grab &&
      (combatState?.grabCooldown ?? 0) === 0 &&
      phase % 23 === 0;
    return {
      x,
      z,
      state,
      grab,
      target: goal?.targetId ?? target?.id ?? null,
      aim,
      abilities,
      jump,
    };
  }
  private phase(): number {
    return (
      this.decisionPhase %
      Math.max(1, Math.round(1 / (this.config.decisionHz * this.dt)))
    );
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
    this.nextDecision = this.phase();
    this.heldTicks = this.timesHeld = 0;
    this.queue = [];
    this.current = { due: 0, x: 0, z: 0, state: 'Idle', target: null };
  }
}
