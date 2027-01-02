import { validPlayerId } from './room';

/** Which character a participant wears. Cosmetic: same body, speed and reach. */
export const LOOKS = [
  'cat',
  'snowman',
  'dog',
  'unicorn',
  'terry',
  'boxcat',
  'rider',
  'mia',
  'hoodie',
] as const;
export type Look = (typeof LOOKS)[number];
/** Chosen characters by participant id. */
export type LookChoices = Readonly<Record<string, Look>>;

export const isLook = (value: unknown): value is Look =>
  LOOKS.includes(value as Look);
export function validateLooks(looks: unknown): void {
  if (
    looks !== undefined &&
    (typeof looks !== 'object' ||
      looks === null ||
      !Object.entries(looks).every(
        ([id, look]) => validPlayerId(id) && isLook(look),
      ))
  )
    throw new RangeError('Personaje desconocido');
}
/** Whoever has not chosen, bots included, alternates by slot. */
export const lookOf = (looks: LookChoices | undefined, id: string): Look =>
  looks?.[id] ?? LOOKS[Number(id.slice(7)) % LOOKS.length] ?? 'cat';
