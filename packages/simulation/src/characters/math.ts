import type { Quaternion, Vector3 } from '@sh/shared';

export function rotate(q: Quaternion, v: Vector3): Vector3 {
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + q.y * tz - q.z * ty,
    y: v.y + q.w * ty + q.z * tx - q.x * tz,
    z: v.z + q.w * tz + q.x * ty - q.y * tx,
  };
}
export function clampVector(v: Vector3, max: number): Vector3 {
  const scale = Math.min(1, max / (Math.hypot(v.x, v.y, v.z) || 1));
  return { x: v.x * scale, y: v.y * scale, z: v.z * scale };
}
export function turnTorque(
  q: Quaternion,
  angularY: number,
  target: number,
  strength: number,
  damping: number,
  limit: number,
): number {
  const forward = rotate(q, { x: 0, y: 0, z: 1 });
  const yaw = Math.atan2(forward.x, forward.z);
  const error = Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw));
  return Math.max(
    -limit,
    Math.min(limit, error * strength - angularY * damping),
  );
}
export function balanceTorque(
  q: Quaternion,
  angular: Vector3,
  strength: number,
  damping: number,
  limit: number,
): Vector3 {
  const up = rotate(q, { x: 0, y: 1, z: 0 });
  // Cross(up, worldUp); give an upside-down body a deterministic recovery axis.
  const correction =
    Math.hypot(up.x, up.z) < 0.001 && up.y < 0
      ? { x: 1, z: 0 }
      : { x: -up.z, z: up.x };
  return clampVector(
    {
      x: correction.x * strength - angular.x * damping,
      y: -angular.y * damping * 0.1,
      z: correction.z * strength - angular.z * damping,
    },
    limit,
  );
}
