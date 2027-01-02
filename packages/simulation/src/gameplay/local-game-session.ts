import RAPIER from '@dimforge/rapier3d-compat';
import {
  DEFAULT_CHARACTER,
  DEFAULT_TRAINING,
  PARTICIPANT_COLORS,
  validateBots,
  validateCharacter,
  validateInput,
  ARENA_SPAWNS,
  FACTORY_EXTENT,
  lootLayout,
  arenaHeight,
  arenaLedge,
  ARENA_EXTENT,
  arenaWalkable,
} from '@sh/shared';
import type {
  CharacterConfig,
  ParticipantSnapshot,
  PlayerInput,
  TrainingOptions,
  TrainingSnapshot,
  Vector3,
  CombatConfig,
  FactoryLayout,
} from '@sh/shared';
import { CharacterSimulation } from '../characters/character-simulation';
import { createLabWorld } from '../physics/lab-world';
import { BotBrain } from '../bots/bot-brain';
import { CombatSystem } from '../abilities/combat-system';
import { CombatGeometry } from '../abilities/combat-geometry';
import { ArenaPhysics } from '../arena/arena-physics';
import { FactoryArenaPhysics } from '../arena/factory-arena-physics';
import { FactoryNavigator } from '../arena/factory-navigation';
import { arenaSteer } from '../arena/arena-navigation';
import { KoTracker } from '../arena/ko-tracker';
import { participantGroups, stressSpawnPoints } from './stress-layout';
import { LootSystem } from './loot-system';
import type { LootActor } from './loot-system';
import { RoundMatch } from './round-match';

