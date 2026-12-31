import type { Vector3 } from '@sh/shared';

export interface LiquidEmitter {
  id: string;
  generation: number;
  origin: Vector3;
  direction: Vector3;
  velocity: Vector3;
  range: number;
  /** Optional visual spray profile; defaults keep the urine stream unchanged. */
  spread?: number;
  intensity?: number;
  concentration?: number;
  /** Circular spray cross-section instead of a horizontal fan. */
  roundSpray?: boolean;
}
export interface LiquidHit {
  point: Vector3;
  normal: Vector3;
}
export type LiquidTrace = (
  from: Vector3,
  to: Vector3,
  owner: string,
  radius: number,
) => LiquidHit | null;
export interface LiquidConfig {
  capacity: number;
  rate: number;
  gravity: number;
  speed: number;
  lift: number;
  radius: number;
  lifetime: number;
  splashCount: number;
}
export const LIQUID_DEFAULTS: Readonly<LiquidConfig> = Object.freeze({
  capacity: 1536,
  rate: 190,
  gravity: 13.5,
  speed: 7.8,
  lift: 2.4,
  radius: 0.018,
  lifetime: 1.35,
  splashCount: 4,
});
interface StreamImpact extends LiquidHit {
  age: number;
}

export interface LiquidParticle {
  active: boolean;
  kind: 'stream' | 'splash';
  owner: string;
  generation: number;
  position: Vector3;
  previous: Vector3;
  velocity: Vector3;
  age: number;
  life: number;
  radius: number;
  serial: number;
  link: number;
  linkSerial: number;
  impact: StreamImpact | null;
  impactAge: number;
}
interface Flow {
  generation: number;
  credit: number;
  active: boolean;
  last: number;
  serial: number;
  rng: number;
  impact: StreamImpact | null;
  nextSample: number;
  nextSplash: number;
}
const STEP = 1 / 120;
const SAMPLE_PERIOD = 0.1;
const TRAJECTORY_SEGMENTS = 18;
const SPLASH_PERIOD = 0.08;
function emptyParticle(): LiquidParticle {
  return {
    active: false,
    kind: 'stream',
    owner: '',
    generation: 0,
    position: { x: 0, y: 0, z: 0 },
    previous: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    age: 0,
    life: 0,
    radius: 0,
    serial: 0,
    link: -1,
    linkSerial: 0,
    impact: null,
    impactAge: Infinity,
  };
}

