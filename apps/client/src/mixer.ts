import { asset } from './asset';
const names = ['spring', 'music-arena'] as const;
const songs = [
  'music-menu-1',
  'music-vertical-1',
  'music-vertical-2',
  'music-vertical-3',
  'music-loot-1',
  'music-loot-2',
] as const;
/** Sonidos por evento; el número indica cuántas tomas alternar. */
const takes = {
  bar_sweep: 2,
  body_hit: 4,
  body_land: 3,
  cannon: 1,
  count_go: 1,
  count_tick: 1,
  deliver_win: 1,
  fall_scream: 3,
  fart: 6,
  hang_ready: 1,
  head_poop: 3,
  knockdown: 3,
  ko: 3,
  launcher: 2,
  ledge_grab: 2,
  lift: 1,
  loot_drop: 2,
  loot_pickup: 1,
  loot_rival: 1,
  loot_spawn: 1,
  lose: 1,
  pee_end: 2,
  pee_hit_loop: 1,
  pee_loop: 1,
  ready_fart: 1,
  ready_pee: 1,
  ready_poop: 1,
  ready_vomit: 1,
  respawn: 2,
  room_closed: 1,
  room_join: 2,
  room_leave: 1,
  room_ready: 1,
  rotor_blade: 3,
  round_end: 1,
  sewer_loop: 1,
  step: 6,
  stun: 2,
  time_low: 1,
  toilet_flush: 2,
  trampoline: 2,
  trap_place: 3,
  trap_step: 3,
  ui_back: 1,
  ui_click: 2,
  ui_denied: 1,
  ui_hover: 3,
  ui_start: 1,
  void_fall: 3,
  vomit_charge: 1,
  vomit_hit: 3,
  vomit_release: 3,
  win: 1,
  wind_loop: 1,
  wobble: 4,
  zone_a: 1,
  zone_b: 1,
  zone_warn: 1,
} as const;
export type Clip =
  (typeof names)[number] | (typeof songs)[number] | keyof typeof takes;
