import {
  DEFAULT_BOTS,
  DEFAULT_MATCH,
  validateBots,
  validateMatch,
} from '@sh/shared';
import type {
  BotConfig,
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
    description: 'Recoge mercancía y evita que te la hagan soltar.',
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
export const STEPS = ['mode', 'players', 'map', 'rounds', 'review'] as const;
export type Step = (typeof STEPS)[number];
export type Screen = Step | 'home' | 'settings' | 'credits';
export interface MenuConfig {
  arena: Arena;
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
      capacity: settings.capacity ?? settings.bots + 2,
      botConfig: { ...settings.botConfig },
      match: { ...settings.match },
    };
  const active = !!session.options.match;
  return {
    arena: active ? (session.options.arena ?? 'vertical') : 'vertical',
    capacity: active ? session.participants.length : 13,
    botConfig: { ...(session.options.botConfig ?? DEFAULT_BOTS) },
    match: { ...(session.options.match ?? DEFAULT_MATCH) },
  };
}
export function roomSettings(config: MenuConfig, humans: number): RoomSettings {
  if (
    !Number.isInteger(config.capacity) ||
    config.capacity < humans ||
    config.capacity > 13
  )
    throw new Error(
      'La capacidad debe estar entre los humanos presentes y 13 participantes.',
    );
  validateBots(config.botConfig);
  validateMatch(config.match);
  return { ...config, bots: config.capacity - humans };
}
export function modeFor(arena: Arena) {
  return MODES.find((m) => m.arena === arena)!;
}
