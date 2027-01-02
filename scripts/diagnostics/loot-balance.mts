/**
 * Bot-only rounds of El Botín, faster than real time: deliveries, falls and
 * where they happen, to compare maps before people try them.
 *
 *   npx tsx scripts/diagnostics/loot-balance.mts [map] [bots] [rounds]
 */
import { LocalGameSession } from '@sh/simulation';
import { DEFAULT_BOTS, isLootMap, lootLayout } from '@sh/shared';

const [map = 'vaiven', bots = '7', rounds = '3'] = process.argv.slice(2);
if (!isLootMap(map)) throw new Error(`Unknown map: ${map}`);
const layout = lootLayout(map);
for (let round = 0; round < Number(rounds); round++) {
  const game = await LocalGameSession.create({
    arena: 'loot',
    lootMap: map,
    bots: Number(bots),
    botConfig: { ...DEFAULT_BOTS, seed: 1337 + round },
  });
  const deliveries: string[] = [],
    kinds: Record<string, number> = {},
    lost: Record<string, number> = {},
    last = new Map<string, string>();
  let event = -1,
    switches = 0,
    active = '',
    carried = 0,
    still = 0,
    stepMs = 0;
  for (let tick = 0; tick < 120 * 60; tick++) {
    const began = performance.now();
    game.step();
    stepMs += performance.now() - began;
    const s = game.snapshot();
    const now = s.loot!.delivery?.active ?? '';
    for (const e of s.loot!.events) {
      if (e.id <= event) continue;
      event = e.id;
      kinds[e.kind] = (kinds[e.kind] ?? 0) + 1;
      if (e.kind === 'delivered')
        deliveries.push(`${(tick / 60).toFixed(0)}s ${active}`);
    }
    if (active && now !== active) switches++;
    active = now;
    if (s.loot!.items[0]!.state === 'carried') carried++;
    for (const p of s.participants) {
      const at = p.character.body.position;
      if (!Number.isFinite(at.y)) throw new Error('Broken body');
      if (p.respawning) {
        const where = last.get(p.id);
        if (where) lost[where] = (lost[where] ?? 0) + 1;
        last.delete(p.id);
      } else if (p.character.grounded) {
        const under = layout.surfaces.find(
          (f) =>
            layout.height(at.x, at.z) !== null &&
            Math.hypot(
              f.polygon.reduce((n, v) => n + v[0], 0) / f.polygon.length - at.x,
              f.polygon.reduce((n, v) => n + v[1], 0) / f.polygon.length - at.z,
            ) < 4,
        );
        last.set(
          p.id,
          under?.id.replace(/-(west|east|north|south).*/, '') ?? 'otro',
        );
      }
      const v = p.character.body.velocity;
      if (!p.respawning && p.isBot && Math.hypot(v.x, v.z) < 0.3) still++;
    }
  }
  const s = game.snapshot();
  console.log(
    JSON.stringify({
      map,
      bots,
      deliveries,
      kinds,
      switches,
      falls: s.participants.slice(1).reduce((n, p) => n + p.falls, 0),
      kos: s.participants.reduce((n, p) => n + (p.kos ?? 0), 0),
      lost,
      carriedShare: +(carried / 7200).toFixed(2),
      stillShare: +(still / 7200 / Number(bots)).toFixed(2),
      stepMs: +(stepMs / 7200).toFixed(2),
    }),
  );
  game.dispose();
}
