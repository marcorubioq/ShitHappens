import { chromium } from '@playwright/test';
import { mkdir, appendFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import type { TrainingSnapshot, Vector3 } from '@sh/shared';
import { factorySteer } from '../../packages/simulation/src/arena/factory-navigation';

/** Explicitly invoked 180 s wall-clock browser playtest. No bypass of game rules. */
const output = path.resolve(
  process.argv[2] ?? 'test-results/loot-match-3min-observed-v1',
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  recordVideo: {
    dir: path.join(output, 'raw-video'),
    size: { width: 1280, height: 800 },
  },
});
await context.addInitScript(() => {
  const state = window as unknown as { lootTest?: unknown };
  window.addEventListener('sh:playtest-frame', (e) => {
    state.lootTest = (e as CustomEvent).detail;
  });
});
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('crash', () => errors.push('PAGE_CRASH'));
await page.goto('http://127.0.0.1:5173/?playtest=1');
await page
  .getByRole('radio', { name: 'El Botin - greybox', exact: true })
  .click();
await page.getByRole('radio', { name: '3 bots', exact: true }).click();
await page
  .getByRole('spinbutton', { name: 'Cantidad de rondas', exact: true })
  .fill('1');
await page
  .getByRole('spinbutton', { name: 'Tiempo por ronda', exact: true })
  .fill('180');
await page.getByRole('button', { name: 'Empezar partida' }).click();
const began = performance.now();
type Frame = {
  snapshot: TrainingSnapshot;
  metrics: { fps: number; frameMs: number; stepMs: number };
  yaw: number;
};
const held = new Set<string>();
async function release() {
  for (const key of held) await page.keyboard.up(key);
  held.clear();
}
let opening = 0,
  lastShot = -10,
  lastDash = -10,
  lastSample = -1,
  lastScreen = -1,
  chargeUntil = -1,
  lastPhase = '';
const waypoints: Vector3[] = [
  { x: -15.4, y: 0.7, z: -14 },
  { x: 0, y: 2.1, z: -14 },
  { x: 0, y: 1.4, z: 0 },
];
let count = 0,
  final: TrainingSnapshot | undefined;
