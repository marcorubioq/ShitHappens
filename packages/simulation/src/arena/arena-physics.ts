import RAPIER from '@dimforge/rapier3d-compat';
import {
  ARENA_BOXES,
  ARENA_FLOORS,
  ARENA_BAR,
  ARENA_ICE,
  ARENA_SPRING,
  ARENA_LAUNCHERS,
  ARENA_LAUNCHER_CONFIG,
  arenaHazardAt,
} from '@sh/shared';
import type { CharacterSimulation } from '../characters/character-simulation';
import type { Vector3 } from '@sh/shared';
import { ArenaHazards } from './arena-hazards';

export class ArenaPhysics {
  private readonly hazards = new ArenaHazards();
  private readonly bar: RAPIER.RigidBody;
  private readonly springLocks = new Map<string, number>();
  private readonly springSpeed: number;
  angle = 0;
  constructor(world: RAPIER.World) {
    this.springSpeed = ARENA_SPRING.speed * Math.sqrt(-world.gravity.y / 9.81);
    for (const box of [...ARENA_FLOORS, ...ARENA_BOXES])
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(box.half.x, box.half.y, box.half.z)
          .setTranslation(box.position.x, box.position.y, box.position.z)
          .setRotation({
            x: Math.sin(box.rotationX / 2),
            y: 0,
            z: 0,
            w: Math.cos(box.rotationX / 2),
          })
          .setFriction(box.friction)
          .setCollisionGroups(0x00020001),
      );
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(ARENA_ICE.hx, 0.025, ARENA_ICE.hz)
        .setTranslation(ARENA_ICE.x, 0.025, ARENA_ICE.z)
        .setFriction(0)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setCollisionGroups(0x00020001),
    );
    world.createCollider(
      RAPIER.ColliderDesc.cylinder(0.04, ARENA_SPRING.radius)
        .setTranslation(ARENA_SPRING.x, 0.04, ARENA_SPRING.z)
        .setFriction(0.5)
        .setCollisionGroups(0x00020001),
    );
    this.bar = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
        ARENA_BAR.x,
        ARENA_BAR.y,
        ARENA_BAR.z,
      ),
    );
    for (const pad of ARENA_LAUNCHERS)
      world.createCollider(
        RAPIER.ColliderDesc.cylinder(0.035, ARENA_LAUNCHER_CONFIG.radius)
          .setTranslation(pad.x, 0.035, pad.z)
          .setFriction(0.5)
          .setCollisionGroups(0x00020001),
      );
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(
        ARENA_BAR.halfLength,
        ARENA_BAR.radius,
        ARENA_BAR.radius,
      )
        .setCollisionGroups(0x00020001)
        .setFriction(0.3),
      this.bar,
    );
  }
  traction(position: Vector3) {
    return Math.abs(position.x - ARENA_ICE.x) < ARENA_ICE.hx &&
      Math.abs(position.z - ARENA_ICE.z) < ARENA_ICE.hz &&
      position.y < 1.2
      ? 0.12
      : 1;
  }
  dangerous(position: Vector3, padding = 1) {
    return position.y < 2.2 && arenaHazardAt(position.x, position.z, padding);
  }
  step(
    dt: number,
    actors: readonly {
      id: string;
      character: CharacterSimulation;
      respawning: boolean;
    }[],
  ) {
    this.angle = (this.angle + ARENA_BAR.speed * dt) % (Math.PI * 2);
    this.bar.setNextKinematicRotation({
      x: 0,
      y: Math.sin(this.angle / 2),
      z: 0,
      w: Math.cos(this.angle / 2),
    });
    this.hazards.step(dt, this.angle, actors);
    for (const [id, time] of this.springLocks) {
      if (time <= dt) this.springLocks.delete(id);
      else this.springLocks.set(id, time - dt);
    }
    for (const actor of actors) {
      if (actor.respawning || this.springLocks.has(actor.id)) continue;
      const s = actor.character.snapshot(),
        p = s.body.position;
      if (
        Math.hypot(p.x - ARENA_SPRING.x, p.z - ARENA_SPRING.z) <
          ARENA_SPRING.radius &&
        p.y < 1.05 &&
        p.y > 0.3 &&
        s.body.velocity.y < 0.7 &&
        !s.grip
      ) {
        const impulse =
          Math.max(0, this.springSpeed - s.body.velocity.y) *
          (actor.character.config.mass + 4);
        actor.character.applyImpact(
          { x: 0, y: Math.min(1000, impulse), z: 0 },
          { x: 0, y: 0, z: 0 },
          false,
        );
        this.springLocks.set(actor.id, 0.7);
      }
    }
  }
  reset() {
    this.hazards.reset();
    this.angle = 0;
    this.springLocks.clear();
    this.bar.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    this.bar.setNextKinematicRotation({ x: 0, y: 0, z: 0, w: 1 });
  }
}
