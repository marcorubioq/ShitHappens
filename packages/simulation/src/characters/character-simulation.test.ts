import { describe, expect, it } from 'vitest';
import { CharacterSimulation } from './character-simulation';
import type { CharacterConfig, PlayerInput, RagdollMode } from '@sh/shared';
import { DEFAULT_CHARACTER, parsePreset } from '@sh/shared';
import { rotate } from './math';

function input(
  seq: number,
  moveX = 0,
  moveZ = 0,
  jumpPressed = false,
): PlayerInput {
  return { seq, moveX, moveZ, jumpPressed };
}
function settle(sim: CharacterSimulation, ticks = 180) {
  for (let i = 0; i < ticks; i++) sim.step();
}

describe('dynamic character', () => {
  it('turns the whole articulated body smoothly across the angle wrap', async () => {
    const sim = await CharacterSimulation.create({ speed: 1, acceleration: 4 });
    const yaw = () => {
      const forward = rotate(sim.snapshot().body.rotation, {
        x: 0,
        y: 0,
        z: 1,
      });
      return Math.atan2(forward.x, forward.z);
    };
    const difference = (a: number, b: number) =>
      Math.atan2(Math.sin(a - b), Math.cos(a - b));
    try {
      settle(sim);
      const target = (170 * Math.PI) / 180;
      sim.step(input(0, Math.sin(target), Math.cos(target)));
      expect(Math.abs(yaw())).toBeLessThan(0.1);
      for (let seq = 1; seq < 120; seq++)
        sim.step(input(seq, Math.sin(target), Math.cos(target)));
      expect(Math.abs(difference(yaw(), target))).toBeLessThan(0.15);
      let previous = yaw();
      let travelled = 0;
      for (let seq = 120; seq < 210; seq++) {
        sim.step(input(seq, Math.sin(-target), Math.cos(-target)));
        const current = yaw();
        travelled += Math.abs(difference(current, previous));
        previous = current;
        // Locomotion may lean the dynamic torso; turning must not topple it.
        expect(sim.snapshot().tilt).toBeLessThan(0.7);
        expect(sim.snapshot().state).not.toBe('downed');
      }
      expect(Math.abs(difference(yaw(), -target))).toBeLessThan(0.15);
      expect(travelled).toBeLessThan(0.7);
      for (const limb of sim.snapshot().limbs) {
        const forward = rotate(limb.rotation, { x: 0, y: 0, z: 1 });
        expect(
          Math.abs(difference(Math.atan2(forward.x, forward.z), yaw())),
        ).toBeLessThan(0.15);
      }
      console.log(
        JSON.stringify({ turnWrapTravelDegrees: (travelled * 180) / Math.PI }),
      );
    } finally {
      sim.dispose();
    }
  });
  it('makes the jump lower and faster without changing gravity for impact flights', async () => {
    const results: { flightSeconds: number; riseM: number }[] = [];
    for (const config of [{ jumpHeight: 1.5, jumpGravityScale: 1 }, {}]) {
      const sim = await CharacterSimulation.create(config);
      try {
        settle(sim);
        const base = sim.snapshot().body.position.y;
        sim.step(input(0, 0, 0, true));
        let ticks = 1;
        let peak = base;
        while (ticks < 120) {
          peak = Math.max(peak, sim.snapshot().body.position.y);
          if (sim.snapshot().grounded) break;
          sim.step();
          ticks++;
        }
        results.push({ flightSeconds: ticks / 60, riseM: peak - base });
        expect(sim.snapshot().jumps).toBe(1);
        expect(sim.snapshot().grounded).toBe(true);
      } finally {
        sim.dispose();
      }
    }
    expect(results[1]!.flightSeconds).toBeLessThan(
      results[0]!.flightSeconds * 0.8,
    );
    expect(results[1]!.riseM).toBeGreaterThan(0.9);
    expect(results[1]!.riseM).toBeLessThan(1.2);
    console.log(
      JSON.stringify({ oldJump: results[0], adjustedJump: results[1] }),
    );
    const faster = await CharacterSimulation.create();
    const baseline = await CharacterSimulation.create({ jumpGravityScale: 1 });
    try {
      settle(faster);
      settle(baseline);
      for (const sim of [faster, baseline])
        sim.applyImpact({ x: 0, y: 180, z: 0 }, { x: 0, y: 0, z: 0 }, false);
      for (let tick = 0; tick < 15; tick++) {
        faster.step();
        baseline.step();
      }
      expect(faster.snapshot().body.position.y).toBeCloseTo(
        baseline.snapshot().body.position.y,
        5,
      );
    } finally {
      faster.dispose();
      baseline.dispose();
    }
  });
  it('lands sooner and has less airborne steering than the previous floaty tuning', async () => {
    const measurements: { flight: number; rise: number; steering: number }[] =
      [];
    for (const config of [
      { gravity: -9.81, airControl: 0.2, acceleration: 30 },
      {},
    ]) {
      const sim = await CharacterSimulation.create(config);
      try {
        settle(sim);
        const base = sim.snapshot().body.position.y;
        sim.step(input(0, 0, 0, true));
        let peak = base;
        let steering = 0;
        let ticks = 1;
        while (!sim.snapshot().grounded && ticks < 120) {
          sim.step(input(ticks, ticks <= 10 ? 1 : 0));
          peak = Math.max(peak, sim.snapshot().body.position.y);
          if (ticks === 10) steering = sim.snapshot().body.velocity.x;
          ticks++;
        }
        expect(sim.snapshot().grounded).toBe(true);
        measurements.push({ flight: ticks / 60, rise: peak - base, steering });
      } finally {
        sim.dispose();
      }
    }
    expect(measurements[1]!.flight).toBeLessThan(
      measurements[0]!.flight * 0.85,
    );
    expect(measurements[1]!.steering).toBeLessThan(
      measurements[0]!.steering * 0.6,
    );
    expect(measurements[1]!.rise).toBeGreaterThan(1);
    expect(measurements[1]!.rise).toBeLessThan(1.15);
    console.log(
      JSON.stringify({
        previousWeight: measurements[0],
        groundedWeight: measurements[1],
      }),
    );
  });
  it('measures default acceleration, braking and jump response', async () => {
    const sim = await CharacterSimulation.create();
    try {
      settle(sim);
      let ticksTo90 = -1;
      for (let seq = 0; seq < 90; seq++) {
        sim.step(input(seq, 1));
        if (ticksTo90 === -1 && sim.snapshot().body.velocity.x >= 4.5)
          ticksTo90 = seq + 1;
      }
      const releaseX = sim.snapshot().body.position.x;
      let stopTicks = 0;
      for (; stopTicks < 300; stopTicks++) {
        sim.step(input(90 + stopTicks));
        if (Math.abs(sim.snapshot().body.velocity.x) < 0.1) break;
      }
      const stopDistance = sim.snapshot().body.position.x - releaseX;
      sim.reset();
      settle(sim);
      const base = sim.snapshot().body.position.y;
      sim.step(input(500, 0, 0, true));
      let peak = base;
      for (let tick = 0; tick < 120; tick++) {
        sim.step();
        peak = Math.max(peak, sim.snapshot().body.position.y);
      }
      console.log(
        JSON.stringify({
          response90Seconds: ticksTo90 / 60,
          brakingSeconds: (stopTicks + 1) / 60,
          brakingDistanceM: stopDistance,
          jumpRiseM: peak - base,
        }),
      );
      expect(ticksTo90).toBeGreaterThan(1);
      expect(ticksTo90).toBeLessThan(90);
      expect(stopTicks).toBeLessThan(120);
      expect(stopDistance).toBeGreaterThan(0);
      expect(stopDistance).toBeLessThan(2);
      expect(peak - base).toBeGreaterThan(1);
      expect(peak - base).toBeLessThan(2);
    } finally {
      sim.dispose();
    }
  });
  it('settles upright on real contacts, jumps once and lands', async () => {
    const sim = await CharacterSimulation.create();
    try {
      settle(sim);
      const initial = sim.snapshot();
      expect(initial.state).toBe('grounded');
      expect(initial.grounded).toBe(true);
      expect(initial.tilt).toBeLessThan(0.1);
      expect(initial.body.position.y).toBeCloseTo(0.7, 1);
      let peak = 0;
      for (let seq = 0; seq < 35; seq++) {
        sim.step(input(seq, 0, 0, seq === 0));
        peak = Math.max(peak, sim.snapshot().body.position.y);
      }
      expect(sim.snapshot().jumps).toBe(1);
      expect(peak).toBeGreaterThan(1.6);
      settle(sim);
      expect(sim.snapshot().grounded).toBe(true);
      sim.step(input(35, 0, 0, true));
      expect(sim.snapshot().jumps).toBe(2);
      const detached = sim.snapshot();
      detached.body.position.x = 999;
      detached.limbs[0]!.position.y = 999;
      expect(sim.snapshot().body.position.x).toBeLessThan(10);
      expect(sim.snapshot().limbs[0]!.position.y).toBeLessThan(10);
      sim.reset();
      expect(sim.snapshot().body.position.y).toBe(2);
      expect(sim.snapshot().jumps).toBe(0);
      expect(sim.snapshot().joints).toBe(4);
    } finally {
      sim.dispose();
    }
    sim.dispose();
    expect(() => sim.step()).toThrow('disposed');
  });
  it('accepts a jump shortly after leaving a ledge but not a late or second airborne jump', async () => {
    for (const delay of [2, 10]) {
      const sim = await CharacterSimulation.create({ groundHalfExtent: 5 });
      try {
        settle(sim);
        let seq = 0;
        while (sim.snapshot().grounded && seq < 240) sim.step(input(seq++, 1));
        expect(sim.snapshot().grounded).toBe(false);
        expect(sim.snapshot().jumps).toBe(0);
        for (let i = 0; i < delay; i++) sim.step(input(seq++, 1));
        sim.step(input(seq++, 1, 0, true));
        expect(sim.snapshot().jumps).toBe(delay === 2 ? 1 : 0);
        if (delay === 2) {
          expect(sim.snapshot().body.velocity.y).toBeGreaterThan(4);
          sim.step(input(seq++, 1, 0, true));
          expect(sim.snapshot().jumps).toBe(1);
        }
      } finally {
        sim.dispose();
      }
    }
  });
  it('buffers a fresh press before landing once, expires old presses and clears on impact or reset', async () => {
    for (const mode of ['buffer', 'expired', 'impact', 'reset']) {
      const sim = await CharacterSimulation.create();
      try {
        settle(sim);
        sim.step(input(0, 0, 0, true));
        let seq = 1;
        while (seq < 100) {
          const s = sim.snapshot();
          if (
            s.body.velocity.y < -1 &&
            s.body.position.y < (mode === 'expired' ? 1.6 : 0.95)
          )
            break;
          sim.step(input(seq++));
        }
        expect(sim.snapshot().grounded).toBe(false);
        sim.step(input(seq++, 0, 0, true));
        if (mode === 'impact')
          sim.applyImpact({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, false);
        if (mode === 'reset') sim.reset();
        for (let i = 0; i < 90; i++) sim.step();
        expect(sim.snapshot().jumps).toBe(
          mode === 'buffer' ? 2 : mode === 'reset' ? 0 : 1,
        );
        expect(sim.snapshot().grounded).toBe(true);
      } finally {
        sim.dispose();
      }
    }
  });
  it('responds sooner and brakes a reversal without instantly changing velocity', async () => {
    const results: { reversal: number; initial: number; coast: number }[] = [];
    for (const config of [{ moveResponse: 7, reversalBraking: 1 }, {}]) {
      const sim = await CharacterSimulation.create(config);
      try {
        settle(sim);
        let seq = 0;
        for (; seq < 20; seq++) sim.step(input(seq, 1));
        const initial = sim.snapshot().body.velocity.x;
        for (let i = 0; i < 8; i++) sim.step(input(seq++, -1));
        const reversal = sim.snapshot().body.velocity.x;
        expect(reversal).toBeGreaterThan(0);
        for (let i = 0; i < 60; i++) sim.step(input(seq++, 1));
        const start = sim.snapshot().body.position.x;
        for (let i = 0; i < 30; i++) sim.step(input(seq++));
        const coast = sim.snapshot().body.position.x - start;
        expect(coast).toBeGreaterThan(0.3);
        expect(coast).toBeLessThan(1.5);
        results.push({ initial, reversal, coast });
      } finally {
        sim.dispose();
      }
    }
    expect(results[1]!.initial).toBeGreaterThan(results[0]!.initial);
    expect(results[1]!.reversal).toBeLessThan(results[0]!.reversal);
    console.log(
      JSON.stringify({
        previousControls: results[0],
        responsiveControls: results[1],
      }),
    );
  });
  it('accelerates gradually, retains inertia and does not erase opposing knockback', async () => {
    const sim = await CharacterSimulation.create();
    try {
      settle(sim);
      sim.step(input(0, 1));
      const first = sim.snapshot().body.velocity.x;
      expect(first).toBeGreaterThan(0);
      expect(first).toBeLessThan(1);
      for (let seq = 1; seq < 60; seq++) sim.step(input(seq, 1));
      const speed = sim.snapshot().body.velocity.x;
      expect(speed).toBeGreaterThan(3);
      expect(speed).toBeLessThanOrEqual(sim.config.speed + 0.1);
      sim.step(input(60));
      expect(sim.snapshot().body.velocity.x).toBeGreaterThan(1);
      sim.reset();
      settle(sim);
      sim.applyImpact({ x: 360, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, false);
      const before = sim.snapshot().body.velocity.x;
      sim.step(input(61, -1));
      const after = sim.snapshot().body.velocity.x;
      expect(before).toBeGreaterThan(5);
      expect(after).toBeGreaterThan(before * 0.8);
      expect(sim.snapshot().state).toBe('unstable');
    } finally {
      sim.dispose();
    }
  });
  it('reaches a faster run earlier while leaving impact response intact', async () => {
    const measurements = [];
    for (const config of [{ speed: 5, acceleration: 20 }, {}]) {
      const sim = await CharacterSimulation.create(config);
      try {
        settle(sim);
        let distance = 0,
          early = 0;
        for (let seq = 0; seq < 60; seq++) {
          sim.step(input(seq, 0, 1));
          if (seq === 11) early = sim.snapshot().body.velocity.z;
          distance = sim.snapshot().body.position.z;
        }
        measurements.push({
          early,
          distance,
          speed: sim.snapshot().body.velocity.z,
        });
      } finally {
        sim.dispose();
      }
    }
    expect(measurements[1]!.speed).toBeGreaterThan(
      measurements[0]!.speed * 1.2,
    );
    expect(measurements[1]!.early).toBeGreaterThan(
      measurements[0]!.early * 1.2,
    );
    expect(measurements[1]!.distance).toBeGreaterThan(
      measurements[0]!.distance * 1.2,
    );
    console.log('run tuning', JSON.stringify(measurements));
  });
  it('deduplicates jump sequence, rejects invalid input and only recovers on ground', async () => {
    const sim = await CharacterSimulation.create();
    try {
      settle(sim);
      sim.step(input(0, 0, 0, true));
      settle(sim);
      sim.step(input(0, 0, 0, true));
      expect(sim.snapshot().jumps).toBe(1);
      expect(() => sim.step(input(1, NaN))).toThrow(RangeError);
      expect(() => sim.step(input(1, 1, 1))).toThrow(RangeError);
      sim.reset();
      sim.applyImpact();
      sim.step();
      expect(sim.snapshot().state).toBe('downed');
      const states = new Set<string>();
      for (let tick = 0; tick < 600; tick++) {
        sim.step();
        states.add(sim.snapshot().state);
      }
      expect(states.has('recovering')).toBe(true);
      expect(sim.snapshot().state).toBe('grounded');
      expect(sim.snapshot().tilt).toBeLessThan(0.25);
      expect(sim.snapshot().joints).toBe(4);
      expect(sim.snapshot().bodies).toBe(5);
    } finally {
      sim.dispose();
    }
  });
  it('detects a fall over the edge and requires explicit reset', async () => {
    const sim = await CharacterSimulation.create();
    try {
      settle(sim);
      for (let seq = 0; seq < 350; seq++) sim.step(input(seq, 1));
      expect(sim.snapshot().state).toBe('fallen');
      expect(sim.snapshot().grounded).toBe(false);
      sim.reset();
      settle(sim);
      expect(sim.snapshot().state).toBe('grounded');
    } finally {
      sim.dispose();
    }
  });
  it('validates complete versioned presets before creating a world', async () => {
    expect(
      parsePreset(JSON.stringify({ version: 1, character: DEFAULT_CHARACTER })),
    ).toEqual(DEFAULT_CHARACTER);
    const legacy: Partial<CharacterConfig> = { ...DEFAULT_CHARACTER };
    delete legacy.reboundAirControl;
    delete legacy.jumpCoyoteTime;
    delete legacy.jumpBufferTime;
    delete legacy.moveResponse;
    delete legacy.reversalBraking;
    delete legacy.jumpGravityScale;
    delete legacy.turnStrength;
    delete legacy.turnDamping;
    delete legacy.maxTurnTorque;
    expect(
      parsePreset(JSON.stringify({ version: 1, character: legacy })),
    ).toEqual(DEFAULT_CHARACTER);
    for (const text of [
      '{}',
      '{"version":2}',
      JSON.stringify({
        version: 1,
        character: { ...DEFAULT_CHARACTER, mass: -2 },
      }),
      JSON.stringify({
        version: 1,
        character: { ...DEFAULT_CHARACTER, extra: 1 },
      }),
    ])
      expect(() => parsePreset(text)).toThrow();
    await expect(
      CharacterSimulation.create({ jumpHeight: NaN }),
    ).rejects.toThrow(RangeError);
  });
  it.each(['hybrid', 'passive', 'active'] as RagdollMode[])(
    'measures finite bounded joints under repeated impacts: %s',
    async (mode) => {
      const sim = await CharacterSimulation.create({ mode });
      try {
        let maxError = 0;
        let maxSpeed = 0;
        let downedTicks = 0;
        const start = performance.now();
        for (let tick = 0; tick < 1800; tick++) {
          if (tick % 360 === 0) sim.reset();
          if (tick % 360 === 120)
            sim.applyImpact({ x: 100, y: 80, z: 0 }, { x: 0, y: 0, z: -20 });
          sim.step();
          const s = sim.snapshot();
          for (const body of [s.body, ...s.limbs])
            expect(
              [
                ...Object.values(body.position),
                ...Object.values(body.rotation),
                ...Object.values(body.velocity),
              ].every(Number.isFinite),
            ).toBe(true);
          maxError = Math.max(maxError, s.jointError);
          maxSpeed = Math.max(
            maxSpeed,
            Math.hypot(s.body.velocity.x, s.body.velocity.y, s.body.velocity.z),
          );
          if (s.state === 'downed') downedTicks++;
        }
        console.log(
          JSON.stringify({
            mode,
            ticks: 1800,
            maxJointErrorM: maxError,
            maxTorsoSpeedMps: maxSpeed,
            downedTicks,
            wallMs: performance.now() - start,
          }),
        );
        expect(maxError).toBeLessThan(0.15);
        expect(maxSpeed).toBeLessThan(30);
        expect(sim.snapshot().joints).toBe(4);
        expect(sim.snapshot().bodies).toBe(5);
      } finally {
        sim.dispose();
      }
    },
  );
});

it('lets WASD redirect a confirmed rebound by force without making ordinary jumps floaty', async () => {
  const results: { right: number; left: number }[] = [];
  for (const config of [{ reboundAirControl: 0.1 }, {}]) {
    const sim = await CharacterSimulation.create(config);
    try {
      settle(sim);
      sim.rebound(1.2);
      for (let i = 0; i < 10; i++) sim.step(input(i, 1));
      const right = sim.snapshot().body.velocity.x;
      for (let i = 10; i < 25; i++) sim.step(input(i, -1));
      const left = sim.snapshot().body.velocity.x;
      expect(sim.snapshot().rebounding).toBe(true);
      expect(left).toBeLessThan(0);
      results.push({ right, left });
      sim.applyImpact({ x: 100, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, false);
      expect(sim.snapshot().rebounding).toBe(false);
      sim.reset();
      expect(sim.snapshot().rebounding).toBe(false);
    } finally {
      sim.dispose();
    }
  }
  expect(results[1]!.right).toBeGreaterThan(results[0]!.right * 3);
  expect(results[1]!.left).toBeLessThan(results[0]!.left);
});

it('turns the physical torso when reversing movement even with a stale cursor aim', async () => {
  const sim = await CharacterSimulation.create();
  try {
    settle(sim);
    for (let seq = 0; seq < 45; seq++)
      sim.step({ ...input(seq, 0, 1), aim: { x: 0, z: 1 } });
    for (let seq = 45; seq < 135; seq++)
      sim.step({ ...input(seq, 0, -1), aim: { x: 0, z: 1 } });
    expect(Math.cos(sim.snapshot().facing)).toBeLessThan(-0.95);
    expect(
      rotate(sim.snapshot().body.rotation, { x: 0, y: 0, z: 1 }).z,
    ).toBeLessThan(-0.6);
    sim.step({
      ...input(135, 0, -1),
      aim: { x: 0, z: 1 },
      abilities: {
        peeHeld: true,
        vomitPressed: false,
        trapPressed: false,
        dashPressed: false,
      },
    });
    expect(Math.cos(sim.snapshot().facing)).toBeGreaterThan(0.95);
  } finally {
    sim.dispose();
  }
});

it('aligns physical aim sooner while backpedaling without snapping or changing backward movement', async () => {
  const timings: number[] = [];
  for (const aimTurnSpeed of [1, 2]) {
    const sim = await CharacterSimulation.create({
      aimTurnSpeed,
      groundHalfExtent: 30,
    });
    try {
      settle(sim);
      for (let seq = 0; seq < 120; seq++) sim.step(input(seq, 0, -1));
      const start = sim.snapshot().body.position.z;
      let aligned = 120;
      for (let n = 0; n < 120; n++) {
        sim.step({
          ...input(120 + n, 0, -1),
          aim: { x: 0, z: 1 },
          abilities: {
            aimHeld: true,
            peeHeld: false,
            vomitPressed: false,
            trapPressed: false,
            dashPressed: false,
          },
        });
        const s = sim.snapshot(),
          f = rotate(s.body.rotation, { x: 0, y: 0, z: 1 });
        const error = Math.abs(Math.atan2(f.x, f.z));
        if (n === 0) expect(error).toBeGreaterThan(2.5);
        if (error < 0.175 && aligned === 120) aligned = n + 1;
        expect(s.state).not.toBe('downed');
        expect(s.jointError).toBeLessThan(0.1);
      }
      expect(sim.snapshot().body.position.z).toBeLessThan(start - 6);
      timings.push(aligned / 60);
    } finally {
      sim.dispose();
    }
  }
  console.log('backpedal aim alignment seconds', {
    previous: timings[0],
    faster: timings[1],
  });
  expect(timings[1]!).toBeLessThan(timings[0]! * 0.75);
});
