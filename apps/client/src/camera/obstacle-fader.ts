import * as THREE from 'three';

/** Keep the boom stable: fade intervening terrain instead of snapping into the player. */
export class ObstacleFader {
  private readonly ray = new THREE.Raycaster();
  private readonly direction = new THREE.Vector3();
  private readonly originals = new Map<
    THREE.Material,
    { opacity: number; transparent: boolean; depthWrite: boolean }
  >();
  update(
    target: THREE.Vector3,
    camera: THREE.Vector3,
    obstacles: readonly THREE.Object3D[],
    dt: number,
  ) {
    this.direction.subVectors(camera, target);
    const length = this.direction.length();
    this.ray.set(target, this.direction.normalize());
    this.ray.far = length;
    const hidden = new Set<THREE.Material>();
    for (const hit of this.ray.intersectObjects([...obstacles], false)) {
      if (!(hit.object instanceof THREE.Mesh)) continue;
      for (const material of Array.isArray(hit.object.material)
        ? hit.object.material
        : [hit.object.material]) {
        hidden.add(material);
        if (!this.originals.has(material))
          this.originals.set(material, {
            opacity: material.opacity,
            transparent: material.transparent,
            depthWrite: material.depthWrite,
          });
      }
    }
    for (const [material, original] of this.originals) {
      const wanted = hidden.has(material)
        ? Math.min(0.2, original.opacity)
        : original.opacity;
      material.opacity +=
        (wanted - material.opacity) * (1 - Math.exp(-14 * Math.min(dt, 0.05)));
      if (
        Math.abs(material.opacity - original.opacity) < 0.005 &&
        !hidden.has(material)
      ) {
        Object.assign(material, original);
        this.originals.delete(material);
      } else {
        material.transparent = true;
        material.depthWrite = false;
      }
    }
  }
  reset() {
    for (const [material, original] of this.originals)
      Object.assign(material, original);
    this.originals.clear();
  }
}
