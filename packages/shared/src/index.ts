export interface Vector3 {
  x: number;
  y: number;
  z: number;
}
export * from './character';
export * from './look';
export * from './training';
export * from './combat';
export * from './grab';
export * from './fart-lab';
export * from './arena';
export * from './factory-arena';
export * from './tower-arena';
export * from './zigzag-arena';
export * from './vaiven-arena';
export * from './loot-maps';
export * from './loot';
export * from './match';
export * from './peer';
export * from './peer-relay';
export * from './room';
export interface Quaternion extends Vector3 {
  w: number;
}
export interface BodySnapshot {
  id: string;
  position: Vector3;
  rotation: Quaternion;
  velocity: Vector3;
}
export interface SimulationSnapshot {
  tick: number;
  body: BodySnapshot;
}

/** SI units: metres, seconds, kilograms. Ground surface is y=0. */
export interface PhysicsConfig {
  /** Predictive contact distance in metres for soft CCD. */
  ccdPrediction: number;
  gravity: number;
  fixedDelta: number;
  groundHalfExtent: number;
  bodyHalfExtent: number;
  spawnHeight: number;
  mass: number;
  restitution: number;
  friction: number;
}
export const DEFAULT_PHYSICS: Readonly<PhysicsConfig> = Object.freeze({
  ccdPrediction: 0.5,
  gravity: -9.81,
  fixedDelta: 1 / 60,
  groundHalfExtent: 10,
  bodyHalfExtent: 0.5,
  spawnHeight: 5,
  mass: 60,
  restitution: 0.35,
  friction: 0.7,
});
export function validatePhysics(config: PhysicsConfig): void {
  const bounds: Record<keyof PhysicsConfig, readonly [number, number]> = {
    ccdPrediction: [0, 2],
    gravity: [-50, -0.1],
    fixedDelta: [1 / 240, 1 / 15],
    groundHalfExtent: [1, 100],
    bodyHalfExtent: [0.1, 2],
    spawnHeight: [0.1, 50],
    mass: [0.1, 1000],
    restitution: [0, 1],
    friction: [0, 2],
  };
  for (const key of Object.keys(bounds) as (keyof PhysicsConfig)[]) {
    const [min, max] = bounds[key];
    if (
      !Number.isFinite(config[key]) ||
      config[key] < min ||
      config[key] > max
    ) {
      throw new RangeError(`Invalid physics config: ${key} (${min}..${max})`);
    }
  }
  if (config.spawnHeight <= config.bodyHalfExtent)
    throw new RangeError('Spawn must be above ground');
}

export { dashDirection } from './movement';