export const files: [Clip, string][] = [
  ...names.map((n): [Clip, string] => [n, `${n}.wav`]),
  ...songs.map((n): [Clip, string] => [n, `${n}.mp3`]),
  ...(Object.keys(takes) as (keyof typeof takes)[]).flatMap((n) =>
    Array.from({ length: takes[n] }, (_, i): [Clip, string] => [
      n,
      takes[n] === 1 ? `${n}.wav` : `${n}_0${i + 1}.wav`,
    ]),
  ),
];
export const channels = {
  master: 'Volumen general',
  ui: 'Interfaz',
  fx: 'Efectos',
  music: 'M\u00fasica',
  ambient: 'Ambiente',
};
type Channel = keyof typeof channels;
function read(key: Channel, fallback: number) {
  try {
    const v = Number(localStorage.getItem('sh-volume-' + key) ?? fallback);
    if (v >= 0 && v <= 100) return v;
  } catch {
    /* El almacenamiento puede estar deshabilitado. */
  }
  return fallback;
}
export const levels = {
  master: read('master', 75),
  ui: read('ui', 65),
  fx: read('fx', 80),
  music: read('music', 38),
  ambient: read('ambient', 35),
};
let mixer: Partial<Record<Channel, GainNode>> = {};
export function volume(key: Channel, v: number) {
  levels[key] = v;
  const node = mixer[key];
  if (node) node.gain.setTargetAtTime(v / 100, node.context.currentTime, 0.01);
  try {
    localStorage.setItem('sh-volume-' + key, String(v));
  } catch {
    /* El almacenamiento puede estar deshabilitado. */
  }
}
export function createMixer() {
  const ctx = typeof AudioContext === 'undefined' ? null : new AudioContext();
  const samples = new Map<Clip, AudioBuffer[]>();
  const abort = new AbortController();
  const signal = abort.signal;
  if (ctx) {
    for (const key of Object.keys(levels) as Channel[]) {
      const node = ctx.createGain();
      node.gain.value = levels[key] / 100;
      node.connect(key === 'master' ? ctx.destination : mixer.master!);
      mixer[key] = node;
    }
    for (const [n, file] of files)
      void fetch(asset('/sound/' + file), { signal })
        .then((r) => r.arrayBuffer())
        .then((b) => ctx.decodeAudioData(b))
        .then((b) => samples.set(n, [...(samples.get(n) ?? []), b]))
        .catch(() => {});
  }
  let muted = document.hidden;
  const focus = () => {
    muted = document.hidden;
    if (!muted && ctx?.state === 'suspended') void ctx.resume().catch(() => {});
  };
  const blur = () => {
    muted = true;
    if (ctx?.state === 'running') void ctx.suspend().catch(() => {});
  };
  for (const event of [
    'keydown',
    'pointerdown',
    'focus',
    'touchend',
    'pointerup',
  ])
    window.addEventListener(event, focus, { signal, capture: true });
  window.addEventListener('blur', blur, { signal });
  document.addEventListener(
    'visibilitychange',
    () => (document.hidden ? blur() : focus()),
    { signal },
  );
  let active = 0;
  const lastTake = new Map<Clip, number>();
  /** Alterna tomas al azar sin repetir la anterior. */
  function pick(n: Clip) {
    const list = samples.get(n);
    if (!list || list.length < 2) return list?.[0];
    const before = lastTake.get(n);
    let i = Math.floor(
      Math.random() * (list.length - (before === undefined ? 0 : 1)),
    );
    if (before !== undefined && i >= before) i++;
    lastTake.set(n, i);
    return list[i];
  }
  function play(
    n: Clip,
    level = 0.5,
    rate = 1,
    channel: Channel = 'fx',
    loop = false,
    delay = 0,
    duration = 0,
  ) {
    const b = pick(n);
    if (
      !ctx ||
      !b ||
      muted ||
      ctx.state === 'closed' ||
      (!loop &&
        ctx.state !== 'running' &&
        !navigator.userActivation?.isActive) ||
      (!loop && active >= 14 && channel === 'fx' && level < 0.4)
    )
      return;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = b;
    source.loop = loop;
    source.playbackRate.value = rate;
    gain.gain.value = channel === 'music' ? 0 : level;
    if (channel === 'music')
      gain.gain.linearRampToValueAtTime(level, ctx.currentTime + 0.4);
    source.connect(gain).connect(mixer[channel]!);
    active++;
    source.onended = () => {
      active--;
    };
    source.start(ctx.currentTime + delay);
    if (duration) {
      gain.gain.setTargetAtTime(0, ctx.currentTime + duration, 0.018);
      source.stop(ctx.currentTime + duration + 0.1);
    }
    return {
      source,
      gain,
      stop() {
        const fade = channel === 'music' ? 0.32 : 0.1;
        gain.gain.cancelScheduledValues(ctx.currentTime);
        gain.gain.setTargetAtTime(0, ctx.currentTime, fade / 5);
        source.stop(ctx.currentTime + fade);
      },
    };
  }
  let last = -Infinity;
  function ui(event: Event) {
    const el =
      event.target instanceof Element
        ? event.target.closest('button,a,input,select')
        : null;
    if (!el || !el.closest('[role=dialog]')) return;
    if (
      event.type === 'click' ||
      (event.type === 'pointerdown' && el.matches(':disabled'))
    ) {
      if (el.matches(':disabled')) play('ui_denied', 0.45, 1, 'ui');
      else if (
        /a jugar|revancha|siguiente ronda|volver a la partida/i.test(
          el.textContent ?? '',
        )
      )
        play('ui_start', 0.6, 1, 'ui');
      else if (/atrás|volver|cerrar|salir|cancelar/i.test(el.textContent ?? ''))
        play('ui_back', 0.55, 1, 'ui');
      else play('ui_click', 0.5, 1, 'ui');
    } else if (event.type !== 'pointerdown' && performance.now() - last > 85) {
      last = performance.now();
      play('ui_hover', 0.3, 1, 'ui');
    }
  }
  for (const event of [
    'click',
    'focusin',
    'pointerover',
    'pointerdown',
    'change',
  ])
    document.addEventListener(event, ui, { capture: true, signal });
  return {
    play,
    dispose() {
      abort.abort();
      mixer = {};
      void ctx?.close();
    },
  };
}
