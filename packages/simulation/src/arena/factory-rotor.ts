import RAPIER from '@dimforge/rapier3d-compat';
import { FACTORY_ROTOR } from '@sh/shared';
import type { FactoryRotorSpec } from '@sh/shared';
import type { HazardActor } from './arena-hazards';

/** One shared kinematic body; bounded impulses never move actor transforms. */
export class FactoryRotor {
  private readonly body: RAPIER.RigidBody;
  private readonly locks = new Map<string, number>();
  angle = 0;
  private readonly R: FactoryRotorSpec;
  constructor(world: RAPIER.World, spec: FactoryRotorSpec = FACTORY_ROTOR) {
    const R = (this.R = spec);
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
        R.x,
        R.y,
        R.z,
      ),
    );
    for (let i = 0; i < R.blades; i++) {
      const a = (i * Math.PI * 2) / R.blades;
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(
          (R.length - R.inner) / 2,
          R.halfHeight,
          R.halfWidth,
        )
          .setTranslation(
            (Math.cos(a) * (R.length + R.inner)) / 2,
            0,
            (-Math.sin(a) * (R.length + R.inner)) / 2,
          )
          .setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) })
          .setFriction(0.2)
          .setCollisionGroups(0x00020001),
        this.body,
      );
    }
  }
  step(dt: number, actors: readonly HazardActor[]) {
    const R = this.R;
    this.angle = (this.angle + R.speed * dt) % (Math.PI * 2);
    this.body.setNextKinematicRotation({
      x: 0,
      y: Math.sin(this.angle / 2),
      z: 0,
      w: Math.cos(this.angle / 2),
    });
    for (const [id, remaining] of this.locks) {
      if (remaining <= dt) this.locks.delete(id);
      else this.locks.set(id, remaining - dt);
    }
    for (const actor of actors) {
      if (actor.respawning || this.locks.has(actor.id)) continue;
      const s = actor.character.snapshot(),
        p = s.body.position;
      if (
        s.state === 'fallen' ||
        s.grip ||
        Math.abs(p.y - R.y) >
          R.halfHeight +
            actor.character.config.radius +
            actor.character.config.halfSegment
      )
        continue;
      const dx = p.x - R.x,
        dz = p.z - R.z;
      for (let i = 0; i < R.blades; i++) {
        const a = this.angle + (i * Math.PI * 2) / R.blades;
        const along = dx * Math.cos(a) - dz * Math.sin(a);
        const across = dx * Math.sin(a) + dz * Math.cos(a);
        const radius = actor.character.config.radius;
        if (
          along < R.inner - radius ||
          along > R.length + radius ||
          Math.abs(across) > R.halfWidth + radius
        )
          continue;
        const tx = -Math.sin(a),
          tz = -Math.cos(a),
          v = s.body.velocity;
        const mass = actor.character.config.mass + 4;
        const push = Math.max(
          0,
          Math.min(700, (R.hitSpeed - v.x * tx - v.z * tz) * mass),
        );
        const lift = Math.max(0, Math.min(200, (R.liftSpeed - v.y) * mass));
        actor.character.applyImpact(
          { x: tx * push, y: lift, z: tz * push },
          { x: tz * 14, y: 0, z: -tx * 14 },
          true,
        );
        this.locks.set(actor.id, R.cooldown);
        break;
      }
    }
  }
  /** Whether a blade reaches this point within `seconds`, or is over it. */
  sweeps(x: number, z: number, seconds: number, padding: number): boolean {
    const R = this.R,
      dx = x - R.x,
      dz = z - R.z,
      r = Math.hypot(dx, dz);
    if (r < R.inner - padding || r > R.length + padding) return false;
    const sector = (Math.PI * 2) / R.blades;
    const ahead =
      (((Math.atan2(-dz, dx) - this.angle) % sector) + sector) % sector;
    const width = (R.halfWidth + padding) / Math.max(r, 0.1);
    return ahead < R.speed * seconds + width || sector - ahead < width;
  }
  reset() {
    this.angle = 0;
    this.locks.clear();
    const identity = { x: 0, y: 0, z: 0, w: 1 };
    this.body.setRotation(identity, true);
    this.body.setNextKinematicRotation(identity);
  }
}
