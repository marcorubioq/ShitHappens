import { validateInput, validateCharacter } from './character';
import { validateBots } from './training';
import { validateMatch } from './match';
import { MAX_HUMANS, MAX_PARTICIPANTS, validPlayerId } from './room';
import type { RoomPlayer } from './room';
import { isLook, validateLooks } from './look';
import type { Look } from './look';
import { validateLoot } from './loot';
import { validateCombat } from './combat';
import { packFrame, unpackFrame } from './peer-wire';
import type { WirePose } from './peer-wire';
import { isLootMap } from './factory-arena';
import { lootLayout } from './loot-maps';
import type { LootMap } from './factory-arena';
import type {
  PlayerInput,
  CharacterConfig,
  CharacterSnapshot,
} from './character';
import type {
  BotConfig,
  ParticipantSnapshot,
  TrainingSnapshot,
} from './training';
import type { BodySnapshot } from './index';
import type { MatchConfig } from './match';

export const PEER_VERSION = 17;
export const MAX_PEER_MESSAGE = 120_000;
export interface RoomSettings {
  capacity?: number;
  bots: number;
  arena: 'flat' | 'vertical' | 'loot';
  /** El Botín's map; La Fábrica when left out. */
  lootMap?: LootMap | undefined;
  botConfig: BotConfig;
  match: MatchConfig;
}
export type PeerRole = 'host' | 'guest';
export interface NetworkStatus {
  selfId?: string;
  players?: RoomPlayer[];
  role: PeerRole | null;
  phase:
    | 'idle'
    | 'signaling'
    | 'waiting'
    | 'connecting'
    | 'lobby'
    | 'playing'
    | 'closed';
  code: string;
  message: string;
  settings: RoomSettings | null;
  connected: boolean;
}
export interface PeerFrame {
  seq: number;
  epoch: number;
  paused: boolean;
  /** Identifies the fixed data (configs, names, colors, slots) in use. */
  revision: number;
  /** Full frames carry the fixed data; the others rely on the last full one. */
  full: boolean;
  snapshot: TrainingSnapshot;
}
export type PeerMessage =
  | { type: 'settings'; settings: RoomSettings }
  | { type: 'start' | 'frame'; frame: PeerFrame }
  | { type: 'input' | 'action'; epoch: number; input: PlayerInput }
  | { type: 'lobby' }
  | { type: 'look'; look: Look }
  | { type: 'ping' | 'pong'; time: number };
export function validateRoomSettings(settings: RoomSettings) {
  if (
    !settings ||
    !Number.isInteger(settings.bots) ||
    settings.bots < 0 ||
    settings.bots > 12 ||
    !['flat', 'vertical', 'loot'].includes(settings.arena) ||
    (settings.lootMap !== undefined && !isLootMap(settings.lootMap)) ||
    (settings.capacity !== undefined &&
      (!Number.isInteger(settings.capacity) ||
        settings.capacity < 1 ||
        settings.capacity > MAX_PARTICIPANTS))
  )
    throw new RangeError('Capacidad de sala invalida (1-13 participantes).');
  validateBots(settings.botConfig);
  validateMatch(settings.match);
}

/** Changes whenever guests need a new full frame. */
export function fixedDataKey(s: TrainingSnapshot): string {
  return JSON.stringify([
    s.options,
    s.participants[0]!.character.config,
    s.combat.config,
    s.loot?.config,
    s.match?.config,
    s.participants.map((p) => [p.id, p.name, p.color, p.isBot]),
  ]);
}
const rounded = (_key: string, value: unknown) =>
  typeof value === 'number' && !Number.isInteger(value)
    ? Math.round(value * 1000) / 1000
    : value;

