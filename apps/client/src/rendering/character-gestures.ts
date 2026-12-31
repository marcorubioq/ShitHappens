import type { CharacterSnapshot, CombatStateSnapshot } from '@sh/shared';

export interface GestureContext {
  celebration?: 'dance' | 'jump' | 'idle';
  edge?: boolean;
  kos?: number;
  selfDash?: boolean;
}
export interface GesturePose {
  name:
    | 'neutral'
    | 'brake'
    | 'turn'
    | 'edge'
    | 'hit'
    | 'hang'
    | 'climb'
    | 'rebound'
    | 'victory'
    | 'respawn'
    | 'relief';
  lean: number;
  roll: number;
  twist: number;
  bob: number;
  arms: number;
  kick: number;
  spread: number;
  cheek: number;
  eyes: number;
  smile: boolean;
}
const clamp = (v: number, limit: number) =>
  Math.max(-limit, Math.min(limit, v));

/** Secondary, interruptible visual gestures. No input consumption or physics writes. */
export class CharacterGestures {
  private time = 0;
  private initialized = false;
  private vx = 0;
  private vz = 0;
  private speed = 0;
  private facing = 0;
  private wasHanging = false;
  private pee = false;
  private kos = 0;
  private climb = 0;
  private victory = 0;
  private respawn = 0;
  private relief = 0;
  private hit = 0;
  private hitLean = 0;
  private hitRoll = 0;
  private rebound = 0;
  private wasRebounding = false;
  private pose: GesturePose = this.neutral();

