import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { gameFiles } from './game-files';
import { createSignalingServer } from './signaling-server';

it('serves only the built game, and lets that page open rooms', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'sh-game-'));
  const root = join(folder, 'dist');
  mkdirSync(join(root, 'assets'), { recursive: true });
  writeFileSync(join(root, 'index.html'), '<title>Game</title>');
  writeFileSync(join(root, 'assets', 'a.js'), 'let a = 1;');
  writeFileSync(join(folder, 'secret.txt'), 'no');
  const service = createSignalingServer({
    origins: ['https://game.test'],
    game: gameFiles(root),
  });
  await new Promise<void>((resolve) =>
    service.server.listen(0, '127.0.0.1', resolve),
  );
  const host = `127.0.0.1:${(service.server.address() as AddressInfo).port}`;
  try {
    const page = await fetch(`http://${host}/?x=1`);
    expect(await page.text()).toBe('<title>Game</title>');
    expect(page.headers.get('content-type')).toContain('text/html');
    const script = await fetch(`http://${host}/assets/a.js`);
    expect(script.headers.get('content-encoding')).toBe('gzip');
    expect(await script.text()).toBe('let a = 1;');
    expect((await fetch(`http://${host}/..%2fsecret.txt`)).status).toBe(404);
    expect((await fetch(`http://${host}/nothing`)).status).toBe(404);
    expect(await (await fetch(`http://${host}/health`)).json()).toMatchObject({
      version: 2,
    });
    const ws = new WebSocket(`ws://${host}/signal`, {
      origin: 'https://game.test',
    });
    await new Promise((resolve, reject) => {
      ws.once('open', resolve);
      ws.once('error', reject);
    });
    ws.terminate();
  } finally {
    await service.close();
    rmSync(folder, { recursive: true });
  }
});

it('returns null when the client is not built', () => {
  expect(gameFiles(join(tmpdir(), 'sh-no-build'))).toBeNull();
});
