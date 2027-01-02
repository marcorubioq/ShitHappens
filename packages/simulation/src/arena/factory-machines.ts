import RAPIER from '@dimforge/rapier3d-compat';
import {
  CANNON_CONFIG,
  cannonBall,
  LIFT_THICKNESS,
  liftTop,
  TRAMPOLINE_CONFIG,
} from '@sh/shared';
import type { FactoryLayout } from '@sh/shared';
import type { HazardActor } from './arena-hazards';

/**
 * Lifts, trampolines and cannons. Everything that moves follows the rotor's
 * angle, which guests already receive, so none of it needs network data.
 */
export class FactoryMachines {
  private readonly lifts: RAPIER.RigidBody[];
  private readonly bounced = new Map<string, number>();
  private readonly splatted = new Map<string, number>();
  constructor(
    world: RAPIER.World,
    private readonly layout: FactoryLayout,
  ) {
    this.lifts = (layout.lifts ?? []).map((lift) => {
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
          lift.x,
          liftTop(lift, 0) - LIFT_THICKNESS / 2,
          lift.z,
        ),
      );
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(lift.halfX, LIFT_THICKNESS / 2, lift.halfZ)
          .setFriction(0.15)
          .setCollisionGroups(0x00020001),
        body,
      );
      return body;
    });
  }
  private moveLifts(angle: number, now: boolean): void {
    this.layout.lifts?.forEach((lift, i) => {
      const at = {
        x: lift.x,
        y: liftTop(lift, angle) - LIFT_THICKNESS / 2,
        z: lift.z,
      };
      if (now) this.lifts[i]!.setTranslation(at, true);
      this.lifts[i]!.setNextKinematicTranslation(at);
    });
  }
  step(dt: number, angle: number, actors: readonly HazardActor[]): void {
    const { trampolines = [], cannons = [], rotor, height } = this.layout;
    this.moveLifts(angle, false);
    for (const locks of [this.bounced, this.splatted])
      for (const [id, time] of locks) {
        if (time <= dt) locks.delete(id);
        else locks.set(id, time - dt);
      }
    const balls = cannons.flatMap((cannon) => {
      const ball = cannonBall(cannon, angle, rotor.speed);
      const y = ball && height(ball.x, ball.z);
      return ball && y !== null ? [{ ...ball, y, cannon }] : [];
    });
    if (!trampolines.length && !balls.length) return;
    for (const { id, character, respawning } of actors) {
      if (respawning) continue;
      const s = character.snapshot(),
        p = s.body.position,
        v = s.body.velocity;
      if (s.state === 'fallen' || s.grip) continue;
      const mass = character.config.mass + 4;
      const feet = p.y - character.config.radius - character.config.halfSegment;
      const pad = trampolines.find(
        (t) =>
          Math.hypot(p.x - t.x, p.z - t.z) < t.radius &&
          Math.abs(feet - t.y) < 0.3,
      );
      if (pad && v.y < 0.7 && !this.bounced.has(id)) {
        const run = Math.hypot(v.x, v.z);
        // Standing still bounces in place; running keeps the direction.
        const push =
          run > 1.5 ? Math.max(0, TRAMPOLINE_CONFIG.speed - run) / run : 0;
        character.launch({
          x: v.x * push * mass,
          y: (TRAMPOLINE_CONFIG.liftSpeed - v.y) * mass,
          z: v.z * push * mass,
        });
        this.bounced.set(id, TRAMPOLINE_CONFIG.cooldown);
        continue;
      }
      if (this.splatted.has(id)) continue;
      const hit = balls.find(
        (b) =>
          Math.hypot(p.x - b.x, p.z - b.z) <
            CANNON_CONFIG.radius + character.config.radius + 0.1 &&
          Math.abs(feet - b.y) < CANNON_CONFIG.radius * 2,
      );
      if (!hit) continue;
      const { dx, dz } = hit.cannon;
      const push = Math.max(
        0,
        Math.min(900, (CANNON_CONFIG.hitSpeed - v.x * dx - v.z * dz) * mass),
      );
      character.applyImpact(
        {
          x: dx * push,
          y: Math.max(0, CANNON_CONFIG.liftSpeed - v.y) * mass,
          z: dz * push,
        },
        { x: 0, y: 0, z: 0 },
        false,
      );
      this.splatted.set(id, CANNON_CONFIG.cooldown);
    }
  }
  reset(): void {
    this.bounced.clear();
    this.splatted.clear();
    this.moveLifts(0, true);
  }
}
