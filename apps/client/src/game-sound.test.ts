import { it, expect, vi } from 'vitest';
import type { TrainingSnapshot, NetworkStatus } from '@sh/shared';
import { gameSound } from './game-sound';
const { play, stop, rate } = vi.hoisted(() => {
  const stop = vi.fn(),
    rate = vi.fn();
  const play = vi.fn((name: string) =>
    name === 'charge'
      ? {
          stop,
          source: {
            context: { currentTime: 1 },
            playbackRate: { setTargetAtTime: rate },
          },
          gain: { gain: { setTargetAtTime: vi.fn() } },
        }
      : { stop: vi.fn() },
  );
  return { play, stop, rate };
});
vi.mock('./mixer', () => ({ createMixer: () => ({ play, dispose: vi.fn() }) }));
function frame(charge?: number, event?: string, state = 'grounded') {
  return {
    tick: 1,
    options: {},
    participants: [
      {
        id: 'me',
        character: {
          jumps: 0,
          state,
          body: { position: { x: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 } },
        },
      },
    ],
    combat: {
      actors: {
        me: {
          vomitCharging: charge !== undefined,
          vomitCharge: charge,
          windup: { ability: 'vomit' },
        },
      },
      events: event ? [{ id: 1, actorId: 'me', kind: event }] : [],
      traps: [],
    },
  } as unknown as TrainingSnapshot;
}
it('switches music once per menu transition', () => {
  const send = setup();
  send(frame(), true);
  send(frame(), true);
  send(frame());
  send(frame());
  send(frame(), true);
  expect(
    play.mock.calls.map(([n]) => n).filter((n) => n.startsWith('music-')),
  ).toEqual(['music-menu', 'music-arena', 'music-menu']);
});
function setup() {
  vi.clearAllMocks();
  const { update } = gameSound(() => ({}) as NetworkStatus);
  return (s: TrainingSnapshot, menu = false) => update(s, menu, false, 100);
}
it('una sola carga que sube de tono y se corta al soltar, caer o salir', () => {
  const send = setup();
  send(frame(0));
  send(frame(1));
  expect(rate.mock.calls[1]![0]).toBeGreaterThan(rate.mock.calls[0]![0]);
  expect(play.mock.calls.filter(([n]) => n === 'charge')).toHaveLength(1);
  send(frame());
  send(frame(0.4));
  send(frame(0.5, undefined, 'downed'));
  send(frame(0.3));
  send(frame(0.4), true);
  expect(stop).toHaveBeenCalledTimes(3);
});
it('una trampa no repite el impacto al persistir el evento', () => {
  const send = setup();
  send(frame());
  send(frame(undefined, 'trap-trigger', 'downed'));
  send(frame(undefined, 'trap-trigger', 'downed'));
  expect(play.mock.calls.map(([n]) => n)).toEqual([
    'music-arena',
    'harbor',
    'splat',
  ]);
});
it('distingue agarrarse, recibir un golpe y caer al vacío', () => {
  const send = setup();
  send(frame());
  send(frame(undefined, undefined, 'hanging'));
  send(frame(undefined, undefined, 'downed'));
  const s = frame();
  s.participants[0]!.respawning = true;
  send(s);
  expect(play.mock.calls.map(([n]) => n)).toEqual([
    'music-arena',
    'harbor',
    'grab',
    'punch',
    'fall',
  ]);
});
