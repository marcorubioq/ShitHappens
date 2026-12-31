import { asset } from '../../asset';
import type { NetworkStatus, BotConfig } from '@sh/shared';
import { NORMAL_LOOT_POINTS } from '@sh/shared';
import type { LabController } from '../controller';
import type { MenuConfig } from './catalog';
import { roomSettings, minimumCapacity } from './catalog';
import { NumberControl } from './controls';
import { LookPicker } from './LookPicker';
import { RoomPanel } from './RoomPanel';
export function PlayersScreen({
  controller,
  network,
  config,
  onChange,
  busy,
}: {
  controller: LabController;
  network: NetworkStatus;
  config: MenuConfig;
  onChange: (next: MenuConfig) => void;
  busy: boolean;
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
    ? Math.min(13, Math.max(minCapacity, config.capacity))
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
            <img src={asset(`/ui-v3/${player ? 'human' : 'bot'}.svg`)} alt="" />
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
      </div>
      <LookPicker controller={controller} busy={busy} />
      <div className="controls">
        <NumberControl
          label="Bots disponibles"
          value={config.capacity - humans}
          min={minCapacity - humans}
          max={13 - humans}
          disabled={guest || busy}
          onChange={(value) =>
            onChange({
              ...config,
              capacity: Number.isFinite(value)
                ? Math.max(
                    minCapacity,
                    Math.min(13, Math.trunc(value) + humans),
                  )
                : NaN,
            })
          }
        />
        <div className="selector">
          <span className="eyebrow">Jugadores totales</span>
          <span className="num">{capacity}</span>
        </div>
      </div>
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
      {config.arena === 'loot' && (
        <p className="note">
          El Botín: F recoge una mercancía normal; en el celular se recoge al
          pasar sobre ella. Llévala a pie al círculo de cualquiera de los baños:
          se entrega automáticamente por {NORMAL_LOOT_POINTS} puntos. Se suelta
          al ser derribado.{' '}
          {capacity !== 4
            ? 'Este mapa se diseñó para 4 participantes; otras cantidades son experimentales.'
            : ''}
        </p>
      )}
      {guest && (
        <p className="note">El anfitrión configura e inicia la partida.</p>
      )}
    </>
  );
}
