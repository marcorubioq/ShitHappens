import { asset } from '../../asset';
import type { NetworkStatus, BotConfig } from '@sh/shared';
import type { LabController } from '../controller';
import type { MenuConfig } from './catalog';
import { roomSettings, minimumCapacity } from './catalog';
import { NumberControl } from './controls';
import { LookPicker } from './LookPicker';
import { RoomPanel } from './RoomPanel';
const MAX_PARTICIPANTS = 13;
export function PlayersScreen({
  controller,
  network,
  config,
  onChange,
  busy,
  match,
}: {
  controller: LabController;
  network: NetworkStatus;
  config: MenuConfig;
  onChange: (next: MenuConfig) => void;
  busy: boolean;
  match: string;
}) {
  const players = network.role
    ? (network.players ?? [])
    : [{ id: 'player-0', name: 'Tú', ready: true }];
  const minCapacity = minimumCapacity(players.map((p) => p.id));
  const humans = players.length || 1,
    bots = Number.isFinite(config.capacity)
      ? Math.max(0, config.capacity - humans)
      : 0,
    guest = network.role === 'guest';
  const capacity = Number.isInteger(config.capacity)
    ? Math.min(MAX_PARTICIPANTS, Math.max(minCapacity, config.capacity))
    : humans;
  const slots = Array.from({ length: capacity }, (_, index) => {
    const id = `player-${index}`,
      player = players.find((p) => p.id === id);
    return { id, player };
  });
  const field = (key: keyof BotConfig, value: number) =>
    onChange({ ...config, botConfig: { ...config.botConfig, [key]: value } });
  return (
    <>
      <h1>
        JUGADORES <span className="accent">Y BOTS.</span>
      </h1>
      <p className="match-line">{match}</p>
      <div className="lobby">
        <div>
          <NumberControl
            label="Bots disponibles"
            value={config.capacity - humans}
            min={minCapacity - humans}
            max={MAX_PARTICIPANTS - humans}
            disabled={guest || busy}
            onChange={(value) =>
              onChange({
                ...config,
                capacity: Number.isFinite(value)
                  ? Math.max(
                      minCapacity,
                      Math.min(MAX_PARTICIPANTS, Math.trunc(value) + humans),
                    )
                  : NaN,
              })
            }
          />
          <p data-testid="participant-summary">
            {humans} humano(s) + {bots} bots · {capacity} participantes.
          </p>
          <div className="slots" aria-label="Participantes de la sala">
            {slots.map(({ id, player }) => (
              <div
                key={id}
                className={`slot ${player ? 'human-slot' : ''}`}
                data-testid="lobby-slot"
                data-human={!!player}
              >
                <img
                  src={asset(`/ui-v3/${player ? 'human' : 'bot'}.svg`)}
                  alt=""
                />
                <span>
                  {player
                    ? id === (network.selfId ?? 'player-0')
                      ? 'TÚ'
                      : player.name.toUpperCase()
                    : `BOT ${Number(id.slice(7))}`}
                </span>
                {player && !player.ready && <small>Conectando…</small>}
              </div>
            ))}
            {/* Every place is drawn from the start, so adding bots moves nothing. */}
            {Array.from({ length: MAX_PARTICIPANTS - capacity }, (_, n) => (
              <div
                key={`empty-${n}`}
                className="slot empty"
                aria-hidden="true"
              />
            ))}
          </div>
          <details className="advanced">
            <summary>Opciones de bots</summary>
            <fieldset disabled={guest || busy}>
              <div className="controls">
                {(
                  [
                    ['reactionSeconds', 'Reacción de bots', 0, 1, 0.05],
                    ['aggression', 'Agresividad de bots', 0, 1, 0.05],
                    ['seed', 'Semilla de bots', 0, 4294967295, 1],
                  ] as const
                ).map(([key, label, min, max, step]) => (
                  <label key={key}>
                    {label}
                    <input
                      className="field-input"
                      aria-label={label}
                      type="number"
                      min={min}
                      max={max}
                      step={step}
                      value={
                        Number.isFinite(config.botConfig[key])
                          ? config.botConfig[key]
                          : ''
                      }
                      onChange={(e) => field(key, e.target.valueAsNumber)}
                    />
                  </label>
                ))}
              </div>
            </fieldset>
          </details>
        </div>
        <div>
          <LookPicker controller={controller} busy={busy} />
          <RoomPanel
            controller={controller}
            network={network}
            settings={() =>
              roomSettings(
                config,
                humans,
                players.map((p) => p.id),
              )
            }
          />
          {guest ? (
            <p className="note">El anfitrión configura e inicia la partida.</p>
          ) : (
            network.role === 'host' &&
            !network.connected && (
              <p className="note" role="status">
                Esperando la conexión de todos los jugadores.
              </p>
            )
          )}
        </div>
      </div>
    </>
  );
}
