import { ARENA_BAR, ARENA_LAUNCHERS, ARENA_LAUNCHER_CONFIG } from '@sh/shared';
import type { CharacterSimulation } from '../characters/character-simulation';

export interface HazardActor {
  id: string;
  character: CharacterSimulation;
  respawning: boolean;
}

/** Bounded physical impulses, shared by bots and humans. Never edits transforms. */
export class ArenaHazards {
  private readonly locks = new Map<string, number>();
  step(dt: number, angle: number, actors: readonly HazardActor[]) {
    for (const [id, time] of this.locks) {
      if (time <= dt) this.locks.delete(id);
      else this.locks.set(id, time - dt);
    }
    for (const actor of actors) {
      if (actor.respawning || this.locks.has(actor.id)) continue;
      const s = actor.character.snapshot(),
        p = s.body.position,
        v = s.body.velocity;
      if (s.state === 'fallen' || p.y < 0.25) continue;
      const mass = actor.character.config.mass + 4;
      const pad = ARENA_LAUNCHERS.find(
        (pad) =>
          Math.hypot(p.x - pad.x, p.z - pad.z) < ARENA_LAUNCHER_CONFIG.radius,
      );
      if (pad && p.y < 1.12 && v.y < 0.7 && !s.grip) {
        const length = Math.hypot(pad.dx, pad.dz),
          dx = pad.dx / length,
          dz = pad.dz / length;
        const push = Math.max(
          0,
          Math.min(
            800,
            (ARENA_LAUNCHER_CONFIG.speed - v.x * dx - v.z * dz) * mass,
          ),
        );
        const lift = Math.max(
          0,
          Math.min(450, (ARENA_LAUNCHER_CONFIG.liftSpeed - v.y) * mass),
        );
        actor.character.applyImpact(
          { x: dx * push, y: lift, z: dz * push },
          { x: 0, y: 0, z: 0 },
          false,
        );
        this.locks.set(actor.id, ARENA_LAUNCHER_CONFIG.cooldown);
        continue;
      }
      const dx = p.x - ARENA_BAR.x,
        dz = p.z - ARENA_BAR.z;
      const cos = Math.cos(angle),
        sin = Math.sin(angle);
      const localX = dx * cos - dz * sin,
        localZ = dx * sin + dz * cos;
      if (
        Math.abs(localX) >
          ARENA_BAR.halfLength + actor.character.config.radius ||
        Math.abs(localZ) > ARENA_BAR.radius + actor.character.config.radius ||
        Math.abs(p.y - ARENA_BAR.y) >
          ARENA_BAR.radius +
            actor.character.config.radius +
            actor.character.config.halfSegment
      )
        continue;
      const side = Math.sign(localX) || 1,
        tx = -sin * side,
        tz = -cos * side;
      const push = Math.max(
        0,
        Math.min(700, (ARENA_BAR.hitSpeed - v.x * tx - v.z * tz) * mass),
      );
      const lift = Math.max(
        0,
        Math.min(200, (ARENA_BAR.liftSpeed - v.y) * mass),
      );
      actor.character.applyImpact(
        { x: tx * push, y: lift, z: tz * push },
        { x: tz * 14, y: 0, z: -tx * 14 },
        true,
      );
      this.locks.set(actor.id, ARENA_BAR.hitCooldown);
    }
  }
  reset() {
    this.locks.clear();
  }
}
