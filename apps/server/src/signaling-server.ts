import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';

interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}
interface Room {
  host: WebSocket;
  guest: WebSocket | null;
  created: number;
}
interface Member {
  code: string;
  role: 'host' | 'guest';
}
export function createSignalingServer(
  options: {
    origins?: string[];
    iceServers?: IceServer[];
    maxRooms?: number;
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
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.writeHead(req.url === '/health' ? 200 : 404, {
      'Content-Type': 'application/json',
    });
    res.end(JSON.stringify({ service: 'Shit Happens signaling', version: 1 }));
  });
  const wsServer = new WebSocketServer({
    noServer: true,
    maxPayload: 16_384,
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
      !origins.has(req.headers.origin ?? '') ||
      ++rate.count > 30 ||
      wsServer.clients.size >= 220
    ) {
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
  const remove = (ws: WebSocket) => {
    alive.delete(ws);
    const member = members.get(ws);
    members.delete(ws);
    if (!member) return;
    const room = rooms.get(member.code);
    if (!room) return;
    rooms.delete(member.code);
    const other = member.role === 'host' ? room.guest : room.host;
    if (other) {
      members.delete(other);
      send(other, {
        type: 'left',
        message:
          member.role === 'host'
            ? 'El anfitrión salió de la sala.'
            : 'El invitado se desconectó.',
      });
      other.close(1000, 'Room closed');
    }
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
      period = Date.now();
    ws.on('message', (raw) => {
      if (Date.now() - period >= 1000) {
        period = Date.now();
        count = 0;
      }
      if (++count > 80) {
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
      if (m?.version !== 1) {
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
          rooms.set(code, { host: ws, guest: null, created: Date.now() });
          members.set(ws, { code, role: 'host' });
          send(ws, { type: 'joined', role: 'host', code, iceServers });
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
          if (room.guest) {
            send(ws, {
              type: 'error',
              message: 'La sala ya tiene dos jugadores.',
            });
            return;
          }
          room.guest = ws;
          members.set(ws, { code: m.code, role: 'guest' });
          send(ws, { type: 'joined', role: 'guest', code: m.code, iceServers });
          send(room.host, { type: 'peer' });
        } else
          send(ws, {
            type: 'error',
            message: 'Introduce un código de seis caracteres.',
          });
        return;
      }
      const room = rooms.get(member.code),
        other = member.role === 'host' ? room?.guest : room?.host;
      if (!other) return;
      if (
        m.type === 'description' &&
        m.description &&
        typeof m.description.sdp === 'string' &&
        m.description.sdp.length <= 12_000 &&
        m.description.type === (member.role === 'host' ? 'offer' : 'answer')
      )
        send(other, { type: 'description', description: m.description });
      else if (
        m.type === 'ice' &&
        m.candidate &&
        typeof m.candidate.candidate === 'string' &&
        m.candidate.candidate.length < 4096
      )
        send(other, { type: 'ice', candidate: m.candidate });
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
      if (!room.guest && Date.now() - room.created > 600_000)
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
