import assert from 'node:assert/strict';
import console from 'node:console';
import { request } from 'node:http';
import process from 'node:process';
import { URL } from 'node:url';
import { chromium } from '@playwright/test';

const base = process.argv[2];
const url = new URL(base);
assert.equal(url.hostname, '127.0.0.1');
const response = await globalThis.fetch(base);
assert.equal(response.status, 200);
assert.match(response.headers.get('content-type'), /text\/html/);
const html = await response.text();
const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(
  (match) => match[1],
);
assert.ok(assets.length >= 2);
for (const asset of assets) {
  const result = await globalThis.fetch(new URL(asset, url));
  assert.equal(result.status, 200);
  assert.match(
    result.headers.get('content-type'),
    asset.endsWith('.js') ? /javascript/ : /css/,
  );
  assert.ok((await result.arrayBuffer()).byteLength > 100);
}
console.log('HTML y assets locales correctos.');
const head = await globalThis.fetch(new URL(assets[0], url), {
  method: 'HEAD',
});
assert.equal(head.status, 200);
assert.equal((await head.arrayBuffer()).byteLength, 0);
assert.ok(Number(head.headers.get('content-length')) > 100);
assert.equal((await globalThis.fetch(new URL('missing.txt', url))).status, 404);
assert.equal((await globalThis.fetch(base, { method: 'POST' })).status, 405);
console.log('HEAD, 404 y rechazo de POST correctos.');
const rawStatus = (target, host = url.host) =>
  new Promise((resolve, reject) => {
    const req = request(
      {
        hostname: url.hostname,
        port: url.port,
        path: target,
        headers: { Host: host },
      },
      (res) => {
        res.resume();
        resolve(res.statusCode);
      },
    );
    req.on('error', reject);
    req.end();
  });
assert.equal(await rawStatus('/%2e%2e%5cLEEME.txt'), 403);
assert.equal(await rawStatus('/', 'outside.invalid'), 403);

const browser = await chromium.launch(
  process.env.BROWSER_CHANNEL
    ? { channel: process.env.BROWSER_CHANNEL }
    : process.env.BROWSER_PATH
      ? { executablePath: process.env.BROWSER_PATH }
      : {},
);
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [],
  external = [];
page.on('pageerror', (error) => errors.push(error.message));
await page.route('**/*', (route) => {
  const target = new URL(route.request().url());
  // Waking the shared room server is the only request that leaves the PC.
  if (target.pathname === '/health') return route.abort();
  if (target.origin !== url.origin) {
    external.push(target.href);
    return route.abort();
  }
  return route.continue();
});
try {
  await page.goto(base);
  await page.getByRole('button', { name: 'JUGAR', exact: true }).click();
  await page.getByRole('radio', { name: 'El Botín', exact: true }).click();
  const next = page.getByRole('button', { name: 'CONTINUAR ›', exact: true });
  await next.click();
  await page.getByLabel('Bots disponibles', { exact: true }).fill('12');
  for (let step = 0; step < 3; step++) await next.click();
  await page.getByRole('button', { name: '¡A JUGAR!', exact: true }).click();
  await page.getByLabel('Estado de partida', { exact: true }).waitFor();
  await page.keyboard.press('KeyH');
  assert.equal(await page.getByTestId('participant').count(), 13);
  assert.equal(await page.getByTestId('bot-count').innerText(), '12');
  // The three second countdown ignores the controls.
  await page.waitForTimeout(4000);
  await page.keyboard.press('Shift');
  await page.waitForFunction(
    () =>
      Number(
        globalThis.document
          .querySelector('canvas')
          ?.getAttribute('data-fart-particles'),
      ) > 0,
  );
  await page.screenshot({ path: process.argv[3] });
  await page.goto(new URL('?lab=fart', url).href);
  await page
    .getByRole('heading', { name: 'Fart VFX Lab.', exact: true })
    .waitFor();
  assert.equal(await page.locator('canvas').count(), 1);
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  console.log(
    'Paquete verificado: HTTP, assets, HEAD, errores, limite de carpeta, juego, peo y laboratorio sin solicitudes externas.',
  );
} finally {
  await browser.close();
}
