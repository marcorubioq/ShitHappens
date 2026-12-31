import type {
  CharacterSnapshot,
  CombatEvent,
  CombatStateSnapshot,
} from '@sh/shared';

export interface CharacterPose {
  mode:
    | 'stun'
    | 'grabbed'
    | 'idle'
    | 'walk'
    | 'run'
    | 'takeoff'
    | 'rise'
    | 'fall'
    | 'land'
    | 'pee'
    | 'vomit'
    | 'trap'
    | 'rebound'
    | 'ragdoll'
    | 'recover'
    | 'hang';
  stretch: number;
  lean: number;
  roll: number;
  bob: number;
  swing: number[];
  spread: number;
  mouth: number;
  gait: number;
  /** 0 walks normally; 1 sprints leaning forward with both arms trailing behind. */
  run: number;
  /** Height in metres of the left and right foot during a step. */
  lift: number[];
}
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

/** Presentation-only state machine. Never writes the snapshot, colliders or movement. */
export class CharacterAnimation {
  private phase = 0;
  private clock = 0;
  private lastTick = -1;
  private grounded: boolean | null = null;
  private lastJumps = 0;
  private takeoff = 0;
  private landing = 0;
  private impact = 0;
  private burst = 0;
  private eventId = -1;
  private previousVy = 0;
  private pose: CharacterPose = this.neutral();

