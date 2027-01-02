import * as THREE from 'three';
import type {
  CombatSnapshot,
  Look,
  LookChoices,
  ParticipantSnapshot,
} from '@sh/shared';
import { LiquidCollision } from './collision';
import { LiquidModel } from './model';
import { FoodModel } from './food-model';
import { arenaHeight, arenaBaseSafe, lookOf } from '@sh/shared';
import type { LiquidEmitter, LiquidHit, LiquidParticle } from './model';

/** Metres above the centre of the capsule. */
const MOUTH_HEIGHT: Record<Look, number> = {
  cat: 0.44,
  snowman: 0.3,
  dog: 0.2,
  unicorn: 0.19,
  terry: 0.18,
  boxcat: 0.27,
  rider: 0.32,
  mia: 0.33,
  hoodie: 0.33,
};

interface Burst {
  range: number;
  event: number;
  owner: string;
  generation: number;
  remaining: number;
  duration: number;
}
interface Stain {
  y: number;
  active: boolean;
  x: number;
  z: number;
  age: number;
  size: number;
  rotation: number;
  color: number;
}
/** Short, chunky mouth bursts. Every particle and stain is cosmetic and budgeted. */
export function createVomitView(
  scene: THREE.Scene,
  extent: number,
  obstacles: THREE.Object3D[] = [],
  vertical = false,
  surface?: {
    floorSupport(x: number, z: number): boolean;
    height(x: number, z: number, below: number): number | null;
  },
  reducedEffects = false,
) {
  const model = new LiquidModel({
    capacity: reducedEffects ? 480 : 1280,
    rate: reducedEffects ? 170 : 400,
    gravity: 16,
    speed: 10.5,
    lift: 1,
    radius: 0.044,
    lifetime: 1.15,
    splashCount: reducedEffects ? 1 : 5,
  });
  const collision = new LiquidCollision(
    extent,
    obstacles,
    surface?.floorSupport ?? (vertical ? arenaBaseSafe : undefined),
  );
  const food = new FoodModel(
    extent,
    surface?.height ?? (vertical ? arenaHeight : undefined),
    reducedEffects ? 18 : 48,
  );
  const foodGeometry = new THREE.IcosahedronGeometry(1, 0);
  const foodMaterial = new THREE.MeshStandardMaterial({ roughness: 0.48 });
  const foodMesh = new THREE.InstancedMesh(
    foodGeometry,
    foodMaterial,
    food.pieces.length,
  );
  foodMesh.name = 'vomit-food-pieces';
  const foodPalette = [
    '#d88532',
    '#d6c486',
    '#698138',
    '#885336',
    '#b5a36a',
  ].map((c) => new THREE.Color(c));
  const geometry = new THREE.SphereGeometry(1, 8, 6);
  const neck = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true);
  const material = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.29,
    clearcoat: reducedEffects ? 0 : 0.85,
    clearcoatRoughness: 0.18,
    metalness: 0,
  });
  const blobs = new THREE.InstancedMesh(
    geometry,
    material,
    model.config.capacity,
  );
  const strings = new THREE.InstancedMesh(
    neck,
    material,
    model.config.capacity,
  );
  blobs.name = 'vomit-clumps';
  strings.name = 'vomit-viscous-strings';
  const shape = new THREE.Shape();
  for (let i = 0; i <= 32; i++) {
    const angle = (i / 32) * Math.PI * 2;
    const radius =
      0.82 + Math.sin(angle * 3 + 0.8) * 0.11 + Math.sin(angle * 5) * 0.06;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const stainGeometry = new THREE.ShapeGeometry(shape);
  const stainMaterial = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const stainMesh = new THREE.InstancedMesh(stainGeometry, stainMaterial, 96);
  stainMesh.name = 'vomit-ground-splats';
  for (const mesh of [blobs, strings, stainMesh, foodMesh]) {
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
  }
  const palette = ['#94ad38', '#b5c34e', '#60772d', '#bfaa51', '#6f662d'].map(
    (color) => new THREE.Color(color),
  );
  const stains: Stain[] = Array.from({ length: 96 }, () => ({
    y: 0.018,
    active: false,
    x: 0,
    z: 0,
    age: 0,
    size: 0,
    rotation: 0,
    color: 0,
  }));
  let stainCursor = 0;
  let stainSerial = 0;
  let lastTick = -1;
  let bursts: Burst[] = [];
  const seen = new Set<number>();
  const generations = new Map<string, number>();
  const transform = new THREE.Object3D();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const delta = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  function mark(hit: LiquidHit, radius: number) {
    if (
      radius < 0.033 ||
      hit.normal.y < 0.8 ||
      (!vertical && hit.point.y > 0.15)
    )
      return;
    const stain = stains[stainCursor]!;
    stainCursor = (stainCursor + 1) % stains.length;
    stain.active = true;
    stain.x = hit.point.x;
    stain.y = surface
      ? hit.point.y + 0.018
      : vertical
        ? Math.max(0, hit.point.y) + 0.018
        : 0.018;
    stain.z = hit.point.z;
    stain.age = 0;
    stain.size = 0.08 + (stainSerial % 7) * 0.018;
    stain.rotation = stainSerial * 2.399;
    stain.color = stainSerial++ % palette.length;
  }
  const point = (p: LiquidParticle, target: THREE.Vector3) =>
    target.set(
      p.previous.x + (p.position.x - p.previous.x) * model.alpha,
      p.previous.y + (p.position.y - p.previous.y) * model.alpha,
      p.previous.z + (p.position.z - p.previous.z) * model.alpha,
    );
  function clear() {
    model.reset();
    food.reset();
    bursts = [];
    seen.clear();
    for (const stain of stains) stain.active = false;
  }
  return {
    update(
      snapshot: CombatSnapshot,
      participants: readonly ParticipantSnapshot[],
      dt: number,
      tick: number,
      looks?: LookChoices,
    ) {
      if (tick < lastTick) clear();
      lastTick = tick;
      for (const actor of participants) {
        if (
          generations.has(actor.id) &&
          generations.get(actor.id) !== actor.generation
        ) {
          model.reset(actor.id);
          food.reset(actor.id);
          bursts = bursts.filter((burst) => burst.owner !== actor.id);
        }
        generations.set(actor.id, actor.generation);
      }
      for (const id of seen)
        if (!snapshot.events.some((event) => event.id === id)) seen.delete(id);
      for (const event of snapshot.events) {
        if (event.kind !== 'vomit' || seen.has(event.id)) continue;
        seen.add(event.id);
        const actor = participants.find((p) => p.id === event.actorId);
        if (actor && !actor.respawning)
          bursts.push({
            range: event.range ?? snapshot.config.vomitRange,
            event: event.id,
            owner: actor.id,
            generation: actor.generation,
            remaining: 0.36,
            duration: 0.36,
          });
      }
      collision.setParticipants(participants);
      const emitters: LiquidEmitter[] = [];
      for (const burst of bursts) {
        const actor = participants.find((p) => p.id === burst.owner);
        if (!actor || actor.respawning || actor.generation !== burst.generation)
          continue;
        const { position: p, rotation: q, velocity } = actor.character.body;
        const fx = 2 * (q.x * q.z + q.y * q.w);
        const fz = 1 - 2 * (q.x * q.x + q.y * q.y);
        const length = Math.hypot(fx, fz) || 1;
        const direction = { x: fx / length, y: 0, z: fz / length };
        const progress = 1 - burst.remaining / burst.duration;
        emitters.push({
          id: burst.owner,
          generation: burst.generation,
          // The character's open mouth.
          origin: {
            x: p.x + direction.x * 0.24,
            y: p.y + MOUTH_HEIGHT[lookOf(looks, actor.id)],
            z: p.z + direction.z * 0.24,
          },
          direction,
          velocity,
          range: burst.range,
          spread: Math.min(snapshot.config.vomitHalfAngle, 0.11),
          roundSpray: true,
          intensity: 0.45 + Math.sin(progress * Math.PI * 3) ** 2 * 1.05,
        });
      }
      model.update(dt, emitters, collision.trace, mark);
      food.update(dt, emitters);
      for (const burst of bursts) burst.remaining -= dt;
      bursts = bursts.filter((burst) => burst.remaining > 0);
      let blobCount = 0;
      let stringCount = 0;
      for (const p of model.particles) {
        if (!p.active) continue;
        point(p, a);
        transform.position.copy(a);
        delta.set(p.velocity.x, p.velocity.y, p.velocity.z);
        transform.quaternion.setFromUnitVectors(up, delta.normalize());
        const fade = Math.min(1, (p.life - p.age) / 0.1);
        const chunk = p.kind === 'stream' && p.serial % 7 === 0 ? 1.65 : 1;
        const r = p.radius * chunk * fade;
        transform.scale.set(
          r * (p.serial % 3 === 0 ? 1.2 : 1),
          r * (p.kind === 'stream' ? 1.8 : 1.1),
          r * 0.85,
        );
        transform.updateMatrix();
        blobs.setMatrixAt(blobCount, transform.matrix);
        blobs.setColorAt(blobCount++, palette[p.serial % palette.length]!);
        const older = model.particles[p.link];
        if (
          (reducedEffects && p.serial % 2 !== 0) ||
          p.kind !== 'stream' ||
          p.age > 0.28 ||
          !older?.active ||
          older.owner !== p.owner ||
          older.serial !== p.linkSerial ||
          older.kind !== 'stream'
        )
          continue;
        point(older, b);
        delta.subVectors(b, a);
        const distance = delta.length();
        if (distance < 0.0001 || distance > 0.27) continue;
        transform.position.copy(a).add(b).multiplyScalar(0.5);
        transform.quaternion.setFromUnitVectors(
          up,
          delta.multiplyScalar(1 / distance),
        );
        transform.scale.set(p.radius * 1.1, distance, p.radius * 1.1);
        transform.updateMatrix();
        strings.setMatrixAt(stringCount, transform.matrix);
        strings.setColorAt(stringCount++, palette[p.serial % palette.length]!);
      }
      let stainCount = 0;
      for (const stain of stains) {
        if (!stain.active) continue;
        stain.age += dt;
        if (stain.age >= 1.1) {
          stain.active = false;
          continue;
        }
        const fade = Math.min(1, (1.1 - stain.age) / 0.4);
        transform.position.set(stain.x, stain.y, stain.z);
        transform.rotation.set(-Math.PI / 2, 0, stain.rotation);
        transform.scale.setScalar(stain.size * Math.sqrt(fade));
        transform.updateMatrix();
        stainMesh.setMatrixAt(stainCount, transform.matrix);
        stainMesh.setColorAt(stainCount++, palette[stain.color]!);
      }
      blobs.count = blobCount;
      strings.count = stringCount;
      stainMesh.count = stainCount;
      let foodCount = 0;
      for (const p of food.pieces) {
        if (!p.active) continue;
        const fade = Math.min(1, (4.5 - p.age) / 0.8);
        transform.position.set(p.x, p.y, p.z);
        transform.rotation.set(p.spin, p.spin * 0.7, p.spin * 0.3);
        transform.scale.set(
          p.radius * 1.35 * fade,
          p.radius * 0.8 * fade,
          p.radius * fade,
        );
        transform.updateMatrix();
        foodMesh.setMatrixAt(foodCount, transform.matrix);
        foodMesh.setColorAt(foodCount++, foodPalette[p.color]!);
      }
      foodMesh.count = foodCount;
      for (const mesh of [blobs, strings, stainMesh, foodMesh]) {
        if (!mesh.count) continue;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      clear();
      for (const mesh of [blobs, strings, stainMesh, foodMesh]) {
        scene.remove(mesh);
        mesh.dispose();
      }
      geometry.dispose();
      neck.dispose();
      material.dispose();
      stainGeometry.dispose();
      stainMaterial.dispose();
      foodGeometry.dispose();
      foodMaterial.dispose();
    },
  };
}
