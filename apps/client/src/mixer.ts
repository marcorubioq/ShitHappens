const names = [
  'spring',
  'charge',
  'boost',
  'grab',
  'fall',
  'splat',
  'punch',
  'land',
  'tick',
  'ok',
  'hit',
  'jump',
  'sweep',
  'harbor',
  'water',
  'flush',
  'music-menu',
  'music-arena',
] as const;
export type Clip = (typeof names)[number];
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
  const samples = new Map<Clip, AudioBuffer>();
  const abort = new AbortController();
  const signal = abort.signal;
  if (ctx) {
    for (const key of Object.keys(levels) as Channel[]) {
      const node = ctx.createGain();
      node.gain.value = levels[key] / 100;
      node.connect(key === 'master' ? ctx.destination : mixer.master!);
      mixer[key] = node;
    }
    for (const n of names)
      void fetch('/sound/' + n + '.wav', { signal })
        .then((r) => r.arrayBuffer())
        .then((b) => ctx.decodeAudioData(b))
        .then((b) => samples.set(n, b))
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
  function play(
    n: Clip,
    level = 0.5,
    rate = 1,
    channel: Channel = 'fx',
    loop = false,
    delay = 0,
    duration = 0,
  ) {
    const b = samples.get(n);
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
      if (el.matches(':disabled')) play('hit', 0.32, 0.75, 'ui');
      else if (/atrás|volver|cerrar|salir|cancelar/i.test(el.textContent ?? ''))
        play('ok', 0.45, 0.76, 'ui');
      else play('tick', 0.44, 1.14, 'ui');
    } else if (event.type !== 'pointerdown' && performance.now() - last > 85) {
      last = performance.now();
      play('tick', 0.18, 1.65, 'ui');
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
