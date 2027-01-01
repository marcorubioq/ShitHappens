import { useState } from 'react';
import type { ReactNode } from 'react';
import { CHARACTER_RANGES, DEFAULT_CHARACTER, parsePreset } from '@sh/shared';
import type {
  CharacterConfig,
  CharacterSnapshot,
  RagdollMode,
  TrainingSnapshot,
} from '@sh/shared';
import type { LabController, LabMetrics } from './controller';
import { BotDebug } from './BotDebug';
import { LootDebug } from './LootDebug';
import { CombatDebug } from './CombatDebug';

const fields: [
  Exclude<keyof CharacterConfig, 'mode'>,
  string,
  string,
  number,
][] = [
  ['mass', 'Masa del torso', 'kg', 1],
  ['speed', 'Velocidad objetivo', 'm/s', 0.1],
  ['acceleration', 'Aceleración máxima', 'm/s²', 0.5],
  ['braking', 'Frenado', '1/s', 0.5],
  ['jumpCoyoteTime', 'Margen tras borde', 's', 0.01],
  ['jumpBufferTime', 'Memoria de salto', 's', 0.01],
  ['moveResponse', 'Respuesta de movimiento', 's⁻¹', 0.5],
  ['reversalBraking', 'Freno al invertir', '×', 0.05],
  ['reboundAirControl', 'Control del rebote', '0–1', 0.05],
  ['airControl', 'Control aéreo', '0–1', 0.05],
  ['jumpHeight', 'Altura de salto', 'm', 0.01],
  ['jumpGravityScale', 'Rapidez del salto', '× gravedad', 0.1],
  ['aimTurnSpeed', 'Rapidez de giro al apuntar', 'x', 0.1],
  ['turnStrength', 'Respuesta de giro', 'N·m/rad', 5],
  ['turnDamping', 'Freno de giro', 'N·m·s/rad', 1],
  ['maxTurnTorque', 'Torque de giro máximo', 'N·m', 5],
  ['friction', 'Fricción', '0–1', 0.05],
  ['linearDamping', 'Amortiguación lineal', '1/s', 0.05],
  ['angularDamping', 'Amortiguación angular', '1/s', 0.1],
  ['slopeBalance', 'Apoyo en pendientes', 'x', 0.1],
  ['balanceStrength', 'Equilibrio', 'N·m', 5],
  ['balanceDamping', 'Freno angular', 'N·m·s', 1],
  ['maxTorque', 'Torque máximo', 'N·m', 5],
  ['recoverySeconds', 'Recuperación mínima', 's', 0.05],
  ['downSeconds', 'Derribo mínimo', 's', 0.1],
  ['impactGrace', 'Prioridad del impacto', 's', 0.05],
  ['limbStiffness', 'Resorte articulaciones', 'N·m/rad', 1],
  ['limbDamping', 'Amortiguación articulaciones', 'N·m·s/rad', 0.5],
];
export function DebugPanel({
  controller,
  snapshot,
  metrics,
  session,
  children,
}: {
  children?: ReactNode;
  controller: LabController;
  snapshot: CharacterSnapshot;
  metrics: LabMetrics;
  session: TrainingSnapshot;
}) {
  const [draft, setDraft] = useState<CharacterConfig>({ ...snapshot.config });
  const [preset, setPreset] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  // Guests do not receive these debug-only values.
  const guest = controller.network().role === 'guest';
  async function apply(config: CharacterConfig) {
    setBusy(true);
    try {
      await controller.applyConfig(config);
      setDraft(config);
      setMessage('Configuración aplicada. Laboratorio reiniciado.');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Configuración inválida',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="debug-panel" aria-label="Panel de física">
      <div className="panel-heading">
        F2 / PHYSICS LAB{' '}
        <button
          className="close"
          onClick={() => controller.toggleDebug()}
          aria-label="Cerrar panel"
        >
          ×
        </button>
      </div>
      {children}
      <div className="metrics">
        <span>
          FPS <b data-testid="fps">{metrics.fps.toFixed(0)}</b>
        </span>
        <span>
          FRAME <b>{metrics.frameMs.toFixed(2)} ms</b>
        </span>
        <span>
          STEP <b>{metrics.stepMs.toFixed(3)} ms</b>
        </span>
      </div>
      <p className="debug-note">
        Medias en ventanas de ~0,5 s de la pestaña visible; sin garantía de
        rendimiento.
      </p>
      <dl className="debug-stats">
        <div>
          <dt>Estado</dt>
          <dd data-testid="debug-state">{snapshot.state}</dd>
        </div>
        <div>
          <dt>Suelo / inclinación</dt>
          <dd>
            {snapshot.grounded ? 'sí' : 'no'} /{' '}
            {guest ? '—' : `${((snapshot.tilt * 180) / Math.PI).toFixed(1)}°`}
          </dd>
        </div>
        <div>
          <dt>Velocidad XYZ · m/s</dt>
          <dd>
            {Object.values(snapshot.body.velocity)
              .map((v) => v.toFixed(1))
              .join(' / ')}
          </dd>
        </div>
        <div>
          <dt>Fuerza XZ · N</dt>
          <dd>
            {guest
              ? '—'
              : `${snapshot.force.x.toFixed(0)} / ${snapshot.force.z.toFixed(0)}`}
          </dd>
        </div>
        <div>
          <dt>Cuerpos / articulaciones</dt>
          <dd>
            {snapshot.bodies} / {snapshot.joints}
          </dd>
        </div>
        <div>
          <dt>Error articulación · m</dt>
          <dd>{guest ? '—' : snapshot.jointError.toFixed(4)}</dd>
        </div>
      </dl>
      <label className="check">
        <input
          type="checkbox"
          onChange={(e) => controller.showColliders(e.target.checked)}
        />{' '}
        Mostrar colliders
      </label>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void apply(draft);
        }}
      >
        <label className="field">
          Ragdoll
          <select
            aria-label="Modo ragdoll"
            value={draft.mode}
            onChange={(e) =>
              setDraft({ ...draft, mode: e.target.value as RagdollMode })
            }
          >
            <option value="hybrid">Híbrido · recomendado</option>
            <option value="passive">Pasivo · comparación</option>
            <option value="active">Activo · experimental</option>
          </select>
        </label>
        {fields.map(([key, label, unit, step]) => (
          <label key={key} className="field">
            <span>
              {label} <small>{unit}</small>
            </span>
            <input
              aria-label={label}
              type="number"
              min={CHARACTER_RANGES[key][0]}
              max={CHARACTER_RANGES[key][1]}
              step={step}
              value={Number.isNaN(draft[key]) ? '' : draft[key]}
              onChange={(event) =>
                setDraft({ ...draft, [key]: event.target.valueAsNumber })
              }
            />
          </label>
        ))}
        <div className="panel-actions">
          <button disabled={busy} type="submit">
            Aplicar y reiniciar
          </button>
          <button
            disabled={busy}
            type="button"
            className="secondary"
            onClick={() => {
              void apply({ ...DEFAULT_CHARACTER });
            }}
          >
            Restaurar valores
          </button>
        </div>
      </form>
      <details>
        <summary>Preset JSON · versión 1</summary>
        <textarea
          aria-label="Preset JSON"
          rows={6}
          value={preset}
          onChange={(e) => setPreset(e.target.value)}
          spellCheck={false}
        />
        <div className="panel-actions">
          <button
            className="secondary"
            onClick={() =>
              setPreset(
                JSON.stringify(
                  { version: 1, character: snapshot.config },
                  null,
                  2,
                ),
              )
            }
          >
            Exportar JSON
          </button>
          <button
            disabled={busy}
            className="secondary"
            onClick={() => {
              try {
                const config = parsePreset(preset);
                void apply(config);
              } catch (error) {
                setMessage(
                  error instanceof Error ? error.message : 'JSON inválido',
                );
              }
            }}
          >
            Importar y reiniciar
          </button>
        </div>
      </details>
      <BotDebug controller={controller} session={session} />
      <CombatDebug controller={controller} combat={session.combat} />
      {import.meta.env.DEV && session.loot && (
        <LootDebug controller={controller} loot={session.loot} />
      )}
      <p role="status" className="debug-note">
        {message}
      </p>
    </section>
  );
}
