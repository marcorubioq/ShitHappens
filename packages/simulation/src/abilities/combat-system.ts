import {
  DEFAULT_COMBAT,
  dashDirection,
  grabDistance,
  HEAD_POOP_MIN_FALL_SPEED,
  NO_ABILITIES,
  validateCombat,
  validateInput,
} from '@sh/shared';
import type {
  Ability,
  CombatConfig,
  CombatEvent,
  CombatSnapshot,
  CombatStateSnapshot,
  PlayerInput,
  StreamSnapshot,
  TrapSnapshot,
  Vector3,
} from '@sh/shared';
import type { CharacterSimulation } from '../characters/character-simulation';
import { rotate } from '../characters/math';
import { CombatGeometry } from './combat-geometry';
import { HOLD_BREAK_DISTANCE, holdForce } from './grab-hold';
import { findHeadPoopTarget } from './head-poop';

export interface CombatActor {
  id: string;
  character: CharacterSimulation;
  respawning: boolean;
}
/** Head poops score at once; trap owners keep the credit for a later fall. */
export type HitKind = 'normal' | 'trap' | 'head-poop';
interface State extends CombatStateSnapshot {
  lastSeq: number;
  wasDowned: boolean;
  /** Where a held actor is turned, so its back stays towards the holder. */
  heldHeading?: number;
}
/** The arms still catch somebody who steps into them this soon after closing. */
const GRAB_WINDOW = 0.15;
/** Struggling fades, so only quick presses break free. */
const ESCAPE_DECAY = 0.2;
/** Presses left over from an escape must not start a grab. */
const ESCAPE_GRAB_LOCK = 0.6;
function state(): State {
  return {
    cooldowns: { pee: 0, vomit: 0, trap: 0, dash: 0 },
    channeling: false,
    channelRemaining: 0,
    windup: null,
    stunRemaining: 0,
    trappedRemaining: 0,
    immunityRemaining: 0,
    airDashUsed: false,
    airPoopUsed: false,
    lastSeq: -1,
    wasDowned: false,
  };
}
export class CombatSystem {
  readonly config: Readonly<CombatConfig>;
  private readonly states = new Map<string, State>();
  private readonly uses: Record<string, Record<Ability, number>> = {};
  private traps: TrapSnapshot[] = [];
  private streams: StreamSnapshot[] = [];
  private events: CombatEvent[] = [];
  private nextId = 0;
  constructor(
    private readonly geometry: CombatGeometry,
    config: Partial<CombatConfig> = {},
    private readonly onHit: (
      victim: string,
      attacker: string,
      kind: HitKind,
    ) => void = () => {},
    /** False while the hands are busy, or the same key picks the loot up. */
    private readonly handsFree: (id: string) => boolean = () => true,
  ) {
    this.config = Object.freeze({ ...DEFAULT_COMBAT, ...config });
    validateCombat(this.config);
  }
  private get(id: string): State {
    let s = this.states.get(id);
    if (!s) {
      s = state();
      this.states.set(id, s);
    }
    return s;
  }
  control(
    id: string,
    input?: PlayerInput,
  ): {
    stunned: boolean;
    rooted: boolean;
    movementScale: number;
    aiming: boolean;
    heading?: number;
  } {
    const s = this.get(id);
    return {
      stunned: s.stunRemaining > 0 || !!s.grabbedBy || !!s.grabMiss,
      rooted: (s.trappedRemaining ?? 0) > 0 || !!s.grabMiss,
      ...(s.grabbedBy && s.heldHeading !== undefined
        ? { heading: s.heldHeading }
        : {}),
      aiming:
        !!s.grab ||
        s.channeling ||
        s.windup?.ability === 'vomit' ||
        (!!input?.abilities?.peeHeld && s.cooldowns.pee === 0) ||
        (!!input?.abilities?.vomitPressed && s.cooldowns.vomit === 0),
      movementScale:
        s.windup?.ability === 'vomit'
          ? this.config.vomitMobility
          : s.channeling
            ? this.config.peeMobility
            : s.grab
              ? this.config.grabMobility
              : 1,
    };
  }
  actorState(id: string): CombatStateSnapshot {
    const s = this.get(id);
    return {
      ...s,
      cooldowns: { ...s.cooldowns },
      windup: s.windup ? { ...s.windup } : null,
      ...(s.grab ? { grab: { ...s.grab } } : {}),
    };
  }
  private stopChannel(s: State): void {
    if (s.channeling) s.cooldowns.pee = this.config.peeCooldown;
    s.channeling = false;
    s.channelRemaining = 0;
  }
  private use(id: string, ability: Ability): void {
    this.uses[id] ??= { pee: 0, vomit: 0, trap: 0, dash: 0 };
    this.uses[id][ability]++;
  }
  step(
    dt: number,
    actors: readonly CombatActor[],
    commands: ReadonlyMap<string, PlayerInput | undefined>,
  ): void {
    this.streams = [];
    this.events = this.events
      .map((event) => ({ ...event, remaining: event.remaining - dt }))
      .filter((event) => event.remaining > 0);
    for (const actor of actors) {
      const s = this.get(actor.id);
      const body = actor.character.snapshot();
      if (s.vomitCharging && !s.windup) {
        s.vomitCharging = false;
        s.vomitCharge = 0;
        s.cooldowns.vomit = this.config.vomitCooldown;
      }
      for (const ability of Object.keys(s.cooldowns) as Ability[])
        s.cooldowns[ability] = Math.max(0, s.cooldowns[ability] - dt);
      s.grabCooldown = Math.max(0, (s.grabCooldown ?? 0) - dt);
      s.stunRemaining = Math.max(0, s.stunRemaining - dt);
      s.immunityRemaining = Math.max(0, s.immunityRemaining - dt);
      if (s.trappedRemaining) {
        s.trappedRemaining = Math.max(0, s.trappedRemaining - dt);
        // Leaves time to walk away from another trap beside the first one.
        if (s.trappedRemaining === 0)
          s.immunityRemaining = Math.max(
            s.immunityRemaining,
            this.config.stunImmunity,
          );
      }
      if (body.state === 'downed' || body.state === 'recovering')
        s.wasDowned = true;
      else if (s.wasDowned && body.grounded) {
        s.immunityRemaining = Math.max(
          s.immunityRemaining,
          this.config.stunImmunity,
        );
        s.wasDowned = false;
      }
      if (body.grounded) {
        s.airDashUsed = false;
        s.airPoopUsed = false;
      }
      let input = commands.get(actor.id);
      if (input) {
        validateInput(input);
        if (input.seq <= s.lastSeq) input = undefined;
        else s.lastSeq = input.seq;
      }
      const request = input?.abilities ?? NO_ABILITIES;
      let acted = false;
      const eligible =
        !actor.respawning &&
        !['downed', 'recovering', 'fallen', 'hanging'].includes(body.state) &&
        s.stunRemaining === 0 &&
        !s.grabbedBy;
      if (!eligible) {
        this.release(s);
        delete s.grabMiss;
        if (s.grabbedBy) this.struggle(actor, s, actors, dt, input);
        this.stopChannel(s);
        if (s.vomitCharging) s.cooldowns.vomit = this.config.vomitCooldown;
        s.vomitCharging = false;
        s.vomitCharge = 0;
        s.windup = null;
        continue;
      }
      if (s.grab) {
        // Both hands are busy: no other ability until the enemy leaves them.
        this.holdOrKick(actor, s, actors, dt, input?.grabPressed);
        continue;
      }
      if (s.grabMiss) {
        s.grabMiss = Math.max(0, s.grabMiss - dt);
        if (
          s.grabMiss > this.config.grabMissSeconds - GRAB_WINDOW &&
          this.grab(actor, s, actors)
        )
          continue;
        if (s.grabMiss === 0) delete s.grabMiss;
        continue;
      }
      if (
        input?.grabPressed &&
        !s.windup &&
        s.grabCooldown === 0 &&
        this.handsFree(actor.id)
      ) {
        if (!this.grab(actor, s, actors)) this.missGrab(actor, s);
        continue;
      }
      if (s.windup?.ability === 'vomit' && s.vomitCharging) {
        s.vomitCharge = Math.min(
          1,
          (s.vomitCharge ?? 0) + dt / this.config.vomitChargeSeconds,
        );
        if (!request.vomitHeld) {
          s.vomitCharging = false;
          s.cooldowns.vomit = this.config.vomitCooldown;
        }
      }
      if (s.windup && !s.vomitCharging) {
        s.windup.remaining -= dt;
        if (s.windup.remaining <= 0) {
          const ability = s.windup.ability;
          s.windup = null;
          if (ability === 'vomit') this.vomit(actor, actors);
          else this.plant(actor);
        }
      }
      if (!s.windup && request.vomitPressed && s.cooldowns.vomit === 0) {
        acted = true;
        this.stopChannel(s);
        s.windup = { ability: 'vomit', remaining: this.config.vomitWindup };
        s.vomitCharging = request.vomitHeld === true;
        s.vomitCharge = 0;
        s.cooldowns.vomit = s.vomitCharging ? 0 : this.config.vomitCooldown;
        this.use(actor.id, 'vomit');
      } else if (
        !s.windup &&
        request.trapPressed &&
        s.cooldowns.trap === 0 &&
        body.grounded
      ) {
        acted = true;
        this.stopChannel(s);
        s.windup = { ability: 'trap', remaining: this.config.trapWindup };
        s.cooldowns.trap = this.config.trapCooldown;
        this.use(actor.id, 'trap');
      } else if (
        !s.windup &&
        request.dashPressed &&
        s.cooldowns.dash === 0 &&
        (body.grounded || !s.airDashUsed)
      ) {
        acted = true;
        this.stopChannel(s);
        this.dash(actor, actors, input);
        s.cooldowns.dash = this.config.dashCooldown;
        // Spending a dash, even on the takeoff tick, cannot grant a second aerial dash.
        s.airDashUsed = true;
        this.use(actor.id, 'dash');
      } else if (
        !s.windup &&
        request.headPoopArmed &&
        !body.grounded &&
        body.body.velocity.y < -HEAD_POOP_MIN_FALL_SPEED &&
        !s.airPoopUsed &&
        s.cooldowns.trap === 0 &&
        this.headPoop(actor, actors)
      ) {
        acted = true;
        this.stopChannel(s);
        s.airPoopUsed = true;
        s.cooldowns.trap = this.config.trapCooldown;
        this.use(actor.id, 'trap');
      }
      if (
        s.channeling &&
        (!request.peeHeld || s.windup || s.channelRemaining <= 0)
      )
        this.stopChannel(s);
      if (
        !s.channeling &&
        !s.windup &&
        !acted &&
        request.peeHeld &&
        s.cooldowns.pee === 0
      ) {
        s.channeling = true;
        s.channelRemaining = this.config.peeMaxSeconds;
        this.use(actor.id, 'pee');
      }
      if (s.channeling) {
        this.pee(actor, actors);
        s.channelRemaining = Math.max(0, s.channelRemaining - dt);
        if (s.channelRemaining === 0) this.stopChannel(s);
      }
    }
    this.updateTraps(dt, actors);
    // A later actor may stun an earlier channeler during the same fixed tick.
    this.streams = this.streams.filter(
      (stream) => this.get(stream.actorId).channeling,
    );
  }
  private direction(actor: CombatActor): Vector3 {
    const forward = rotate(actor.character.snapshot().body.rotation, {
      x: 0,
      y: 0,
      z: 1,
    });
    const length = Math.hypot(forward.x, forward.z) || 1;
    return { x: forward.x / length, y: 0, z: forward.z / length };
  }
  private targetPoint(actor: CombatActor): Vector3 {
    const snapshot = actor.character.snapshot();
    return snapshot.grip
      ? { ...snapshot.grip.anchor, y: snapshot.grip.anchor.y + 0.08 }
      : snapshot.body.position;
  }
  private grab(
    actor: CombatActor,
    s: State,
    actors: readonly CombatActor[],
  ): boolean {
    const own = actor.character.snapshot();
    let nearest: CombatActor | undefined;
    let best = Infinity;
    for (const target of actors) {
      if (target.id === actor.id || target.respawning) continue;
      const state = this.get(target.id);
      if (state.grabbedBy || state.immunityRemaining > 0) continue;
      const body = target.character.snapshot();
      const distance = grabDistance(own, body, this.config);
      if (
        distance === null ||
        distance >= best ||
        !this.geometry.visible(own.body.position, body.body.position)
      )
        continue;
      nearest = target;
      best = distance;
    }
    if (!nearest) return false;
    this.stopChannel(s);
    delete s.grabMiss;
    s.grabCooldown = 0;
    s.grab = { targetId: nearest.id, remaining: this.config.grabSeconds };
    const victim = this.get(nearest.id);
    victim.grabbedBy = actor.id;
    victim.grabEscape = 0;
    delete victim.grabMiss;
    if (victim.trappedRemaining) {
      // Lifting the enemy pulls its feet out of the trap.
      victim.trappedRemaining = 0;
      victim.stunRemaining = 0;
    }
    this.release(victim);
    this.stopChannel(victim);
    victim.windup = null;
    this.event(
      'grab',
      actor.id,
      nearest.character.snapshot().body.position,
      this.direction(actor),
      undefined,
      nearest.id,
    );
    this.onHit(nearest.id, actor.id, 'normal');
    return true;
  }
  /** Closing the arms on nobody leaves the actor exposed and spends the recharge. */
  private missGrab(actor: CombatActor, s: State): void {
    this.stopChannel(s);
    s.grabMiss = this.config.grabMissSeconds;
    s.grabCooldown = this.config.grabCooldown;
    this.event(
      'grab-miss',
      actor.id,
      actor.character.snapshot().body.position,
      this.direction(actor),
    );
  }
  /** Quick presses of the grab button fill a meter that breaks the hold. */
  private struggle(
    actor: CombatActor,
    s: State,
    actors: readonly CombatActor[],
    dt: number,
    input?: PlayerInput,
  ): void {
    const progress = Math.max(0, (s.grabEscape ?? 0) - ESCAPE_DECAY * dt);
    s.grabEscape = Math.min(
      1,
      progress + (input?.grabPressed ? 1 / this.config.grabEscapePresses : 0),
    );
    if (s.grabEscape < 1 - 1e-6) return;
    const holderId = s.grabbedBy!;
    const holder = actors.find((other) => other.id === holderId);
    this.release(this.get(holderId));
    s.immunityRemaining = Math.max(
      s.immunityRemaining,
      this.config.stunImmunity,
    );
    s.grabCooldown = Math.max(s.grabCooldown ?? 0, ESCAPE_GRAB_LOCK);
    const own = actor.character.snapshot().body.position;
    const away = holder
      ? this.direction(holder)
      : { ...this.direction(actor), y: 0 };
    // Both spring apart, so the freed actor can run.
    actor.character.applyImpact(
      { x: away.x * 160, y: 60, z: away.z * 160 },
      { x: 0, y: 0, z: 0 },
      false,
    );
    holder?.character.applyImpact(
      { x: -away.x * 160, y: 0, z: -away.z * 160 },
      { x: 0, y: 0, z: 0 },
      false,
    );
    this.event('grab-escape', actor.id, own, away, undefined, holderId);
  }
  /** Lets go without kicking. */
  private release(s: State): void {
    if (!s.grab) return;
    const victim = this.states.get(s.grab.targetId);
    if (victim) {
      delete victim.grabbedBy;
      delete victim.grabEscape;
      delete victim.heldHeading;
    }
    delete s.grab;
    s.grabCooldown = this.config.grabCooldown;
  }
  /** Carries the enemy with its back to the holder. Time, or the button, kicks it. */
  private holdOrKick(
    actor: CombatActor,
    s: State,
    actors: readonly CombatActor[],
    dt: number,
    kickNow = false,
  ): void {
    const targetId = s.grab!.targetId;
    const target = actors.find((other) => other.id === targetId);
    const own = actor.character.snapshot().body;
    const body = target?.character.snapshot().body;
    if (
      !target ||
      !body ||
      target.respawning ||
      Math.hypot(
        body.position.x - own.position.x,
        body.position.y - own.position.y,
        body.position.z - own.position.z,
      ) > HOLD_BREAK_DISTANCE ||
      !this.geometry.visible(own.position, body.position)
    ) {
      this.release(s);
      return;
    }
    const direction = this.direction(actor);
    this.get(targetId).heldHeading = Math.atan2(direction.x, direction.z);
    s.grab!.remaining -= dt;
    if (s.grab!.remaining > 0 && !kickNow) {
      target.character.addCombatForce(
        holdForce(own, body, direction, target.character.config),
      );
      return;
    }
    this.release(s);
    target.character.applyImpact(
      {
        x: direction.x * this.config.grabThrow,
        y: this.config.grabLift,
        z: direction.z * this.config.grabThrow,
      },
      { x: direction.z * 14, y: 0, z: -direction.x * 14 },
      true,
    );
    this.event('kick', actor.id, body.position, direction, undefined, targetId);
    this.onHit(targetId, actor.id, 'normal');
  }
  private pee(actor: CombatActor, actors: readonly CombatActor[]): void {
    const origin = actor.character.snapshot().body.position;
    const direction = this.direction(actor);
    const range = this.geometry.distance(
      origin,
      direction,
      this.config.peeRange,
    );
    let nearest: CombatActor | undefined;
    let hitDistance = range;
    for (const target of actors) {
      if (target.id === actor.id || target.respawning) continue;
      const p = this.targetPoint(target);
      const dx = p.x - origin.x;
      const dz = p.z - origin.z;
      const along = dx * direction.x + dz * direction.z;
      const lateral = Math.abs(dx * direction.z - dz * direction.x);
      if (
        along >= 0 &&
        along < hitDistance &&
        lateral < this.config.peeWidth &&
        Math.abs(p.y - origin.y) < 0.9 &&
        this.geometry.visible(origin, p)
      ) {
        nearest = target;
        hitDistance = along;
      }
    }
    if (nearest) {
      this.onHit(nearest.id, actor.id, 'normal');
      nearest.character.addCombatForce({
        x: direction.x * this.config.peeAcceleration * 60,
        y: 0,
        z: direction.z * this.config.peeAcceleration * 60,
      });
    }
    this.streams.push({
      actorId: actor.id,
      origin: { ...origin },
      end: {
        x: origin.x + direction.x * hitDistance,
        y: origin.y,
        z: origin.z + direction.z * hitDistance,
      },
    });
  }
  private vomit(actor: CombatActor, actors: readonly CombatActor[]): void {
    const origin = actor.character.snapshot().body.position;
    const direction = this.direction(actor);
    const charge = this.get(actor.id).vomitCharge ?? 0;
    const range = this.config.vomitRange * (1 + charge);
    const impulse = this.config.vomitImpulse * (1 + charge * 1.5);
    this.event('vomit', actor.id, origin, direction, range);
    for (const target of actors) {
      if (target.id === actor.id || target.respawning) continue;
      const p = this.targetPoint(target);
      const dx = p.x - origin.x;
      const dz = p.z - origin.z;
      const distance = Math.hypot(dx, dz);
      if (
        distance < 0.001 ||
        distance > range ||
        Math.abs(p.y - origin.y) > 1 ||
        (dx * direction.x + dz * direction.z) / distance <
          Math.cos(this.config.vomitHalfAngle) ||
        !this.geometry.visible(origin, p)
      )
        continue;
      const s = this.get(target.id);
      if (s.immunityRemaining > 0) continue;
      s.stunRemaining = Math.max(s.stunRemaining, this.config.vomitStun);
      s.immunityRemaining = this.config.vomitStun + this.config.stunImmunity;
      this.stopChannel(s);
      s.windup = null;
      target.character.applyImpact(
        {
          x: (dx / distance) * impulse,
          y: 0,
          z: (dz / distance) * impulse,
        },
        { x: 0, y: 0, z: 0 },
        false,
      );
      this.onHit(target.id, actor.id, 'normal');
    }
  }
  private headPoop(
    actor: CombatActor,
    actors: readonly CombatActor[],
  ): boolean {
    const own = actor.character.snapshot();
    const hit = findHeadPoopTarget(
      own,
      actors
        .filter((target) => target.id !== actor.id)
        .map((target) => ({
          id: target.id,
          character: target.character.snapshot(),
          available:
            !target.respawning && this.get(target.id).immunityRemaining === 0,
        })),
      this.config,
      this.geometry,
    );
    if (!hit) return false;
    this.events.push({
      id: this.nextId++,
      kind: 'head-poop',
      actorId: actor.id,
      targetId: hit.id,
      position: { ...hit.head },
      direction: { x: 0, y: -1, z: 0 },
      remaining: 2.5,
    });
    const target = actors.find((other) => other.id === hit.id)!;
    const victim = target.character.snapshot();
    const grip = victim.grip;
    // A hanging victim receives an outward push, away from the supporting lip.
    const dx = grip
      ? victim.body.position.x - grip.anchor.x
      : hit.head.x - own.body.position.x;
    const dz = grip
      ? victim.body.position.z - grip.anchor.z
      : hit.head.z - own.body.position.z;
    const length = Math.hypot(dx, dz);
    const side = grip ? 0.6 : 0.25;
    const direction =
      length > 0.01
        ? { x: dx / length, z: dz / length }
        : this.direction(actor);
    target.character.applyImpact(
      {
        x: direction.x * this.config.headPoopImpulse * side,
        y: -this.config.headPoopImpulse,
        z: direction.z * this.config.headPoopImpulse * side,
      },
      { x: 18, y: 0, z: -18 },
      true,
    );
    const state = this.get(target.id);
    state.stunRemaining = Math.max(
      state.stunRemaining,
      this.config.headPoopStun,
    );
    state.immunityRemaining =
      this.config.headPoopStun + this.config.stunImmunity;
    state.windup = null;
    this.stopChannel(state);
    actor.character.rebound(this.config.headPoopBounceHeight);
    this.onHit(target.id, actor.id, 'head-poop');
    return true;
  }
  private plant(actor: CombatActor): void {
    const body = actor.character.snapshot();
    if (!body.grounded) return;
    const direction = this.direction(actor);
    const position = this.geometry.ground({
      x:
        body.body.position.x -
        direction.x *
          (actor.character.config.radius + this.config.trapRadius + 0.25),
      y: body.body.position.y,
      z:
        body.body.position.z -
        direction.z *
          (actor.character.config.radius + this.config.trapRadius + 0.25),
    });
    if (!position) return;
    while (
      this.traps.filter((trap) => trap.ownerId === actor.id).length >=
      this.config.trapLimit
    ) {
      const oldest = this.traps.find((trap) => trap.ownerId === actor.id)!;
      this.traps = this.traps.filter((trap) => trap.id !== oldest.id);
    }
    this.traps.push({
      id: this.nextId++,
      ownerId: actor.id,
      position,
      remaining: this.config.trapLife,
      age: 0,
    });
  }
  private updateTraps(dt: number, actors: readonly CombatActor[]): void {
    this.traps = this.traps.filter((trap) => {
      trap.remaining -= dt;
      trap.age += dt;
      if (trap.remaining <= 0) return false;
      if (trap.age < this.config.trapArmSeconds) return true;
      for (const actor of actors) {
        const body = actor.character.snapshot();
        const victimState = this.get(actor.id);
        if (
          actor.respawning ||
          victimState.immunityRemaining > 0 ||
          (victimState.trappedRemaining ?? 0) > 0 ||
          ['downed', 'recovering'].includes(body.state) ||
          (!body.grounded && !body.grip) ||
          (actor.id === trap.ownerId && trap.age < this.config.trapOwnerGrace)
        )
          continue;
        const p = this.targetPoint(actor);
        const dx = p.x - trap.position.x;
        const dz = p.z - trap.position.z;
        const distance = Math.hypot(dx, dz);
        if (
          distance > this.config.trapRadius + actor.character.config.radius ||
          Math.abs(p.y - trap.position.y) > 1 ||
          !this.geometry.visible(
            { ...trap.position, y: trap.position.y + 0.3 },
            p,
          )
        )
          continue;
        if (body.grip) {
          // Hands on the lip slip off: there are no feet to hold.
          const direction = this.direction(actor);
          actor.character.applyImpact(
            {
              x: direction.x * this.config.trapImpulse,
              y: 0,
              z: direction.z * this.config.trapImpulse,
            },
            { x: 16, y: 0, z: -16 },
            true,
          );
          victimState.immunityRemaining = this.config.stunImmunity;
        } else {
          // Stays open to other hits, so rivals can push or poop on the victim.
          victimState.trappedRemaining = this.config.trapHoldSeconds;
          victimState.stunRemaining = Math.max(
            victimState.stunRemaining,
            this.config.trapHoldSeconds,
          );
        }
        this.stopChannel(victimState);
        victimState.windup = null;
        this.event('trap-trigger', actor.id, trap.position, {
          x: 0,
          y: 1,
          z: 0,
        });
        this.onHit(actor.id, trap.ownerId, 'trap');
        return false;
      }
      return true;
    });
  }
  private dash(
    actor: CombatActor,
    actors: readonly CombatActor[],
    input?: PlayerInput,
  ): void {
    const body = actor.character.snapshot();
    const origin = body.body.position;
    const direction = dashDirection(
      input?.moveX ?? 0,
      input?.moveZ ?? 0,
      body.facing,
    );
    const momentum = this.config.dashSpeed * (actor.character.config.mass + 4);
    actor.character.applyPropulsion({
      x: direction.x * momentum,
      y: 0,
      z: direction.z * momentum,
    });
    this.event('dash', actor.id, origin, direction);
    for (const target of actors) {
      if (target.id === actor.id || target.respawning) continue;
      const p = this.targetPoint(target);
      const distance = Math.hypot(p.x - origin.x, p.z - origin.z);
      if (
        distance < 0.001 ||
        distance > this.config.dashRadius ||
        Math.abs(p.y - origin.y) > 1.2 ||
        !this.geometry.visible(origin, p)
      )
        continue;
      target.character.applyImpact(
        {
          x: ((p.x - origin.x) / distance) * this.config.dashKnockback,
          y: 25,
          z: ((p.z - origin.z) / distance) * this.config.dashKnockback,
        },
        { x: 0, y: 0, z: 0 },
        false,
      );
      this.onHit(target.id, actor.id, 'normal');
    }
  }
  private event(
    kind: CombatEvent['kind'],
    actorId: string,
    position: Vector3,
    direction: Vector3,
    range?: number,
    targetId?: string,
  ): void {
    this.events.push({
      id: this.nextId++,
      kind,
      actorId,
      position: { ...position },
      direction,
      ...(range !== undefined ? { range } : {}),
      ...(targetId !== undefined ? { targetId } : {}),
      remaining: 0.35,
    });
  }
  clearActor(id: string): void {
    const own = this.states.get(id);
    if (own) this.release(own);
    if (own?.grabbedBy) this.release(this.get(own.grabbedBy));
    this.states.delete(id);
    this.events = this.events.filter(
      (event) => event.actorId !== id && event.targetId !== id,
    );
    this.traps = this.traps.filter((trap) => trap.ownerId !== id);
    this.streams = this.streams.filter((stream) => stream.actorId !== id);
  }
  reset(): void {
    this.states.clear();
    this.traps = [];
    this.streams = [];
    this.events = [];
    this.nextId = 0;
    for (const key of Object.keys(this.uses)) delete this.uses[key];
  }
  snapshot(): CombatSnapshot {
    const actors: Record<string, CombatStateSnapshot> = {};
    for (const [id, s] of this.states)
      actors[id] = {
        cooldowns: { ...s.cooldowns },
        vomitCharging: !!s.vomitCharging,
        vomitCharge: s.vomitCharge ?? 0,
        channeling: s.channeling,
        channelRemaining: s.channelRemaining,
        windup: s.windup ? { ...s.windup } : null,
        stunRemaining: s.stunRemaining,
        trappedRemaining: s.trappedRemaining ?? 0,
        immunityRemaining: s.immunityRemaining,
        airDashUsed: s.airDashUsed,
        airPoopUsed: s.airPoopUsed ?? false,
        grabCooldown: s.grabCooldown ?? 0,
        ...(s.grabMiss ? { grabMiss: s.grabMiss } : {}),
        ...(s.grabEscape ? { grabEscape: s.grabEscape } : {}),
        ...(s.grab ? { grab: { ...s.grab } } : {}),
        ...(s.grabbedBy ? { grabbedBy: s.grabbedBy } : {}),
      };
    return {
      config: this.config,
      actors,
      traps: this.traps.map((trap) => ({
        ...trap,
        position: { ...trap.position },
      })),
      streams: this.streams.map((stream) => ({
        ...stream,
        origin: { ...stream.origin },
        end: { ...stream.end },
      })),
      events: this.events.map((event) => ({
        ...event,
        position: { ...event.position },
        direction: { ...event.direction },
      })),
      uses: Object.fromEntries(
        Object.entries(this.uses).map(([id, counts]) => [id, { ...counts }]),
      ),
    };
  }
}
