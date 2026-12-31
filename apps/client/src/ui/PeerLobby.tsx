import { useState } from 'react';
import type { NetworkStatus, RoomSettings } from '@sh/shared';
import type { LabController } from './controller';
import { configuredSignalUrl, saveSignalUrl } from '../networking/signal-url';

export function PeerLobby({
  controller,
  network,
  settings,
}: {
  controller: LabController;
  network: NetworkStatus;
  settings?: RoomSettings;
}) {
  const [code, setCode] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [server, setServer] = useState(configuredSignalUrl);
  async function connect(create: boolean) {
    setBusy(true);
    setError('');
    try {
      saveSignalUrl(server);
      if (create) await controller.createRoom(settings);
      else await controller.joinRoom(code);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo abrir la sala.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="peer-lobby" aria-label="Sala P2P">
      <div className="eyebrow">P2P · HASTA 10 HUMANOS</div>
      {!network.role ? (
        <>
          <label className="field">
            Servidor de salas (el mismo para todos)
            <input
              aria-label="Servidor de salas"
              value={server}
              placeholder="ws://IP-DEL-ANFITRION:8787/signal"
              onChange={(e) => setServer(e.target.value)}
            />
          </label>
          <div className="peer-actions">
            <button
              className="secondary"
              disabled={busy}
              onClick={() => void connect(true)}
            >
              Crear sala
            </button>
            <input
              aria-label="Código de sala"
              placeholder="Código de sala"
              value={code}
              maxLength={6}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
            <button
              className="secondary"
              disabled={busy || code.length !== 6}
              onClick={() => void connect(false)}
            >
              Unirse
            </button>
          </div>
          <p>
            Hasta 10 humanos. Los invitados reemplazan bots; el creador simula
            la partida.
          </p>
        </>
      ) : (
        <>
          <div className="peer-actions">
            <strong data-testid="room-code">{network.code}</strong>
            <span>{network.role === 'host' ? 'Anfitrión' : 'Invitado'}</span>
            <button
              className="secondary"
              onClick={() => controller.leaveRoom()}
            >
              Salir de sala
            </button>
          </div>
          <p role="status" data-testid="peer-status">
            {network.message}
          </p>
          <ul aria-label="Jugadores de la sala">
            {network.players?.map((p) => (
              <li key={p.id}>
                {p.id === network.selfId ? 'Tú' : p.name} ·{' '}
                {p.ready ? 'Listo' : 'Conectando…'}
              </li>
            ))}
          </ul>
          {network.role === 'guest' && network.settings && (
            <p>
              {network.settings.bots} bots · {network.settings.match.rounds}{' '}
              rondas · {network.settings.match.roundSeconds} s por ronda
            </p>
          )}
          {network.role === 'guest' && network.phase === 'playing' && (
            <button onClick={() => controller.resumeRoom()}>
              Volver a la partida
            </button>
          )}
        </>
      )}
      {(error || network.phase === 'closed') && (
        <p role="alert">{error || network.message}</p>
      )}
    </section>
  );
}
