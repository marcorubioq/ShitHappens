import {
  ARENA_BAR as bar,
  ARENA_LAUNCHERS as launchers,
  ARENA_LAUNCHER_CONFIG as launcher,
  ARENA_SPRING as spring,
  cannonClock,
  liftTop,
  lootLayout,
  type TrainingSnapshot,
  type NetworkStatus,
} from '@sh/shared';
import { deliveryInfo, ENDS } from './delivery';
import { doomedFall } from './doomed-fall';
import { createMixer, type Clip } from './mixer';
const ready = [
  ['pee', 'ready_pee'],
  ['vomit', 'ready_vomit'],
  ['trap', 'ready_poop'],
  ['dash', 'ready_fart'],
] as const;
const fresh = (e: { id: number }, old?: TrainingSnapshot) =>
  !old?.combat.events.some((v) => v.id === e.id);
/** Canciones por modo con su volumen; si hay varias, se van turnando. */
const playlists: Record<
  'menu' | 'flat' | 'vertical' | 'loot',
  readonly (readonly [Clip, number])[]
> = {
  menu: [['music-menu-1', 0.6]],
  flat: [['music-arena', 0.48]],
  vertical: [
    ['music-vertical-1', 0.9],
    ['music-vertical-2', 0.85],
    ['music-vertical-3', 1],
  ],
  loot: [
    ['music-arena', 0.48],
    ['music-loot-1', 0.75],
    ['music-loot-2', 0.81],
  ],
};
export function gameSound(network: () => NetworkStatus) {
  const { play, dispose } = createMixer();
  let prev: TrainingSnapshot | undefined;
  let room = network(),
    nextRoom = 0,
    step = 0,
    blade = 0;
  type Voice = ReturnType<typeof play>;
  let ambient: Voice, stream: Voice, charge: Voice, soak: Voice;
  let music: Voice;
  let track: keyof typeof playlists | undefined;
  const turn = { menu: 0, flat: 0, vertical: 0, loot: 0 };
  const lastImpact = new Map<string, number>();
  /** Caídas que ya sonaron, para cortarlas si el jugador se salva. */
  const falls = new Map<string, Voice[]>();
  const hush = (id: string) => {
    for (const voice of falls.get(id) ?? []) voice?.stop();
    falls.delete(id);
  };
  function update(
    s: TrainingSnapshot,
    menu: boolean,
    paused: boolean,
    now: number,
  ) {
    const nextTrack =
      menu || (s.match && s.match.phase !== 'playing')
        ? 'menu'
        : paused
          ? undefined
          : (s.options.arena ?? 'flat');
    if (track !== nextTrack) {
      music?.stop();
      music = undefined;
      // Cada partida o ronda empieza con la canción que sigue.
      if (track && nextTrack) turn[track]++;
      track = nextTrack;
    }
    if (track && !music) {
      const key = track,
        list = playlists[key],
        [song, level] = list[turn[key] % list.length]!;
      const voice = play(song, level, 1, 'music', list.length === 1);
      music = voice;
      voice?.source.addEventListener('ended', () => {
        if (music !== voice) return;
        music = undefined;
        turn[key]++;
      });
    }
    if (now >= nextRoom) {
      nextRoom = now + 250;
      const r = network(),
        before = room.players ?? [],
        after = r.players ?? [];
      if (r.phase === 'closed' && room.phase !== 'closed')
        play('room_closed', 0.6, 1, 'ui');
      else if (after.length > before.length) play('room_join', 0.6, 1, 'ui');
      else if (after.length !== before.length || r.connected !== room.connected)
        play('room_leave', 0.55, 1, 'ui');
      else if (after.some((p, i) => p.ready && !before[i]?.ready))
        play('room_ready', 0.6, 1, 'ui');
      room = r;
    }
    if (menu || paused || (s.match && s.match.phase !== 'playing')) {
      charge?.stop();
      charge = undefined;
      lastImpact.clear();
      for (const id of [...falls.keys()]) hush(id);
      ambient?.stop();
      ambient = undefined;
      stream?.stop();
      stream = undefined;
      soak?.stop();
      soak = undefined;
      if (
        !menu &&
        prev?.match?.phase === 'playing' &&
        s.match &&
        s.match.phase !== 'playing'
      ) {
        const win =
          s.match.standings[0]?.id ===
          (s.match.viewerId ?? s.participants[0]?.id);
        play(
          s.match.phase === 'round-over' ? 'round_end' : win ? 'win' : 'lose',
          0.7,
          1,
          'ui',
        );
      }
      prev = undefined;
      return;
    }
    ambient ??= play(
      s.options.arena === 'loot' ? 'sewer_loop' : 'wind_loop',
      0.3,
      1,
      'ambient',
      true,
    );
    if (prev === s) return;
    const old = prev && prev.tick <= s.tick ? prev : undefined;
    prev = s;
    const self =
      s.participants.find((p) => p.id === s.match?.viewerId) ??
      s.participants[0];
    if (!self) return;
    const pos = self.character.body.position;
    const layout =
      s.options.arena === 'loot' ? lootLayout(s.options.lootMap) : null;
    const count = Math.ceil(s.start?.remainingSeconds ?? 0);
    if (count !== Math.ceil(old?.start?.remainingSeconds ?? 0))
      play(count ? 'count_tick' : 'count_go', 0.65, 1, 'ui');
    const time = Math.ceil(s.match?.remainingSeconds ?? 0);
    if (
      time > 0 &&
      time <= 5 &&
      old &&
      time !== Math.ceil(old.match?.remainingSeconds ?? 0)
    )
      play('time_low', 0.6, 1, 'ui');
    let jet = 0,
      wet = 0;
    const mine = s.combat.actors[self.id];
    const was = old?.combat.actors[self.id];
    if (mine && was)
      for (const [ability, clip] of ready)
        if (was.cooldowns[ability] > 0 && !mine.cooldowns[ability])
          play(clip, 0.32, 1, 'ui');
    if (
      mine?.vomitCharging &&
      mine.windup?.ability === 'vomit' &&
      !mine.stunRemaining &&
      !self.respawning &&
      self.character.state !== 'downed'
    ) {
      const fraction = mine.vomitCharge ?? 0;
      charge ??= play('vomit_charge', 0.26, 0.8, 'fx', true);
      if (charge) {
        const t = charge.source.context.currentTime;
        charge.source.playbackRate.setTargetAtTime(
          0.8 + fraction * 0.86,
          t,
          0.045,
        );
        charge.gain.gain.setTargetAtTime(0.26 + 0.15 * fraction, t, 0.04);
      }
    } else if (charge) {
      charge.stop();
      charge = undefined;
    }
    for (const p of s.participants) {
      const c = p.character,
        b = c.body,
        local = p === self;
      const strength = local
        ? 1
        : 0.32 *
          Math.max(
            0,
            1 - Math.hypot(pos.x - b.position.x, pos.z - b.position.z) / 10,
          );
      if (!strength) {
        falls.delete(p.id);
        continue;
      }
      const actor = s.combat.actors[p.id];
      if (actor?.channeling) jet = Math.max(jet, strength);
      if (
        !p.respawning &&
        s.combat.streams.some(
          (v) =>
            v.actorId !== p.id &&
            Math.hypot(
              v.end.x - b.position.x,
              v.end.y - b.position.y,
              v.end.z - b.position.z,
            ) < 0.7,
        )
      )
        wet = Math.max(wet, strength);
      const prior = old?.participants.find((q) => q.id === p.id);
      if (!prior) continue;
      const a = prior.character;
      if ((p.kos ?? 0) > (prior.kos ?? 0)) play('ko', 0.75 * strength);
      if (prior.respawning && !p.respawning) {
        falls.delete(p.id);
        play('respawn', 0.75 * strength);
      } else if (
        !falls.has(p.id) &&
        (p.respawning
          ? !prior.respawning
          : doomedFall(p, s.options, s.arena?.barAngle))
      )
        falls.set(p.id, [
          play('void_fall', 0.75 * strength),
          play('fall_scream', 0.6 * strength),
        ]);
      else if (
        !p.respawning &&
        (c.grounded || c.state === 'hanging' || b.velocity.y > 0) &&
        falls.has(p.id)
      )
        hush(p.id);
      if (!p.respawning && !prior.respawning) {
        if (c.jumps > a.jumps)
          play('spring', 0.51 * strength, 1.1 + Math.random() * 0.08);
        const trapped = s.combat.events.some(
          (e) => e.kind === 'trap-trigger' && e.actorId === p.id,
        );
        const stunned =
          (actor?.stunRemaining ?? 0) > 0 &&
          !old?.combat.actors[p.id]?.stunRemaining;
        const splashed =
          stunned &&
          s.combat.events.some(
            (e) => e.kind === 'vomit' && e.actorId !== p.id && fresh(e, old),
          );
        const knocked = c.state === 'downed' && a.state !== 'downed';
        const pushed =
          Math.hypot(
            b.velocity.x - a.body.velocity.x,
            b.velocity.z - a.body.velocity.z,
          ) > 2 &&
          s.combat.events.some(
            (e) =>
              e.kind === 'dash' &&
              e.actorId !== p.id &&
              !old?.combat.events.some((v) => v.id === e.id) &&
              Math.hypot(
                e.position.x - b.position.x,
                e.position.z - b.position.z,
              ) <
                s.combat.config.dashRadius + 0.3,
          );
        if (
          !trapped &&
          (stunned || knocked || pushed) &&
          now - (lastImpact.get(p.id) ?? -Infinity) > 240
        ) {
          if (splashed) play('vomit_hit', 0.74 * strength);
          else if (knocked) play('knockdown', 0.74 * strength);
          else if (pushed)
            play('body_hit', 0.74 * strength, 0.94 + Math.random() * 0.12);
          if (stunned) play('stun', 0.5 * strength, 1, 'fx', false, 0.08);
          lastImpact.set(p.id, now);
        }
        if (
          !trapped &&
          !knocked &&
          c.grounded &&
          !a.grounded &&
          a.body.velocity.y < -0.8
        )
          play(
            'body_land',
            strength * Math.min(0.8, -a.body.velocity.y * 0.08),
            0.94,
          );
        if (c.state !== a.state) {
          if (c.state === 'hanging') play('ledge_grab', 0.62 * strength);
          if (
            c.state === 'recovering' ||
            (a.state === 'hanging' && b.velocity.y > 0)
          )
            play('wobble', 0.4 * strength);
        }
        if (c.grip?.ready && !a.grip?.ready && local) play('hang_ready', 0.6);
        if (
          s.arena &&
          c.jumps === a.jumps &&
          b.velocity.y - a.body.velocity.y > 2.5
        ) {
          const near = (x: number, z: number, radius: number) =>
            Math.hypot(b.position.x - x, b.position.z - z) < radius + 0.6;
          // El resorte y las placas solo existen en Combate libre.
          if (s.options.arena === 'loot') {
            if (layout?.trampolines?.some((t) => near(t.x, t.z, t.radius)))
              play('trampoline', 0.7 * strength);
          } else if (near(spring.x, spring.z, spring.radius))
            play('trampoline', 0.7 * strength);
          else if (launchers.some((v) => near(v.x, v.z, launcher.radius)))
            play('launcher', 0.7 * strength);
        }
        const speed = Math.hypot(b.velocity.x, b.velocity.z);
        if (local && !trapped && c.grounded && speed > 1 && now >= step) {
          step = now + Math.max(210, 1100 / speed);
          play('step', 0.3, 0.96 + Math.random() * 0.08);
        }
        if (
          !local &&
          actor?.vomitCharging &&
          !old?.combat.actors[p.id]?.vomitCharging
        )
          play('vomit_charge', 0.36 * strength, 1, 'fx', false, 0, 0.45);
      }
    }
    if (jet) {
      stream ??= play('pee_loop', jet * 0.24, 1, 'fx', true);
      if (stream)
        stream.gain.gain.setTargetAtTime(
          jet * 0.24,
          stream.gain.context.currentTime,
          0.04,
        );
    } else if (stream) {
      stream.stop();
      stream = undefined;
      play('pee_end', 0.4);
    }
    if (wet) {
      soak ??= play('pee_hit_loop', wet * 0.45, 1, 'fx', true);
      soak?.gain.gain.setTargetAtTime(
        wet * 0.45,
        soak.gain.context.currentTime,
        0.04,
      );
    } else if (soak) {
      soak.stop();
      soak = undefined;
    }
    if (s.arena && old?.arena) {
      const d = Math.hypot(pos.x - bar.x, pos.z - bar.z);
      // Cada media vuelta un brazo de la barra apunta hacia el jugador.
      const side = (angle: number) =>
        Math.sin(angle - Math.atan2(bar.z - pos.z, pos.x - bar.x)) >= 0;
      if (
        d < 7 &&
        now >= blade &&
        side(s.arena.barAngle) !== side(old.arena.barAngle)
      ) {
        play('bar_sweep', 0.5 * (1 - d / 7));
        blade = now + 400;
      }
    }
    if (layout && now >= blade) {
      const rotor = layout.rotor;
      const d = Math.hypot(pos.x - rotor.x, pos.z - rotor.z);
      if (d < 7) {
        play('rotor_blade', 0.5 * (1 - d / 7));
        blade = now + (2000 * Math.PI) / (rotor.speed * rotor.blades);
      }
    }
    if (!old) return;
    if (layout && s.arena && old.arena) {
      const angle = s.arena.barAngle,
        before = old.arena.barAngle;
      const near = (x: number, z: number) =>
        Math.max(0, 1 - Math.hypot(pos.x - x, pos.z - z) / 14);
      for (const cannon of layout.cannons ?? [])
        if (
          cannonClock(cannon, angle, layout.rotor.speed) <
          cannonClock(cannon, before, layout.rotor.speed)
        )
          play('cannon', 0.7 * near(cannon.x, cannon.z));
      for (const lift of layout.lifts ?? []) {
        const rest = (at: number) =>
          [lift.low, lift.high].includes(liftTop(lift, at));
        if (rest(before) && !rest(angle))
          play('lift', 0.45 * near(lift.x, lift.z));
      }
    }
    const delivery = deliveryInfo(s),
      open = old.loot?.delivery;
    if (delivery && open) {
      const seconds = Math.ceil(delivery.remaining);
      if (delivery.active !== open.active)
        // Después de una entrega espera a que suene la cadena del baño.
        play(
          ENDS[delivery.active]!.letter === 'A' ? 'zone_a' : 'zone_b',
          0.7,
          1,
          'ui',
          false,
          open.remaining > 0.5 ? 0.45 : 0,
        );
      else if (delivery.warning && seconds !== Math.ceil(open.remaining))
        play('zone_warn', 0.5, 1 + (5 - seconds) * 0.06, 'ui');
    }
    for (const e of s.combat.events) {
      if (old.combat.events.some((v) => v.id === e.id)) continue;
      const k =
        e.actorId === self.id || e.targetId === self.id
          ? 1
          : 0.34 *
            Math.max(
              0,
              1 - Math.hypot(pos.x - e.position.x, pos.z - e.position.z) / 10,
            );
      if (!k) continue;
      if (e.kind === 'dash') {
        play('fart', 0.7 * k);
      } else if (e.kind === 'trap-trigger') play('trap_step', 0.76 * k);
      else if (e.kind === 'vomit') play('vomit_release', 0.7 * k);
      else if (e.kind === 'head-poop') play('head_poop', 0.76 * k);
      else if (e.kind === 'grab') play('ledge_grab', 0.7 * k);
      else if (e.kind === 'grab-miss') play('bar_sweep', 0.5 * k, 1.35);
      else if (e.kind === 'grab-escape') play('ledge_grab', 0.6 * k, 1.3);
      else if (e.kind === 'kick') play('body_hit', 0.9 * k, 0.85);
    }
    for (const trap of s.combat.traps)
      if (
        trap.ownerId === self.id &&
        !old.combat.traps.some((t) => t.id === trap.id)
      )
        play('trap_place', 0.55);
    for (const e of s.loot?.events ?? []) {
      if (old.loot?.events.some((v) => v.id === e.id)) continue;
      const k = e.actorId === self.id ? 1 : 0.28;
      if (e.kind === 'delivered') {
        play('toilet_flush', 0.65 * k);
        play(
          e.actorId === self.id ? 'deliver_win' : 'loot_rival',
          e.actorId === self.id ? 0.65 : 0.35,
          1,
          'ui',
          false,
          0.18,
        );
      } else if (e.kind === 'picked-up') play('loot_pickup', 0.6 * k);
      else if (e.kind === 'dropped') play('loot_drop', 0.55 * k);
      else if (e.kind === 'respawned') play('loot_spawn', 0.2);
    }
  }
  return { update, dispose };
}
