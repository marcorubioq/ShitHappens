import { validateInput, validateCharacter } from './character';
import { validateBots } from './training';
import { validateMatch } from './match';
import { validateCombat } from './combat';
import type {
  PlayerInput,
  CharacterConfig,
  CharacterSnapshot,
} from './character';
import type { BotConfig, TrainingSnapshot } from './training';
import type { MatchConfig } from './match';

export const PEER_VERSION = 1;
export const MAX_PEER_MESSAGE = 60_000;
export interface RoomSettings {
  bots: number;
  arena: 'flat' | 'vertical';
  botConfig: BotConfig;
  match: MatchConfig;
}
export type PeerRole = 'host' | 'guest';
export interface NetworkStatus {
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
  snapshot: TrainingSnapshot;
}
export type PeerMessage =
  | { type: 'settings'; settings: RoomSettings }
  | { type: 'start' | 'frame'; frame: PeerFrame }
  | { type: 'input' | 'action'; epoch: number; input: PlayerInput }
  | { type: 'lobby' }
  | { type: 'ping' | 'pong'; time: number };
export function validateRoomSettings(settings: RoomSettings) {
  if (
    !settings ||
    !Number.isInteger(settings.bots) ||
    settings.bots < 0 ||
    settings.bots > 2 ||
    !['flat', 'vertical'].includes(settings.arena)
  )
    throw new RangeError('La sala admite dos humanos y hasta dos bots.');
  validateBots(settings.botConfig);
  validateMatch(settings.match);
}

/** Character config is sent once per frame, instead of once for every articulated body. */
export function encodePeerMessage(message: PeerMessage): string {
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
export function decodePeerMessage(text: string): PeerMessage | null {
  if (text.length > MAX_PEER_MESSAGE) return null;
  try {
    const m = JSON.parse(text);
    if (m?.version !== PEER_VERSION) return null;
    if (m.type === 'settings') {
      validateRoomSettings(m.settings);
      return m;
    }
    if (m.type === 'input' || m.type === 'action') {
      if (!Number.isSafeInteger(m.epoch) || m.epoch < 1 || text.length > 2000)
        return null;
      validateInput(m.input);
      return m;
    }
    if (m.type === 'lobby') return { type: 'lobby' };
    if (
      (m.type === 'ping' || m.type === 'pong') &&
      Number.isSafeInteger(m.time) &&
      m.time >= 0
    )
      return m;
    if (m.type !== 'frame' && m.type !== 'start') return null;
    const frame = m.frame,
      s: TrainingSnapshot = frame?.snapshot,
      config: CharacterConfig = frame?.config;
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
      s.participants.length < 2 ||
      s.participants.length > 4
    )
      return null;
    if (new Set(s.participants.map((p) => p.id)).size !== s.participants.length)
      return null;
    for (const p of s.participants) {
      if (
        !['player-0', 'player-1', 'player-2', 'player-3'].includes(p.id) ||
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
    if (
      !s.participants.some((p) => p.id === 'player-0') ||
      !s.participants.some((p) => p.id === 'player-1')
    )
      return null;
    if (
      !s.options ||
      s.options.humans !== 2 ||
      s.options.bots < 0 ||
      s.options.bots > 2
    )
      return null;
    validateBots(s.options.botConfig);
    if (
      !s.combat ||
      !Array.isArray(s.combat.events) ||
      s.combat.events.length > 64 ||
      !Array.isArray(s.combat.streams) ||
      s.combat.streams.length > 4 ||
      !Array.isArray(s.combat.traps) ||
      s.combat.traps.length > 8 ||
      !s.combat.actors
    )
      return null;
    validateCombat(s.combat.config);
    const ids = new Set(s.participants.map((p) => p.id));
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
        !finite(state.immunityRemaining) ||
        typeof state.channeling !== 'boolean'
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
          ['vomit', 'dash', 'trap-trigger', 'head-poop'].includes(e.kind) &&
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
        snapshot: s,
      },
    };
  } catch {
    return null;
  }
}