interface Participant {
  id: string;
  character: CharacterSimulation;
  brain: BotBrain | null;
  spawn: Vector3;
  generation: number;
  respawning: boolean;
  remaining: number;
  falls: number;
  commandSeq: number;
  sourceSeq: number;
}
export class LocalGameSession {
  private readonly match: RoundMatch | null;
  private tick = 0;
  private countdownTicks = 0;
  private goTicks = 0;
  private disposed = false;
  private readonly participants: Participant[] = [];
  private readonly combat: CombatSystem;
  private readonly loot: LootSystem | null;
  private readonly arena: ArenaPhysics | FactoryArenaPhysics | null;
  private readonly surface: typeof arenaHeight;
  private readonly walkable: typeof arenaWalkable;
  private readonly kos = new KoTracker();
  private humanIds = new Set<string>();
  private readonly navigators = new Map<string, FactoryNavigator>();
  /** El Botín's map; unused by the other modes. */
  private readonly layout: FactoryLayout;
  private constructor(
    private readonly world: RAPIER.World,
    readonly config: Readonly<CharacterConfig>,
    readonly options: Readonly<TrainingOptions>,
    combatConfig: Partial<CombatConfig>,
  ) {
    this.countdownTicks = options.match
      ? Math.round((options.countdownSeconds ?? 0) / config.fixedDelta)
      : 0;
    this.layout = lootLayout(options.lootMap);
    this.surface = options.arena === 'loot' ? this.layout.height : arenaHeight;
    this.walkable =
      options.arena === 'loot' ? this.layout.walkable : arenaWalkable;
    this.match = options.match
      ? new RoundMatch(
          options.match,
          config.fixedDelta,
          options.arena === 'loot',
        )
      : null;
    this.arena =
      options.arena === 'loot'
        ? new FactoryArenaPhysics(world, this.layout)
        : options.arena === 'vertical'
          ? new ArenaPhysics(world)
          : null;
    this.combat = new CombatSystem(
      new CombatGeometry(world),
      combatConfig,
      (victim, attacker, kind) => {
        const actor = this.participants.find((p) => p.id === victim);
        if (!actor || actor.respawning) return;
        const now = this.tick * this.config.fixedDelta;
        if (kind === 'trap')
          this.kos.trapped(
            victim,
            attacker,
            actor.generation,
            now + this.combat.config.trapHoldSeconds,
          );
        else this.kos.hit(victim, attacker, actor.generation, now);
        if (kind === 'head-poop') this.kos.point(attacker);
      },
      (id) => {
        const actor = this.participants.find((p) => p.id === id);
        return !actor || !this.loot?.occupies(actor);
      },
    );
    const pads = this.spawnPoints();
    const humans = options.humans ?? 1;
    this.humanIds = new Set(
      options.humanIds ??
        Array.from({ length: humans }, (_, i) => `player-${i}`),
    );
    for (let i = 0; i < options.bots + humans; i++) {
      const id = `player-${i}`;
      if (options.arena === 'loot')
        this.navigators.set(id, new FactoryNavigator(this.layout));
      const spawn = pads[i]!;
      const groups = participantGroups(i, options.bots + humans);
      const character = CharacterSimulation.attach(world, config, {
        id,
        position: spawn,
        groups,
        killPlane: options.killPlane,
        heading:
          options.arena === 'loot' && this.layout.alternate
            ? Math.atan2(-spawn.x, -spawn.z)
            : this.arena && i === 0
              ? Math.PI
              : 0,
      });
      this.participants.push({
        id,
        character,
        spawn,
        brain: !this.humanIds.has(id)
          ? new BotBrain(
              id,
              options.botConfig,
              config.fixedDelta,
              this.combat.config,
              i - 1,
              this.layout.stations,
            )
          : null,
        generation: 0,
        respawning: false,
        remaining: 0,
        falls: 0,
        commandSeq: 0,
        sourceSeq: -1,
      });
    }
    this.loot =
      options.arena === 'loot'
        ? new LootSystem(
            world,
            this.lootActors(),
            options.lootConfig,
            options.killPlane,
            this.layout,
          )
        : null;
  }
  private lootActors(): LootActor[] {
    return this.participants.map((p) => ({
      ...p,
      stunned: this.combat.control(p.id).stunned,
    }));
  }
  static async create(
    overrides: Partial<TrainingOptions> = {},
    characterConfig: Partial<CharacterConfig> = {},
    combatConfig: Partial<CombatConfig> = {},
  ): Promise<LocalGameSession> {
    const options = Object.freeze({
      ...DEFAULT_TRAINING,
      ...(overrides.arena === 'loot' ? { bots: 3, respawnSeconds: 3 } : {}),
      ...overrides,
      botConfig: Object.freeze({
        ...(overrides.botConfig ?? DEFAULT_TRAINING.botConfig),
      }),
    });
    const maxBots = 12;
    if (
      !Number.isInteger(options.bots) ||
      options.bots < 0 ||
      options.bots > maxBots
    )
      throw new RangeError(`Bots must be 0..${maxBots}`);
    if (
      (options.humans !== undefined &&
        (!Number.isInteger(options.humans) ||
          options.humans < 1 ||
          options.humans > 10)) ||
      options.bots + (options.humans ?? 1) > 13
    )
      throw new RangeError('Invalid human slots');
    if (
      options.arena !== undefined &&
      options.arena !== 'flat' &&
      options.arena !== 'vertical' &&
      options.arena !== 'loot'
    )
      throw new RangeError('Unknown arena');
    if (
      options.countdownSeconds !== undefined &&
      (!Number.isFinite(options.countdownSeconds) ||
        options.countdownSeconds < 0 ||
        options.countdownSeconds > 5)
    )
      throw new RangeError('Countdown must be 0..5 seconds');
    if (
      options.humanIds &&
      (new Set(options.humanIds).size !== (options.humans ?? 1) ||
        !options.humanIds.includes('player-0') ||
        options.humanIds.some(
          (id) =>
            !Array.from(
              { length: options.bots + (options.humans ?? 1) },
              (_, i) => `player-${i}`,
            ).includes(id),
        ))
    )
      throw new RangeError('Invalid human slots');
    validateBots(options.botConfig);
    if (
      !Number.isFinite(options.killPlane) ||
      options.killPlane < -50 ||
      options.killPlane > -3 ||
      !Number.isFinite(options.respawnSeconds) ||
      options.respawnSeconds < 0.5 ||
      options.respawnSeconds > 10
    )
      throw new RangeError('Invalid respawn configuration');
    const config = Object.freeze({
      ...DEFAULT_CHARACTER,
      ...characterConfig,
      ...(options.arena === 'loot' ? { groundHalfExtent: FACTORY_EXTENT } : {}),
      ...(options.arena === 'vertical'
        ? { groundHalfExtent: ARENA_EXTENT }
        : {}),
    });
    validateCharacter(config);
    const world = await createLabWorld(
      config,
      options.arena !== 'vertical' && options.arena !== 'loot',
    );
    try {
      return new LocalGameSession(world, config, options, combatConfig);
    } catch (error) {
      world.free();
      throw error;
    }
  }
  step(
    humanInput?: PlayerInput,
    remoteInputs?: ReadonlyMap<string, PlayerInput>,
  ): void {
    this.assertAlive();
    if (this.match && !this.match.playing) return;
    if (this.countdownTicks > 0) {
      this.countdownTicks--;
      if (this.countdownTicks === 0)
        this.goTicks = Math.round(0.6 / this.config.fixedDelta);
      return;
    }
    this.goTicks = Math.max(0, this.goTicks - 1);
    if (humanInput) validateInput(humanInput);
    const before = this.participantSnapshots();
    const loot = this.loot?.snapshot(this.lootActors());
    const commands = new Map<string, PlayerInput | undefined>();
    for (const [index, actor] of this.participants.entries()) {
      const own = before[index]!;
      let command = actor.brain
        ? actor.brain.input(
            this.tick,
            own.character,
            before,
            (x, z) => {
              if (!this.arena) return this.hasGround(x, z);
              const y = this.surface(x, z, own.character.body.position.y + 0.4);
              return (
                y !== null &&
                Math.abs(y - (own.character.body.position.y - 0.7)) < 1.1 &&
                !this.arena.dangerous({ x, y: y + 0.7, z }, 0.25)
              );
            },
            this.config.groundHalfExtent,
            this.combat.control(actor.id).stunned,
            this.options.arena === 'loot'
              ? (from: Vector3, to: Vector3) =>
                  this.navigators
                    .get(actor.id)!
                    .steer(from, to, this.tick, this.config.fixedDelta)
              : this.arena
                ? (from: Vector3, to: Vector3) => arenaSteer(from, to)
                : undefined,
            this.combat.actorState(actor.id),
            loot,
          )
        : actor.id === 'player-0'
          ? humanInput
          : remoteInputs?.get(actor.id);
      if (
        actor.brain &&
        command &&
        this.loot?.target({
          ...actor,
          stunned: this.combat.control(actor.id).stunned,
        })
      )
        command = { ...command, interactPressed: true };
      if (command) {
        validateInput(command);
        if (command.seq <= actor.sourceSeq) command = undefined;
        else {
          actor.sourceSeq = command.seq;
          command = { ...command, seq: actor.commandSeq++ };
        }
      }
      commands.set(actor.id, actor.respawning ? undefined : command);
      actor.character.prepareStep(actor.respawning ? undefined : command, {
        ...this.combat.control(actor.id, command),
        traction: this.arena?.traction(own.character.body.position) ?? 1,
      });
    }
    this.combat.step(this.config.fixedDelta, this.participants, commands);
    this.arena?.step(this.config.fixedDelta, this.participants);
    this.loot?.beforeStep();
    this.world.step();
    this.tick++;
    for (const actor of this.participants) {
      actor.character.finishStep();
      if (
        this.arena &&
        !actor.respawning &&
        !this.combat.actorState(actor.id).grabbedBy
      ) {
        const { body, grounded, state } = actor.character.snapshot();
        const command = commands.get(actor.id);
        // Hanging drops the cargo, so a carrier only catches real falls near a wall.
        const carrying = !!this.loot?.carrying(actor.id);
        const push =
          command &&
          !grounded &&
          !['downed', 'recovering'].includes(state) &&
          !carrying
            ? { x: command.moveX, z: command.moveZ }
            : undefined;
        const grip =
          this.arena instanceof FactoryArenaPhysics &&
          this.arena.riding(body.position, grounded)
            ? null
            : this.options.arena === 'loot'
              ? this.layout.ledge(body.position, body.velocity, push, !carrying)
              : arenaLedge(body.position, body.velocity);
        if (grip)
          actor.character.grabLedge(grip.anchor, grip.inward, grip.clear);
      }
      if (
        !actor.respawning &&
        actor.character.snapshot().body.position.y < this.options.killPlane
      ) {
        actor.respawning = true;
        actor.remaining = this.options.respawnSeconds;
        actor.falls++;
        actor.character.releaseLedge();
        this.kos.fall(
          actor.id,
          actor.generation,
          this.tick * this.config.fixedDelta,
        );
        this.combat.clearActor(actor.id);
      } else if (actor.respawning) {
        actor.remaining = Math.max(0, actor.remaining - this.config.fixedDelta);
        if (actor.remaining <= 0) {
          const spawn = this.safeSpawn(actor.id);
          if (spawn) {
            actor.character.reset(spawn);
            actor.brain?.reset();
            actor.sourceSeq = -1;
            this.navigators.get(actor.id)?.reset();
            actor.generation++;
            actor.respawning = false;
            this.combat.clearActor(actor.id);
            this.kos.clearLife(actor.id);
          }
        }
      }
    }
    this.loot?.afterStep(this.config.fixedDelta, this.lootActors(), commands);
    this.match?.step(
      this.participants.map((actor) => ({
        id: actor.id,
        falls: actor.falls,
        kos: this.kos.score(actor.id),
        deliveries: this.loot?.deliveryCount(actor.id),
      })),
    );
    if (this.match && !this.match.playing) this.loot?.endRound();
  }
  private spawnPoints(): Vector3[] {
    if (this.options.arena === 'loot')
      return this.layout.spawns.map((p) => ({ ...p }));
    if (this.options.bots + (this.options.humans ?? 1) > 4)
      return stressSpawnPoints(this.config, !!this.arena);
    if (this.arena) return ARENA_SPAWNS.map((p) => ({ ...p }));
    const d = this.config.groundHalfExtent * 0.4;
    const y = this.config.spawnHeight;
    return [
      [0, 0],
      [-d, d],
      [d, d],
      [-d, -d],
      [d, -d],
      [0, -d],
      [-d, 0],
      [d, 0],
      [0, d],
    ].map(([x = 0, z = 0]) => ({ x, y, z }));
  }
  private hasGround(x: number, z: number): boolean {
    const hit = this.world.castRayAndGetNormal(
      new RAPIER.Ray({ x, y: 2, z }, { x: 0, y: -1, z: 0 }),
      3,
      true,
      RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC,
    );
    return !!hit && hit.normal.y > 0.65;
  }
  private safeSpawn(id: string): Vector3 | undefined {
    const traps = this.combat.snapshot().traps;
    const others = this.participants
      .filter((p) => p.id !== id && !p.respawning)
      .map((p) => p.character.snapshot().body.position);
    return this.spawnPoints()
      .map((position) => ({
        position,
        clearance: Math.min(
          100,
          ...others.map((other) =>
            Math.hypot(
              position.x - other.x,
              position.y - other.y,
              position.z - other.z,
            ),
          ),
        ),
      }))
      .filter(
        (candidate) =>
          candidate.clearance >=
            Math.max(
              2,
              2 * (this.config.radius + this.config.halfSegment) + 0.6,
            ) &&
          (this.arena
            ? this.surface(candidate.position.x, candidate.position.z) !==
                null &&
              this.walkable(
                candidate.position.x,
                candidate.position.z,
                this.surface(candidate.position.x, candidate.position.z)!,
                1.75,
              ) &&
              !this.arena.dangerous(candidate.position)
            : [
                [0, 0],
                [1.75, 0],
                [-1.75, 0],
                [0, 1.75],
                [0, -1.75],
              ].every(([dx = 0, dz = 0]) =>
                this.hasGround(
                  candidate.position.x + dx,
                  candidate.position.z + dz,
                ),
              )) &&
          traps.every(
            (trap) =>
              Math.hypot(
                candidate.position.x - trap.position.x,
                candidate.position.z - trap.position.z,
              ) >
              this.combat.config.trapRadius + this.config.radius + 0.5,
          ),
      )
      .sort((a, b) => b.clearance - a.clearance)[0]?.position;
  }
  private participantSnapshots(): ParticipantSnapshot[] {
    return this.participants.map((p, i) => ({
      id: p.id,
      name: !p.brain
        ? p.id === 'player-0'
          ? this.humanIds.size > 1
            ? 'Anfitrión'
            : 'Tú'
          : `Invitado ${i}`
        : `Bot ${i}`,
      color: PARTICIPANT_COLORS[i % PARTICIPANT_COLORS.length]!,
      isBot: !!p.brain,
      character: p.character.snapshot(),
      bot: p.brain
        ? p.respawning
          ? { ...p.brain.debug(), state: 'Respawning', target: null }
          : {
              ...p.brain.debug(),
              ...(this.navigators.has(p.id)
                ? { routeChanges: this.navigators.get(p.id)!.changes }
                : {}),
            }
        : null,
      generation: p.generation,
      respawning: p.respawning,
      respawnRemaining: p.remaining,
      falls: p.falls,
      kos: this.kos.score(p.id),
      ...(this.loot ? { deliveries: this.loot.deliveryCount(p.id) } : {}),
    }));
  }
  snapshot(): TrainingSnapshot {
    this.assertAlive();
    const participants = this.participantSnapshots();
    return {
      ...(this.match ? { match: this.match.snapshot(participants) } : {}),
      ...(this.arena
        ? { arena: { barAngle: this.arena.angle, kos: this.kos.snapshot() } }
        : {}),
      ...(this.loot ? { loot: this.loot.snapshot(this.lootActors()) } : {}),
      ...(this.options.countdownSeconds
        ? {
            start: {
              remainingSeconds: this.countdownTicks * this.config.fixedDelta,
              goSeconds: this.goTicks * this.config.fixedDelta,
            },
          }
        : {}),
      combat: this.combat.snapshot(),
      tick: this.tick,
      seconds: this.tick * this.config.fixedDelta,
      options: {
        ...this.options,
        humans: this.humanIds.size,
        humanIds: [...this.humanIds],
        bots: this.participants.length - this.humanIds.size,
      },
      participants,
    };
  }
  setHumanControllers(ids: readonly string[]): void {
    if (
      ids.length < 1 ||
      ids.length > 10 ||
      new Set(ids).size !== ids.length ||
      !ids.includes('player-0') ||
      ids.some((id) => !this.participants.some((p) => p.id === id))
    )
      throw new RangeError('Invalid human roster');
    this.humanIds = new Set(ids);
    for (const actor of this.participants) {
      if (this.humanIds.has(actor.id)) {
        if (actor.brain) actor.sourceSeq = -1;
        actor.brain = null;
      } else if (!actor.brain) {
        actor.sourceSeq = -1;
        actor.brain = new BotBrain(
          actor.id,
          this.options.botConfig,
          this.config.fixedDelta,
          this.combat.config,
          Number(actor.id.slice(7)) - 1,
          this.layout.stations,
        );
      }
    }
  }
  applyImpact(
    id = 'player-0',
    impulse?: Vector3,
    torque?: Vector3,
    knockdown = true,
  ): void {
    this.assertAlive();
    const actor = this.participants.find((p) => p.id === id);
    if (!actor) throw new RangeError('Unknown participant');
    if (!actor.respawning)
      actor.character.applyImpact(impulse, torque, knockdown);
  }
  reset(): void {
    this.assertAlive();
    this.match?.reset();
    this.resetWorld();
  }
  nextRound(): boolean {
    this.assertAlive();
    if (!this.match?.nextRound()) return false;
    this.resetWorld();
    return true;
  }
  private resetWorld(): void {
    this.tick = 0;
    this.countdownTicks = this.options.match
      ? Math.round(
          (this.options.countdownSeconds ?? 0) / this.config.fixedDelta,
        )
      : 0;
    this.goTicks = 0;
    this.combat.reset();
    this.arena?.reset();
    this.kos.reset();
    for (const actor of this.participants) {
      actor.character.reset(actor.spawn);
      actor.brain?.reset();
      actor.sourceSeq = -1;
      this.navigators.get(actor.id)?.reset();
      actor.generation++;
      actor.respawning = false;
      actor.remaining = 0;
      actor.falls = 0;
    }
    this.loot?.reset(this.lootActors());
  }
  debugRender(): { vertices: Float32Array; colors: Float32Array } {
    this.assertAlive();
    return this.world.debugRender();
  }
  get combatConfig(): Readonly<CombatConfig> {
    return this.combat.config;
  }
  dispose(): void {
    if (!this.disposed) {
      for (const actor of this.participants) actor.character.dispose();
      this.loot?.dispose();
      this.world.free();
      this.disposed = true;
    }
  }
  private assertAlive(): void {
    if (this.disposed) throw new Error('Session disposed');
  }
}
