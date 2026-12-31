import * as THREE from 'three';
import { FART_DEFAULTS } from '@sh/shared';
import type { CombatSnapshot, ParticipantSnapshot } from '@sh/shared';
import { FartVFX, buttSocket } from './fart-vfx';
import { FartBodyAnimation } from './body-animation';

/** Connects confirmed dash events to the reusable lab effect, without changing combat. */
export function createArenaFartView(
  scene: THREE.Scene,
  reducedEffects = false,
) {
  const effects = new FartVFX(scene);
  effects.configure({
    ...FART_DEFAULTS,
    opacity: 0.36,
    cloudLife: reducedEffects ? 0.85 : 1.35,
    density: reducedEffects ? 35 : FART_DEFAULTS.density,
    speedLines: !reducedEffects && FART_DEFAULTS.speedLines,
    endSize: 0.72,
  });
  effects.setCameraClearance(3);
  const seen = new Set<number>();
  const animations = new Map<
    string,
    {
      age: number;
      generation: number;
      respawning: boolean;
      spring: FartBodyAnimation;
      direction?: THREE.Vector3;
      pose?: { stretch: number; lean: number; limbSwing: number };
    }
  >();
  let lastTick = -1;
  let roster = '';
  function reset() {
    effects.reset();
    seen.clear();
    animations.clear();
  }
  return {
    update(
      snapshot: CombatSnapshot,
      participants: readonly ParticipantSnapshot[],
      dt: number,
      tick: number,
      camera: THREE.Camera,
    ) {
      const ids = participants.map((p) => p.id).join('|');
      if (tick < lastTick || ids !== roster) reset();
      roster = ids;
      lastTick = tick;
      const sockets = participants.map((p) =>
        buttSocket(p.character.body.position, p.character.body.rotation),
      );
      for (const [index, participant] of participants.entries()) {
        let animation = animations.get(participant.id);
        if (
          !animation ||
          animation.generation !== participant.generation ||
          (participant.respawning && !animation.respawning)
        ) {
          effects.reset(index);
          animation = {
            age: -1,
            generation: participant.generation,
            respawning: participant.respawning,
            spring: new FartBodyAnimation(),
          };
          animations.set(participant.id, animation);
        }
        animation.respawning = participant.respawning;
      }
      for (const id of seen)
        if (!snapshot.events.some((event) => event.id === id)) seen.delete(id);
      if (dt > 0)
        for (const event of snapshot.events) {
          if (event.kind !== 'dash' || seen.has(event.id)) continue;
          seen.add(event.id);
          const index = participants.findIndex(
            (p) => p.id === event.actorId && !p.respawning,
          );
          if (index < 0) continue;
          sockets[index]!.backward.set(
            -event.direction.x,
            0,
            -event.direction.z,
          ).normalize();
          effects.trigger(index, sockets[index]!);
          const animation = animations.get(event.actorId)!;
          animation.age = 0;
          animation.direction = new THREE.Vector3(
            -event.direction.x,
            0,
            -event.direction.z,
          ).normalize();
          animation.spring.reset();
        }
      for (const animation of animations.values()) {
        if (animation.age < 0) {
          delete animation.pose;
          continue;
        }
        animation.age += Math.min(dt, 0.05);
        animation.pose = animation.spring.update(
          dt,
          animation.age < 1 ? animation.age + 0.18 : -1,
          FART_DEFAULTS,
        );
        if (animation.age > 2) {
          animation.age = -1;
          delete animation.pose;
          animation.spring.reset();
        }
      }
      for (const [index, participant] of participants.entries()) {
        const animation = animations.get(participant.id);
        if (
          animation?.direction &&
          animation.age >= 0 &&
          animation.age < FART_DEFAULTS.duration
        )
          sockets[index]!.backward.copy(animation.direction);
      }
      effects.update(dt, sockets, camera);
    },
    pose(id: string) {
      return animations.get(id)?.pose;
    },
    get count() {
      return effects.count;
    },
    dispose() {
      reset();
      effects.dispose();
    },
  };
}
