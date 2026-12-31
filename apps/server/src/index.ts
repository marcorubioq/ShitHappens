import { fileURLToPath } from 'node:url';
import { gameFiles } from './game-files';
import { createSignalingServer } from './signaling-server';

const port = Number(process.env.P2P_PORT ?? process.env.PORT ?? 8787),
  host = process.env.P2P_HOST ?? '127.0.0.1';
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new RangeError('Invalid P2P_PORT or PORT');
const iceServers = process.env.P2P_ICE_SERVERS_JSON
  ? JSON.parse(process.env.P2P_ICE_SERVERS_JSON)
  : undefined;
const origins = process.env.P2P_ALLOWED_ORIGINS?.split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const game = gameFiles(
  fileURLToPath(new URL('../../client/dist', import.meta.url)),
);
// Render sets this to the service's public address, where the game is served.
const publicUrl = process.env.RENDER_EXTERNAL_URL;
const signaling = createSignalingServer({
  game,
  allowLoopbackOrigins: process.env.P2P_ALLOW_LOOPBACK_ORIGINS === '1',
  ...(iceServers ? { iceServers } : {}),
  ...(origins || publicUrl
    ? { origins: [...(origins ?? []), ...(publicUrl ? [publicUrl] : [])] }
    : {}),
});
signaling.server.listen(port, host, () =>
  process.stdout.write(
    `P2P signaling listening on ${host}:${port}${game ? ', with the game' : ''}\n`,
  ),
);
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => void signaling.close().then(() => process.exit(0)));
