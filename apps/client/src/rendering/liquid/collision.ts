import * as THREE from 'three';
import type { ParticipantSnapshot, Vector3 } from '@sh/shared';
import type { LiquidHit } from './model';

/** Read-only visual contacts: platform, optional static render meshes, and torso capsules. */
export class LiquidCollision {
  private participants: readonly ParticipantSnapshot[] = [];
  private readonly ray = new THREE.Raycaster();
  private readonly from = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private readonly bounds: { object: THREE.Object3D; box: THREE.Box3 }[];
  private readonly segment = new THREE.Box3();
  private readonly candidates: THREE.Object3D[] = [];
  private readonly hits: THREE.Intersection[] = [];
  private readonly result: LiquidHit = {
    point: { x: 0, y: 0, z: 0 },
    normal: { x: 0, y: 1, z: 0 },
  };
  constructor(
    private readonly extent: number,
    obstacles: THREE.Object3D[] = [],
    private readonly floorSupport: (x: number, z: number) => boolean = () =>
      true,
  ) {
    // Scene obstacles supplied to liquid VFX are static.
    this.bounds = obstacles.map((object) => {
      object.updateWorldMatrix(true, false);
      if (object instanceof THREE.Mesh && !object.geometry.boundingBox)
        object.geometry.computeBoundingBox();
      return { object, box: new THREE.Box3().setFromObject(object) };
    });
  }
  setParticipants(participants: readonly ParticipantSnapshot[]): void {
    this.participants = participants;
  }
  trace = (
    from: Vector3,
    to: Vector3,
    owner: string,
    radius: number,
  ): LiquidHit | null => {
    if (this.bounds.length) {
      this.from.set(from.x, from.y, from.z);
      this.direction.set(to.x - from.x, to.y - from.y, to.z - from.z);
      const distance = this.direction.length();
      this.segment.min.set(
        Math.min(from.x, to.x),
        Math.min(from.y, to.y),
        Math.min(from.z, to.z),
      );
      this.segment.max.set(
        Math.max(from.x, to.x),
        Math.max(from.y, to.y),
        Math.max(from.z, to.z),
      );
      this.candidates.length = 0;
      for (const entry of this.bounds)
        if (entry.box.intersectsBox(this.segment))
          this.candidates.push(entry.object);
      if (this.candidates.length && distance > 0.000001) {
        this.ray.set(this.from, this.direction.multiplyScalar(1 / distance));
        this.ray.far = distance;
        this.hits.length = 0;
        this.ray.intersectObjects(this.candidates, false, this.hits);
        const hit = this.hits[0];
        if (hit) {
          Object.assign(this.result.point, hit.point);
          const n = this.direction
            .copy(hit.face?.normal ?? THREE.Object3D.DEFAULT_UP)
            .transformDirection(hit.object.matrixWorld);
          Object.assign(this.result.normal, n);
          return this.result;
        }
      }
    }
    const floor = 0.012 + radius;
    if (from.y >= floor && to.y <= floor) {
      const t = (from.y - floor) / (from.y - to.y);
      const x = from.x + (to.x - from.x) * t;
      const z = from.z + (to.z - from.z) * t;
      if (
        Math.abs(x) <= this.extent &&
        Math.abs(z) <= this.extent &&
        this.floorSupport(x, z)
      ) {
        Object.assign(this.result.point, { x, y: floor, z });
        Object.assign(this.result.normal, { x: 0, y: 1, z: 0 });
        return this.result;
      }
    }
    for (const actor of this.participants) {
      if (actor.id === owner || actor.respawning) continue;
      const { position: c, rotation: q } = actor.character.body;
      const half = actor.character.config.halfSegment;
      const r = actor.character.config.radius + radius;
      const x = to.x - c.x,
        y = to.y - c.y,
        z = to.z - c.z;
      if (x * x + y * y + z * z >= (half + r) ** 2) continue;
      const ux = 2 * (q.x * q.y - q.z * q.w);
      const uy = 1 - 2 * (q.x * q.x + q.z * q.z);
      const uz = 2 * (q.y * q.z + q.x * q.w);
      const along = Math.max(
        -half,
        Math.min(
          half,
          (to.x - c.x) * ux + (to.y - c.y) * uy + (to.z - c.z) * uz,
        ),
      );
      const cx = c.x + ux * along;
      const cy = c.y + uy * along;
      const cz = c.z + uz * along;
      const dx = to.x - cx;
      const dy = to.y - cy;
      const dz = to.z - cz;
      const squared = dx * dx + dy * dy + dz * dz;
      if (squared >= r * r) continue;
      const distance = Math.sqrt(squared);
      const n = this.result.normal;
      if (distance > 0.000001) {
        n.x = dx / distance;
        n.y = dy / distance;
        n.z = dz / distance;
      } else {
        n.x = 0;
        n.y = 1;
        n.z = 0;
      }
      Object.assign(this.result.point, {
        x: cx + n.x * r,
        y: cy + n.y * r,
        z: cz + n.z * r,
      });
      return this.result;
    }
    return null;
  };
}
