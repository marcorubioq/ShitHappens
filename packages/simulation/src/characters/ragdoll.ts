import RAPIER from '@dimforge/rapier3d-compat';
import type { BodySnapshot, CharacterConfig, Vector3 } from '@sh/shared';
import { balanceTorque, rotate } from './math';

interface Limb {
  body: RAPIER.RigidBody;
  joint: RAPIER.RevoluteImpulseJoint;
  anchor: Vector3;
  length: number;
}
/** Four small secondary bodies; main capsule remains the sole torso collider. */
export class Ragdoll {
  private readonly limbs: Limb[] = [];
  constructor(
    private readonly torso: RAPIER.RigidBody,
    world: RAPIER.World,
    config: Readonly<CharacterConfig>,
    groups = 0x00010002,
    private readonly id = 'player-0',
  ) {
    for (const [index, side] of [-1, 1, -1, 1].entries()) {
      const arm = index < 2;
      const length = arm ? 0.32 : 0.22;
      const anchor = {
        x: side * (arm ? config.radius + 0.06 : config.radius * 0.6),
        y: arm ? 0.2 : -config.halfSegment + 0.03,
        z: 0,
      };
      const origin = torso.translation();
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(
            origin.x + anchor.x,
            origin.y + anchor.y - length / 2,
            origin.z,
          )
          .setLinearDamping(0.2)
          .setAngularDamping(1)
          .setCcdEnabled(true),
      );
      world.createCollider(
        RAPIER.ColliderDesc.capsule(length / 2 - 0.06, 0.06)
          .setMass(1)
          .setFriction(0.3)
          .setCollisionGroups(groups),
        body,
      );
      const joint = world.createImpulseJoint(
        RAPIER.JointData.revolute(
          anchor,
          { x: 0, y: length / 2, z: 0 },
          { x: 1, y: 0, z: 0 },
        ),
        torso,
        body,
        true,
      ) as RAPIER.RevoluteImpulseJoint;
      joint.setContactsEnabled(false);
      joint.setLimits(-1.2, 1.2);
      this.limbs.push({ body, joint, anchor, length });
    }
  }
  step(
    active: boolean,
    config: Readonly<CharacterConfig>,
    extraGravity = 0,
  ): void {
    for (const limb of this.limbs) {
      limb.body.resetForces(false);
      if (extraGravity !== 0)
        limb.body.addForce(
          { x: 0, y: limb.body.mass() * extraGravity, z: 0 },
          true,
        );
      limb.body.resetTorques(false);
      limb.joint.configureMotorPosition(
        0,
        active ? config.limbStiffness : 0,
        active ? config.limbDamping : 0,
      );
      if (active)
        limb.body.addTorque(
          balanceTorque(
            limb.body.rotation(),
            limb.body.angvel(),
            config.limbStiffness * 0.2,
            config.limbDamping * 0.1,
            5,
          ),
          true,
        );
    }
  }
  snapshot(): BodySnapshot[] {
    return this.limbs.map(({ body }, i) => ({
      id: `${this.id}/limb-${i}`,
      position: { ...body.translation() },
      rotation: { ...body.rotation() },
      velocity: { ...body.linvel() },
    }));
  }
  maxJointError(): number {
    const p = this.torso.translation();
    return Math.max(
      0,
      ...this.limbs.map(({ body, anchor, length }) => {
        const a = rotate(this.torso.rotation(), anchor);
        const b = rotate(body.rotation(), { x: 0, y: length / 2, z: 0 });
        const q = body.translation();
        return Math.hypot(
          p.x + a.x - q.x - b.x,
          p.y + a.y - q.y - b.y,
          p.z + a.z - q.z - b.z,
        );
      }),
    );
  }
  reset(position: Vector3): void {
    for (const { body, anchor, length } of this.limbs) {
      body.setTranslation(
        {
          x: position.x + anchor.x,
          y: position.y + anchor.y - length / 2,
          z: position.z,
        },
        true,
      );
      body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      body.resetForces(true);
      body.resetTorques(true);
    }
  }
}
