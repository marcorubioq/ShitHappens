/**
 * Full El Botín room played by real browser clients: keyboard, touch and
 * gamepad guests, all sending input, with what each one receives and draws.
 *
 *   npx tsx scripts/diagnostics/peer-room.mts [--humans 10] [--bots 3]
 *     [--seconds 30] [--map factory|tower|zigzag|vaiven] [--url http://127.0.0.1:4173/]
 *     [--channel chrome|msedge] [--headed] [--scale 1] [--out file.json]
 */
import { chromium } from '@playwright/test';
import type { Browser, CDPSession, Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import {
  menuStep,
  readyPlayers,
  selectArena,
  selectBots,
  startMatch,
} from '../../tests/e2e/menu-controls';

const args = process.argv.slice(2);
const option = (name: string, fallback: string) => {
  const at = args.indexOf('--' + name);
  return at < 0 ? fallback : args[at + 1]!;
};
const humans = Number(option('humans', '10'));
const bots = Number(option('bots', '3'));
const seconds = Number(option('seconds', '30'));
const map = option('map', 'factory');
const url = option('url', 'http://127.0.0.1:4173/');
const channel = option('channel', '');
const scale = Number(option('scale', '1'));
const headed = args.includes('--headed');
const MAP_NAMES: Record<string, string> = {
  factory: 'La Fábrica',
  tower: 'La torre central',
  zigzag: 'El zigzag',
  vaiven: 'El vaivén',
};
type Device = 'keyboard' | 'touch' | 'gamepad';
const deviceOf = (i: number): Device =>
  i === 0 ? 'keyboard' : (['touch', 'gamepad', 'keyboard'] as const)[i % 3]!;

interface Probe {
  draws: number[];
  states: number[];
  bytes: number;
  rtcs: RTCPeerConnection[];
}
type Instrumented = typeof globalThis & {
  __probe: Probe;
  __axes: number[];
  __buttons: Set<number>;
};
/** Runs in the page before the game: counts frames, states and bytes. */
function probe() {
  const w = window as unknown as Instrumented;
  const data: Probe = { draws: [], states: [], bytes: 0, rtcs: [] };
  w.__probe = data;
  const tick = (now: number) => {
    data.draws.push(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const Native = RTCPeerConnection;
  w.RTCPeerConnection = class extends Native {
    constructor(config?: RTCConfiguration) {
      super(config);
      data.rtcs.push(this);
      this.addEventListener('datachannel', (e) => {
        if (e.channel.label !== 'state') return;
        e.channel.addEventListener('message', (m) => {
          data.states.push(performance.now());
          data.bytes += m.data.byteLength ?? m.data.length;
        });
      });
    }
  };
}
/** A standard gamepad the script can move. */
function pad() {
  const w = window as unknown as Instrumented;
  w.__axes = [0, 0, 0, 0];
  w.__buttons = new Set<number>();
  Object.defineProperty(navigator, 'getGamepads', {
    value: () => [
      {
        id: 'Xbox Wireless Controller',
        index: 0,
        connected: true,
        mapping: 'standard',
        timestamp: performance.now(),
        axes: w.__axes,
        buttons: Array.from({ length: 17 }, (_, i) => ({
          pressed: w.__buttons.has(i),
          touched: w.__buttons.has(i),
          value: w.__buttons.has(i) ? 1 : 0,
        })),
      },
    ],
  });
}
/** Plays by itself inside the page, so driving ten clients costs nothing. */
function play({ device, seed }: { device: Device; seed: number }) {
  const w = window as unknown as Instrumented;
  let held = '';
  let step = seed;
  const key = (type: string, code: string) =>
    window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
  setInterval(() => {
    step++;
    if (device === 'gamepad') {
      const a = step * 0.9;
      w.__axes = [Math.sin(a), Math.cos(a), 0.3, 0];
      w.__buttons = new Set(step % 2 ? [] : [step % 3 ? 0 : 1]);
      return;
    }
    if (held) key('keyup', held);
    held = ['KeyW', 'KeyA', 'KeyS', 'KeyD'][(step * 7) % 4]!;
    key('keydown', held);
    const press = step % 3 ? 'Space' : 'ShiftLeft';
    key('keydown', press);
    key('keyup', press);
  }, 600);
}
/** Real fingers: the left thumb holds the stick, the right one taps. */
const turns = new Map<Page, number>();
async function tapAround(page: Page, seed: number) {
  const turn = (turns.get(page) ?? seed) + 1;
  turns.set(page, turn);
  const cdp = sessions.get(page)!;
  const touch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    points: object[],
  ) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points as never,
    });
  const button = turn % 3 ? 'touch-jump' : 'touch-dash';
  try {
    const box = await page.getByTestId(button).boundingBox({ timeout: 300 });
    const left = { x: 110, y: 250, id: 1 };
    const held = {
      ...left,
      x: left.x + 45 * Math.sin(turn),
      y: left.y + 45 * Math.cos(turn),
    };
    await touch('touchEnd', []);
    await touch('touchStart', [left]);
    await touch('touchMove', [held]);
    if (!box) return;
    const right = {
      x: box.x + box.width / 2,
      y: box.y + box.height / 2,
      id: 2,
    };
    await touch('touchStart', [held, right]);
    await touch('touchEnd', [held]);
  } catch {
    /* The button hides while the player is down; the next turn tries again. */
  }
}
const sessions = new Map<Page, CDPSession>();
let stop = () => {};
const quantile = (values: number[], q: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return (
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0
  );
};
const round = (value: number, digits = 1) => Number(value.toFixed(digits));

