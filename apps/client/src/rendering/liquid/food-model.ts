import type { LiquidEmitter } from './model';

/** Cosmetic food: bounded fixed-step pool, restitution and floor friction. */
export class FoodModel {
  readonly pieces = Array.from({ length: 192 }, () => ({
    active: false,
    owner: '',
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    radius: 0,
    spin: 0,
    bounces: 0,
    settled: false,
    floor: null as number | null,
    color: 0,
  }));
  private cursor = 0;
  private serial = 0;
  private accumulator = 0;
  private readonly credit = new Map<string, number>();
  constructor(
    private readonly extent: number,
    private readonly surface?: (
      x: number,
      z: number,
      below: number,
    ) => number | null,
    private readonly rate = 48,
  ) {}
  update(dt: number, emitters: readonly LiquidEmitter[]) {
    this.accumulator += Math.min(dt, 0.05);
    const floors = emitters.map((emitter) => {
      if (!this.surface) return 0;
      const { origin, direction } = emitter;
      const distance = 5.4 * Math.sqrt(Math.max(0, origin.y) / 8);
      return this.surface(
        origin.x + direction.x * distance,
        origin.z + direction.z * distance,
        origin.y,
      );
    });
    const step = 1 / 120;
    while (this.accumulator + Number.EPSILON >= step) {
      this.accumulator = Math.max(0, this.accumulator - step);
      for (const p of this.pieces) {
        if (!p.active) continue;
        p.age += step;
        if (p.age >= 4.5) {
          p.active = false;
          continue;
        }
        if (p.settled) continue;
        p.x += p.vx * step;
        p.z += p.vz * step;
        p.y += p.vy * step - 8 * step * step;
        p.vy -= 16 * step;
        p.spin += step * (3 + Math.abs(p.vx));
        const floor = p.floor;
        if (
          floor !== null &&
          Math.abs(p.x) <= this.extent &&
          Math.abs(p.z) <= this.extent &&
          p.y <= floor + p.radius + 0.012 &&
          p.vy < 0
        ) {
          p.y = floor + p.radius + 0.012;
          p.vy = -p.vy * 0.36;
          p.vx *= 0.48;
          p.vz *= 0.48;
          p.bounces++;
          if (p.vy < 0.3) {
            p.settled = true;
            p.vx = p.vy = p.vz = 0;
          }
        }
      }
      for (const owner of this.credit.keys())
        if (!emitters.some((e) => e.id === owner)) this.credit.delete(owner);
      for (const [index, e] of emitters.entries()) {
        let credit = (this.credit.get(e.id) ?? 0) + this.rate * step;
        while (credit >= 1) {
          credit--;
          const p = this.pieces[this.cursor]!;
          this.cursor = (this.cursor + 1) % this.pieces.length;
          const n = ++this.serial;
          const side = Math.sin(n * 2.399) * 0.65;
          Object.assign(p, {
            active: true,
            owner: e.id,
            x: e.origin.x,
            y: e.origin.y,
            z: e.origin.z,
            vx: e.direction.x * 5.4 + e.direction.z * side + e.velocity.x * 0.2,
            vz: e.direction.z * 5.4 - e.direction.x * side + e.velocity.z * 0.2,
            vy: 0.5 + (n % 5) * 0.2,
            age: 0,
            radius: 0.035 + (n % 4) * 0.009,
            spin: n * 2.399,
            bounces: 0,
            settled: false,
            floor: floors[index] ?? null,
            color: n % 5,
          });
        }
        this.credit.set(e.id, credit);
      }
    }
  }
  reset(owner?: string) {
    for (const p of this.pieces)
      if (!owner || p.owner === owner) p.active = false;
    if (owner) this.credit.delete(owner);
    else {
      this.credit.clear();
      this.accumulator = 0;
      this.cursor = this.serial = 0;
    }
  }
}
