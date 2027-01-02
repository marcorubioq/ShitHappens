import RAPIER from '@dimforge/rapier3d-compat';
import {
  DEFAULT_CHARACTER,
  validateCharacter,
  validateInput,
} from '@sh/shared';
import type {
  CharacterConfig,
  CharacterSnapshot,
  CharacterState,
  PlayerInput,
  Vector3,
} from '@sh/shared';
import { createLabWorld } from '../physics/lab-world';
import { balanceTorque, clampVector, rotate, turnTorque } from './math';
import { Ragdoll } from './ragdoll';

interface SpawnOptions {
  heading?: number;
  id?: string;
  position?: Vector3;
  groups?: number;
  ownsWorld?: boolean;
  killPlane?: number;
}

/** Seconds hanging before a jump can climb. */
export const LEDGE_CLIMB_WAIT = 0.5;
/** Metres the torso rises when climbing a clear lip. */
const LEDGE_CLIMB_HEIGHT = 2.2;
/** Metres of that rise before the inward push. */
const LEDGE_CLEAR_RISE = 1.3;
/** Metres from torso to anchor, and total m/s, beyond which a grab is refused. */
const LEDGE_MAX_DISTANCE = 2;
const LEDGE_MAX_SPEED = 16;

export class CharacterSimulation {
  private tick = 0;
  private disposed = false;
  private lastSeq = -1;
  private state: CharacterState = 'airborne';
  private grounded = false;
  private groundNormal: Vector3 = { x: 0, y: 1, z: 0 };
  private downTime = 0;
  private recoveryTime = 0;
  private recoveryAirTime = 0;
  private recoveryGrace = 0;
  private impactTime = 0;
  private selfPropelled = false;
  private jumpLock = 0;
  private jumps = 0;
  private coyoteTime = 0;
  private jumpBuffer = 0;
  private jumping = false;
  private rebounding = false;
  private facing = 0;
  private force: Vector3 = { x: 0, y: 0, z: 0 };
  private readonly ragdoll: Ragdoll;
  private grip: {
    anchor: Vector3;
    inward: Vector3;
    clear: number;
    jumpQueued: boolean;
    elapsed: number;
    body: RAPIER.RigidBody;
    joint: RAPIER.ImpulseJoint;
  } | null = null;
  private grabLock = 0;
  private climb: { inward: Vector3; delay: number } | null = null;
  private constructor(
    private readonly world: RAPIER.World,
    private readonly body: RAPIER.RigidBody,
    readonly config: Readonly<CharacterConfig>,
    private readonly spawn: Vector3,
    private readonly id: string,
    private readonly ownsWorld: boolean,
    private readonly killPlane: number,
    groups: number,
    private readonly spawnHeading = 0,
  ) {
    this.facing = spawnHeading;
    this.ragdoll = new Ragdoll(body, world, config, groups, id);
  }
  static async create(
    overrides: Partial<CharacterConfig> = {},
  ): Promise<CharacterSimulation> {
    const config = Object.freeze({ ...DEFAULT_CHARACTER, ...overrides });
    validateCharacter(config);
    const world = await createLabWorld(config);
    return CharacterSimulation.attach(world, config, { ownsWorld: true });
  }
  /** A local session prepares every actor, steps its shared world once, then finishes. */
  static attach(
    world: RAPIER.World,
    config: Readonly<CharacterConfig>,
    options: SpawnOptions = {},
  ): CharacterSimulation {
    const spawn = {
      ...(options.position ?? { x: 0, y: config.spawnHeight, z: 0 }),
    };
    const groups = options.groups ?? 0x00010002;
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spawn.x, spawn.y, spawn.z)
        .setLinearDamping(config.linearDamping)
        .setAngularDamping(config.angularDamping)
        .setCcdEnabled(true),
    );
    body.setSoftCcdPrediction(0.3);
    world.createCollider(
      RAPIER.ColliderDesc.capsule(config.halfSegment, config.radius)
        .setMass(config.mass)
        .setFriction(config.friction)
        .setRestitution(0)
        .setCollisionGroups(groups),
      body,
    );
    return new CharacterSimulation(
      world,
      body,
      config,
      spawn,
      options.id ?? 'player-0',
      options.ownsWorld ?? false,
      options.killPlane ?? -8,
      groups,
      options.heading ?? 0,
    );
  }
  step(input?: PlayerInput): void {
    if (!this.ownsWorld)
      throw new Error('Shared actors must be stepped by their session');
    this.prepareStep(input);
    this.world.step();
    this.finishStep();
  }
  prepareStep(
    input?: PlayerInput,
    modifiers: {
      stunned?: boolean;
      rooted?: boolean;
      aiming?: boolean;
      movementScale?: number;
      traction?: number;
      /** Turns the body even while it cannot act. */
      heading?: number;
    } = {},
  ): void {
    this.assertAlive();
    if (input) {
      validateInput(input);
      if (input.seq <= this.lastSeq) input = undefined;
      else this.lastSeq = input.seq;
    }
    const dt = this.config.fixedDelta;
    this.grabLock = Math.max(0, this.grabLock - dt);
    if (this.climb) {
      this.climb.delay -= dt;
      if (this.climb.delay <= 0) {
        const inward = this.climb.inward;
        const impulse = 240 * Math.sqrt(-this.config.gravity / 9.81);
        this.climb = null;
        this.applyImpact(
          { x: inward.x * impulse, y: 0, z: inward.z * impulse },
          { x: 0, y: 0, z: 0 },
          false,
        );
      }
    }
    if (this.grip) {
      // Capture at the current torso anchor, then pull the physical anchor toward the lip.
      // Avoids a new joint snapping a tilted torso and tearing its secondary joints apart.
      const current = this.grip.body.translation();
      const delta = {
        x: this.grip.anchor.x - current.x,
        y: this.grip.anchor.y - current.y,
        z: this.grip.anchor.z - current.z,
      };
      const length = Math.hypot(delta.x, delta.y, delta.z);
      const blend = length > 0 ? Math.min(1, (3 * dt) / length) : 0;
      this.grip.body.setNextKinematicTranslation({
        x: current.x + delta.x * blend,
        y: current.y + delta.y * blend,
        z: current.z + delta.z * blend,
      });
      this.grip.elapsed += dt;
      // A press during the short wait counts, so an early tap is never lost.
      if (input?.jumpPressed) this.grip.jumpQueued = true;
      if (this.grip.jumpQueued && this.gripReady()) {
        const { inward, clear } = this.grip;
        const g = -this.config.gravity;
        const speed = Math.sqrt(2 * g * (LEDGE_CLIMB_HEIGHT + clear));
        this.releaseLedge();
        this.applyImpact(
          {
            x: 0,
            y: (this.config.mass + 4) * speed,
            z: 0,
          },
          { x: 0, y: 0, z: 0 },
          false,
        );
        this.climb = {
          inward,
          // Pushes inward once the rise has cleared the lip and whatever stands on it.
          delay:
            (speed -
              Math.sqrt(speed ** 2 - 2 * g * (LEDGE_CLEAR_RISE + clear))) /
            g,
        };
      }
    }
    this.jumpLock = Math.max(0, this.jumpLock - dt);
    this.impactTime = Math.max(0, this.impactTime - dt);
    this.recoveryGrace = Math.max(0, this.recoveryGrace - dt);
    this.grounded = this.detectGround();
    if (this.grounded) {
      this.jumping = false;
      this.rebounding = false;
    }
    this.transition();
    const control =
      !modifiers.stunned &&
      !this.grip &&
      !['downed', 'recovering', 'fallen'].includes(this.state);
    this.coyoteTime = Math.max(0, this.coyoteTime - dt);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (!control) {
      this.coyoteTime = 0;
      this.jumpBuffer = 0;
    } else {
      if (this.grounded && this.jumpLock === 0)
        this.coyoteTime = this.config.jumpCoyoteTime;
      if (input?.jumpPressed) this.jumpBuffer = this.config.jumpBufferTime + dt;
    }
    const velocity = this.body.linvel();
    this.body.resetForces(false);
    this.body.resetTorques(false);
    this.force = { x: 0, y: 0, z: 0 };
    let aiming = false;
    const turned = modifiers.heading !== undefined;
    if (turned) this.facing = modifiers.heading!;
    // Sticky feet brake by force; an impact still slides the body before they grip again.
    if (modifiers.rooted && this.grounded && this.state !== 'downed') {
      const acceleration = clampVector(
        { x: -velocity.x * 40, y: 0, z: -velocity.z * 40 },
        this.impactTime > 0 ? 6 : 60,
      );
      this.force = {
        x: acceleration.x * this.config.mass,
        y: 0,
        z: acceleration.z * this.config.mass,
      };
      this.body.addForce(this.force, true);
    }
    if (control) {
      const x = input?.moveX ?? 0;
      const z = input?.moveZ ?? 0;
      const moving = Math.hypot(x, z) > 0.01;
      if (moving) this.facing = Math.atan2(x, z);
      aiming =
        modifiers.aiming ??
        !!(input?.abilities?.peeHeld || input?.abilities?.vomitPressed);
      if (input?.aim && aiming)
        this.facing = Math.atan2(input.aim.x, input.aim.z);
      const speed = this.config.speed * (modifiers.movementScale ?? 1);
      // Bounded acceleration, never a velocity assignment. Impacts retain priority.
      const strength =
        (this.grounded
          ? 1
          : this.rebounding && moving
            ? this.config.reboundAirControl
            : this.config.airControl) *
        (this.impactTime > 0 && !(this.selfPropelled && this.rebounding)
          ? 0.1
          : 1) *
        (modifiers.traction ?? 1);
      // Brake opposing momentum before accelerating into the requested direction.
      // Only ordinary grounded motion gets the boost; impacts and ice retain priority.
      const reversing =
        moving && this.grounded && x * velocity.x + z * velocity.z < -0.5;
      const reversal =
        reversing && this.impactTime === 0 ? this.config.reversalBraking : 1;
      const response = moving ? this.config.moveResponse : this.config.braking;
      const acceleration = clampVector(
        {
          x: (x * speed - velocity.x) * response,
          y: 0,
          z: (z * speed - velocity.z) * response,
        },
        this.config.acceleration * strength * reversal,
      );
      this.force = {
        x: acceleration.x * this.config.mass,
        y: 0,
        z: acceleration.z * this.config.mass,
      };
      this.body.addForce(this.force, true);
      if (
        (input?.jumpPressed || this.jumpBuffer > 0) &&
        (this.grounded || this.coyoteTime > 0) &&
        this.jumpLock === 0
      ) {
        this.jumpBuffer = 0;
        this.coyoteTime = 0;
        const speed = Math.sqrt(
          2 *
            -this.config.gravity *
            this.config.jumpGravityScale *
            this.config.jumpHeight,
        );
        this.body.applyImpulse(
          { x: 0, y: (speed - velocity.y) * (this.config.mass + 4), z: 0 },
          true,
        );
        this.jumpLock = 0.2;
        this.grounded = false;
        this.state = 'airborne';
        this.jumps++;
        this.jumping = true;
      }
    }
    if (this.state !== 'downed' && this.state !== 'fallen') {
      const recovery =
        this.state === 'recovering' ? Math.min(1, this.recoveryTime / 0.15) : 1;
      const assistance =
        this.state === 'recovering' || this.recoveryGrace > 0 ? 1.35 : 1;
      const slopeSupport =
        control &&
        this.grounded &&
        this.groundNormal.y < 0.98 &&
        this.impactTime === 0
          ? this.config.slopeBalance
          : 1;
      const gravityLoad = -this.config.gravity / 9.81;
      const torque = balanceTorque(
        this.body.rotation(),
        this.body.angvel(),
        this.config.balanceStrength *
          recovery *
          gravityLoad *
          assistance *
          slopeSupport,
        this.config.balanceDamping *
          Math.sqrt(gravityLoad) *
          Math.sqrt(assistance * slopeSupport),
        this.config.maxTorque * gravityLoad * assistance * slopeSupport,
      );
      if (
        (control || this.grip || turned) &&
        (this.impactTime === 0 || this.selfPropelled)
      ) {
        const aimSpeed =
          turned || (aiming && input?.aim) ? this.config.aimTurnSpeed : 1;
        torque.y = turnTorque(
          this.body.rotation(),
          this.body.angvel().y,
          this.facing,
          this.config.turnStrength * aimSpeed * aimSpeed,
          this.config.turnDamping * aimSpeed,
          this.config.maxTurnTorque * aimSpeed * aimSpeed,
        );
      }
      this.body.addTorque(torque, true);
    }
    if (
      (this.state === 'recovering' || this.recoveryGrace > 0) &&
      this.grounded &&
      this.impactTime === 0
    )
      this.clearRecoveryWall();
    const extraGravity = this.jumping
      ? this.config.gravity * (this.config.jumpGravityScale - 1)
      : 0;
    this.force.y = this.config.mass * extraGravity;
    if (extraGravity !== 0)
      this.body.addForce({ x: 0, y: this.force.y, z: 0 }, true);
    this.ragdoll.step(
      this.config.mode === 'active' ||
        (this.config.mode === 'hybrid' && this.state !== 'downed'),
      this.config,
      extraGravity,
    );
  }
  finishStep(): void {
    this.assertAlive();
    this.tick++;
    this.grounded = this.detectGround();
  }
  private detectGround(): boolean {
    this.groundNormal = { x: 0, y: 1, z: 0 };
    if (this.grip) return false;
    if (this.jumpLock > 0) return false;
    const p = this.body.translation();
    const up = rotate(this.body.rotation(), { x: 0, y: 1, z: 0 });
    const distance =
      this.config.radius + this.config.halfSegment * Math.abs(up.y) + 0.08;
    const r = this.config.radius * 0.6;
    return [
      [0, 0],
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ].some(([x = 0, z = 0]) => {
      const hit = this.world.castRayAndGetNormal(
        new RAPIER.Ray(
          { x: p.x + x, y: p.y, z: p.z + z },
          { x: 0, y: -1, z: 0 },
        ),
        distance,
        true,
        RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC,
      );
      if (!hit || hit.normal.y <= 0.65) return false;
      const v = this.body.linvel();
      const valid =
        v.y <= 0.7 ||
        (hit.normal.y < 0.98 &&
          Math.abs(
            v.x * hit.normal.x + v.y * hit.normal.y + v.z * hit.normal.z,
          ) < 0.9);
      if (valid) this.groundNormal = { ...hit.normal };
      return valid;
    });
  }
  private transition(): void {
    if (this.grip) {
      this.state = 'hanging';
      return;
    }
    const dt = this.config.fixedDelta;
    if (this.body.translation().y < this.killPlane) {
      this.state = 'fallen';
      return;
    }
    if (this.state === 'fallen') return;
    const up = rotate(this.body.rotation(), { x: 0, y: 1, z: 0 });
    const tilt = Math.acos(Math.max(-1, Math.min(1, up.y)));
    if (this.state === 'downed') {
      this.downTime += dt;
      if (
        this.downTime >= this.config.downSeconds &&
        this.grounded &&
        (Math.hypot(...Object.values(this.body.linvel())) < 3 ||
          (this.downTime >= this.config.downSeconds + 0.6 &&
            this.impactTime === 0))
      ) {
        this.state = 'recovering';
        this.recoveryTime = 0;
        this.recoveryAirTime = 0;
      }
      return;
    }
    if (this.state === 'recovering') {
      this.recoveryAirTime = this.grounded ? 0 : this.recoveryAirTime + dt;
      // A brief loss of the support ray while standing up must not restart the whole knockdown.
      if (this.recoveryAirTime > 0.18) {
        this.state = 'downed';
        this.downTime = this.config.downSeconds;
        return;
      }
      this.recoveryTime += dt;
      if (
        this.grounded &&
        this.recoveryTime >= this.config.recoverySeconds &&
        (tilt < 0.45 || this.recoveryTime >= this.config.recoverySeconds + 1)
      ) {
        this.state = tilt < 0.4 ? 'grounded' : 'unstable';
        this.recoveryGrace = 0.6;
      }
      return;
    }
    if (tilt > 1.1 && this.recoveryGrace === 0) {
      this.state = 'downed';
      this.downTime = 0;
      return;
    }
    this.state =
      this.impactTime > 0 || tilt > 0.4
        ? 'unstable'
        : this.grounded
          ? 'grounded'
          : 'airborne';
  }
  /** Small physical clearance force so the capsule can rotate upright beside static walls. */
  private clearRecoveryWall(): void {
    const velocity = this.body.linvel();
    if (Math.hypot(velocity.x, velocity.z) > 1.2) return;
    const origin = this.body.translation();
    const force = { x: 0, y: 0, z: 0 };
    for (const direction of [
      { x: 1, y: 0, z: 0 },
      { x: -1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      { x: 0, y: 0, z: -1 },
    ]) {
      const hit = this.world.castRayAndGetNormal(
        new RAPIER.Ray(origin, direction),
        this.config.radius + this.config.halfSegment + 0.12,
        true,
        RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC,
      );
      if (hit && Math.abs(hit.normal.y) < 0.4) {
        force.x += hit.normal.x * 4 * this.config.mass;
        force.z += hit.normal.z * 4 * this.config.mass;
      }
    }
    this.body.addForce(clampVector(force, this.config.mass * 6), true);
  }
  /** Debug-only external momentum, N·s and N·m·s. Never a movement input. */
  applyImpact(
    impulse: Vector3 = { x: 240, y: 120, z: 0 },
    torque: Vector3 = { x: 0, y: 0, z: -28 },
    knockdown = true,
  ): void {
    this.assertAlive();
    if (
      ![impulse.x, impulse.y, impulse.z, torque.x, torque.y, torque.z].every(
        Number.isFinite,
      ) ||
      Math.hypot(impulse.x, impulse.y, impulse.z) > 2000 ||
      Math.hypot(torque.x, torque.y, torque.z) > 200
    )
      throw new RangeError('Invalid debug impact');
    if (Math.hypot(impulse.x, impulse.y, impulse.z) > 0.01) this.releaseLedge();
    this.climb = null;
    this.selfPropelled = false;
    this.coyoteTime = 0;
    this.jumpBuffer = 0;
    this.body.applyImpulse(impulse, true);
    // External impacts keep their own gravity arc instead of inheriting jump assistance.
    this.jumping = false;
    this.rebounding = false;
    this.body.applyTorqueImpulse(torque, true);
    this.impactTime = this.config.impactGrace;
    if (knockdown) {
      this.recoveryGrace = 0;
      this.recoveryAirTime = 0;
      this.state = 'downed';
      this.downTime = 0;
    }
  }
  /** Own dash preserves jump/rebound steering; enemy impacts still cancel both. */
  applyPropulsion(impulse: Vector3): void {
    const jumping = this.jumping;
    const rebounding = this.rebounding;
    this.applyImpact(impulse, { x: 0, y: 0, z: 0 }, false);
    this.jumping = jumping;
    this.rebounding = rebounding;
    this.selfPropelled = true;
  }
  /** A trampoline: full momentum, and enough air control to pick a landing. */
  launch(impulse: Vector3): void {
    this.applyImpact(impulse, { x: 0, y: 0, z: 0 }, false);
    this.selfPropelled = true;
    this.rebounding = true;
    this.jumpLock = 0.2;
    this.grounded = false;
  }
  /** A confirmed aerial hit grants one physical jump impulse, without resetting air abilities. */
  rebound(height: number): void {
    this.assertAlive();
    if (!Number.isFinite(height) || height < 0.1 || height > 3)
      throw new RangeError('Invalid rebound height');
    const speed = Math.sqrt(
      2 * -this.config.gravity * this.config.jumpGravityScale * height,
    );
    const impulse = Math.max(
      0,
      Math.min(1600, (speed - this.body.linvel().y) * (this.config.mass + 4)),
    );
    this.body.applyImpulse({ x: 0, y: impulse, z: 0 }, true);
    this.coyoteTime = 0;
    this.jumpBuffer = 0;
    this.jumpLock = 0.2;
    this.grounded = false;
    this.jumping = true;
    this.state = 'airborne';
    this.rebounding = true;
    this.jumps++;
  }
  snapshot(): CharacterSnapshot {
    this.assertAlive();
    const up = rotate(this.body.rotation(), { x: 0, y: 1, z: 0 });
    return {
      ...(this.grip
        ? {
            grip: {
              anchor: {
                x: this.grip.anchor.x + this.grip.inward.x * 0.3,
                y: this.grip.anchor.y,
                z: this.grip.anchor.z + this.grip.inward.z * 0.3,
              },
              ready: this.gripReady(),
            },
          }
        : {}),
      tick: this.tick,
      rebounding: this.rebounding,
      body: {
        id: this.id,
        position: { ...this.body.translation() },
        rotation: { ...this.body.rotation() },
        velocity: { ...this.body.linvel() },
      },
      limbs: this.ragdoll.snapshot(),
      state: this.state,
      grounded: this.grounded,
      tilt: Math.acos(Math.max(-1, Math.min(1, up.y))),
      facing: this.facing,
      jumps: this.jumps,
      force: { ...this.force },
      jointError: this.ragdoll.maxJointError(),
      bodies: this.world.bodies.len(),
      joints: this.world.impulseJoints.len(),
      config: this.config,
    };
  }
  /** Applied after locomotion is prepared, so continuous combat force is not cleared. */
  addCombatForce(force: Vector3): void {
    this.assertAlive();
    if (![force.x, force.y, force.z].every(Number.isFinite))
      throw new RangeError('Invalid combat force');
    if (Math.hypot(force.x, force.y, force.z) > 1) this.releaseLedge();
    this.climb = null;
    this.body.addForce(force, true);
  }
  debugRender(): { vertices: Float32Array; colors: Float32Array } {
    this.assertAlive();
    return this.world.debugRender();
  }
  reset(position: Vector3 = this.spawn): void {
    this.assertAlive();
    this.releaseLedge();
    this.climb = null;
    this.grabLock = 0;
    this.body.setTranslation(position, true);
    this.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.body.resetForces(true);
    this.body.resetTorques(true);
    this.ragdoll.reset(position);
    this.tick = 0;
    this.lastSeq = -1;
    this.state = 'airborne';
    this.grounded = false;
    this.downTime = 0;
    this.recoveryTime = 0;
    this.recoveryAirTime = 0;
    this.recoveryGrace = 0;
    this.impactTime = 0;
    this.selfPropelled = false;
    this.jumpLock = 0;
    this.jumps = 0;
    this.coyoteTime = 0;
    this.jumpBuffer = 0;
    this.jumping = false;
    this.rebounding = false;
    this.facing = this.spawnHeading;
    this.force = { x: 0, y: 0, z: 0 };
  }
  dispose(): void {
    if (!this.disposed) {
      this.releaseLedge();
      if (this.ownsWorld) this.world.free();
      this.disposed = true;
    }
  }
  private assertAlive(): void {
    if (this.disposed) throw new Error('Simulation disposed');
  }
  private gripReady(): boolean {
    // The epsilon absorbs the accumulated error of adding fixed steps.
    return !!this.grip && this.grip.elapsed >= LEDGE_CLIMB_WAIT - 1e-6;
  }
  /** `clear` is the height of an obstacle standing on the lip, in metres. */
  grabLedge(anchor: Vector3, inward: Vector3, clear = 0): boolean {
    this.assertAlive();
    if (
      ![anchor.x, anchor.y, anchor.z, inward.x, inward.y, inward.z].every(
        Number.isFinite,
      ) ||
      Math.abs(Math.hypot(inward.x, inward.y, inward.z) - 1) > 0.001 ||
      !(clear >= 0 && clear <= 2)
    )
      throw new RangeError('Invalid ledge grip');
    const position = this.body.translation();
    if (
      Math.hypot(
        anchor.x - position.x,
        anchor.y - position.y,
        anchor.z - position.z,
      ) > LEDGE_MAX_DISTANCE
    )
      return false;
    if (
      this.grip ||
      this.grabLock > 0 ||
      this.body.linvel().y > -0.1 ||
      Math.hypot(
        this.body.linvel().x,
        this.body.linvel().y,
        this.body.linvel().z,
      ) > LEDGE_MAX_SPEED ||
      this.state === 'fallen'
    )
      return false;
    const top = rotate(this.body.rotation(), { x: 0, y: 0.58, z: 0 });
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
        position.x + top.x,
        position.y + top.y,
        position.z + top.z,
      ),
    );
    const joint = this.world.createImpulseJoint(
      RAPIER.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: 0, y: 0.58, z: 0 }),
      body,
      this.body,
      true,
    );
    this.grip = {
      anchor: { ...anchor },
      inward: { ...inward },
      clear,
      jumpQueued: false,
      elapsed: 0,
      body,
      joint,
    };
    this.state = 'hanging';
    this.facing = Math.atan2(inward.x, inward.z);
    this.jumping = false;
    this.rebounding = false;
    return true;
  }
  releaseLedge(): void {
    if (!this.grip) return;
    this.world.removeImpulseJoint(this.grip.joint, true);
    this.world.removeRigidBody(this.grip.body);
    this.grip = null;
    this.grabLock = 0.8;
    this.state = 'airborne';
  }
}