/** Drops fixed and debug-only data; JSON.stringify omits undefined fields. */
function trimSnapshot(s: TrainingSnapshot) {
  return {
    ...s,
    options: undefined,
    combat: { ...s.combat, config: undefined, uses: undefined },
    loot: s.loot && { ...s.loot, config: undefined },
    match: s.match && {
      ...s.match,
      config: undefined,
      standings: s.match.standings.map((p) => ({
        ...p,
        name: undefined,
        color: undefined,
      })),
    },
    participants: s.participants.map((p) => ({
      ...p,
      name: undefined,
      color: undefined,
      isBot: undefined,
      bot: undefined,
      character: {
        ...p.character,
        config: undefined,
        tilt: undefined,
        force: undefined,
        jointError: undefined,
        bodies: undefined,
        joints: undefined,
        // Poses travel in binary; see peer-wire.ts.
        body: undefined,
        limbs: undefined,
      },
    })),
  };
}
type TrimmedSnapshot = ReturnType<typeof trimSnapshot>;

/** Rebuilds a trimmed snapshot. Debug-only values are neutral on guests. */
function restoreSnapshot(
  s: TrimmedSnapshot,
  base: TrainingSnapshot,
  poses: readonly WirePose[],
): TrainingSnapshot {
  if (poses.length !== s.participants.length)
    throw new RangeError('Invalid frame');
  const known = new Map(base.participants.map((p) => [p.id, p]));
  const zero = () => ({ x: 0, y: 0, z: 0 });
  return {
    ...s,
    options: base.options,
    combat: { ...s.combat, config: base.combat.config, uses: {} },
    loot: s.loot && { ...s.loot, config: base.loot!.config },
    match: s.match && {
      ...s.match,
      config: base.match!.config,
      standings: s.match.standings.map((p) => {
        const { name, color } = known.get(p.id)!;
        return { ...p, name, color };
      }),
    },
    participants: s.participants.map((p, index): ParticipantSnapshot => {
      const pose = poses[index]!;
      const { name, color, isBot, character } = known.get(p.id)!;
      return {
        ...p,
        name,
        color,
        isBot,
        bot: null,
        character: {
          ...p.character,
          config: character.config,
          tilt: 0,
          force: zero(),
          jointError: 0,
          bodies: character.bodies,
          joints: character.joints,
          body: { ...pose.body, id: character.body.id },
          limbs: pose.limbs.map((limb, i): BodySnapshot => ({
            ...limb,
            id: character.limbs[i]!.id,
            velocity: zero(),
          })),
        },
      };
    }),
  } as TrainingSnapshot;
}

/**
 * Trimmed frames are binary. Full frames and the rest are JSON, with the
 * character config once per frame instead of once for every participant.
 */
export function encodePeerMessage(
  message: PeerMessage,
): string | Uint8Array<ArrayBuffer> {
  if (
    (message.type === 'start' || message.type === 'frame') &&
    !message.frame.full
  ) {
    const { snapshot } = message.frame;
    return packFrame(
      PEER_VERSION,
      JSON.stringify(
        {
          ...message,
          frame: { ...message.frame, snapshot: trimSnapshot(snapshot) },
        },
        rounded,
      ),
      snapshot.participants.map((p) => p.character),
    );
  }
  if (message.type === 'start' || message.type === 'frame') {
    const snapshot = message.frame.snapshot,
      config = snapshot.participants[0]!.character.config;
    const participants = snapshot.participants.map((p) => ({
      ...p,
      character: { ...p.character, config: undefined },
    }));
    const text = JSON.stringify({
      version: PEER_VERSION,
      ...message,
      frame: {
        ...message.frame,
        snapshot: { ...snapshot, participants },
        config,
      },
    });
    if (text.length > MAX_PEER_MESSAGE)
      throw new RangeError('Estado de sala demasiado grande');
    return text;
  }
  return JSON.stringify({ version: PEER_VERSION, ...message });
}
const finite = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e7;
const vector = (v: unknown): boolean =>
  !!v &&
  typeof v === 'object' &&
  Object.keys(v).length === 3 &&
  'x' in v &&
  'y' in v &&
  'z' in v &&
  finite(v.x) &&
  finite(v.y) &&
  finite(v.z);
