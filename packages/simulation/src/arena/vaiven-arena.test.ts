import { expect, it } from 'vitest';
import {
  cannonBall,
  decodePeerMessage,
  encodePeerMessage,
  liftTop,
  lootLayout,
  VAIVEN_LAYOUT,
} from '@sh/shared';
import type { PlayerInput, TrainingSnapshot } from '@sh/shared';
import { arenaRoute, arenaSteer } from './arena-navigation';
import { factoryNavigation } from './factory-navigation';
import { LocalGameSession } from '../gameplay/local-game-session';
import { lootGoal } from '../bots/loot-goal';

const H = 1.4;
const standing = (p: { x: number; y: number; z: number }) => ({
  ...p,
  y: p.y + 0.7,
});
const alone = (spawn?: { x: number; y: number; z: number }) =>
  LocalGameSession.create({ arena: 'loot', lootMap: 'vaiven', bots: 0 }).then(
    (game) => {
      if (spawn) move(game, spawn);
      return game;
    },
  );
/** Puts the player somewhere without walking there. */
function move(
  game: LocalGameSession,
  to: { x: number; y: number; z: number },
): void {
  const { participants } = game as unknown as {
    participants: { character: { reset(p: typeof to): void } }[];
  };
  participants[0]!.character.reset(to);
}
const self = (s: TrainingSnapshot) => s.participants[0]!;
const input = (seq: number, more: Partial<PlayerInput> = {}): PlayerInput => ({
  seq,
  moveX: 0,
  moveZ: 0,
  jumpPressed: false,
  ...more,
});

it('stands every spawn, loot marker and station on open ground', () => {
  expect(lootLayout('vaiven')).toBe(VAIVEN_LAYOUT);
  for (const p of VAIVEN_LAYOUT.spawns) {
    const y = VAIVEN_LAYOUT.height(p.x, p.z);
    expect(y, JSON.stringify(p)).not.toBeNull();
    expect(VAIVEN_LAYOUT.navigable(p.x, p.z, y!)).toBe(true);
  }
  for (const p of [
    ...VAIVEN_LAYOUT.lootMarkers,
    ...VAIVEN_LAYOUT.stations.map((s) => s.position),
  ])
    expect(VAIVEN_LAYOUT.walkable(p.x, p.z, p.y, 0.5)).toBe(true);
});

it('leaves somewhere to come back to, away from the delivery points', () => {
  const open = VAIVEN_LAYOUT.spawns.filter((p) =>
    VAIVEN_LAYOUT.walkable(p.x, p.z, VAIVEN_LAYOUT.height(p.x, p.z)!, 1.75),
  );
  expect(open.length).toBeGreaterThanOrEqual(8);
  for (const p of VAIVEN_LAYOUT.spawns)
    for (const s of VAIVEN_LAYOUT.stations)
      expect(
        Math.hypot(p.x - s.position.x, p.z - s.position.z),
      ).toBeGreaterThan(5 * H);
});

it('joins every spawn with the loot and both ends by ramps', () => {
  const navigation = factoryNavigation(VAIVEN_LAYOUT);
  for (const from of VAIVEN_LAYOUT.spawns)
    for (const end of [
      VAIVEN_LAYOUT.lootMarkers[0]!,
      ...VAIVEN_LAYOUT.stations.map((s) => s.position),
    ]) {
      const last = arenaRoute(
        { ...from, y: VAIVEN_LAYOUT.height(from.x, from.z)! + 0.7 },
        standing(end),
        navigation,
      ).at(-1);
      expect(last, JSON.stringify(from)).toBeDefined();
      expect(Math.hypot(last!.x - end.x, last!.z - end.z)).toBeLessThan(2.1);
      expect(Math.abs(last!.y - end.y)).toBeLessThan(0.3);
    }
});

it('opens the other end after a delivery, and only that one counts', async () => {
  const game = await alone();
  try {
    const navigation = factoryNavigation(VAIVEN_LAYOUT);
    const delivered: string[] = [];
    let seq = 0;
    const walk = (to: { x: number; y: number; z: number }) => {
      const own = self(game.snapshot()).character.body.position;
      const next = arenaSteer(own, standing(to), navigation) ?? to;
      const dx = next.x - own.x,
        dz = next.z - own.z,
        d = Math.hypot(dx, dz) || 1;
      game.step(
        input(seq++, {
          moveX: dx / d,
          moveZ: dz / d,
          interactPressed: true,
        }),
      );
    };
    for (let tick = 0; tick < 5400 && delivered.length < 3; tick++) {
      const s = game.snapshot();
      const before = s.loot!.delivery!.active;
      const item = s.loot!.items[0]!;
      const goal = item.carrierId
        ? VAIVEN_LAYOUT.stations.find((t) => t.id === before)!.position
        : VAIVEN_LAYOUT.lootMarkers[0]!;
      walk(goal);
      const after = game.snapshot();
      if (self(after).deliveries! > delivered.length) {
        delivered.push(before);
        expect(after.loot!.delivery!.active).not.toBe(before);
        expect(after.loot!.delivery!.remaining).toBeGreaterThan(24);
      }
    }
    expect(delivered).toHaveLength(3);
  } finally {
    game.dispose();
  }
}, 20000);

