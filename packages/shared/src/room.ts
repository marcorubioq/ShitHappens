export const MAX_HUMANS = 10;
export const MAX_PARTICIPANTS = 13;
export interface RoomPlayer {
  id: string;
  name: string;
  ready: boolean;
}
export function validPlayerId(value: unknown): value is string {
  return typeof value === 'string' && /^player-(?:[0-9]|1[0-2])$/.test(value);
}
export function effectiveBots(capacity: number, humans: number): number {
  if (
    !Number.isInteger(capacity) ||
    capacity < 1 ||
    capacity > MAX_PARTICIPANTS ||
    !Number.isInteger(humans) ||
    humans < 1 ||
    humans > MAX_HUMANS ||
    humans > capacity
  )
    throw new RangeError('Capacidad o participantes invalidos');
  return capacity - humans;
}
