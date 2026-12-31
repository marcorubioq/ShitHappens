import {
  FACTORY_ROTOR as rotor,
  type TrainingSnapshot,
  type NetworkStatus,
} from '@sh/shared';
import { createMixer } from './mixer';
export function gameSound(network: () => NetworkStatus) {
  const { play, dispose } = createMixer();
  let prev: TrainingSnapshot | undefined;
  let room = network(),
    nextRoom = 0,
    step = 0,
    blade = 0;
  type Voice = ReturnType<typeof play>;
  let ambient: Voice, stream: Voice, charge: Voice;
  let music: Voice;
  let track: 'music-menu' | 'music-arena' | undefined;
  const lastImpact = new Map<string, number>();
  function update(
    s: TrainingSnapshot,
    menu: boolean,
    paused: boolean,
    now: number,
  ) {
    const nextTrack =
      menu || (s.match && s.match.phase !== 'playing')
        ? 'music-menu'
        : paused
          ? undefined
          : 'music-arena';
    if (track !== nextTrack) {
      music?.stop();
      music = undefined;
      track = nextTrack;
    }
    if (track && !music)
      music = play(
        track,
        track === 'music-menu' ? 0.65 : 0.48,
        1,
        'music',
        true,
      );
    if (now >= nextRoom) {
      nextRoom = now + 250;
      const r = network(),
        before = room.players ?? [],
        after = r.players ?? [];
      if (r.phase === 'closed' && room.phase !== 'closed')
        play('hit', 0.55, 0.72, 'ui');
      else if (after.length !== before.length || r.connected !== room.connected)
        play('ok', 0.5, after.length > before.length ? 1.22 : 0.78, 'ui');
      else if (after.some((p, i) => p.ready && !before[i]?.ready))
        play('tick', 0.5, 1.4, 'ui');
      room = r;
    }
    if (menu || paused || (s.match && s.match.phase !== 'playing')) {
      charge?.stop();
      charge = undefined;
      lastImpact.clear();
      ambient?.stop();
      ambient = undefined;
      stream?.stop();
      stream = undefined;
      if (
        !menu &&
        prev?.match?.phase === 'playing' &&
        s.match &&
        s.match.phase !== 'playing'
      ) {
        const win =
          s.match.standings[0]?.id ===
          (s.match.viewerId ?? s.participants[0]?.id);
        play('ok', 0.65, win ? 1 : 0.8, 'ui');
        play('tick', 0.65, win ? 1.5 : 0.6, 'ui', false, 0.42);
      }
      prev = undefined;
      return;
    }
    ambient ??= play('harbor', 0.7, 1, 'ambient', true);
    if (prev === s) return;
    const old = prev && prev.tick <= s.tick ? prev : undefined;
    prev = s;
    const self =
      s.participants.find((p) => p.id === s.match?.viewerId) ??
      s.participants[0];
    if (!self) return;
    const pos = self.character.body.position;
    const count = Math.ceil(s.start?.remainingSeconds ?? 0);
    if (count !== Math.ceil(old?.start?.remainingSeconds ?? 0))
      play(count ? 'tick' : 'ok', 0.65, count ? 1 : 1.35, 'ui');
    const time = Math.ceil(s.match?.remainingSeconds ?? 0);
    if (
      time > 0 &&
      time <= 5 &&
      old &&
      time !== Math.ceil(old.match?.remainingSeconds ?? 0)
    )
      play('tick', 0.48, 1.3, 'ui');
    let jet = 0;
    const mine = s.combat.actors[self.id];
    if (
      mine?.vomitCharging &&
      mine.windup?.ability === 'vomit' &&
      !mine.stunRemaining &&
      !self.respawning &&
      self.character.state !== 'downed'
    ) {
      const fraction = mine.vomitCharge ?? 0;
      charge ??= play('charge', 0.38, 0.8, 'fx', true);
      if (charge) {
        const t = charge.source.context.currentTime;
        charge.source.playbackRate.setTargetAtTime(
          0.8 + fraction * 0.86,
          t,
          0.045,
        );
        charge.gain.gain.setTargetAtTime(0.38 + 0.23 * fraction, t, 0.04);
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
      if (!strength) continue;
      const actor = s.combat.actors[p.id];
      if (actor?.channeling) jet = Math.max(jet, strength);
      const prior = old?.participants.find((q) => q.id === p.id);
      if (!prior) continue;
      const a = prior.character;
      if (p.respawning !== prior.respawning)
        play(
          p.respawning ? 'fall' : 'jump',
          0.55 * strength,
          p.respawning ? 1 : 1.55,
        );
      else if (!p.respawning) {
        if (c.jumps > a.jumps)
          play('spring', 0.51 * strength, 1.1 + Math.random() * 0.08);
        const trapped = s.combat.events.some(
          (e) => e.kind === 'trap-trigger' && e.actorId === p.id,
        );
        const stunned =
          (actor?.stunRemaining ?? 0) > 0 &&
          !old?.combat.actors[p.id]?.stunRemaining;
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
          play('punch', 0.74 * strength, 0.94 + Math.random() * 0.12);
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
            'land',
            strength * Math.min(0.6, -a.body.velocity.y * 0.065),
            0.94,
          );
        if (c.state !== a.state) {
          if (c.state === 'hanging') play('grab', 0.62 * strength);
          if (
            c.state === 'recovering' ||
            (a.state === 'hanging' && b.velocity.y > 0)
          )
            play('jump', 0.24 * strength, 1.4);
        }
        const speed = Math.hypot(b.velocity.x, b.velocity.z);
        if (local && !trapped && c.grounded && speed > 1 && now >= step) {
          step = now + Math.max(210, 1100 / speed);
          play('hit', 0.12, 1.85 + Math.random() * 0.22);
        }
        if (
          !local &&
          actor?.vomitCharging &&
          !old?.combat.actors[p.id]?.vomitCharging
        )
          play('charge', 0.48 * strength, 1, 'fx', false, 0, 0.45);
      }
    }
    if (jet) {
      stream ??= play('water', jet * 0.52, 1, 'fx', true);
      if (stream)
        stream.gain.gain.setTargetAtTime(
          jet * 0.52,
          stream.gain.context.currentTime,
          0.04,
        );
    } else if (stream) {
      stream.stop();
      stream = undefined;
      play('water', 0.13, 2, 'fx', false, 0, 0.09);
    }
    if (s.options.arena === 'loot' && now >= blade) {
      const d = Math.hypot(pos.x - rotor.x, pos.z - rotor.z);
      if (d < 7) {
        play('sweep', 0.4 * (1 - d / 7), 0.87);
        blade = now + (2000 * Math.PI) / (rotor.speed * rotor.blades);
      }
    }
    if (!old) return;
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
        play('boost', 0.73 * k);
        play('sweep', 0.22 * k, 1.45, 'fx', false, 0.08);
      } else if (e.kind === 'trap-trigger') play('splat', 0.76 * k);
      else if (e.kind === 'vomit')
        play('water', 0.28 * k, 1.8, 'fx', false, 0, 0.58);
    }
    for (const trap of s.combat.traps)
      if (
        trap.ownerId === self.id &&
        !old.combat.traps.some((t) => t.id === trap.id)
      )
        play('hit', 0.45, 0.82);
    for (const e of s.loot?.events ?? []) {
      if (old.loot?.events.some((v) => v.id === e.id)) continue;
      const k = e.actorId === self.id ? 1 : 0.28;
      if (e.kind === 'delivered') {
        play('flush', 0.65 * k);
        play('ok', 0.65 * k, 1.45, 'ui', false, 0.18);
      } else if (e.kind === 'picked-up') play('tick', 0.55 * k, 1.3);
      else if (e.kind === 'dropped') play('hit', 0.42 * k, 0.88);
      else if (e.kind === 'respawned') play('tick', 0.12, 1.65);
    }
  }
  return { update, dispose };
}
