import { useState } from 'react';
import type { BotConfig, TrainingSnapshot } from '@sh/shared';
import type { LabController } from './controller';

export function BotDebug({
  controller,
  session,
}: {
  controller: LabController;
  session: TrainingSnapshot;
}) {
  const [config, setConfig] = useState<BotConfig>({
    ...session.options.botConfig,
  });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function apply() {
    setBusy(true);
    try {
      await controller.startTraining(session.options.bots, config);
      setMessage(
        'Bots reiniciados con los mismos parámetros físicos del jugador.',
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Parámetros inválidos',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="Estado de bots" className="bot-debug">
      <div className="panel-heading">IA / {session.options.bots} BOTS</div>
      <table>
        <thead>
          <tr>
            <th>Bot</th>
            <th>Estado</th>
            <th>Objetivo</th>
            <th>Rerutas</th>
          </tr>
        </thead>
        <tbody>
          {session.participants
            .filter((p) => p.isBot)
            .map((p) => (
              <tr key={p.id} data-testid="bot-debug-row">
                <td style={{ color: p.color }}>{p.name}</td>
                <td>{p.bot?.state ?? '—'}</td>
                <td>
                  {session.participants.find(
                    (other) => other.id === p.bot?.target,
                  )?.name ??
                    (session.loot?.items.some((i) => i.id === p.bot?.target)
                      ? 'Caca normal'
                      : '—')}
                </td>
                <td>{p.bot ? (p.bot.routeChanges ?? 0) : '—'}</td>
              </tr>
            ))}
        </tbody>
      </table>
      <p className="debug-note">
        Decisiones a {config.decisionHz} Hz nominales. Reacción y agresividad
        cambian decisiones; masa, fuerzas y velocidad son iguales.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void apply();
        }}
      >
        <label className="field">
          Reacción · s
          <input
            aria-label="Reacción IA"
            type="number"
            min="0"
            max="1"
            step="0.05"
            value={config.reactionSeconds}
            onChange={(e) =>
              setConfig({ ...config, reactionSeconds: e.target.valueAsNumber })
            }
          />
        </label>
        <label className="field">
          Agresividad · 0–1
          <input
            aria-label="Agresividad IA"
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
          Decisiones · Hz
          <input
            aria-label="Frecuencia IA"
            type="number"
            min="5"
            max="10"
            step="1"
            value={config.decisionHz}
            onChange={(e) =>
              setConfig({ ...config, decisionHz: e.target.valueAsNumber })
            }
          />
        </label>
        <label className="field">
          Margen de borde · m
          <input
            aria-label="Margen de borde IA"
            type="number"
            min="1.5"
            max="4"
            step="0.1"
            value={config.edgeMargin}
            onChange={(e) =>
              setConfig({ ...config, edgeMargin: e.target.valueAsNumber })
            }
          />
        </label>
        <button disabled={busy} type="submit" className="secondary">
          Aplicar bots y reiniciar
        </button>
      </form>
      <p className="debug-note">{message}</p>
    </section>
  );
}
