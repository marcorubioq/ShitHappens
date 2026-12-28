import RAPIER from '@dimforge/rapier3d-compat';
import {
  DEFAULT_CHARACTER,
  FART_DEFAULTS,
  validateFartConfig,
} from '@sh/shared';
import type { FartLabConfig, PlayerInput, Vector3 } from '@sh/shared';
import { CharacterSimulation } from '../characters/character-simulation';
import { createLabWorld } from '../physics/lab-world';
import { FartAbility, type FartActor } from '../abilities/fart-ability';

export const FART_PLATFORMS = [
  { x: -5, y: 0.45, z: 2, hx: 1.6, hy: 0.45, hz: 2.2 },
  { x: -6, y: 1.15, z: -3.5, hx: 1.8, hy: 1.15, hz: 1.5 },
  { x: 6, y: 0.3, z: -3, hx: 1.5, hy: 0.3, hz: 2 },
] as const;
const SPAWNS = [
  { x: 0, y: 1.1, z: 0 },
  { x: -2.1, y: 1.1, z: 0.4 },
  { x: 2.1, y: 1.1, z: 0.4 },
  { x: 0.3, y: 1.1, z: -2.3 },
];
export class FartLabSession {
  readonly config = Object.freeze({
    ...DEFAULT_CHARACTER,
    groundHalfExtent: 10,
  });
  private settings: FartLabConfig = { ...FART_DEFAULTS };
  private readonly characters: CharacterSimulation[] = [];
  private readonly actors: FartActor[] = [];
  private readonly props: {
    body: RAPIER.RigidBody;
    spawn: Vector3;
    size: number;
  }[] = [];
  private readonly ability = new FartAbility(4);
  private tick = 0;
  private serial = 0;
  private disposed = false;
  private readonly generations = [0, 0, 0, 0];
  private readonly events: { id: number; actor: number; age: number }[] = [];
  private constructor(private readonly world: RAPIER.World) {
    for (const [i, spawn] of SPAWNS.entries()) {
      const bit = 1 << (i + 2);
      const character = CharacterSimulation.attach(world, this.config, {
        id: `fart-${i}`,
        position: spawn,
        groups: ((1 | bit) << 16) | (2 | (0x3c & ~bit)),
      });
      this.characters.push(character);
      this.actors.push({
        snapshot: () => character.snapshot(),
        impulse: (value, down) => {
          const velocity = character.snapshot().body.velocity;
          const length = Math.hypot(value.x, value.y, value.z) || 1;
          const budget =
            Math.max(0, 20 - Math.hypot(velocity.x, velocity.y, velocity.z)) *
            (this.config.mass + 4);
          const factor = Math.min(1, budget / length);
          if (factor > 0)
            character.applyImpact(
              { x: value.x * factor, y: value.y * factor, z: value.z * factor },
              { x: 0, y: 0, z: 0 },
              down,
            );
        },
      });
    }
    for (const p of FART_PLATFORMS)
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(p.hx, p.hy, p.hz)
          .setTranslation(p.x, p.y, p.z)
          .setFriction(0.3)
          .setCollisionGroups(0x00020001),
      );
    for (let i = 0; i < 10; i++) {
      const size = 0.16 + (i % 3) * 0.035;
      const angle = i * 2.399;
      const spawn = {
        x: Math.sin(angle) * (1.4 + i * 0.2),
        y: 0.8,
        z: Math.cos(angle) * (1.4 + i * 0.2),
      };
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(spawn.x, spawn.y, spawn.z)
          .setCcdEnabled(true)
          .setLinearDamping(0.15),
      );
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(size, size, size)
          .setMass(3)
          .setFriction(0.45)
          .setRestitution(0.35)
          .setCollisionGroups(0x0003003f),
        body,
      );
      this.props.push({ body, size, spawn });
    }
  }
  static async create() {
    return new FartLabSession(await createLabWorld(DEFAULT_CHARACTER));
  }
  configure(config: FartLabConfig) {
    this.settings = validateFartConfig(config);
  }
  request(index = 0) {
    return this.ability.request(index, this.actors[index]!, this.settings);
  }
  step(input?: PlayerInput) {
    if (this.disposed) throw new Error('Lab disposed');
    const dt = this.config.fixedDelta;
    this.characters.forEach((character, i) =>
      character.prepareStep(i === 0 ? input : undefined),
    );
    const targets = this.props.map(({ body }) => ({
      position: { ...body.translation() },
      impulse: (value: Vector3) => {
        // Lightweight props have a bounded delta-v too.
        const length = Math.hypot(value.x, value.y, value.z) || 1;
        const velocity = body.linvel();
        const budget =
          Math.max(0, 12 - Math.hypot(velocity.x, velocity.y, velocity.z)) *
          body.mass();
        const factor = Math.min(1, budget / length);
        body.applyImpulse(
          { x: value.x * factor, y: value.y * factor, z: value.z * factor },
          true,
        );
      },
    }));
    const fired = this.ability.step(
      dt,
      this.actors,
      targets,
      this.settings,
      (from, to) => {
        const distance = Math.hypot(
          to.x - from.x,
          to.y - from.y,
          to.z - from.z,
        );
        if (distance < 0.001) return true;
        const hit = this.world.castRay(
          new RAPIER.Ray(from, {
            x: (to.x - from.x) / distance,
            y: (to.y - from.y) / distance,
            z: (to.z - from.z) / distance,
          }),
          distance,
          true,
          RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC,
        );
        return !hit;
      },
    );
    for (const event of this.events) event.age += dt;
    for (const actor of fired)
      this.events.push({ id: ++this.serial, actor, age: 0 });
    while (this.events.length && this.events[0]!.age > 0.5) this.events.shift();
    this.world.step();
    this.tick++;
    this.characters.forEach((character, i) => {
      character.finishStep();
      if (character.snapshot().body.position.y < -8) {
        character.reset(SPAWNS[i]!);
        this.ability.reset(i);
        this.generations[i]!++;
      }
    });
    for (const { body, spawn } of this.props)
      if (body.translation().y < -8) {
        body.setTranslation(spawn, true);
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      }
  }
  snapshot() {
    return {
      tick: this.tick,
      seconds: this.tick / 60,
      characters: this.characters.map((c, i) => ({
        character: c.snapshot(),
        generation: this.generations[i]!,
        phase: { ...this.ability.states[i]! },
      })),
      props: this.props.map((p) => ({
        position: { ...p.body.translation() },
        rotation: { ...p.body.rotation() },
        size: p.size,
      })),
      events: this.events.map((e) => ({ ...e })),
      bodies: this.world.bodies.len(),
    };
  }
  reset() {
    this.tick = 0;
    this.events.length = 0;
    this.ability.reset();
    this.characters.forEach((c, i) => {
      c.reset(SPAWNS[i]!);
      this.generations[i]!++;
    });
    for (const { body, spawn } of this.props) {
      body.setTranslation(spawn, true);
      body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
  }
  dispose() {
    if (!this.disposed) {
      this.characters.forEach((c) => c.dispose());
      this.world.free();
      this.disposed = true;
    }
  }
}
export type FartLabSnapshot = ReturnType<FartLabSession['snapshot']>;