const browsers: Browser[] = [];
const pages: Page[] = [];
const errors: string[] = [];
try {
  // One process per player, as in a real room.
  for (let i = 0; i < humans; i++) {
    const host = i === 0;
    const browser = await chromium.launch({
      headless: !headed,
      ...(process.env.BROWSER_PATH
        ? { executablePath: process.env.BROWSER_PATH }
        : {}),
      ...(channel ? { channel } : {}),
      args: [
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        '--disable-backgrounding-occluded-windows',
        '--disable-features=CalculateNativeWinOcclusion',
        ...(host ? ['--window-position=0,0'] : []),
      ],
    });
    browsers.push(browser);
    const touch = deviceOf(i) === 'touch';
    const context = await browser.newContext({
      viewport: host
        ? { width: 1920, height: 1000 }
        : touch
          ? { width: 800, height: 360 }
          : { width: 640, height: 400 },
      deviceScaleFactor: scale,
      hasTouch: touch,
      isMobile: touch,
    });
    await context.addInitScript({ content: 'globalThis.__name = (f) => f' });
    await context.addInitScript(probe);
    if (deviceOf(i) === 'gamepad') await context.addInitScript(pad);
    const page = await context.newPage();
    page.setDefaultTimeout(60_000);
    page.on('pageerror', (e) => errors.push(`${i}: ${e.message}`));
    pages.push(page);
    // Unfocused guests pause; every window here has its own player.
    const cdp = await context.newCDPSession(page);
    sessions.set(page, cdp);
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await page.goto(url);
    await readyPlayers(page);
    if (host) {
      await page
        .getByRole('button', { name: 'CREAR SALA', exact: true })
        .click();
      await page.waitForFunction(() =>
        /^[A-F0-9]{6}$/.test(
          document.querySelector('[data-testid=room-code]')?.textContent ?? '',
        ),
      );
    } else {
      await page
        .getByLabel('Código de sala', { exact: true })
        .fill(await pages[0]!.getByTestId('room-code').innerText());
      await page.getByRole('button', { name: 'UNIRSE', exact: true }).click();
      await page.waitForFunction(() =>
        document
          .querySelector('[data-testid=peer-status]')
          ?.textContent?.includes('Sala lista'),
      );
    }
  }
  const host = pages[0]!;
  await selectArena(host, 'loot');
  await selectBots(host, bots);
  if (map !== 'factory') {
    await menuStep(host, 'Partida');
    await host.getByRole('button', { name: MAP_NAMES[map]! }).click();
  }
  await menuStep(host, 'Partida');
  await host.getByLabel('Cantidad de rondas', { exact: true }).fill('1');
  await host
    .getByLabel('Tiempo por ronda', { exact: true })
    .fill(String(Math.max(30, Math.min(600, seconds + 120))));
  await startMatch(host);
  for (const page of pages)
    await page.getByLabel('Estado de partida', { exact: true }).waitFor();
  const thumbs = pages
    .filter((_, i) => deviceOf(i) === 'touch')
    .map((page, i) => setInterval(() => void tapAround(page, i), 600));
  stop = () => thumbs.forEach(clearInterval);
  await Promise.all(
    pages.map(
      (page, i) =>
        deviceOf(i) !== 'touch' &&
        page.evaluate(play, { device: deviceOf(i), seed: i }),
    ),
  );
  await host.waitForTimeout(5000);
  const sample = (page: Page) =>
    page.evaluate(async () => {
      const { draws, states, bytes, rtcs } = (window as unknown as Instrumented)
        .__probe;
      let sent = 0;
      for (const rtc of rtcs)
        for (const s of (await rtc.getStats()).values())
          if (s.type === 'transport') sent += s.bytesSent;
      return {
        now: performance.now(),
        draws: draws as number[],
        states: states as number[],
        bytes: bytes as number,
        sent,
      };
    });
  const before = await Promise.all(pages.map(sample));
  await host.waitForTimeout(seconds * 1000);
  const after = await Promise.all(pages.map(sample));
  const gaps = (times: number[]) =>
    times.slice(1).map((time, i) => time - times[i]!);
  const players = after.map((end, i) => {
    const start = before[i]!;
    const time = (end.now - start.now) / 1000;
    const draws = gaps(end.draws.slice(start.draws.length));
    const states = gaps(end.states.slice(start.states.length));
    return {
      player: i,
      device: deviceOf(i),
      fps: round((draws.length + 1) / time),
      low1: round(1000 / Math.max(1, quantile(draws, 0.99))),
      worstMs: round(Math.max(0, ...draws)),
      upMbps: round(((end.sent - start.sent) * 8) / time / 1e6, 2),
      ...(i
        ? {
            statesPerSecond: round((states.length + 1) / time),
            stateGapP95: round(quantile(states, 0.95)),
            stateGapMax: round(Math.max(0, ...states)),
            stateKB: round(
              (end.bytes - start.bytes) / (states.length + 1) / 1000,
            ),
          }
        : {}),
    };
  });
  const renderer = await host.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')!;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '?';
  });
  // Everybody is still a human in the same match.
  await host.keyboard.press('KeyH');
  const roster = {
    participants: await host.getByTestId('participant').count(),
    bots: await host
      .locator('[data-testid="participant"][data-bot="true"]')
      .count(),
  };
  // Why anyone is out, in the game's own words.
  const dropped = await Promise.all(
    pages.map((page) =>
      page
        .getByRole('alert')
        .allInnerTexts()
        .catch(() => []),
    ),
  );
  dropped.forEach((texts, i) =>
    texts.forEach((text) => errors.push(`${i}: ${text}`)),
  );
  const result = { map, humans, renderer, roster, errors, players };
  console.table(players);
  console.log(JSON.stringify({ map, renderer, roster, errors }));
  const out = option('out', '');
  if (out) writeFileSync(out, JSON.stringify(result, null, 2));
  await host.screenshot({ path: option('shot', 'test-results/room-host.png') });
} finally {
  stop();
  for (const browser of browsers) await browser.close();
}
