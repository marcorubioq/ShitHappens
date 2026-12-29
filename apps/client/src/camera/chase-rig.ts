import * as THREE from 'three';
import type { Vector3 } from '@sh/shared';

export interface ChaseMotion {
  moveX: number;
  moveZ: number;
  facing: number;
  grounded: boolean;
  hanging?: Vector3;
  relocating?: boolean;
  overview?: boolean;
  lookHeight?: number;
}
/** Player-owned orbit: movement, reversal and torso wobble never rotate the view. */
export class ChaseRig {
  yaw = Math.PI;
  readonly target = new THREE.Vector3();
  private initialized = false;
  private center = false;
  private centerTarget: number | null = null;
  manual(yaw: number) {
    this.yaw = yaw;
    this.center = false;
    this.centerTarget = null;
  }
  recenter() {
    this.center = true;
    this.centerTarget = null;
  }
  reset() {
    this.initialized = false;
    this.center = false;
    this.centerTarget = null;
  }
  update(position: Vector3, dt: number, motion: ChaseMotion) {
    dt = Math.min(dt, 0.05);
    const targetY = motion.hanging
      ? motion.hanging.y + 0.12
      : Math.max(-3, position.y) + (motion.lookHeight ?? 0.3);
    if (!this.initialized) {
      this.target.set(position.x, targetY, position.z);
      this.yaw = motion.facing + Math.PI;
      this.initialized = true;
    }
    if (this.center && !motion.hanging) {
      this.centerTarget ??= motion.facing + Math.PI;
      const wanted = this.centerTarget;
      const difference = Math.atan2(
        Math.sin(wanted - this.yaw),
        Math.cos(wanted - this.yaw),
      );
      this.yaw += THREE.MathUtils.clamp(
        difference * (1 - Math.exp(-4 * dt)),
        -2.8 * dt,
        2.8 * dt,
      );
      if (Math.abs(difference) < 0.01) this.center = false;
    }
    const horizontal = 1 - Math.exp(-(motion.relocating ? 4 : 16) * dt);
    this.target.x += (position.x - this.target.x) * horizontal;
    this.target.z += (position.z - this.target.z) * horizontal;
    // Slower height tracking in flight; hanging frames the ledge instead of diving.
    this.target.y +=
      (targetY - this.target.y) *
      (1 -
        Math.exp(
          -(motion.relocating
            ? 4
            : motion.grounded || motion.hanging
              ? 7
              : 2.2) * dt,
        ));
  }
}
