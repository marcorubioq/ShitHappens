import * as THREE from 'three';
import { arenaBaseSafe } from '@sh/shared';
import type { CombatSnapshot, ParticipantSnapshot } from '@sh/shared';
import { LiquidCollision } from './collision';
import { LiquidModel } from './model';
import type { LiquidEmitter, LiquidParticle } from './model';

export function createLiquidView(
  scene: THREE.Scene,
  extent: number,
  obstacles: THREE.Object3D[] = [],
  vertical = false,
  surface?: { floorSupport(x: number, z: number): boolean },
  reducedEffects = false,
) {
  const model = new LiquidModel(
    reducedEffects ? { capacity: 448, rate: 95, splashCount: 1 } : {},
  );
  const collision = new LiquidCollision(
    extent,
    obstacles,
    surface?.floorSupport ?? (vertical ? arenaBaseSafe : undefined),
  );
  const bead = new THREE.SphereGeometry(1, 8, 6);
  const neck = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true);
  const material = new THREE.MeshPhysicalMaterial({
    color: '#efd56b',
    roughness: 0.18,
    metalness: 0,
    clearcoat: reducedEffects ? 0 : 1,
    clearcoatRoughness: 0.12,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    emissive: '#392a00',
    emissiveIntensity: 0.12,
  });
  const droplets = new THREE.InstancedMesh(
    bead,
    material,
    model.config.capacity,
  );
  const bridges = new THREE.InstancedMesh(
    neck,
    material,
    model.config.capacity + 4,
  );
  droplets.name = 'urine-droplets';
  bridges.name = 'urine-continuous-surface';
  for (const mesh of [droplets, bridges]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
  }
  const transform = new THREE.Object3D();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const delta = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  let lastTick = -1;
  const generations = new Map<string, number>();
  const interpolated = (p: LiquidParticle, target: THREE.Vector3) =>
    target.set(
      p.previous.x + (p.position.x - p.previous.x) * model.alpha,
      p.previous.y + (p.position.y - p.previous.y) * model.alpha,
      p.previous.z + (p.position.z - p.previous.z) * model.alpha,
    );
  function connect(
    from: THREE.Vector3,
    to: THREE.Vector3,
    radius: number,
    index: number,
  ) {
    delta.subVectors(to, from);
    const length = delta.length();
    if (length < 0.00001 || length > 0.2) return false;
    transform.position.copy(from).add(to).multiplyScalar(0.5);
    transform.quaternion.setFromUnitVectors(
      up,
      delta.multiplyScalar(1 / length),
    );
    transform.scale.set(radius, length, radius);
    transform.updateMatrix();
    bridges.setMatrixAt(index, transform.matrix);
    return true;
  }
  return {
    update(
      snapshot: CombatSnapshot,
      participants: readonly ParticipantSnapshot[],
      dt: number,
      tick: number,
    ) {
      if (tick < lastTick) model.reset();
      lastTick = tick;
      for (const actor of participants) {
        if (
          generations.has(actor.id) &&
          generations.get(actor.id) !== actor.generation
        )
          model.reset(actor.id);
        generations.set(actor.id, actor.generation);
      }
      collision.setParticipants(participants);
      const emitters: LiquidEmitter[] = [];
      for (const stream of snapshot.streams) {
        const actor = participants.find((p) => p.id === stream.actorId);
        if (!actor || actor.respawning) continue;
        const direction = {
          x: stream.end.x - stream.origin.x,
          y: 0,
          z: stream.end.z - stream.origin.z,
        };
        const length = Math.hypot(direction.x, direction.z);
        if (length < 0.05) continue;
        direction.x /= length;
        direction.z /= length;
        const position = actor.character.body.position;
        emitters.push({
          id: actor.id,
          generation: actor.generation,
          origin: {
            x: position.x + direction.x * 0.32,
            y: surface ? position.y - 0.22 : Math.max(0.12, position.y - 0.22),
            z: position.z + direction.z * 0.32,
          },
          direction,
          velocity: actor.character.body.velocity,
          range: snapshot.config.peeRange,
        });
      }
      model.update(dt, emitters, collision.trace);
      let dropCount = 0;
      let bridgeCount = 0;
      const youngest = new Map<string, LiquidParticle>();
      for (const p of model.particles) {
        if (!p.active) continue;
        interpolated(p, a);
        transform.position.copy(a);
        delta.set(p.velocity.x, p.velocity.y, p.velocity.z);
        transform.quaternion.setFromUnitVectors(up, delta.normalize());
        const fade =
          p.kind === 'splash' ? Math.min(1, (p.life - p.age) / 0.07) : 1;
        const r = p.radius * fade;
        transform.scale.set(r, r * (p.kind === 'stream' ? 1.7 : 1.25), r);
        transform.updateMatrix();
        droplets.setMatrixAt(dropCount++, transform.matrix);
        if (p.kind !== 'stream') continue;
        const current = youngest.get(p.owner);
        if (!current || p.serial > current.serial) youngest.set(p.owner, p);
        const older = model.particles[p.link];
        const cohesive = p.age < 0.22 || p.serial % 11 < 7;
        if (
          (!reducedEffects || p.serial % 2 === 0) &&
          cohesive &&
          older?.active &&
          older.kind === 'stream' &&
          older.owner === p.owner &&
          older.serial === p.linkSerial
        ) {
          interpolated(older, b);
          if (
            connect(a, b, Math.min(p.radius, older.radius) * 0.88, bridgeCount)
          )
            bridgeCount++;
        }
      }
      for (const emitter of emitters) {
        const p = youngest.get(emitter.id);
        if (p && p.age < 0.04) {
          a.set(emitter.origin.x, emitter.origin.y, emitter.origin.z);
          interpolated(p, b);
          if (connect(a, b, p.radius * 0.9, bridgeCount)) bridgeCount++;
        }
      }
      droplets.count = dropCount;
      bridges.count = bridgeCount;
      if (dropCount) droplets.instanceMatrix.needsUpdate = true;
      if (bridgeCount) bridges.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      model.reset();
      scene.remove(droplets, bridges);
      droplets.dispose();
      bridges.dispose();
      bead.dispose();
      neck.dispose();
      material.dispose();
    },
  };
}
