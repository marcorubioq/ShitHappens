import { useEffect, useState } from 'react';
import { DebugPanel } from './DebugPanel';
import { TrainingMenu } from './TrainingMenu';
import { CombatHud } from './CombatHud';
import type { LabController } from './controller';
import { isEditing } from '../input/player-input';

const names = {
  grounded: 'En pie',
  airborne: 'En el aire',
  unstable: 'Inestable',
  downed: 'Derribado',
  recovering: 'Recuperando',
  fallen: 'Caída al vacío',
  hanging: 'Colgado del borde',
};
export function App({ controller }: { controller: LabController }) {
  const [session, setSession] = useState(() => controller.training());
  const [metrics, setMetrics] = useState(() => controller.metrics());
  const [paused, setPaused] = useState(false);
  const [debug, setDebug] = useState(false);
  const [menu, setMenu] = useState(() => controller.menuOpen());
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (
        event.code !== 'KeyH' ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        isEditing(event.target) ||
        controller.menuOpen()
      )
        return;
      event.preventDefault();
      setHidden((value) => !value);
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [controller]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSession(controller.training());
      setMetrics({ ...controller.metrics() });
      setPaused(controller.isPaused());
      setDebug(controller.debugOpen());
      setMenu(controller.menuOpen());
    }, 100);
    return () => window.clearInterval(timer);
  }, [controller]);
  const human = session.participants[0]!;
  const state = human.character;
  return (
    <div className={hidden && !menu ? 'game-ui ui-hidden' : 'game-ui'}>
      <header>
        <a className="wordmark" href="/">
          SHIT HAPPENS<span>PHYSICS FIRST.</span>
        </a>
        <span className="lab-badge">
          <span className="dot" /> LOCAL / ENTRENAMIENTO
        </span>
        {!menu && (
          <div className="header-actions">
            <button className="secondary" onClick={() => setHidden(true)}>
              H · Ocultar UI
            </button>
            <button
              className="secondary"
              onClick={() => controller.recenterCamera()}
            >
              C · Centrar cámara
            </button>
            <button className="secondary" onClick={() => controller.openMenu()}>
              Menú
            </button>
            <button
              className="secondary debug-toggle"
              onClick={() => controller.toggleDebug()}
            >
              F2 · Física
            </button>
          </div>
        )}
      </header>
      {!menu && hidden && (
        <button
          className="ui-restore secondary"
          onClick={() => setHidden(false)}
          aria-label="Mostrar interfaz"
        >
          H · Mostrar UI
        </button>
      )}
      {!menu && (
        <>
          <main className="lab-intro">
            <div className="eyebrow">
              {session.options.arena === 'vertical'
                ? 'H4 / ARENA VERTICAL'
                : 'H3 / COMBATE LOCAL'}
            </div>
            <h1>
              Un poco de peso.
              <br />
              Mucho caos<span>.</span>
            </h1>
            <p>
              Muévete. Persigue. Pierde el equilibrio.
              <br />
              {session.options.bots
                ? 'Los bots juegan con tus mismas reglas.'
                : 'Entrena a tu ritmo, sin bots.'}
            </p>
            <div className="key-guide">
              <p>
                <kbd>W A S D</kbd> Movimiento
              </p>
              <p>
                <kbd>ESPACIO</kbd> Saltar
              </p>
              <p>
                <kbd>CLIC DER ↔</kbd> Mantener para girar cámara
              </p>
              <p>
                <kbd>RUEDA</kbd> Acercar / alejar
              </p>
              <p>
                <kbd>C</kbd>Centrar detrás del personaje
              </p>
              <p>
                <kbd>I</kbd> Impulso de prueba
              </p>
              <p>
                <kbd>ESC</kbd> Cambiar bots
              </p>
            </div>
          </main>
          <div className="lab-actions">
            <button onClick={() => controller.impact()}>
              Probar impacto <span>↗</span>
            </button>
            <button className="secondary" onClick={() => controller.reset()}>
              Reiniciar
            </button>
            <button
              className="secondary"
              onClick={() => controller.togglePause()}
            >
              {paused ? 'Reanudar' : 'Pausar'}
            </button>
          </div>
          <aside className="character-status" aria-label="Estado del personaje">
            <div className="panel-heading">
              01 / ENTRENAMIENTO <span className="dot" />
            </div>
            <strong
              data-testid="state"
              data-state={human.respawning ? 'respawning' : state.state}
            >
              {paused
                ? 'En pausa'
                : human.respawning
                  ? `Vuelves en ${Math.ceil(human.respawnRemaining)} s`
                  : names[state.state]}
            </strong>
            <div className="position-readout">
              <span>
                X{' '}
                <output data-testid="position-x">
                  {state.body.position.x.toFixed(2)}
                </output>
              </span>
              <span>
                Y{' '}
                <output data-testid="height">
                  {state.body.position.y.toFixed(2)}
                </output>
              </span>
              <span>
                Z{' '}
                <output data-testid="position-z">
                  {state.body.position.z.toFixed(2)}
                </output>
              </span>
              <span>m</span>
            </div>
            <div className="tick">
              TICK <output data-testid="tick">{session.tick}</output> · SALTOS{' '}
              <output data-testid="jumps">{state.jumps}</output> ·{' '}
              {state.config.mode.toUpperCase()}
            </div>
            <div className="session-info">
              <span>
                <output data-testid="bot-count">{session.options.bots}</output>{' '}
                BOTS
              </span>
              <span>
                CAÍDAS <output data-testid="falls">{human.falls}</output>
              </span>
              <span>
                <output data-testid="generation">{human.generation}</output>{' '}
                RESP.
              </span>
            </div>
          </aside>
          <div className="participants" aria-label="Participantes">
            {session.participants.map((p) => (
              <span
                key={p.id}
                data-testid="participant"
                data-bot={p.isBot}
                style={{ borderColor: p.color }}
              >
                <i style={{ background: p.color }} />
                {p.name}
                {p.respawning ? ` · ${Math.ceil(p.respawnRemaining)} s` : ''}
              </span>
            ))}
          </div>
          <CombatHud
            controller={controller}
            combat={session.combat}
            respawning={
              human.respawning ||
              ['downed', 'recovering', 'fallen', 'hanging'].includes(
                state.state,
              )
            }
          />
          {state.grip?.ready && (
            <div className="ledge-hint" role="status">
              Espacio para subir
            </div>
          )}
          {session.arena && (
            <div className="arena-score" aria-label="KOs de la arena">
              {session.participants.map((p) => (
                <span key={p.id} style={{ color: p.color }}>
                  {p.name} <b data-testid={`kos-${p.id}`}>{p.kos ?? 0}</b>
                </span>
              ))}
              {session.arena.kos.slice(-1).map((ko) => (
                <small key={ko.id}>
                  {ko.attacker
                    ? `${session.participants.find((p) => p.id === ko.attacker)?.name ?? ko.attacker} sacó a ${session.participants.find((p) => p.id === ko.victim)?.name ?? ko.victim}`
                    : 'Caída sin atacante'}
                </small>
              ))}
            </div>
          )}
          {debug && (
            <DebugPanel
              controller={controller}
              snapshot={state}
              metrics={metrics}
              session={session}
            />
          )}
          <footer>
            <span>
              {session.arena ? 'H4 — ARENA VERTICAL' : 'H3 — COMBATE LOCAL'}
            </span>
            <span>
              Q / E / R SELECCIONAR · IZQ USAR · SHIFT PEO · DER CÁMARA
            </span>
            <span>60 Hz / RAPIER</span>
          </footer>
        </>
      )}
      {menu && <TrainingMenu controller={controller} />}
    </div>
  );
}