  private neutral(): GesturePose {
    return {
      name: 'neutral',
      lean: 0,
      roll: 0,
      twist: 0,
      bob: 0,
      arms: 0,
      kick: 0,
      spread: 0,
      cheek: 0,
      eyes: 1,
      smile: false,
    };
  }
  reset(respawn = false) {
    this.time = 0;
    this.initialized = this.wasHanging = this.pee = this.wasRebounding = false;
    this.vx = this.vz = this.speed = this.facing = this.kos = 0;
    this.climb = this.victory = this.relief = this.hit = this.rebound = 0;
    this.respawn = respawn ? 0.9 : 0;
    this.pose = this.neutral();
  }
  update(
    body: CharacterSnapshot,
    dt: number,
    combat?: CombatStateSnapshot,
    context: GestureContext = {},
  ): GesturePose {
    if (dt <= 0) return this.pose;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const v = body.body.velocity,
      speed = Math.hypot(v.x, v.z);
    const passive = body.state === 'downed' || body.state === 'fallen';
    const attacking =
      !!combat?.channeling ||
      !!combat?.windup ||
      !!combat?.grab ||
      !!combat?.grabMiss;
    const available =
      !passive &&
      body.state !== 'recovering' &&
      !body.grip &&
      !(combat?.stunRemaining ?? 0) &&
      !combat?.grabbedBy;
    let braking = 0,
      turn = 0;
    if (this.initialized) {
      braking =
        body.grounded && available
          ? Math.max(0, (this.speed - speed) / dt - 4)
          : 0;
      const delta = Math.atan2(
        Math.sin(body.facing - this.facing),
        Math.cos(body.facing - this.facing),
      );
      turn = available && speed > 0.7 ? clamp(delta / dt, 6) : 0;
      const dx = v.x - this.vx,
        dz = v.z - this.vz;
      if (
        Math.hypot(dx, dz) > 1.1 &&
        !context.selfDash &&
        (body.state === 'unstable' ||
          passive ||
          (combat?.stunRemaining ?? 0) > 0)
      ) {
        this.hit = 0.32;
        const sin = Math.sin(body.facing),
          cos = Math.cos(body.facing);
        this.hitLean = clamp((dx * sin + dz * cos) * 0.045, 0.18);
        this.hitRoll = clamp(-(dx * cos - dz * sin) * 0.045, 0.18);
      }
      if (this.wasHanging && !body.grip && v.y > 1) this.climb = 0.5;
      if (body.rebounding && !this.wasRebounding) this.rebound = 0.45;
      if (this.pee && !combat?.channeling && available) this.relief = 0.65;
      if ((context.kos ?? 0) > this.kos) this.victory = 1.2;
    }
    this.initialized = true;
    this.vx = v.x;
    this.vz = v.z;
    this.speed = speed;
    this.facing = body.facing;
    this.wasHanging = !!body.grip;
    this.wasRebounding = !!body.rebounding;
    this.pee = !!combat?.channeling;
    this.kos = context.kos ?? 0;
    const pose = this.neutral();
    pose.cheek =
      combat?.windup?.ability === 'vomit'
        ? 1
        : combat?.windup?.ability === 'trap'
          ? 0.35
          : 0;
    if (braking > 0 && !attacking) {
      pose.name = 'brake';
      pose.lean = -Math.min(0.15, braking * 0.008);
      pose.arms = -0.25;
      pose.spread = 0.2;
    }
    if (Math.abs(turn) > 0.2 && !attacking) {
      pose.name = 'turn';
      pose.roll = -turn * 0.016;
      pose.twist = -turn * 0.012;
      pose.spread = 0.2;
    }
    if (context.edge && body.grounded && available && !attacking) {
      pose.name = 'edge';
      pose.roll = Math.sin(this.time * 12) * 0.065;
      pose.lean = -0.05;
      pose.arms = -0.3;
      pose.spread = 0.75;
      pose.eyes = 1.25;
    }
    if (this.hit > 0) {
      pose.name = 'hit';
      const fade = this.hit / 0.32;
      pose.lean += this.hitLean * fade;
      pose.roll += this.hitRoll * fade;
      pose.eyes = 0.65;
    }
    if (available && !attacking && this.relief > 0) {
      pose.name = 'relief';
      pose.lean = -0.06;
      pose.eyes = 0.65;
      pose.smile = true;
    }
    if (available && !attacking && this.victory > 0) {
      pose.name = 'victory';
      pose.smile = true;
      pose.eyes = 1.15;
      if (body.grounded && speed < 2) {
        pose.arms = -2.3;
        pose.spread = 0.25;
        pose.bob = Math.abs(Math.sin(this.time * 14)) * 0.035;
      }
    }
    if (available && this.respawn > 0) {
      pose.name = 'respawn';
      pose.eyes = 0.7;
      pose.arms = -0.3;
      pose.twist = Math.sin(this.time * 12) * 0.08;
    }
    if (available && this.rebound > 0) {
      pose.name = 'rebound';
      const kick = Math.sin((1 - this.rebound / 0.45) * Math.PI);
      pose.lean = -kick * 0.22;
      pose.twist = kick * 0.25;
      pose.kick = kick * 0.85;
      pose.arms = -0.6;
      pose.spread = 0.3;
    }
    if (body.grip) {
      pose.name = 'hang';
      pose.lean = Math.sin(this.time * 4) * 0.025;
      pose.eyes = 0.75;
      pose.cheek = 0.1;
      pose.kick = Math.sin(this.time * 5) * 0.2;
    } else if (available && this.climb > 0) {
      pose.name = 'climb';
      pose.arms = -1.4;
      pose.kick = Math.sin((1 - this.climb / 0.5) * Math.PI) * 0.7;
      pose.lean = 0.1;
      pose.eyes = 0.75;
    }
    if (passive) {
      pose.lean =
        pose.roll =
        pose.twist =
        pose.bob =
        pose.arms =
        pose.kick =
        pose.spread =
          0;
      pose.smile = false;
      pose.eyes = 0.6;
    }
    if (context.celebration) {
      pose.smile = true;
      pose.eyes = 1.05;
      if (context.celebration === 'dance') {
        pose.bob = Math.abs(Math.sin(this.time * 7)) * 0.06;
        pose.roll = Math.sin(this.time * 7) * 0.14;
        pose.twist = Math.sin(this.time * 3.5) * 0.3;
        pose.arms = -1.8 + Math.sin(this.time * 7) * 0.4;
        pose.kick = Math.sin(this.time * 7) * 0.65;
        pose.spread = 0.45;
      } else if (context.celebration === 'jump') {
        pose.bob = Math.max(0, Math.sin(this.time * 5)) * 0.48;
        pose.arms = -0.7;
        pose.kick = Math.sin(this.time * 5) * 0.18;
      }
    }
    for (const key of [
      'climb',
      'victory',
      'respawn',
      'relief',
      'hit',
      'rebound',
    ] as const)
      this[key] = Math.max(0, this[key] - dt);
    const alpha = 1 - Math.exp(-14 * dt);
    for (const key of [
      'lean',
      'roll',
      'twist',
      'bob',
      'arms',
      'kick',
      'spread',
      'cheek',
      'eyes',
    ] as const)
      pose[key] = this.pose[key] + (pose[key] - this.pose[key]) * alpha;
    if (passive)
      pose.lean =
        pose.roll =
        pose.twist =
        pose.bob =
        pose.arms =
        pose.kick =
        pose.spread =
          0;
    this.pose = pose;
    return pose;
  }
}
