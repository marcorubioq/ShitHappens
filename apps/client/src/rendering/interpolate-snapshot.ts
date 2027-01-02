import { Quaternion } from 'three';
import type { BodySnapshot, CharacterSnapshot, Vector3 } from '@sh/shared';
import type { TrainingSnapshot } from '@sh/shared';

function interpolateVector(a: Vector3, b: Vector3, alpha: number): Vector3 {
  return {
    x: a.x + (b.x - a.x) * alpha,
    y: a.y + (b.y - a.y) * alpha,
    z: a.z + (b.z - a.z) * alpha,
  };
}
function interpolateBody(
  a: BodySnapshot,
  b: BodySnapshot,
  alpha: number,
): BodySnapshot {
  const rotation = new Quaternion(
    a.rotation.x,
    a.rotation.y,
    a.rotation.z,
    a.rotation.w,
  ).slerp(
    new Quaternion(b.rotation.x, b.rotation.y, b.rotation.z, b.rotation.w),
    alpha,
  );
  return {
    ...b,
    position: interpolateVector(a.position, b.position, alpha),
    velocity: interpolateVector(a.velocity, b.velocity, alpha),
    rotation: { x: rotation.x, y: rotation.y, z: rotation.z, w: rotation.w },
  };
}
/** One fixed tick of presentation latency; never writes back into physics. */
export function interpolateSnapshot(
  previous: CharacterSnapshot,
  current: CharacterSnapshot,
  alpha: number,
): CharacterSnapshot {
  return {
    ...current,
    body: interpolateBody(previous.body, current.body, alpha),
    limbs: current.limbs.map((limb, index) => {
      const before = previous.limbs[index];
      return before?.id === limb.id
        ? interpolateBody(before, limb, alpha)
        : limb;
    }),
  };
}
/** Bars only turn one way, and a round that starts over is not a turn. */
function interpolateAngle(from: number, to: number, alpha: number): number {
  const turn = Math.PI * 2;
  const ahead = (((to - from) % turn) + turn) % turn;
  // More than this between two states is a new round, not movement.
  return ahead > 1 ? to : from + ahead * alpha;
}
export function interpolateTraining(
  previous: TrainingSnapshot,
  current: TrainingSnapshot,
  alpha: number,
): TrainingSnapshot {
  return {
    ...current,
    // Guests get about 20 states a second: lifts and bars glide between them.
    ...(current.arena && previous.arena
      ? {
          arena: {
            ...current.arena,
            barAngle: interpolateAngle(
              previous.arena.barAngle,
              current.arena.barAngle,
              alpha,
            ),
          },
        }
      : {}),
    ...(current.loot
      ? {
          loot: {
            ...current.loot,
            items: current.loot.items.map((item) => {
              const before = previous.loot?.items.find(
                (p) => p.id === item.id && p.revision === item.revision,
              );
              if (
                !before ||
                item.state === 'carried' ||
                item.state === 'recovery_pending'
              )
                return item;
              return {
                ...item,
                position: interpolateVector(
                  before.position,
                  item.position,
                  alpha,
                ),
                rotation: new Quaternion()
                  .copy(before.rotation)
                  .slerp(new Quaternion().copy(item.rotation), alpha),
              };
            }),
          },
        }
      : {}),
    participants: current.participants.map((participant) => {
      const before = previous.participants.find((p) => p.id === participant.id);
      if (!before || before.generation !== participant.generation)
        return participant;
      return {
        ...participant,
        character: interpolateSnapshot(
          before.character,
          participant.character,
          alpha,
        ),
      };
    }),
  };
}
