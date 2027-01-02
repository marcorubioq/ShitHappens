import {
  DEFAULT_BOTS,
  DEFAULT_MATCH,
  validateBots,
  validateMatch,
} from '@sh/shared';
import type {
  BotConfig,
  LootMap,
  MatchConfig,
  RoomSettings,
  TrainingSnapshot,
} from '@sh/shared';
export type Arena = RoomSettings['arena'];
export const MODES = [
  {
    arena: 'vertical',
    name: 'Combate libre',
    description: 'Empuja a tus rivales fuera de la arena.',
    art: 'combat',
    map: 'Arena abierta',
  },
  {
    arena: 'loot',
    name: 'El Botín',
    description: 'Recoge mercancía y entrégala en los baños para sumar puntos.',
    art: 'loot',
    map: 'La Fábrica',
  },
  {
    arena: 'flat',
    name: 'Entrenamiento',
    description: 'Practica movimientos y habilidades.',
    art: 'training',
    map: 'Plataforma de entrenamiento',
  },
] as const;
/** El Botín's maps. */
export const LOOT_MAP_CARDS: readonly {
  id: LootMap;
  name: string;
  image: string;
}[] = [
  { id: 'factory', name: 'La Fábrica', image: 'map-loot' },
  { id: 'tower', name: 'La torre central', image: 'map-loot-tower' },
  { id: 'zigzag', name: 'El zigzag', image: 'map-loot-zigzag' },
  { id: 'vaiven', name: 'El vaivén', image: 'map-loot-vaiven' },
];
/** With the start screen, at most three screens before a match. */
export const STEPS = ['match', 'players'] as const;
export type Step = (typeof STEPS)[number];
export type Screen = Step | 'home' | 'settings' | 'credits';
export interface MenuConfig {
  arena: Arena;
  lootMap?: LootMap | undefined;
  capacity: number;
  botConfig: BotConfig;
  match: MatchConfig;
}
export function initialConfig(
  session: TrainingSnapshot,
  settings: RoomSettings | null,
): MenuConfig {
  if (settings)
    return {
      arena: settings.arena,
      lootMap: settings.lootMap,
      capacity: settings.capacity ?? settings.bots + 2,
      botConfig: { ...settings.botConfig },
      match: { ...settings.match },
    };
  const active = !!session.options.match;
  return {
    arena: active ? (session.options.arena ?? 'vertical') : 'vertical',
    lootMap: active ? session.options.lootMap : undefined,
    capacity: active ? session.participants.length : 13,
    botConfig: { ...(session.options.botConfig ?? DEFAULT_BOTS) },
    match: { ...(session.options.match ?? DEFAULT_MATCH) },
  };
}
export function minimumCapacity(ids: readonly string[]): number {
  return Math.max(1, ...ids.map((id) => Number(id.slice(7)) + 1));
}
export function roomSettings(
  config: MenuConfig,
  humans: number,
  ids: readonly string[] = [],
): RoomSettings {
  if (
    !Number.isInteger(config.capacity) ||
    !Number.isInteger(humans) ||
    humans < 1 ||
    humans > 10 ||
    config.capacity < Math.max(humans, minimumCapacity(ids)) ||
    config.capacity > 13
  )
    throw new Error(
      'La capacidad debe conservar los slots de los humanos presentes y no superar 13 participantes.',
    );
  validateBots(config.botConfig);
  validateMatch(config.match);
  return { ...config, bots: config.capacity - humans };
}
export function modeFor(arena: Arena) {
  return MODES.find((m) => m.arena === arena)!;
}
