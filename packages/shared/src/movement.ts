/** Dash intent is independent of the time needed to turn the physical torso. */
export function dashDirection(moveX: number, moveZ: number, facing: number) {
  const length = Math.hypot(moveX, moveZ);
  return length > 0.1
    ? { x: moveX / length, y: 0, z: moveZ / length }
    : { x: Math.sin(facing), y: 0, z: Math.cos(facing) };
}
