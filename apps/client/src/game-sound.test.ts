import { it, expect, vi } from 'vitest';
import {
  DEFAULT_CHARACTER,
  type TrainingSnapshot,
  type NetworkStatus,
} from '@sh/shared';
import { gameSound } from './game-sound';
const { play, stop, rate } = vi.hoisted(() => {
  const stop = vi.fn(),
    rate = vi.fn();
  const play = vi.fn((name: string) => ({
    stop: name === 'vomit_charge' ? stop : vi.fn(),
    source: {
      context: { currentTime: 1 },
      addEventListener: vi.fn(),
      playbackRate: { setTargetAtTime: rate },
    },
    gain: {
      context: { currentTime: 1 },
      gain: { setTargetAtTime: vi.fn() },
    },
  }));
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
          cooldowns: { pee: 0, vomit: 0, trap: 0, dash: 0 },
          vomitCharging: charge !== undefined,
          vomitCharge: charge,
          windup: { ability: 'vomit' },
        },
      },
      events: event ? [{ id: 1, actorId: 'me', kind: event }] : [],
      traps: [],
      streams: [],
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
  ).toEqual(['music-menu-1', 'music-arena', 'music-menu-1']);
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
  expect(play.mock.calls.filter(([n]) => n === 'vomit_charge')).toHaveLength(1);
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
    'wind_loop',
    'trap_step',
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
    'wind_loop',
    'ledge_grab',
    'knockdown',
    'void_fall',
    'fall_scream',
  ]);
});
it('grita apenas la caída no tiene vuelta, una vez, y se calla si se salva', () => {
  const send = setup();
  const at = (x: number, y: number, speed: number, state = 'airborne') => {
    const s = frame(undefined, undefined, state);
    Object.assign(s.options, { arena: 'vertical', killPlane: -8 });
    const p = s.participants[0]!;
    p.character.config = DEFAULT_CHARACTER;
    p.character.grounded = state === 'grounded';
    p.character.body.position = { x, y, z: 12 };
    p.character.body.velocity = { x: 0, y: speed, z: 0 };
    return s;
  };
  const heard = () =>
    play.mock.calls
      .map(([n]) => n)
      .filter((n) => n === 'void_fall' || n === 'fall_scream');
  send(at(15, 0.7, 0, 'grounded'));
  // Sobre el piso, o con el borde todavía al alcance, no suena nada.
  send(at(15, 2, -3));
  send(at(16.3, 0.4, -2.5));
  expect(heard()).toEqual([]);
  send(at(18, 0.4, -2.5));
  send(at(18, -1, -5));
  const fallen = at(18, -8.1, -16);
  fallen.participants[0]!.respawning = true;
  send(fallen);
  expect(heard()).toEqual(['void_fall', 'fall_scream']);
  send(at(15, 0.7, 0, 'grounded'));
  play.mockClear();
  send(at(18, 0.4, -2.5));
  send(at(16.38, 0, 0, 'hanging'));
  expect(heard()).toEqual(['void_fall', 'fall_scream']);
  for (const name of ['void_fall', 'fall_scream']) {
    const i = play.mock.calls.findIndex(([n]) => n === name);
    expect(play.mock.results[i]!.value.stop).toHaveBeenCalledOnce();
  }
});
it('cada evento nuevo suena una vez con su propio sonido', () => {
  const send = setup();
  const heard = () => play.mock.calls.map(([n]) => n);
  const at = (
    change: (
      p: TrainingSnapshot['participants'][number],
      s: TrainingSnapshot,
    ) => void,
  ) => {
    const s = frame();
    change(s.participants[0]!, s);
    return s;
  };
  send(at((_, s) => (s.combat.actors.me!.cooldowns.dash = 1)));
  play.mockClear();
  send(at(() => {}));
  expect(heard()).toEqual(['ready_fart']);
  play.mockClear();
  const ko = at((p) => (p.kos = 1));
  send(ko);
  send(structuredClone(ko));
  expect(heard()).toEqual(['ko']);
  play.mockClear();
  const vomit = at((_, s) => {
    s.combat.actors.me!.stunRemaining = 0.8;
    s.combat.events = [
      {
        id: 9,
        kind: 'vomit',
        actorId: 'rival',
        position: { x: 0, y: 0, z: 0 },
        direction: { x: 0, y: 0, z: 1 },
        remaining: 1,
      },
    ];
  });
  send(vomit);
  send(structuredClone(vomit));
  expect(heard()).toEqual(['vomit_hit', 'stun', 'vomit_release']);
  play.mockClear();
  const hit = at((_, s) => {
    s.combat.streams = [
      {
        actorId: 'rival',
        origin: { x: 3, y: 0, z: 0 },
        end: { x: 0.2, y: 0, z: 0 },
      },
    ];
  });
  hit.participants[0]!.character.body.position.y = 0;
  send(hit);
  expect(heard()).toEqual(['pee_hit_loop']);
});
it('distingue fin de ronda, victoria y derrota', () => {
  const send = setup();
  for (const [phase, first, clip] of [
    ['round-over', 'me', 'round_end'],
    ['finished', 'me', 'win'],
    ['finished', 'rival', 'lose'],
  ] as const) {
    const playing = frame(),
      over = frame();
    playing.match = {
      phase: 'playing',
      remainingSeconds: 60,
      standings: [],
    } as unknown as NonNullable<TrainingSnapshot['match']>;
    over.match = {
      phase,
      remainingSeconds: 0,
      standings: [{ id: first }],
    } as unknown as NonNullable<TrainingSnapshot['match']>;
    send(playing);
    play.mockClear();
    send(over);
    expect(play.mock.calls.map(([n]) => n)).toContain(clip);
  }
});
it('alterna las canciones del modo al terminar cada una y en cada ronda', () => {
  const send = setup();
  const songs = () =>
    play.mock.calls.map(([n]) => n).filter((n) => n.startsWith('music-'));
  const loot = () => {
    const s = frame();
    (s.options as { arena?: string }).arena = 'loot';
    return s;
  };
  const finish = () => {
    const voice = play.mock.results.at(-1)!.value;
    voice.source.addEventListener.mock.calls[0][1]();
  };
  send(loot());
  const first = play.mock.calls.findIndex(([n]) => n === 'music-arena');
  play.mock.results[first]!.value.source.addEventListener.mock.calls[0]![1]();
  send(loot());
  finish();
  send(loot());
  finish();
  send(loot());
  expect(songs()).toEqual([
    'music-arena',
    'music-loot-1',
    'music-loot-2',
    'music-arena',
  ]);
  send(loot(), true);
  send(loot());
  expect(songs().slice(4)).toEqual(['music-menu-1', 'music-loot-1']);
});
