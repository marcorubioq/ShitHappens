import { useState } from 'react';
import type { NetworkStatus } from '@sh/shared';
import type { LabController } from './controller';

export function PeerLobby({
  controller,
  network,
}: {
  controller: LabController;
  network: NetworkStatus;
}) {
  const [code, setCode] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function connect(create: boolean) {
    setBusy(true);
    setError('');
    try {
      if (create) await controller.createRoom();
      else await controller.joinRoom(code);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo abrir la sala.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="peer-lobby" aria-label="Sala P2P">
      <div className="eyebrow">JUGAR CON UN AMIGO · P2P</div>
      {!network.role ? (
        <>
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
            Dos jugadores. El creador simula la partida y configura las rondas.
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