  private neutral(): CharacterPose {
    return {
      mode: 'idle',
      stretch: 1,
      lean: 0,
      roll: 0,
      bob: 0,
      swing: [0, 0, 0, 0],
      spread: 0,
      mouth: 1,
      gait: 0,
      run: 0,
      lift: [0, 0],
    };
  }
  reset() {
    this.phase =
      this.clock =
      this.takeoff =
      this.landing =
      this.impact =
      this.burst =
        0;
    this.lastTick = this.eventId = -1;
    this.grounded = null;
    this.lastJumps = 0;
    this.previousVy = 0;
    this.pose = this.neutral();
  }
  update(
    body: CharacterSnapshot,
    dt: number,
    combat?: CombatStateSnapshot,
    event?: CombatEvent,
  ): CharacterPose {
    if (body.tick < this.lastTick) this.reset();
    if (dt <= 0) return this.pose;
    dt = Math.min(dt, 0.05);
    this.clock += dt;
    const speed = Math.hypot(body.body.velocity.x, body.body.velocity.z);
    if (this.grounded !== null && body.grounded && !this.grounded)
      this.landing = clamp(-this.previousVy / 9, 0.25, 1);
    if (body.jumps > this.lastJumps && this.grounded !== null) this.takeoff = 1;
    if (event && event.id > this.eventId) {
      this.eventId = event.id;
      if (event.kind === 'vomit') this.burst = 1;
      if (event.kind === 'head-poop') this.impact = 1;
    }
    this.grounded = body.grounded;
    this.lastJumps = body.jumps;
    this.previousVy = body.body.velocity.y;
    this.lastTick = body.tick;
    this.takeoff = Math.max(0, this.takeoff - dt * 8);
    this.landing = Math.max(0, this.landing - dt * 4);
    this.burst = Math.max(0, this.burst - dt * 3);
    this.impact = Math.max(0, this.impact - dt * 4);
    const desired = this.neutral();
    const passive = body.state === 'downed' || body.state === 'fallen';
    if (passive) {
      desired.mode = 'ragdoll';
      desired.mouth = 2;
    } else if (body.grip) {
      desired.mode = 'hang';
      desired.spread = 0.15;
      desired.mouth = 1.7;
      desired.swing = [-2.4, -2.4, 0.15, -0.15];
    } else if (body.state === 'recovering') {
      desired.mode = 'recover';
      desired.stretch = 0.91;
      desired.swing = [-0.8, -0.8, 0.25, -0.25];
      desired.spread = 0.4;
    } else {
      if (body.grounded) {
        const gait =
          (combat?.stunRemaining ?? 0) > 0 ? 0 : clamp(speed / 5, 0, 1);
        this.phase += Math.min(speed, 8) * dt * 3.6;
        desired.gait = gait;
        desired.mode = gait > 0.08 ? 'walk' : 'idle';
        const forward =
          body.body.velocity.x * Math.sin(body.facing) +
          body.body.velocity.z * Math.cos(body.facing);
        // Strafing, backing up and slow walking keep the ordinary steps.
        const busy = !!combat?.channeling || !!combat?.windup || this.burst > 0;
        desired.run = busy || gait === 0 ? 0 : clamp((forward - 3) / 2, 0, 1);
        if (desired.run > 0.5) desired.mode = 'run';
        const stride = Math.sin(this.phase) * gait;
        desired.swing = [
          -stride * 0.6,
          stride * 0.6,
          stride * 0.85,
          -stride * 0.85,
        ];
        // A foot leaves the floor on its way forward and plants on its way back.
        const step = Math.cos(this.phase) * (0.09 * gait + 0.07 * desired.run);
        desired.lift = [Math.max(0, -step), Math.max(0, step)];
        desired.bob = Math.abs(Math.sin(this.phase)) * 0.045 * gait;
        desired.roll = Math.sin(this.phase) * 0.055 * gait;
        desired.lean = 0.06 * gait;
        desired.stretch =
          1 +
          Math.cos(this.phase * 2) * 0.025 * gait +
          Math.sin(this.clock * 2.4) * 0.008 * (1 - gait);
      } else {
        const vy = body.body.velocity.y;
        desired.mode = body.rebounding ? 'rebound' : vy > 0.3 ? 'rise' : 'fall';
        desired.stretch = vy > 0 ? 1.08 : 1.03;
        desired.swing =
          vy > 0 ? [-0.7, -0.7, 0.5, -0.25] : [-1.5, -1.5, 0.2, -0.2];
        desired.spread = vy > 0 ? 0.25 : 0.65;
        desired.mouth = vy < -2 ? 2.5 : 1.3;
      }
      if (combat?.channeling) {
        desired.mode = 'pee';
        desired.lean = -0.1;
        desired.spread = 0.15;
        desired.swing[0] = -0.8;
        desired.swing[1] = -0.8;
        desired.roll += Math.sin(this.clock * 30) * 0.012;
      }
      if (combat?.windup?.ability === 'vomit' || this.burst > 0) {
        desired.mode = 'vomit';
        desired.lean = this.burst > 0 ? 0.23 : -0.09;
        desired.stretch *= this.burst > 0 ? 0.95 : 1.04;
        desired.swing[0] = -0.95;
        desired.swing[1] = -0.95;
        desired.mouth = this.burst > 0 ? 5 : 2;
      } else if (combat?.windup?.ability === 'trap') {
        desired.mode = 'trap';
        desired.stretch = 0.83;
        desired.lean = 0.12;
        desired.swing = [-0.6, -0.6, 0.4, -0.4];
        desired.spread = 0.5;
      }
      if (this.takeoff > 0 && !body.grounded) {
        desired.mode = body.rebounding ? 'rebound' : 'takeoff';
        desired.stretch = 1.1 - this.takeoff * 0.24;
      }
      if (this.landing > 0.05 && body.grounded) {
        desired.mode = 'land';
        desired.stretch -= this.landing * 0.18;
        desired.spread += this.landing * 0.3;
      }
      if (this.impact > 0) {
        desired.stretch += this.impact * 0.1;
        desired.spread = 0.55;
      }
    }
    if (
      !passive &&
      !body.grip &&
      body.state !== 'recovering' &&
      (combat?.stunRemaining ?? 0) > 0
    ) {
      desired.mode = 'stun';
      desired.gait = 0;
      desired.run = 0;
      desired.lift = [0, 0];
      desired.spread = 0.5;
      desired.mouth = 2.5;
      desired.swing = [-0.45, -0.45, 0, 0];
      desired.roll = Math.sin(this.clock * 26) * 0.025;
    }
    if (!passive && !body.grip && combat?.grabbedBy) {
      const flail = Math.sin(this.clock * 17);
      desired.mode = 'grabbed';
      desired.gait = 0;
      desired.stretch = 1.04;
      desired.lift = [0, 0];
      desired.lean = -0.12;
      desired.roll = Math.sin(this.clock * 9) * 0.12;
      desired.spread = 0.6;
      desired.mouth = 2.8;
      desired.swing = [
        -1.6 + flail * 0.5,
        -1.6 - flail * 0.5,
        flail * 0.9,
        -flail * 0.9,
      ];
    }
    const alpha = 1 - Math.exp(-18 * dt);
    for (const key of [
      'stretch',
      'lean',
      'roll',
      'bob',
      'spread',
      'mouth',
      'gait',
      'run',
    ] as const)
      this.pose[key] += (desired[key] - this.pose[key]) * alpha;
    for (let i = 0; i < 4; i++)
      this.pose.swing[i]! += (desired.swing[i]! - this.pose.swing[i]!) * alpha;
    for (let i = 0; i < 2; i++)
      this.pose.lift[i]! += (desired.lift[i]! - this.pose.lift[i]!) * alpha;
    this.pose.mode = desired.mode;
    return this.pose;
  }
}
