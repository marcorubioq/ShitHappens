import { useState, useEffect } from 'react';
import { DEFAULT_MATCH, validateMatch } from '@sh/shared';
import type { BotConfig } from '@sh/shared';
import type { LabController } from './controller';
import { PeerLobby } from './PeerLobby';

export function TrainingMenu({ controller }: { controller: LabController }) {
  const [network, setNetwork] = useState(() => controller.network());
  const [match, setMatch] = useState(() => ({
    ...(controller.training().options.match ?? DEFAULT_MATCH),
  }));
  const [bots, setBots] = useState(
    controller.training().options.arena === 'loot'
      ? controller.training().options.bots
      : 12,
  );
  const [arena, setArena] = useState<'flat' | 'vertical' | 'loot'>(
    controller.training().options.arena ?? 'vertical',
  );
  const [config, setConfig] = useState<BotConfig>({
    ...controller.training().options.botConfig,
  });
  const [capacity, setCapacity] = useState(network.settings?.capacity ?? 10);
  const humans = network.role ? (network.players?.length ?? 1) : 1;
  const actualBots = network.role === 'host' ? capacity - humans : bots;
  const roomSettings = {
    capacity,
    bots: capacity - humans,
    arena,
    botConfig: config,
    match,
  };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const timer = setInterval(() => setNetwork(controller.network()), 100);
    return () => clearInterval(timer);
  }, [controller]);
  useEffect(() => {
    if (network.role === 'host') {
      try {
        controller.configureRoom({
          capacity,
          bots: capacity - humans,
          arena,
          botConfig: config,
          match,
        });
      } catch {
        /* Invalid form values remain editable until start. */
      }
    }
  }, [controller, network.role, capacity, humans, arena, config, match]);
  async function start() {
    setBusy(true);
    setError('');
    try {
      validateMatch(match);
      await controller.startTraining(actualBots, config, arena, match);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo iniciar');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="menu-backdrop">
      <section
        className="training-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Lobby de partida"
      >
        <div className="eyebrow">
          LOBBY / {network.role ? 'SALA P2P' : 'PARTIDA LOCAL'}
        </div>
        <h1>
          El caos se comparte<span>.</span>
        </h1>
        <p>
          Configura tus rondas y entra a la arena.
          <br />
          Empuja, interrumpe y hazlos caer.
        </p>
        <PeerLobby
          controller={controller}
          network={network}
          settings={roomSettings}
        />
        {network.role !== 'guest' && (
          <>
            <div
              role="radiogroup"
              aria-label="Cantidad de bots"
              className="bot-picker"
            >
              {(network.role === 'host'
                ? Array.from({ length: 11 - humans }, (_, i) => i)
                : [0, 1, 2, 3, 6, 9, 12]
              ).map((count) => (
                <button
                  disabled={busy}
                  key={count}
                  type="button"
                  role="radio"
                  aria-checked={count === actualBots}
                  onClick={() =>
                    network.role === 'host'
                      ? setCapacity(humans + count)
                      : setBots(count)
                  }
                >
                  <b>{count}</b>
                  <span>{count === 1 ? 'bot' : 'bots'}</span>
                </button>
              ))}
            </div>
            <div
              role="radiogroup"
              aria-label="Escenario"
              className="arena-picker"
            >
              {(
                [
                  ['vertical', 'Arena abierta'],
                  ['flat', 'Plataforma de entrenamiento'],
                  ['loot', 'El Botin - greybox'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  role="radio"
                  aria-checked={arena === value}
                  disabled={busy}
                  className={arena === value ? 'selected' : 'secondary'}
                  onClick={() => {
                    setArena(value);
                    if (value === 'loot') {
                      setBots(3);
                      setMatch({ ...match, roundSeconds: 90 });
                    }
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="menu-hint">
              {network.role === 'host'
                ? `${humans} humanos + ${actualBots} bots = ${capacity} participantes. Máximo 10 humanos; entrada solo en lobby.`
                : bots === 0
                  ? 'Solo tú: practica a tu ritmo.'
                  : `Tú + ${bots} ${bots === 1 ? 'bot' : 'bots'}. Persecución, choques y caídas físicas.`}
            </p>
            <div className="round-settings">
              <label>
                Cantidad de rondas
                <input
                  aria-label="Cantidad de rondas"
                  type="number"
                  min={1}
                  max={9}
                  step={1}
                  value={Number.isFinite(match.rounds) ? match.rounds : ''}
                  disabled={busy}
                  onChange={(e) => {
                    setError('');
                    setMatch({ ...match, rounds: e.target.valueAsNumber });
                  }}
                />
              </label>
              <label>
                Tiempo por ronda · segundos
                <input
                  aria-label="Tiempo por ronda"
                  type="number"
                  min={30}
                  max={600}
                  step={30}
                  value={
                    Number.isFinite(match.roundSeconds)
                      ? match.roundSeconds
                      : ''
                  }
                  disabled={busy}
                  onChange={(e) => {
                    setError('');
                    setMatch({
                      ...match,
                      roundSeconds: e.target.valueAsNumber,
                    });
                  }}
                />
              </label>
            </div>
            {arena === 'loot' && (
              <p className="menu-hint" role="note">
                El Botin L2: F recoge una caca normal; cae al ser derribado. Sin
                entregas todavia. F6 cambia entre gameplay, isometrica, superior
                y libre.
              </p>
            )}
            <p className="menu-hint">
              Gana quien sume más puntos: 1 por KO y 1 por caca en la cabeza.
              Desempate por menos caídas; igualdad completa comparte puesto.
            </p>
            <details>
              <summary>Opciones de bots</summary>
              <label className="field">
                Reacción · s
                <input
                  aria-label="Reacción de bots"
                  type="number"
                  min="0"
                  max="1"
                  step="0.05"
                  value={config.reactionSeconds}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      reactionSeconds: e.target.valueAsNumber,
                    })
                  }
                />
              </label>
              <label className="field">
                Agresividad · 0–1
                <input
                  aria-label="Agresividad de bots"
                  type="number"
                  min="0"
                  max="1"
                  step="0.05"
                  value={config.aggression}
                  onChange={(e) =>
                    setConfig({ ...config, aggression: e.target.valueAsNumber })
                  }
                />
              </label>
              <label className="field">
                Semilla
                <input
                  aria-label="Semilla de bots"
                  type="number"
                  min="0"
                  max="4294967295"
                  step="1"
                  value={config.seed}
                  onChange={(e) =>
                    setConfig({ ...config, seed: e.target.valueAsNumber })
                  }
                />
              </label>
            </details>
            <button
              className="start-training"
              disabled={busy || (network.role === 'host' && !network.connected)}
              onClick={() => {
                void start();
              }}
            >
              {busy ? 'Preparando…' : 'Empezar partida'} <span>↗</span>
            </button>
            <p role="alert" className="debug-note">
              {error}
            </p>
          </>
        )}
        <p className="menu-controls">
          WASD · MOUSE CÁMARA · RUEDA ZOOM · Q / E / R SELECCIONAR · IZQ USAR
        </p>
        <a href="/?lab=fart" style={{ color: '#d9f76a' }}>
          Abrir Fart VFX Lab ↗
        </a>
      </section>
    </div>
  );
}
