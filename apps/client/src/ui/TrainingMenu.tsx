import { useState } from 'react';
import type { BotConfig } from '@sh/shared';
import type { LabController } from './controller';

export function TrainingMenu({ controller }: { controller: LabController }) {
  const [bots, setBots] = useState(3);
  const [arena, setArena] = useState<'flat' | 'vertical'>('vertical');
  const [config, setConfig] = useState<BotConfig>({
    ...controller.training().options.botConfig,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function start() {
    setBusy(true);
    setError('');
    try {
      await controller.startTraining(bots, config, arena);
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
        aria-label="Entrenamiento"
      >
        <div className="eyebrow">H4 / ARENA Y COMBATE LOCAL</div>
        <h1>
          El caos se comparte<span>.</span>
        </h1>
        <p>
          Prueba las cuatro habilidades con hasta tres bots.
          <br />
          Empuja, interrumpe y hazlos caer.
        </p>
        <div
          role="radiogroup"
          aria-label="Cantidad de bots"
          className="bot-picker"
        >
          {[0, 1, 2, 3].map((count) => (
            <button
              disabled={busy}
              key={count}
              type="button"
              role="radio"
              aria-checked={count === bots}
              onClick={() => setBots(count)}
            >
              <b>{count}</b>
              <span>{count === 1 ? 'bot' : 'bots'}</span>
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Escenario" className="arena-picker">
          {(
            [
              ['vertical', 'Arena vertical'],
              ['flat', 'Plataforma de entrenamiento'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              role="radio"
              aria-checked={arena === value}
              disabled={busy}
              className={arena === value ? 'selected' : 'secondary'}
              onClick={() => setArena(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="menu-hint">
          {bots === 0
            ? 'Solo tú: practica a tu ritmo.'
            : `Tú + ${bots} ${bots === 1 ? 'bot' : 'bots'}. Persecución, choques y caídas físicas.`}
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
          disabled={busy}
          onClick={() => {
            void start();
          }}
        >
          {busy ? 'Preparando…' : 'Empezar entrenamiento'} <span>↗</span>
        </button>
        <p role="alert" className="debug-note">
          {error}
        </p>
        <p className="menu-controls">
          WASD · Q / E / R SELECCIONAR · IZQ USAR · DER CÁMARA
        </p>
        <a href="/?lab=fart" style={{ color: '#d9f76a' }}>
          Abrir Fart VFX Lab ↗
        </a>
      </section>
    </div>
  );
}
