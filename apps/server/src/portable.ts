import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { networkInterfaces } from 'node:os';
import { createSignalingServer } from './signaling-server';
const file = join(process.cwd(), 'config.json');
const config = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const port = Number(config.port ?? 8787);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('Puerto invalido en config.json');
const service = createSignalingServer({
  allowLoopbackOrigins: true,
  ...(config.iceServers ? { iceServers: config.iceServers } : {}),
  ...(config.origins ? { origins: config.origins } : {}),
});
service.server.on('error', (error) => {
  console.error('No se pudo abrir el servidor:', error.message);
  process.exitCode = 1;
  void service.close();
});
service.server.listen(port, '0.0.0.0', () => {
  console.log('SHIT HAPPENS - SERVIDOR DE SALAS P2P (10 HUMANOS)');
  console.log(
    'Deja esta ventana abierta. Todos deben usar la MISMA direccion.',
  );
  console.log(`En este PC: ws://127.0.0.1:${port}/signal`);
  for (const entries of Object.values(networkInterfaces()))
    for (const net of entries ?? [])
      if (net.family === 'IPv4' && !net.internal)
        console.log(`LAN/VPN: ws://${net.address}:${port}/signal`);
  console.log(
    'Internet: usar IP publica y redireccion de puerto TCP o una VPN compartida.',
  );
  console.log(
    'No se han cambiado el firewall ni el router. NAT restrictivo puede requerir TURN.',
  );
});
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => void service.close().then(() => process.exit(0)));