/** Cosmetic ballistic parcels. No pressure solve, Rapier bodies or gameplay writes. */
export class LiquidModel {
  readonly config: Readonly<LiquidConfig>;
  readonly particles: readonly LiquidParticle[];
  private accumulator = 0;
  private cursor = 0;
  private serial = 0;
  private time = 0;
  private readonly flows = new Map<string, Flow>();
  constructor(config: Partial<LiquidConfig> = {}) {
    this.config = Object.freeze({ ...LIQUID_DEFAULTS, ...config });
    if (
      !Object.values(this.config).every(Number.isFinite) ||
      !Number.isInteger(this.config.capacity) ||
      this.config.capacity < 16 ||
      this.config.capacity > 4096 ||
      this.config.rate <= 0 ||
      this.config.rate > 400 ||
      this.config.gravity <= 0 ||
      this.config.speed <= 0 ||
      this.config.lift < 0 ||
      this.config.radius <= 0 ||
      this.config.lifetime <= 0 ||
      !Number.isInteger(this.config.splashCount) ||
      this.config.splashCount < 0 ||
      this.config.splashCount > 8
    )
      throw new RangeError('Invalid liquid visual configuration');
    this.particles = Array.from(
      { length: this.config.capacity },
      emptyParticle,
    );
  }
  get alpha(): number {
    return this.accumulator / STEP;
  }
  get liveCount(): number {
    let count = 0;
    for (const p of this.particles) if (p.active) count++;
    return count;
  }
  private random(flow: Flow): number {
    let x = flow.rng;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    flow.rng = x >>> 0;
    return flow.rng / 4294967296;
  }
  private allocate(): { particle: LiquidParticle; index: number } {
    const index = this.cursor;
    this.cursor = (this.cursor + 1) % this.particles.length;
    const particle = this.particles[index]!;
    particle.active = true;
    particle.serial = ++this.serial;
    return { particle, index };
  }
  update(
    dt: number,
    emitters: readonly LiquidEmitter[],
    trace: LiquidTrace,
    onImpact?: (hit: LiquidHit, radius: number) => void,
  ): void {
    if (!Number.isFinite(dt) || dt < 0)
      throw new RangeError('Invalid liquid frame delta');
    for (const [id, flow] of this.flows)
      if (!emitters.some((emitter) => emitter.id === id)) {
        flow.active = false;
        flow.nextSample = 0;
        flow.credit = 0;
        flow.last = -1;
      }
    for (const emitter of emitters) {
      const old = this.flows.get(emitter.id);
      if (old && old.generation !== emitter.generation) this.reset(emitter.id);
      if (!this.flows.has(emitter.id)) {
        let seed = 2166136261;
        for (const char of emitter.id)
          seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
        this.flows.set(emitter.id, {
          generation: emitter.generation,
          credit: 0,
          active: true,
          last: -1,
          serial: 0,
          rng: seed >>> 0 || 1,
          impact: null,
          nextSample: 0,
          nextSplash: 0,
        });
      }
    }
    this.accumulator += Math.min(dt, 0.05);
    while (this.accumulator + Number.EPSILON >= STEP) {
      this.accumulator = Math.max(0, this.accumulator - STEP);
      this.time += STEP;
      const before = this.serial;
      for (const p of this.particles) {
        if (!p.active || p.serial > before) continue;
        p.age += STEP;
        if (p.age >= p.life) {
          p.active = false;
          continue;
        }
        Object.assign(p.previous, p.position);
        p.position.x += p.velocity.x * STEP;
        p.position.y +=
          p.velocity.y * STEP - (this.config.gravity * STEP * STEP) / 2;
        p.position.z += p.velocity.z * STEP;
        p.velocity.y -= this.config.gravity * STEP;
        if (p.impact && p.age >= p.impactAge) {
          p.active = false;
          const flow = this.flows.get(p.owner);
          if (flow && this.time >= flow.nextSplash) {
            flow.nextSplash = this.time + SPLASH_PERIOD;
            onImpact?.(p.impact, p.radius);
            this.splash(p, p.impact);
          }
        }
      }
      for (const emitter of emitters) {
        const flow = this.flows.get(emitter.id)!;
        flow.active = true;
        if (this.time >= flow.nextSample) {
          flow.impact = this.sampleImpact(emitter, trace);
          flow.nextSample = this.time + SAMPLE_PERIOD;
        }
        flow.credit += this.config.rate * STEP * (emitter.intensity ?? 1);
        while (flow.credit >= 1) {
          flow.credit--;
          this.emit(emitter, flow);
        }
      }
    }
  }
  /** Sample one shared ballistic path. A drop only checks its age against the result. */
  private sampleImpact(
    emitter: LiquidEmitter,
    trace: LiquidTrace,
  ): StreamImpact | null {
    const { origin, direction, velocity } = emitter;
    const { gravity, lift, lifetime, radius, speed } = this.config;
    const streamSpeed = speed * Math.max(0.3, emitter.range / 4);
    const vx = direction.x * streamSpeed + velocity.x * 0.2;
    const vy = lift + velocity.y * 0.15;
    const vz = direction.z * streamSpeed + velocity.z * 0.2;
    const previous = { ...origin };
    const next = { ...origin };
    const interval = lifetime / TRAJECTORY_SEGMENTS;
    for (let i = 1; i <= TRAJECTORY_SEGMENTS; i++) {
      const t = i * interval;
      next.x = origin.x + vx * t;
      next.y = origin.y + vy * t - (gravity * t * t) / 2;
      next.z = origin.z + vz * t;
      const hit = trace(previous, next, emitter.id, radius);
      if (hit) {
        const dx = next.x - previous.x;
        const dy = next.y - previous.y;
        const dz = next.z - previous.z;
        const length2 = dx * dx + dy * dy + dz * dz;
        const projected =
          ((hit.point.x - previous.x) * dx +
            (hit.point.y - previous.y) * dy +
            (hit.point.z - previous.z) * dz) /
          (length2 || 1);
        return {
          point: { ...hit.point },
          normal: { ...hit.normal },
          age: (i - 1 + Math.max(0, Math.min(1, projected))) * interval,
        };
      }
      Object.assign(previous, next);
    }
    return null;
  }
  private emit(emitter: LiquidEmitter, flow: Flow): void {
    const previous = flow.last;
    const previousSerial = flow.serial;
    const { particle: p, index } = this.allocate();
    const variation = this.random(flow);
    const side = (this.random(flow) - 0.5) * 0.22;
    const pressure = 1 + Math.sin(this.time * 31 + variation * 1.2) * 0.055;
    const speed =
      this.config.speed * Math.max(0.3, emitter.range / 4) * pressure;
    const fan =
      emitter.spread && !emitter.roundSpray ? this.random(flow) * 2 - 1 : 0;
    const angle =
      Math.sign(fan) *
      Math.abs(fan) ** (emitter.concentration ?? 1) *
      (emitter.spread ?? 0);
    const dx =
      emitter.direction.x * Math.cos(angle) +
      emitter.direction.z * Math.sin(angle);
    const dz =
      emitter.direction.z * Math.cos(angle) -
      emitter.direction.x * Math.sin(angle);
    Object.assign(p.position, emitter.origin);
    Object.assign(p.previous, emitter.origin);
    p.velocity.x = dx * speed + dz * side + emitter.velocity.x * 0.2;
    p.velocity.z = dz * speed - dx * side + emitter.velocity.z * 0.2;
    p.velocity.y =
      this.config.lift * (0.94 + variation * 0.12) + emitter.velocity.y * 0.15;
    if (emitter.roundSpray) {
      const azimuth = this.random(flow) * Math.PI * 2;
      const radial = Math.sqrt(this.random(flow));
      const lateral = Math.cos(azimuth) * radial;
      const vertical = Math.sin(azimuth) * radial;
      const width = speed * (emitter.spread ?? 0);
      p.velocity.x += emitter.direction.z * lateral * width;
      p.velocity.z -= emitter.direction.x * lateral * width;
      p.velocity.y += vertical * width;
      p.position.x += emitter.direction.z * lateral * 0.025;
      p.position.z -= emitter.direction.x * lateral * 0.025;
      p.position.y += vertical * 0.025;
      Object.assign(p.previous, p.position);
    }
    p.owner = emitter.id;
    p.generation = emitter.generation;
    p.age = 0;
    p.life = this.config.lifetime;
    p.radius = this.config.radius * (0.85 + variation * 0.3);
    p.kind = 'stream';
    p.impact = flow.impact;
    p.impactAge = flow.impact?.age ?? Infinity;
    if (
      flow.impact &&
      flow.impact.normal.y > 0.8 &&
      p.position.y > flow.impact.point.y
    ) {
      p.impactAge = Math.min(
        p.impactAge,
        this.timeToHeight(p, flow.impact.point.y),
      );
    }
    p.link = previous;
    p.linkSerial = previousSerial;
    flow.last = index;
    flow.serial = p.serial;
  }
  private timeToHeight(p: LiquidParticle, height: number): number {
    const { gravity } = this.config;
    const vy = p.velocity.y;
    return (
      (vy + Math.sqrt(vy * vy + 2 * gravity * (p.position.y - height))) /
      gravity
    );
  }
  private splash(source: LiquidParticle, hit: LiquidHit): void {
    const flow = this.flows.get(source.owner);
    if (!flow) return;
    const owner = source.owner;
    const generation = source.generation;
    // Copy the contact before allocating: the ring pool may reuse the source slot.
    const px = hit.point.x;
    const py = hit.point.y;
    const pz = hit.point.z;
    const nx = hit.normal.x;
    const ny = hit.normal.y;
    const nz = hit.normal.z;
    for (let i = 0; i < this.config.splashCount; i++) {
      const { particle: p } = this.allocate();
      const angle = this.random(flow) * Math.PI * 2;
      const speed = 0.5 + this.random(flow) * 1.1;
      p.position.x = px + nx * 0.025;
      p.position.y = py + ny * 0.025;
      p.position.z = pz + nz * 0.025;
      Object.assign(p.previous, p.position);
      p.velocity.x = nx * speed + Math.cos(angle) * 0.9;
      p.velocity.y = ny * speed + 0.3 + this.random(flow) * 0.65;
      p.velocity.z = nz * speed + Math.sin(angle) * 0.9;
      p.kind = 'splash';
      p.impact = null;
      p.owner = owner;
      p.generation = generation;
      p.age = 0;
      p.life = 0.14 + this.random(flow) * 0.17;
      if (ny > 0.8) p.life = Math.min(p.life, this.timeToHeight(p, py));
      p.radius = this.config.radius * (0.3 + this.random(flow) * 0.35);
      p.link = -1;
      p.linkSerial = 0;
    }
  }
  reset(owner?: string): void {
    for (const p of this.particles)
      if (!owner || p.owner === owner) p.active = false;
    if (owner) this.flows.delete(owner);
    else {
      this.flows.clear();
      this.accumulator = 0;
      this.time = 0;
      this.cursor = 0;
      this.serial = 0;
    }
  }
}