while (performance.now() - began < 240000) {
  const frame = (await page.evaluate(() => {
    const frame = (window as unknown as { lootTest?: unknown }).lootTest;
    return frame
      ? {
          ...(frame as object),
          yaw: Number(
            document.querySelector<HTMLCanvasElement>('#scene canvas')?.dataset
              .cameraYaw,
          ),
        }
      : null;
  })) as Frame | null;
  if (!frame) {
    await page.waitForTimeout(100);
    continue;
  }
  const s = frame.snapshot,
    t = s.seconds,
    wall = (performance.now() - began) / 1000;
  const phase =
    (s.start?.remainingSeconds ?? 0) > 0
      ? String(Math.ceil(s.start!.remainingSeconds))
      : (s.start?.goSeconds ?? 0) > 0
        ? 'YA'
        : (s.match?.phase ?? 'none');
  if (wall - lastSample >= 0.4 || phase !== lastPhase) {
    await appendFile(
      path.join(output, 'samples.ndjson'),
      JSON.stringify({
        wallSeconds: wall,
        snapshot: s,
        metrics: frame.metrics,
        phase,
        errors: [...errors],
      }) + '\n',
    );
    lastSample = wall;
    count++;
  }
  if (phase !== lastPhase) {
    console.log(JSON.stringify({ wallSeconds: wall, simSeconds: t, phase }));
    lastPhase = phase;
  }
  if (
    wall - lastScreen >= 15 ||
    (['3', '2', '1', 'YA'].includes(phase) &&
      !lastPhase.endsWith('-captured') &&
      wall - lastScreen >= 0.8)
  ) {
    await page.screenshot({
      path: path.join(
        output,
        `frame-${String(Math.round(wall)).padStart(3, '0')}.png`,
      ),
    });
    lastScreen = wall;
  }
  if (s.match?.phase === 'finished') {
    final = s;
    break;
  }
  const own = s.participants[0]!,
    p = own.character.body.position;
  if ((s.start?.remainingSeconds ?? 0) > 0 || own.respawning) {
    await release();
    await page.waitForTimeout(120);
    continue;
  }
  if (own.character.grip) {
    await release();
    if (own.character.grip.ready) await page.keyboard.press('Space');
    await page.waitForTimeout(150);
    continue;
  }
  if (['downed', 'recovering', 'fallen'].includes(own.character.state)) {
    await release();
    await page.waitForTimeout(180);
    continue;
  }
  const item = s.loot!.items[0]!;
  let target: Vector3;
  if (opening < waypoints.length) {
    target = waypoints[opening]!;
    if (Math.hypot(target.x - p.x, target.z - p.z) < 1.1) opening++;
  } else if (item.carrierId === own.id) {
    // Carry through the central connectors; preserve the object until combat knocks it loose.
    const destinations = [
      { x: -8, y: 1, z: 0 },
      { x: 0, y: 1.4, z: 0 },
      { x: 8, y: 1, z: 0 },
      { x: 0, y: 2.1, z: -14 },
    ];
    target = destinations[Math.floor(t / 12) % destinations.length]!;
  } else if (item.state === 'available' || item.state === 'dropped')
    target = { ...item.position, y: item.position.y + 0.45 };
  else
    target = s.participants.find((a) => a.id === item.carrierId)?.character.body
      .position ?? { x: 0, y: 1.4, z: 0 };
  const waypoint =
    opening < waypoints.length ? target : (factorySteer(p, target) ?? target);
  const dx = waypoint.x - p.x,
    dz = waypoint.z - p.z,
    d = Math.hypot(dx, dz);
  const choices = [
    { key: 'KeyW', x: -Math.sin(frame.yaw), z: -Math.cos(frame.yaw) },
    { key: 'KeyS', x: Math.sin(frame.yaw), z: Math.cos(frame.yaw) },
    { key: 'KeyD', x: Math.cos(frame.yaw), z: -Math.sin(frame.yaw) },
    { key: 'KeyA', x: -Math.cos(frame.yaw), z: Math.sin(frame.yaw) },
  ];
  choices.sort((a, b) => b.x * dx + b.z * dz - (a.x * dx + a.z * dz));
  const next = d > 0.55 ? [choices[0]!.key] : [];
  for (const key of held)
    if (!next.includes(key)) {
      await page.keyboard.up(key);
      held.delete(key);
    }
  for (const key of next)
    if (!held.has(key)) {
      await page.keyboard.down(key);
      held.add(key);
    }
  if (s.loot!.targets[own.id]) await page.keyboard.press('KeyF');
  const nearest = s.participants
    .filter((a) => a.id !== own.id && !a.respawning)
    .sort(
      (a, b) =>
        Math.hypot(
          a.character.body.position.x - p.x,
          a.character.body.position.z - p.z,
        ) -
        Math.hypot(
          b.character.body.position.x - p.x,
          b.character.body.position.z - p.z,
        ),
    )[0];
  const range = nearest
    ? Math.hypot(
        nearest.character.body.position.x - p.x,
        nearest.character.body.position.z - p.z,
      )
    : Infinity;
  if (chargeUntil >= 0 && t >= chargeUntil) {
    await page.mouse.up();
    chargeUntil = -1;
  }
  if (
    opening >= waypoints.length &&
    t - lastShot > 5 &&
    range < 5 &&
    chargeUntil < 0
  ) {
    await page.keyboard.press(Math.floor(t / 6) % 2 ? 'KeyQ' : 'KeyE');
    await page.mouse.down();
    chargeUntil = t + (Math.floor(t / 6) % 2 ? 0.65 : 1.0);
    lastShot = t;
  }
  if (t - lastDash > 10 && range < 3) {
    await page.keyboard.press('Shift');
    lastDash = t;
  }
  await page.waitForTimeout(150);
}
await release();
await page.mouse.up();
await page.screenshot({ path: path.join(output, 'final.png') });
await writeFile(
  path.join(output, 'summary.json'),
  JSON.stringify(
    {
      completed: !!final,
      wallSeconds: (performance.now() - began) / 1000,
      samples: count,
      errors,
      final,
    },
    null,
    2,
  ),
);
const video = page.video();
await context.close();
if (video) await video.saveAs(path.join(output, 'match-3min.webm'));
await browser.close();
console.log(
  JSON.stringify({
    output,
    completed: !!final,
    samples: count,
    errors,
    seconds: final?.seconds,
  }),
);
if (!final || errors.length) process.exitCode = 1;
