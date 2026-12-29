import { expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { AddressInfo } from 'node:net';
import { createSignalingServer } from './signaling-server';

const message = (ws: WebSocket) =>
  new Promise<Record<string, unknown>>((resolve) =>
    ws.once('message', (raw) => resolve(JSON.parse(raw.toString()))),
  );
it('creates private two-person rooms, forwards signaling only and removes rooms on disconnect', async () => {
  const service = createSignalingServer({
    origins: ['http://allowed.test'],
    iceServers: [],
  });
  await new Promise<void>((resolve) =>
    service.server.listen(0, '127.0.0.1', resolve),
  );
  const address = service.server.address() as AddressInfo,
    url = `ws://127.0.0.1:${address.port}/signal`;
  const sockets: WebSocket[] = [];
  async function connect() {
    const ws = new WebSocket(url, { origin: 'http://allowed.test' });
    sockets.push(ws);
    await new Promise<void>((resolve) => ws.once('open', resolve));
    return ws;
  }
  try {
    const denied = new WebSocket(url, { origin: 'http://untrusted.test' });
    const status = await new Promise<number>((resolve) => {
      denied.on('unexpected-response', (_req, res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
        denied.terminate();
      });
      denied.on('error', () => undefined);
    });
    expect(status).toBe(403);
    const host = await connect(),
      created = message(host);
    host.send(JSON.stringify({ version: 1, type: 'create' }));
    const room = await created;
    expect(room.code).toMatch(/^[A-F0-9]{6}$/);
    const guest = await connect(),
      joined = message(guest),
      peer = message(host);
    guest.send(JSON.stringify({ version: 1, type: 'join', code: room.code }));
    expect((await joined).role).toBe('guest');
    expect((await peer).type).toBe('peer');
    const third = await connect(),
      full = message(third);
    third.send(JSON.stringify({ version: 1, type: 'join', code: room.code }));
    expect((await full).type).toBe('error');
    const offer = message(guest);
    host.send(
      JSON.stringify({
        version: 1,
        type: 'description',
        description: { type: 'offer', sdp: 'test' },
      }),
    );
    expect((await offer).type).toBe('description');
    const left = message(guest);
    host.close();
    expect((await left).type).toBe('left');
    const missing = message(third);
    third.send(JSON.stringify({ version: 1, type: 'join', code: room.code }));
    expect((await missing).message).toContain('No existe');
  } finally {
    for (const ws of sockets) ws.terminate();
    await service.close();
  }
});
