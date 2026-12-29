import type { CharacterSnapshot, Vector3 } from '@sh/shared';

/** Hands spread along the lip tangent, never along a fixed world axis. */
export function gripHands(
  body: CharacterSnapshot,
): readonly [Vector3, Vector3] | null {
  if (!body.grip) return null;
  const anchor = body.grip.anchor;
  const rightX = Math.cos(body.facing),
    rightZ = -Math.sin(body.facing);
  return [-1, 1].map((side) => ({
    x: anchor.x + side * rightX * 0.2,
    y: anchor.y + 0.045,
    z: anchor.z + side * rightZ * 0.2,
  })) as [Vector3, Vector3];
}