function validCharacter(body: CharacterSnapshot) {
  if (
    !body ||
    !body.body ||
    !Array.isArray(body.limbs) ||
    body.limbs.length !== 4 ||
    ![
      'grounded',
      'airborne',
      'unstable',
      'downed',
      'recovering',
      'fallen',
      'hanging',
    ].includes(body.state) ||
    !finite(body.facing) ||
    typeof body.grounded !== 'boolean' ||
    !finite(body.tilt) ||
    !finite(body.jumps) ||
    !finite(body.jointError) ||
    !vector(body.force) ||
    (body.grip !== undefined &&
      (!vector(body.grip.anchor) || typeof body.grip.ready !== 'boolean'))
  )
    return false;
  return [body.body, ...body.limbs].every(
    (b) =>
      b &&
      typeof b.id === 'string' &&
      vector(b.position) &&
      b.rotation &&
      vector(b.velocity) &&
      Object.values(b.position).length === 3 &&
      Object.values(b.position).every(finite) &&
      Object.values(b.rotation).length === 4 &&
      Object.values(b.rotation).every(finite) &&
      Object.values(b.velocity).length === 3 &&
      Object.values(b.velocity).every(finite),
  );
}
/** True for a message of another game version, which can never be played with. */
export function fromOtherVersion(data: string | ArrayBuffer): boolean {
  try {
    const version: unknown =
      typeof data === 'string'
        ? JSON.parse(data)?.version
        : new Uint8Array(data)[0];
    return Number.isInteger(version) && version !== PEER_VERSION;
  } catch {
    return false;
  }
}
/** 'stale' is a valid trimmed frame whose full frame has not arrived yet. */
export function decodePeerMessage(
  data: string | ArrayBuffer | Uint8Array,
  base: PeerFrame | null = null,
): PeerMessage | { type: 'stale' } | null {
  const size = typeof data === 'string' ? data.length : data.byteLength;
  if (size > MAX_PEER_MESSAGE) return null;
  try {
    const packed =
      typeof data === 'string' ? null : unpackFrame(data, PEER_VERSION);
    const m = JSON.parse(packed ? packed.rest : (data as string));
    // Binary frames carry the version in their header.
    if (packed ? m?.type !== 'frame' : m?.version !== PEER_VERSION) return null;
    if (m.type === 'settings') {
      validateRoomSettings(m.settings);
      return m;
    }
    if (m.type === 'input' || m.type === 'action') {
      if (!Number.isSafeInteger(m.epoch) || m.epoch < 1 || size > 2000)
        return null;
      validateInput(m.input);
      return m;
    }
    if (m.type === 'lobby') return { type: 'lobby' };
    if (m.type === 'look')
      return isLook(m.look) ? { type: 'look', look: m.look } : null;
    if (
      (m.type === 'ping' || m.type === 'pong') &&
      Number.isSafeInteger(m.time) &&
      m.time >= 0
    )
      return m;
    if (m.type !== 'frame' && m.type !== 'start') return null;
    const frame = m.frame;
    if (
      !Number.isSafeInteger(frame?.revision) ||
      frame.revision < 0 ||
      typeof frame.full !== 'boolean' ||
      // Trimmed frames are always binary, full ones never are.
      frame.full === !!packed ||
      (m.type === 'start' && !frame.full)
    )
      return null;
    if (!frame.full && base?.revision !== frame.revision)
      return { type: 'stale' };
    const s: TrainingSnapshot = frame.full
        ? frame.snapshot
        : restoreSnapshot(frame.snapshot, base!.snapshot, packed!.poses),
      config: CharacterConfig = frame.full
        ? frame.config
        : base!.snapshot.participants[0]!.character.config;
    validateCharacter(config);
    if (
      !s ||
      !Number.isSafeInteger(frame.seq) ||
      frame.seq < 0 ||
      !Number.isSafeInteger(frame.epoch) ||
      frame.epoch < 0 ||
      typeof frame.paused !== 'boolean' ||
      !Number.isSafeInteger(s.tick) ||
      s.tick < 0 ||
      !finite(s.seconds) ||
      !Array.isArray(s.participants) ||
      s.participants.length < 1 ||
      s.participants.length > MAX_PARTICIPANTS
    )
      return null;
    if (new Set(s.participants.map((p) => p.id)).size !== s.participants.length)
      return null;
    for (const p of s.participants) {
      if (
        !validPlayerId(p.id) ||
        typeof p.name !== 'string' ||
        p.name.length > 40 ||
        !/^#[0-9a-f]{6}$/i.test(p.color) ||
        !validCharacter(p.character) ||
        !Number.isSafeInteger(p.generation) ||
        p.generation < 0 ||
        typeof p.respawning !== 'boolean' ||
        !finite(p.respawnRemaining) ||
        !Number.isSafeInteger(p.falls) ||
        p.falls < 0
      )
        return null;
      p.character.config = config;
    }
    if (!s.participants.some((p) => p.id === 'player-0')) return null;
    if (
      !s.options ||
      !Number.isInteger(s.options.humans) ||
      (s.options.humans ?? 0) < 1 ||
      (s.options.humans ?? 0) > MAX_HUMANS ||
      s.options.bots < 0 ||
      s.options.bots > 12 ||
      s.options.bots + (s.options.humans ?? 0) !== s.participants.length
    )
      return null;
    validateBots(s.options.botConfig);
    validateLooks(s.options.looks);
    if (s.options.lootMap !== undefined && !isLootMap(s.options.lootMap))
      return null;
    if (
      !s.combat ||
      !Array.isArray(s.combat.events) ||
      s.combat.events.length > 64 ||
      !Array.isArray(s.combat.streams) ||
      s.combat.streams.length > MAX_PARTICIPANTS ||
      !Array.isArray(s.combat.traps) ||
      s.combat.traps.length > MAX_PARTICIPANTS * 2 ||
      !s.combat.actors
    )
      return null;
    validateCombat(s.combat.config);
    const ids = new Set(s.participants.map((p) => p.id));
    if (
      !Array.isArray(s.options.humanIds) ||
      s.options.humanIds.length !== s.options.humans ||
      new Set(s.options.humanIds).size !== s.options.humans ||
      !s.options.humanIds.includes('player-0') ||
      s.options.humanIds.some((id) => !ids.has(id)) ||
      s.participants.some(
        (p) =>
          typeof p.isBot !== 'boolean' ||
          p.isBot === s.options.humanIds!.includes(p.id),
      )
    )
      return null;
    for (const id of ids) {
      const state = s.combat.actors[id];
      // Combat states are lazy: tick zero and a just-cleared life may not have one yet.
      if (!state) continue;
      if (
        !state.cooldowns ||
        !['pee', 'vomit', 'trap', 'dash'].every((k) =>
          finite(state.cooldowns[k as keyof typeof state.cooldowns]),
        ) ||
        !finite(state.channelRemaining) ||
        !finite(state.stunRemaining) ||
        (state.trappedRemaining !== undefined &&
          !finite(state.trappedRemaining)) ||
        !finite(state.immunityRemaining) ||
        typeof state.channeling !== 'boolean' ||
        (state.grabCooldown !== undefined && !finite(state.grabCooldown)) ||
        (state.grabMiss !== undefined && !finite(state.grabMiss)) ||
        (state.grabEscape !== undefined && !finite(state.grabEscape)) ||
        (state.grabbedBy !== undefined && !ids.has(state.grabbedBy)) ||
        (state.grab !== undefined &&
          (!ids.has(state.grab?.targetId) || !finite(state.grab.remaining)))
      )
        return null;
      if (
        state.windup &&
        (!['vomit', 'trap'].includes(state.windup.ability) ||
          !finite(state.windup.remaining))
      )
        return null;
    }
    if (
      !s.combat.streams.every(
        (e) => ids.has(e.actorId) && vector(e.origin) && vector(e.end),
      ) ||
      !s.combat.events.every(
        (e) =>
          ids.has(e.actorId) &&
          Number.isSafeInteger(e.id) &&
          [
            'vomit',
            'dash',
            'trap-trigger',
            'head-poop',
            'grab',
            'grab-miss',
            'grab-escape',
            'kick',
          ].includes(e.kind) &&
          vector(e.position) &&
          vector(e.direction) &&
          finite(e.remaining),
      ) ||
      !s.combat.traps.every(
        (e) =>
          ids.has(e.ownerId) &&
          Number.isSafeInteger(e.id) &&
          vector(e.position) &&
          finite(e.remaining) &&
          finite(e.age),
      )
    )
      return null;
    if (
      s.arena &&
      (!finite(s.arena.barAngle) ||
        !Array.isArray(s.arena.kos) ||
        s.arena.kos.length > 8)
    )
      return null;
    if (
      s.start &&
      (!finite(s.start.remainingSeconds) ||
        s.start.remainingSeconds < 0 ||
        s.start.remainingSeconds > 5 ||
        !finite(s.start.goSeconds) ||
        s.start.goSeconds < 0 ||
        s.start.goSeconds > 1)
    )
      return null;
    if (s.loot) {
      validateLoot(s.loot.config);
      if (
        s.options.arena !== 'loot' ||
        !Array.isArray(s.loot.items) ||
        s.loot.items.length !== 1 ||
        !Array.isArray(s.loot.events) ||
        s.loot.events.length > 64 ||
        !s.loot.targets
      )
        return null;
      const { alternate, stations } = lootLayout(s.options.lootMap);
      if (
        alternate
          ? !stations.some((t) => t.id === s.loot!.delivery?.active) ||
            !finite(s.loot.delivery!.remaining)
          : s.loot.delivery !== undefined
      )
        return null;
      for (const item of s.loot.items)
        if (
          typeof item.id !== 'string' ||
          item.id.length > 40 ||
          item.type !== 'normal' ||
          !['available', 'carried', 'dropped', 'recovery_pending'].includes(
            item.state,
          ) ||
          !vector(item.position) ||
          !vector(item.velocity) ||
          !item.rotation ||
          Object.values(item.rotation).length !== 4 ||
          !Object.values(item.rotation).every(finite) ||
          !finite(item.revision) ||
          !finite(item.roundId) ||
          !finite(item.protectionRemaining) ||
          !finite(item.recoveryRemaining) ||
          (item.carrierId !== null && !ids.has(item.carrierId)) ||
          (item.lastCarrierId !== null && !ids.has(item.lastCarrierId)) ||
          (item.state === 'carried') !== (item.carrierId !== null)
        )
          return null;
      if (
        !s.loot.events.every(
          (e) =>
            Number.isSafeInteger(e.id) &&
            typeof e.itemId === 'string' &&
            e.itemId.length < 40 &&
            [
              'picked-up',
              'dropped',
              'recovering',
              'respawned',
              'delivered',
            ].includes(e.kind) &&
            (e.actorId === null || ids.has(e.actorId)) &&
            finite(e.remaining),
        )
      )
        return null;
      if (
        Object.entries(s.loot.targets).some(
          ([id, target]) =>
            !ids.has(id) ||
            (target !== null && !s.loot!.items.some((i) => i.id === target)),
        )
      )
        return null;
    }
    if (s.match) {
      validateMatch(s.match.config);
      if (
        !['playing', 'round-over', 'finished'].includes(s.match.phase) ||
        !Array.isArray(s.match.standings) ||
        s.match.standings.length !== s.participants.length ||
        !finite(s.match.remainingSeconds) ||
        !Number.isInteger(s.match.round) ||
        s.match.round < 1 ||
        s.match.round > s.match.config.rounds ||
        !s.match.standings.every(
          (p) =>
            ids.has(p.id) &&
            typeof p.name === 'string' &&
            p.name.length <= 40 &&
            finite(p.kos) &&
            finite(p.falls) &&
            finite(p.roundKos) &&
            finite(p.roundFalls) &&
            (p.deliveries === undefined ||
              (Number.isSafeInteger(p.deliveries) && p.deliveries >= 0)) &&
            (p.lootPoints === undefined ||
              (Number.isSafeInteger(p.lootPoints) && p.lootPoints >= 0)) &&
            Number.isInteger(p.place) &&
            p.place >= 1,
        )
      )
        return null;
    }
    return {
      type: m.type,
      frame: {
        seq: frame.seq,
        epoch: frame.epoch,
        paused: frame.paused,
        revision: frame.revision,
        full: frame.full,
        snapshot: s,
      },
    };
  } catch {
    return null;
  }
}
