import { expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import type { AddressInfo } from 'node:net';
import { packRelay, unpackRelay } from '@sh/shared';
import { createSignalingServer } from './signaling-server';

it('routes ten humans, rejects overflow and late joins, restores free slots and closes on host exit', async () => {
  const service = createSignalingServer({
    origins: ['http://allowed.test'],
  });
  await new Promise<void>((resolve) =>
    service.server.listen(0, '127.0.0.1', resolve),
  );
  const url = `ws://127.0.0.1:${(service.server.address() as AddressInfo).port}/signal`;
  const sockets: WebSocket[] = [];
  async function connect() {
    const ws = new WebSocket(url, { origin: 'http://allowed.test' });
    sockets.push(ws);
    const queue: Record<string, unknown>[] = [];
    ws.on('message', (raw) => queue.push(JSON.parse(raw.toString())));
    await new Promise<void>((resolve, reject) => {
      ws.once('open', resolve);
      ws.once('error', reject);
    });
    return {
      ws,
      send: (data: object) => ws.send(JSON.stringify({ version: 2, ...data })),
      next: async (type: string) => {
        for (let i = 0; i < 200; i++) {
          const index = queue.findIndex((m) => m.type === type);
          if (index >= 0) return queue.splice(index, 1)[0]!;
          await new Promise((r) => setTimeout(r, 5));
        }
        throw Error(`Missing ${type}`);
      },
    };
  }
  try {
    const denied = new WebSocket(url, { origin: 'http://untrusted.test' });
    const status = await new Promise<number>((resolve) => {
      denied.on('error', () => undefined);
      denied.on('unexpected-response', (_req, res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
        denied.terminate();
      });
    });
    expect(status).toBe(403);
    const host = await connect();
    host.send({ type: 'create', capacity: 10 });
    const room = await host.next('joined');
    const iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
    expect(room).toMatchObject({ id: 'player-0', iceServers });
    const guests = [];
    for (let i = 1; i <= 9; i++) {
      const guest = await connect();
      guest.send({ type: 'join', code: room.code });
      expect(await guest.next('joined')).toMatchObject({
        id: `player-${i}`,
        iceServers,
      });
      guests.push(guest);
    }
    const extra = await connect();
    extra.send({ type: 'join', code: room.code });
    expect((await extra.next('error')).message).toContain('llena');
    host.send({
      type: 'description',
      to: 'player-9',
      description: { type: 'offer', sdp: 'test' },
    });
    expect((await guests[8]!.next('description')).from).toBe('player-0');
    guests[8]!.send({
      type: 'description',
      to: 'player-1',
      description: { type: 'answer', sdp: 'answer' },
    });
    expect((await host.next('description')).from).toBe('player-9');
    host.send({ type: 'phase', playing: true });
    await host.next('phase');
    guests[3]!.ws.close();
    expect((await host.next('peer-left')).peerId).toBe('player-4');
    extra.send({ type: 'join', code: room.code });
    expect((await extra.next('error')).message).toContain('comenzo');
    host.send({ type: 'phase', playing: false });
    await host.next('phase');
    // player-9 is still present: a capacity of nine would orphan its stable slot.
    host.send({ type: 'configure', capacity: 9 });
    host.send({ type: 'phase', playing: false });
    await host.next('phase');
    extra.send({ type: 'join', code: room.code });
    expect((await extra.next('joined')).id).toBe('player-4');
    host.ws.close();
    expect((await extra.next('left')).message).toContain('anfitrión');
  } finally {
    for (const ws of sockets) ws.terminate();
    await service.close();
  }
});

it('never expires active bot-filled matches and grants a fresh idle interval when returning to lobby', async () => {
  const schedule = globalThis.setInterval;
  let pulse: (() => void) | undefined;
  const interval = vi
    .spyOn(globalThis, 'setInterval')
    .mockImplementation((...args: Parameters<typeof setInterval>) => {
      if (args[1] === 20000) pulse = args[0] as () => void;
      return schedule(...args);
    });
  const service = createSignalingServer({
    origins: ['http://allowed.test'],
    iceServers: [],
  });
  interval.mockRestore();
  await new Promise<void>((resolve) =>
    service.server.listen(0, '127.0.0.1', resolve),
  );
  const url = `ws://127.0.0.1:${(service.server.address() as AddressInfo).port}/signal`;
  const ws = new WebSocket(url, { origin: 'http://allowed.test' }),
    queue: Record<string, unknown>[] = [];
  ws.on('message', (raw) => queue.push(JSON.parse(raw.toString())));
  const next = async (type: string) => {
    for (let i = 0; i < 100; i++) {
      const index = queue.findIndex((m) => m.type === type);
      if (index >= 0) return queue.splice(index, 1)[0]!;
      await new Promise((r) => setTimeout(r, 5));
    }
    throw Error('Missing ' + type);
  };
  const send = (m: object) => ws.send(JSON.stringify({ version: 2, ...m }));
  const originalNow = Date.now(),
    clock = vi.spyOn(Date, 'now').mockReturnValue(originalNow);
  try {
    await new Promise<void>((resolve) => ws.once('open', resolve));
    send({ type: 'create', capacity: 4 });
    expect(await next('joined')).toMatchObject({ iceServers: [] });
    send({ type: 'phase', playing: true });
    await next('phase');
    const heartbeat = pulse as (() => void) | undefined;
    if (!heartbeat) throw Error('Heartbeat not registered');
    clock.mockReturnValue(originalNow + 601000);
    let ping = new Promise<void>((resolve) => ws.once('ping', () => resolve()));
    heartbeat();
    await ping;
    await new Promise((r) => setTimeout(r, 10));
    expect(ws.readyState).toBe(WebSocket.OPEN);
    send({ type: 'phase', playing: false });
    await next('phase');
    ping = new Promise<void>((resolve) => ws.once('ping', () => resolve()));
    heartbeat();
    await ping;
    await new Promise((r) => setTimeout(r, 10));
    expect(ws.readyState).toBe(WebSocket.OPEN);
    const closed = new Promise<string>((resolve) =>
      ws.once('close', (_code, reason) => resolve(reason.toString())),
    );
    clock.mockReturnValue(originalNow + 1202000);
    heartbeat();
    expect(await closed).toBe('Room expired');
  } finally {
    clock.mockRestore();
    interval.mockRestore();
    ws.terminate();
    await service.close();
  }
});

it('relays game data between host and guest only, with the real sender', async () => {
  const service = createSignalingServer({ origins: ['http://allowed.test'] });
  await new Promise<void>((resolve) =>
    service.server.listen(0, '127.0.0.1', resolve),
  );
  const url = `ws://127.0.0.1:${(service.server.address() as AddressInfo).port}/signal`;
  const sockets: WebSocket[] = [];
  async function connect(first: object) {
    const ws = new WebSocket(url, { origin: 'http://allowed.test' });
    sockets.push(ws);
    const relayed: ReturnType<typeof unpackRelay>[] = [];
    let joined: { code: string } | undefined;
    ws.on('message', (raw: Buffer, binary) => {
      if (binary)
        relayed.push(
          unpackRelay(
            raw.buffer.slice(
              raw.byteOffset,
              raw.byteOffset + raw.length,
            ) as ArrayBuffer,
          ),
        );
      else {
        const message = JSON.parse(raw.toString());
        if (message.type === 'joined') joined = message;
      }
    });
    await new Promise((resolve) => ws.once('open', resolve));
    ws.send(JSON.stringify({ version: 2, ...first }));
    await vi.waitFor(() => expect(joined).toBeDefined());
    return { ws, relayed, code: joined!.code };
  }
  try {
    const host = await connect({ type: 'create', capacity: 4 });
    const one = await connect({ type: 'join', code: host.code });
    const two = await connect({ type: 'join', code: host.code });
    const big = 'ñ'.repeat(50_000);
    host.ws.send(packRelay(2, big, false));
    await vi.waitFor(() =>
      expect(two.relayed).toEqual([{ slot: 2, data: big }]),
    );
    expect(one.relayed).toEqual([]);
    // A guest that claims to be another one arrives as itself.
    one.ws.send(packRelay(2, new Uint8Array([7, 8]), true));
    await vi.waitFor(() => expect(host.relayed).toHaveLength(1));
    expect(host.relayed[0]!.slot).toBe(1);
    expect([...new Uint8Array(host.relayed[0]!.data as ArrayBuffer)]).toEqual([
      7, 8,
    ]);
    const stranger = new WebSocket(url, { origin: 'http://allowed.test' });
    sockets.push(stranger);
    await new Promise((resolve) => stranger.once('open', resolve));
    stranger.send(packRelay(1, 'x', false));
    await new Promise((resolve) => stranger.once('close', resolve));
    expect(one.relayed).toEqual([]);
  } finally {
    for (const ws of sockets) ws.terminate();
    await service.close();
  }
});
