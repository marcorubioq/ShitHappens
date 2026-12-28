import { useState } from 'react';
import { COMBAT_FIELDS, DEFAULT_COMBAT } from '@sh/shared';
import type { CombatConfig, CombatSnapshot } from '@sh/shared';
import type { LabController } from './controller';

export function CombatDebug({
  controller,
  combat,
}: {
  controller: LabController;
  combat: CombatSnapshot;
}) {
  const [draft, setDraft] = useState<CombatConfig>({ ...combat.config });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function apply(config: CombatConfig) {
    setBusy(true);
    try {
      await controller.applyCombatConfig(config);
      setDraft(config);
      setMessage('Combate aplicado a todos. Entrenamiento reiniciado.');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Parámetros inválidos',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="combat-debug">
      <summary>Combate · parámetros y cooldowns</summary>
      <p className="debug-note">
        Trampas activas: <b data-testid="trap-count">{combat.traps.length}</b>.
        Sin cuerpos físicos de partículas.
      </p>
      <table>
        <thead>
          <tr>
            <th>Jugador</th>
            <th>M / V / C / P · s</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(combat.actors).map(([id, s]) => (
            <tr key={id}>
              <td>{id}</td>
              <td>
                {Object.values(s.cooldowns)
                  .map((value) => value.toFixed(1))
                  .join(' / ')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void apply(draft);
        }}
      >
        {(Object.keys(COMBAT_FIELDS) as (keyof CombatConfig)[]).map((key) => {
          const [label, unit, min, max, step] = COMBAT_FIELDS[key];
          return (
            <label className="field" key={key}>
              <span>
                {label} <small>{unit}</small>
              </span>
              <input
                aria-label={label}
                type="number"
                value={Number.isNaN(draft[key]) ? '' : draft[key]}
                min={min}
                max={max}
                step={step}
                onChange={(e) =>
                  setDraft({ ...draft, [key]: e.target.valueAsNumber })
                }
              />
            </label>
          );
        })}
        <div className="panel-actions">
          <button disabled={busy} type="submit">
            Aplicar combate y reiniciar
          </button>
          <button
            disabled={busy}
            type="button"
            className="secondary"
            onClick={() => {
              void apply({ ...DEFAULT_COMBAT });
            }}
          >
            Restaurar combate
          </button>
        </div>
      </form>
      <p className="debug-note">{message}</p>
    </details>
  );
}
