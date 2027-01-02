import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomBytes } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { MAX_RELAY_BYTES, RELAY_HEADER, RELAY_SKIPPABLE } from '@sh/shared';

interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}
interface Room {
  host: WebSocket;
  guests: Map<string, WebSocket>;
  ready: Set<string>;
  capacity: number;
  playing: boolean;
  lastActivity: number;
}
/** A relayed player this far behind gets newer states instead of old ones. */
const RELAY_STATE_QUEUE = 8192;
const RELAY_MAX_QUEUE = 1_000_000;
/** A host relaying to nine guests needs about a third of this. */
const RELAY_BYTES_PER_SECOND = 2_500_000;
interface Member {
  code: string;
  role: 'host' | 'guest';
  id: string;
}
export function createSignalingServer(
  options: {
    origins?: string[];
    iceServers?: IceServer[];
    maxRooms?: number;
    allowLoopbackOrigins?: boolean;
    /** Answers requests for the game's files; false when it has no such file. */
    game?: ((req: IncomingMessage, res: ServerResponse) => boolean) | null;
  } = {},
) {
  const origins = new Set(
    options.origins ?? [
      'http://127.0.0.1:5173',
      'http://localhost:5173',
      'http://127.0.0.1:4173',
      'http://localhost:4173',
    ],
  );
  const rooms = new Map<string, Room>(),
    members = new Map<WebSocket, Member>(),
    alive = new Set<WebSocket>();
  const iceServers = options.iceServers ?? [
    { urls: 'stun:stun.l.google.com:19302' },
  ];
  const server = createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (options.game?.(req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    res.writeHead(req.url === '/health' ? 200 : 404, {
      'Content-Type': 'application/json',
    });
    res.end(JSON.stringify({ service: 'Shit Happens signaling', version: 2 }));
  });
  const wsServer = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_RELAY_BYTES,
    perMessageDeflate: false,
  });
  const upgrades = new Map<string, { count: number; time: number }>();
  server.on('upgrade', (req, socket, head) => {
    const address = req.socket.remoteAddress ?? 'unknown',
      now = Date.now();
    let rate = upgrades.get(address);
    if (!rate || now - rate.time > 60_000) {
      rate = { count: 0, time: now };
      upgrades.set(address, rate);
    }
    if (
      req.url !== '/signal' ||
      !(
        origins.has(req.headers.origin ?? '') ||
        (options.allowLoopbackOrigins &&
          /^http:\/\/(?:127\.0\.0\.1|localhost):[0-9]{1,5}$/.test(
            req.headers.origin ?? '',
          ))
      ) ||
      ++rate.count > 30 ||
      wsServer.clients.size >= 220
    ) {
      socket.on('error', () => {});
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    wsServer.handleUpgrade(req, socket, head, (ws) =>
      wsServer.emit('connection', ws, req),
    );
  });
  const send = (ws: WebSocket, message: unknown) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
  };
  const roster = (room: Room) => [
    { id: 'player-0', name: 'Anfitrion', ready: true },
    ...Array.from(room.guests.keys())
      .sort((a, b) => Number(a.slice(7)) - Number(b.slice(7)))
      .map((id) => ({
        id,
        name: `Invitado ${id.slice(7)}`,
        ready: room.ready.has(id),
      })),
  ];
  const update = (room: Room) => {
    for (const ws of [room.host, ...room.guests.values()])
      send(ws, {
        type: 'roster',
        players: roster(room),
        capacity: room.capacity,
      });
  };
  const remove = (ws: WebSocket) => {
    alive.delete(ws);
    const member = members.get(ws);
    members.delete(ws);
    if (!member) return;
    const room = rooms.get(member.code);
    if (!room) return;
    if (member.role === 'host') {
      rooms.delete(member.code);
      for (const other of room.guests.values()) {
        members.delete(other);
        send(other, {
          type: 'left',
          message: 'El anfitrión salió de la sala.',
        });
        other.close(1000, 'Host left');
      }
    } else {
      room.lastActivity = Date.now();
      room.guests.delete(member.id);
      room.ready.delete(member.id);
      send(room.host, { type: 'peer-left', peerId: member.id });
      update(room);
    }
  };
  /** Passes game data between host and guest that cannot connect directly. */
  const relay = (member: Member, bytes: Buffer) => {
    const room = rooms.get(member.code);
    if (!room || bytes.length <= RELAY_HEADER) return;
    const hosting = member.role === 'host';
    const other = hosting ? room.guests.get(`player-${bytes[0]}`) : room.host;
    if (other?.readyState !== WebSocket.OPEN) return;
    // Nobody can speak for another player.
    if (!hosting) bytes[0] = Number(member.id.slice(7));
    if (bytes[1]! & RELAY_SKIPPABLE && other.bufferedAmount > RELAY_STATE_QUEUE)
      return;
    if (other.bufferedAmount > RELAY_MAX_QUEUE) {
      other.close(1008, 'Too slow');
      return;
    }
    other.send(bytes, { binary: true });
  };
  wsServer.on('connection', (ws) => {
    alive.add(ws);
    ws.on('pong', () => alive.add(ws));
    ws.on('error', () => remove(ws));
    ws.on('close', () => remove(ws));
    const timeout = setTimeout(() => {
      if (!members.has(ws)) ws.close(1008, 'Join timeout');
    }, 10_000);
    timeout.unref();
    let count = 0,
      relayed = 0,
      period = Date.now();
    ws.on('message', (raw, binary) => {
      if (Date.now() - period >= 1000) {
        period = Date.now();
        count = relayed = 0;
      }
      if (binary) {
        const bytes = raw as Buffer;
        relayed += bytes.length;
        const member = members.get(ws);
        if (!member || relayed > RELAY_BYTES_PER_SECOND) {
          ws.close(1008, 'Relay limit');
          return;
        }
        relay(member, bytes);
        return;
      }
      if ((raw as Buffer).length > 32_768) {
        ws.close(1009, 'Message too big');
        return;
      }
      if (++count > 300) {
        ws.close(1008, 'Rate limit');
        return;
      }
      let m;
      try {
        m = JSON.parse(raw.toString());
      } catch {
        ws.close(1008, 'Invalid JSON');
        return;
      }
      if (m?.version !== 2) {
        send(ws, {
          type: 'error',
          message: 'Versiones incompatibles. Recarga el juego.',
        });
        return;
      }
      const member = members.get(ws);
      if (!member) {
        if (m.type === 'create') {
          if (rooms.size >= (options.maxRooms ?? 100)) {
            send(ws, { type: 'error', message: 'Servidor de salas lleno.' });
            return;
          }
          let code: string;
          do {
            code = randomBytes(4).toString('hex').slice(0, 6).toUpperCase();
          } while (rooms.has(code));
          const capacity = m.capacity ?? 2;
          if (!Number.isInteger(capacity) || capacity < 1 || capacity > 13) {
            send(ws, { type: 'error', message: 'Capacidad invalida.' });
            return;
          }
          rooms.set(code, {
            host: ws,
            guests: new Map(),
            ready: new Set(),
            capacity,
            playing: false,
            lastActivity: Date.now(),
          });
          members.set(ws, { code, role: 'host', id: 'player-0' });
          send(ws, {
            type: 'joined',
            role: 'host',
            id: 'player-0',
            code,
            iceServers,
          });
          update(rooms.get(code)!);
        } else if (
          m.type === 'join' &&
          typeof m.code === 'string' &&
          /^[A-F0-9]{6}$/.test(m.code)
        ) {
          const room = rooms.get(m.code);
          if (!room) {
            send(ws, { type: 'error', message: 'No existe esa sala.' });
            return;
          }
          if (
            room.playing ||
            room.guests.size >= 9 ||
            room.guests.size + 1 >= room.capacity
          ) {
            send(ws, {
              type: 'error',
              message: room.playing
                ? 'La ronda ya comenzo. Entra desde el lobby.'
                : 'Sala llena.',
            });
            return;
          }
          let index = 1;
          while (room.guests.has(`player-${index}`)) index++;
          const id = `player-${index}`;
          room.guests.set(id, ws);
          members.set(ws, { code: m.code, role: 'guest', id });
          send(ws, {
            type: 'joined',
            role: 'guest',
            id,
            code: m.code,
            iceServers,
          });
          send(room.host, { type: 'peer', peerId: id });
          update(room);
        } else
          send(ws, {
            type: 'error',
            message: 'Introduce un código de seis caracteres.',
          });
        return;
      }
      const room = rooms.get(member.code);
      if (!room) return;
      room.lastActivity = Date.now();
      if (m.type === 'configure' && member.role === 'host') {
        if (
          Number.isInteger(m.capacity) &&
          m.capacity >=
            Math.max(
              1,
              ...[...room.guests.keys()].map((id) => Number(id.slice(7)) + 1),
            ) &&
          m.capacity <= 13 &&
          !room.playing
        ) {
          room.capacity = m.capacity;
          update(room);
        }
        return;
      }
      if (m.type === 'phase' && member.role === 'host') {
        room.playing = m.playing === true;
        send(ws, { type: 'phase', playing: room.playing });
        return;
      }
      if (
        m.type === 'ready' &&
        member.role === 'host' &&
        room.guests.has(m.peerId)
      ) {
        room.ready.add(m.peerId);
        update(room);
        return;
      }
      if (m.type === 'drop' && member.role === 'host') {
        room.guests.get(m.peerId)?.close(1000, 'Peer disconnected');
        return;
      }
      const other =
        member.role === 'host'
          ? room.guests.get(m.to ?? 'player-1')
          : room.host;
      if (!other) return;
      if (m.type === 'relay') send(other, { type: 'relay', from: member.id });
      else if (
        m.type === 'description' &&
        m.description &&
        typeof m.description.sdp === 'string' &&
        m.description.sdp.length <= 24000 &&
        m.description.type === (member.role === 'host' ? 'offer' : 'answer')
      )
        send(other, {
          type: 'description',
          from: member.id,
          description: m.description,
        });
      else if (
        m.type === 'ice' &&
        m.candidate &&
        typeof m.candidate.candidate === 'string' &&
        m.candidate.candidate.length < 4096
      )
        send(other, { type: 'ice', from: member.id, candidate: m.candidate });
    });
  });
  const heartbeat = setInterval(() => {
    for (const ws of wsServer.clients) {
      if (!alive.has(ws)) {
        ws.terminate();
        continue;
      }
      alive.delete(ws);
      ws.ping();
    }
    for (const room of rooms.values())
      if (
        !room.playing &&
        room.guests.size === 0 &&
        Date.now() - room.lastActivity > 600_000
      )
        room.host.close(1000, 'Room expired');
    for (const [address, rate] of upgrades)
      if (Date.now() - rate.time > 60_000) upgrades.delete(address);
  }, 20_000);
  heartbeat.unref();
  return {
    server,
    close: async () => {
      clearInterval(heartbeat);
      for (const ws of wsServer.clients) ws.terminate();
      await new Promise<void>((resolve) => wsServer.close(() => resolve()));
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
