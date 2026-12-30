import { useState } from 'react';
import type { NetworkStatus, RoomSettings } from '@sh/shared';
import type { LabController } from '../controller';
import {
  configuredSignalUrl,
  saveSignalUrl,
} from '../../networking/signal-url';
import { Button } from './controls';
export function RoomPanel({
  controller,
  network,
  settings,
}: {
  controller: LabController;
  network: NetworkStatus;
  settings: () => RoomSettings;
}) {
  const [server, setServer] = useState(configuredSignalUrl),
    [code, setCode] = useState(''),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  async function connect(create: boolean) {
    setBusy(true);
    setMessage('');
    try {
      saveSignalUrl(server);
      if (create) await controller.createRoom(settings());
      else await controller.joinRoom(code);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'No se pudo conectar.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(network.code);
      setMessage('Código copiado.');
    } catch {
      setMessage('Selecciona el código y cópialo manualmente.');
    }
  }
  return (
    <section aria-label="Sala P2P">
      <div className="invite-inline">
        <div>
          <span className="eyebrow">Juega con amigos · hasta 10 humanos</span>
          {network.role ? (
            <>
              <strong className="inline-code" data-testid="room-code">
                {network.code || '…'}
              </strong>
              <p>
                {network.code
                  ? 'Comparte este código. Entradas solo en el lobby.'
                  : 'Conectando con el servidor de salas…'}
              </p>
            </>
          ) : (
            <p>Los invitados reemplazan bots automáticamente.</p>
          )}
        </div>
        <div className="invite-actions">
          {network.role ? (
            <>
              <Button
                kind="secondary"
                disabled={!network.code}
                onClick={() => void copy()}
              >
                COPIAR CÓDIGO
              </Button>
              <Button
                kind="ghost"
                onClick={() => {
                  controller.leaveRoom();
                  setMessage('');
                }}
              >
                SALIR DE SALA
              </Button>
              {network.role === 'guest' && network.phase === 'playing' && (
                <Button onClick={() => controller.resumeRoom()}>
                  VOLVER A LA PARTIDA
                </Button>
              )}
            </>
          ) : (
            <>
              <Button
                kind="secondary"
                disabled={busy}
                onClick={() => void connect(true)}
              >
                CREAR SALA
              </Button>
              <div className="join-inline">
                <input
                  className="room-code"
                  value={code}
                  maxLength={6}
                  aria-label="Código de sala"
                  placeholder="CÓDIGO"
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) =>
                    setCode(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                    )
                  }
                />
                <Button
                  kind="ghost"
                  disabled={busy || code.length !== 6}
                  onClick={() => void connect(false)}
                >
                  UNIRSE
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
      {!network.role && (
        <details className="advanced">
          <summary>Servidor de salas</summary>
          <label>
            La misma dirección para todos
            <input
              className="field-input"
              aria-label="Servidor de salas"
              placeholder="Predeterminado · o ws://IP:8787/signal"
              value={server}
              onChange={(e) => setServer(e.target.value)}
            />
          </label>
          <p className="note">
            Deja vacío para usar el servidor de esta versión. Para el servidor
            portátil escribe su dirección.
          </p>
        </details>
      )}
      {network.role && (
        <p role="status" className="note room-status" data-testid="peer-status">
          {network.message}
        </p>
      )}
      {network.role && network.settings && (
        <p className="note">
          {network.settings.match.rounds} rondas ·{' '}
          {network.settings.match.roundSeconds} s por ronda ·{' '}
          {network.role === 'host' ? 'Anfitrión' : 'Invitado'}
        </p>
      )}
      {(message || network.phase === 'closed') && (
        <p
          role={network.phase === 'closed' ? 'alert' : 'status'}
          className="note notice"
        >
          {message || network.message}
        </p>
      )}
    </section>
  );
}