it('ignores the closed end, then takes the loot there once it opens', async () => {
  const game = await alone({ x: 0, y: 2 * H + 0.8, z: 0.5 });
  try {
    let seq = 0;
    for (; seq < 60; seq++) game.step(input(seq, { interactPressed: true }));
    expect(game.snapshot().loot!.items[0]!.carrierId).toBe('player-0');
    expect(game.snapshot().loot!.delivery!.active).toBe('west');
    move(game, standing(VAIVEN_LAYOUT.stations[1]!.position));
    for (let n = 0; n < 60 * 20; n++) game.step(input(seq++));
    expect(self(game.snapshot()).deliveries).toBe(0);
    for (let n = 0; n < 60 * 5; n++) game.step(input(seq++));
    expect(self(game.snapshot()).deliveries).toBe(1);
    expect(game.snapshot().loot!.delivery!.active).toBe('west');
  } finally {
    game.dispose();
  }
});

it('starts each round at the other end and sends bots to the open one', async () => {
  const game = await alone();
  try {
    expect(game.snapshot().loot!.delivery!.active).toBe('west');
    game.reset();
    const s = game.snapshot();
    expect(s.loot!.delivery).toEqual({ active: 'east', remaining: 25 });
    const loot = {
      ...s.loot!,
      items: [
        {
          ...s.loot!.items[0]!,
          state: 'carried' as const,
          carrierId: 'player-0',
        },
      ],
    };
    const own = self(s).character;
    expect(own.body.position.x).toBeLessThan(0);
    const goal = lootGoal('player-0', own, [], loot, VAIVEN_LAYOUT.stations)!;
    expect(goal.position.x).toBeGreaterThan(0);
  } finally {
    game.dispose();
  }
});

it('carries a rider up the lift and down again without a grab or a fall', async () => {
  const lift = VAIVEN_LAYOUT.lifts![0]!;
  // Close to the upper bridge, where the lip is within arm's reach.
  const game = await alone({ x: lift.x + lift.halfX - 0.4, y: 0.75, z: 0 });
  try {
    let top = -Infinity,
      bottom = Infinity;
    for (let tick = 0; tick < 700; tick++) {
      game.step(input(tick));
      const s = game.snapshot();
      const c = self(s).character;
      expect(c.state).not.toBe('hanging');
      expect(c.jointError).toBeLessThan(0.3);
      const gap = c.body.position.y - 0.7 - liftTop(lift, s.arena!.barAngle);
      if (tick > 30) expect(Math.abs(gap)).toBeLessThan(0.25);
      top = Math.max(top, c.body.position.y);
      if (tick > 300) bottom = Math.min(bottom, c.body.position.y);
    }
    expect(top).toBeGreaterThan(2 * H + 0.6);
    expect(bottom).toBeLessThan(0.9);
    expect(self(game.snapshot()).falls).toBe(0);
  } finally {
    game.dispose();
  }
});

it('throws a runner from the trampoline over the gap to the base', async () => {
  const pad = VAIVEN_LAYOUT.trampolines![0]!;
  const base = { x: -11.8 * H, z: -3 * H };
  const dx = base.x - pad.x,
    dz = base.z - pad.z,
    d = Math.hypot(dx, dz);
  const game = await alone({
    x: pad.x - (dx / d) * 2,
    y: H + 0.75,
    z: pad.z - (dz / d) * 2,
  });
  try {
    let peak = 0,
      landed = false;
    for (let tick = 0; tick < 240 && !landed; tick++) {
      game.step(input(tick, { moveX: dx / d, moveZ: dz / d }));
      const c = self(game.snapshot()).character;
      peak = Math.max(peak, c.body.position.y);
      landed = peak > 3 && c.grounded;
      if (landed) expect(c.body.position.y).toBeLessThan(1.2);
    }
    expect(peak).toBeGreaterThan(H + 3);
    expect(landed).toBe(true);
  } finally {
    game.dispose();
  }
});

it('pushes whoever stands in the cannon lane towards the middle', async () => {
  const cannon = VAIVEN_LAYOUT.cannons![0]!;
  const speed = VAIVEN_LAYOUT.rotor.speed;
  expect(cannonBall(cannon, cannon.phase + 0.2, speed)!.z).toBeGreaterThan(
    cannon.z,
  );
  expect(cannonBall(cannon, cannon.phase - 0.2, speed)).toBeNull();
  const start = { x: 0, y: H + 0.75, z: -8 * H };
  const game = await alone(start);
  try {
    let fastest = 0;
    for (let tick = 0; tick < 360; tick++) {
      game.step(input(tick));
      fastest = Math.max(
        fastest,
        self(game.snapshot()).character.body.velocity.z,
      );
    }
    expect(fastest).toBeGreaterThan(5);
    expect(self(game.snapshot()).falls).toBe(0);
  } finally {
    game.dispose();
  }
});

it('carries the open end to guests and refuses a made-up one', async () => {
  const game = await alone();
  try {
    const send = (snapshot: TrainingSnapshot) =>
      decodePeerMessage(
        encodePeerMessage({
          type: 'start',
          frame: {
            seq: 1,
            epoch: 1,
            paused: false,
            revision: 1,
            full: true,
            snapshot,
          },
        }),
      );
    const s = game.snapshot();
    const got = send(s);
    expect(got?.type === 'start' && got.frame.snapshot.loot!.delivery).toEqual(
      s.loot!.delivery,
    );
    const broken = structuredClone(s);
    broken.loot!.delivery!.active = 'north';
    expect(send(broken)).toBeNull();
    delete broken.loot!.delivery;
    expect(send(broken)).toBeNull();
  } finally {
    game.dispose();
  }
});
