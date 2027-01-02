import RAPIER from '@dimforge/rapier3d-compat';
import {
  DEFAULT_LOOT,
  FACTORY_LAYOUT,
  lootCarryPosition,
  validateLoot,
} from '@sh/shared';
import type {
  FactoryLayout,
  LootConfig,
  LootEvent,
  LootItemSnapshot,
  LootSnapshot,
  PlayerInput,
} from '@sh/shared';
import type { CombatActor } from '../abilities/combat-system';
import { CombatGeometry } from '../abilities/combat-geometry';
import { factoryNavigation } from '../arena/factory-navigation';

export interface LootActor extends CombatActor {
  stunned?: boolean;
}
const identity = { x: 0, y: 0, z: 0, w: 1 };
const emptyVelocity = { x: 0, y: 0, z: 0 };
function canCarry(actor: LootActor): boolean {
  return (
    !actor.respawning &&
    !['downed', 'recovering', 'fallen', 'hanging'].includes(
      actor.character.snapshot().state,
    )
  );
}
/** Pool of one normal collectible, owned solely by the fixed simulation. */
export class LootSystem {
  readonly config: Readonly<LootConfig>;
  private readonly body: RAPIER.RigidBody;
  private readonly geometry: CombatGeometry;
  private item: LootItemSnapshot;
  private events: LootEvent[] = [];
  private eventId = 0;
  private roundId = 0;
  private spawnCursor = 0;
  private invalidSeconds = 0;
  /** Index of the open station, on maps where they take turns. */
  private open = 0;
  private openSeconds = 0;
  private readonly sequences = new Map<string, number>();
  private readonly deliveries = new Map<string, number>();
  constructor(
    private readonly world: RAPIER.World,
    actors: readonly LootActor[],
    config: Partial<LootConfig> = {},
    private readonly killPlane = -8,
    private readonly layout: FactoryLayout = FACTORY_LAYOUT,
  ) {
    this.config = Object.freeze({ ...DEFAULT_LOOT, ...config });
    validateLoot(this.config);
    this.geometry = new CombatGeometry(world);
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setEnabled(false)
        .setCcdEnabled(true)
        .setLinearDamping(0.3)
        .setAngularDamping(1.2),
    );
    world.createCollider(
      RAPIER.ColliderDesc.ball(this.config.radius)
        .setMass(this.config.mass)
        .setFriction(this.config.friction)
        .setRestitution(this.config.restitution)
        // Membership actor+ground: free loot collides with both, carried loot is disabled.
        .setCollisionGroups(0x0003ffff),
      this.body,
    );
    this.item = this.fresh();
    this.openSeconds = layout.alternate?.seconds ?? 0;
    this.trySpawn(actors);
  }
  private changeStation(): void {
    this.open = (this.open + 1) % this.layout.stations.length;
    this.openSeconds = this.layout.alternate!.seconds;
  }
  private takes(stationId: string): boolean {
    return (
      !this.layout.alternate ||
      this.layout.stations[this.open]!.id === stationId
    );
  }
  private fresh(): LootItemSnapshot {
    return {
      id: `loot-${this.roundId}`,
      roundId: this.roundId,
      type: 'normal',
      state: 'recovery_pending',
      revision: 0,
      carrierId: null,
      lastCarrierId: null,
      position: { ...this.layout.lootMarkers[0]! },
      rotation: { ...identity },
      velocity: { ...emptyVelocity },
      protectionRemaining: 0,
      recoveryRemaining: 0,
    };
  }
  private event(kind: LootEvent['kind'], actorId: string | null = null): void {
    this.events.push({
      id: this.eventId++,
      itemId: this.item.id,
      kind,
      actorId,
      remaining: 1,
    });
  }
  private trySpawn(actors: readonly LootActor[]): boolean {
    for (let i = 0; i < this.layout.lootMarkers.length; i++) {
      const index = (this.spawnCursor + i) % this.layout.lootMarkers.length;
      const p = this.layout.lootMarkers[index]!;
      const position = { ...p, y: p.y + this.config.radius + 0.04 };
      if (
        !this.layout.walkable(p.x, p.z, p.y, this.config.radius + 0.1) ||
        actors.some(
          (a) =>
            !a.respawning &&
            Math.hypot(
              a.character.snapshot().body.position.x - p.x,
              a.character.snapshot().body.position.z - p.z,
            ) <
              a.character.config.radius + this.config.radius + 0.4,
        ) ||
        this.world.intersectionWithShape(
          position,
          identity,
          new RAPIER.Ball(this.config.radius * 0.8),
          RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC,
        )
      )
        continue;
      this.spawnCursor = (index + 1) % this.layout.lootMarkers.length;
      this.body.setTranslation(position, true);
      this.body.setRotation(identity, true);
      this.body.setLinvel(emptyVelocity, true);
      this.body.setAngvel(emptyVelocity, true);
      this.body.setEnabled(true);
      this.item = {
        ...this.item,
        state: 'available',
        revision: this.item.revision + 1,
        carrierId: null,
        lastCarrierId: null,
        position,
        rotation: { ...identity },
        velocity: { ...emptyVelocity },
        protectionRemaining: 0,
        recoveryRemaining: 0,
      };
      this.invalidSeconds = 0;
      this.event('respawned');
      return true;
    }
    return false;
  }
  target(actor: LootActor): string | null {
    if (
      !canCarry(actor) ||
      actor.stunned ||
      !['available', 'dropped'].includes(this.item.state) ||
      (this.item.lastCarrierId === actor.id &&
        this.item.protectionRemaining > 0)
    )
      return null;
    const own = actor.character.snapshot().body.position;
    const p = this.item.position;
    if (
      Math.hypot(p.x - own.x, p.y - own.y, p.z - own.z) >
        this.config.pickupRange ||
      !this.geometry.visible(own, p)
    )
      return null;
    return this.item.id;
  }
  /** Carrying the loot, or about to pick it up with the same key. */
  occupies(actor: LootActor): boolean {
    return this.item.carrierId === actor.id || this.target(actor) !== null;
  }
  private drop(actor: LootActor): void {
    const snapshot = actor.character.snapshot();
    const position = lootCarryPosition(snapshot, this.config);
    const speed = snapshot.body.velocity;
    const yaw = snapshot.facing;
    this.body.setTranslation(position, true);
    this.body.setRotation(identity, true);
    this.body.setLinvel(
      {
        x:
          speed.x * this.config.velocityTransfer +
          Math.sin(yaw) * this.config.dropForward,
        y:
          Math.max(-3, Math.min(3, speed.y * this.config.velocityTransfer)) +
          this.config.dropLift,
        z:
          speed.z * this.config.velocityTransfer +
          Math.cos(yaw) * this.config.dropForward,
      },
      true,
    );
    this.body.setAngvel({ x: 2, y: 1, z: 2 }, true);
    this.body.setEnabled(true);
    this.item = {
      ...this.item,
      state: 'dropped',
      revision: this.item.revision + 1,
      carrierId: null,
      lastCarrierId: actor.id,
      position,
      protectionRemaining: this.config.formerOwnerProtection,
    };
    this.readBody();
    this.event('dropped', actor.id);
  }
  carrying(actorId: string): boolean {
    return this.item.carrierId === actorId;
  }
  deliveryCount(actorId: string): number {
    return this.deliveries.get(actorId) ?? 0;
  }
  private deliver(actorId: string): void {
    this.beginRespawn();
    this.deliveries.set(actorId, this.deliveryCount(actorId) + 1);
    this.event('delivered', actorId);
    if (this.layout.alternate) this.changeStation();
  }
  private recover(): void {
    this.beginRespawn();
    this.event('recovering');
  }
  private beginRespawn(): void {
    this.body.setEnabled(false);
    this.item = {
      ...this.item,
      state: 'recovery_pending',
      carrierId: null,
      revision: this.item.revision + 1,
      velocity: { ...emptyVelocity },
      recoveryRemaining: this.config.recoverySeconds,
      protectionRemaining: 0,
    };
    this.invalidSeconds = 0;
  }
  private readBody(): void {
    this.item.position = { ...this.body.translation() };
    this.item.rotation = { ...this.body.rotation() };
    this.item.velocity = { ...this.body.linvel() };
  }
  beforeStep(): void {
    if (this.item.state !== 'available' && this.item.state !== 'dropped')
      return;
    const v = this.body.linvel(),
      speed = Math.hypot(v.x, v.y, v.z);
    if (speed > this.config.maxSpeed) {
      const factor = this.config.maxSpeed / speed - 1;
      this.body.applyImpulse(
        {
          x: v.x * factor * this.config.mass,
          y: v.y * factor * this.config.mass,
          z: v.z * factor * this.config.mass,
        },
        true,
      );
    }
  }
  afterStep(
    dt: number,
    actors: readonly LootActor[],
    commands: ReadonlyMap<string, PlayerInput | undefined>,
  ): void {
    this.events = this.events
      .map((e) => ({ ...e, remaining: e.remaining - dt }))
      .filter((e) => e.remaining > 0);
    if (this.layout.alternate) {
      this.openSeconds -= dt;
      if (this.openSeconds <= 0) this.changeStation();
    }
    this.item.protectionRemaining = Math.max(
      0,
      this.item.protectionRemaining - dt,
    );
    if (this.item.state === 'carried') {
      const carrier = actors.find((a) => a.id === this.item.carrierId);
      if (!carrier) {
        this.recover();
        return;
      }
      if (!canCarry(carrier)) this.drop(carrier);
      else {
        const body = carrier.character.snapshot();
        const p = body.body.position;
        const feet = p.y - body.config.radius - body.config.halfSegment;
        if (
          body.grounded &&
          !carrier.stunned &&
          this.layout.stations.some(
            ({ id, position, radius }) =>
              this.takes(id) &&
              Math.abs(feet - position.y) <= 0.4 &&
              Math.hypot(p.x - position.x, p.z - position.z) <= radius,
          )
        ) {
          this.deliver(carrier.id);
          return;
        }
        this.item.position = lootCarryPosition(body, this.config);
        this.item.rotation = { ...body.body.rotation };
        this.item.velocity = { ...body.body.velocity };
      }
    }
    if (this.item.state === 'available' || this.item.state === 'dropped') {
      this.readBody();
      const p = this.item.position;
      if (![p.x, p.y, p.z].every(Number.isFinite) || p.y < this.killPlane) {
        this.recover();
        return;
      }
      const embedded = this.world.intersectionWithShape(
        p,
        identity,
        new RAPIER.Ball(this.config.radius * 0.6),
        RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC,
      );
      const reachable = factoryNavigation(this.layout).nodes.some(
        (n) =>
          Math.hypot(n.x - p.x, n.y + 0.7 - p.y, n.z - p.z) <
            this.config.pickupRange + 0.6 &&
          this.geometry.visible({ ...n, y: n.y + 0.7 }, p),
      );
      const speed = Math.hypot(
        this.item.velocity.x,
        this.item.velocity.y,
        this.item.velocity.z,
      );
      this.invalidSeconds =
        embedded || (!reachable && speed < 0.5) ? this.invalidSeconds + dt : 0;
      if (this.invalidSeconds > this.config.inaccessibleSeconds) {
        this.recover();
        return;
      }
    }
    if (this.item.state === 'recovery_pending') {
      this.item.recoveryRemaining = Math.max(
        0,
        this.item.recoveryRemaining - dt,
      );
      if (this.item.recoveryRemaining === 0) this.trySpawn(actors);
      return;
    }
    // Stable lexical actor IDs resolve simultaneous pickup requests atomically.
    for (const actor of [...actors].sort((a, b) => a.id.localeCompare(b.id))) {
      const command = commands.get(actor.id);
      const fresh =
        !!command && command.seq > (this.sequences.get(actor.id) ?? -1);
      if (fresh) this.sequences.set(actor.id, command!.seq);
      if (!(fresh && command?.interactPressed) && !this.config.autoPickup)
        continue;
      if (!this.target(actor)) continue;
      this.body.setEnabled(false);
      const body = actor.character.snapshot();
      this.item = {
        ...this.item,
        state: 'carried',
        revision: this.item.revision + 1,
        carrierId: actor.id,
        lastCarrierId: actor.id,
        position: lootCarryPosition(body, this.config),
        rotation: { ...body.body.rotation },
        velocity: { ...body.body.velocity },
        protectionRemaining: 0,
      };
      this.event('picked-up', actor.id);
      break;
    }
  }
  snapshot(actors: readonly LootActor[]): LootSnapshot {
    return {
      config: this.config,
      items: [
        {
          ...this.item,
          position: { ...this.item.position },
          rotation: { ...this.item.rotation },
          velocity: { ...this.item.velocity },
        },
      ],
      targets: Object.fromEntries(actors.map((a) => [a.id, this.target(a)])),
      events: this.events.map((e) => ({ ...e })),
      ...(this.layout.alternate
        ? {
            delivery: {
              active: this.layout.stations[this.open]!.id,
              remaining: this.openSeconds,
            },
          }
        : {}),
    };
  }
  endRound(): void {
    this.body.setEnabled(false);
    this.item = {
      ...this.item,
      state: 'recovery_pending',
      carrierId: null,
      revision: this.item.revision + 1,
    };
    this.events = [];
  }
  reset(actors: readonly LootActor[]): void {
    this.body.setEnabled(false);
    this.roundId++;
    this.item = this.fresh();
    this.events = [];
    this.sequences.clear();
    this.deliveries.clear();
    this.invalidSeconds = 0;
    // Rounds start at alternate ends, so neither is always the first.
    this.open = this.roundId % this.layout.stations.length;
    this.openSeconds = this.layout.alternate?.seconds ?? 0;
    this.trySpawn(actors);
  }
  dispose(): void {
    this.world.removeRigidBody(this.body);
  }
}
