import { useEffect, useState } from 'react';
import { DebugPanel } from './DebugPanel';
import { NetworkDebug } from './NetworkDebug';
import { MenuV3 } from './v3/MenuV3';
import { DeliveryBanner, LootHud } from './LootHud';
import { TouchHud } from './TouchHud';
import { CombatHud } from './CombatHud';
import type { LabController } from './controller';
import { isEditing } from '../input/player-input';
import { MatchHud, Scoreboard } from './Scoreboard';
import { MatchResults } from './MatchResults';
import './match.css';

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
  const [network, setNetwork] = useState(() => controller.network());
  const [hidden, setHidden] = useState(true);
  const [scoreboard, setScoreboard] = useState(false);
  const [mouseCaptured, setMouseCaptured] = useState(false);
  const [mouseFallback, setMouseFallback] = useState(false);
  const [inspection, setInspection] = useState('gameplay');
  const [pad, setPad] = useState(() => controller.gamepad());
  const [touchActive, setTouchActive] = useState(() =>
    controller.touch.active(),
  );
  useEffect(() => {
    const gamepadUi = (event: Event) => {
      const detail = (
        event as CustomEvent<{ scoreboard?: boolean; toggleHud?: boolean }>
      ).detail;
      if (controller.menuOpen()) return;
      if (detail.scoreboard !== undefined) setScoreboard(detail.scoreboard);
      if (detail.toggleHud) setHidden((value) => !value);
    };
    window.addEventListener('sh:gamepad-ui', gamepadUi);
    return () => window.removeEventListener('sh:gamepad-ui', gamepadUi);
  }, [controller]);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (
        event.code === 'Tab' &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        !isEditing(event.target) &&
        !controller.menuOpen() &&
        controller.training().match?.phase === 'playing'
      ) {
        event.preventDefault();
        setScoreboard(true);
        return;
      }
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
      controller.releaseMouse();
      setHidden((value) => !value);
    }
    window.addEventListener('keydown', key);
    const release = (event: KeyboardEvent) => {
      if (event.code === 'Tab') setScoreboard(false);
    };
    const blur = () => setScoreboard(false);
    window.addEventListener('keyup', release);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', release);
      window.removeEventListener('blur', blur);
    };
  }, [controller]);
  useEffect(() => {
    let lastHudRevision = controller.hudRevision();
    let wasMenu = controller.menuOpen(),
      lastTick = controller.training().tick,
      lastRound = controller.training().match?.round;
    const timer = window.setInterval(() => {
      const next = controller.training(),
        open = controller.menuOpen();
      if (
        controller.hudRevision() !== lastHudRevision ||
        (wasMenu && !open) ||
        next.tick < lastTick ||
        next.match?.round !== lastRound
      ) {
        setHidden(true);
        setScoreboard(false);
      }
      lastHudRevision = controller.hudRevision();
      wasMenu = open;
      lastTick = next.tick;
      lastRound = next.match?.round;
      setSession(next);
      setInspection(
        document.querySelector<HTMLCanvasElement>('#scene canvas')?.dataset
          .inspection ?? 'gameplay',
      );
      setMouseCaptured(!!document.pointerLockElement);
      setMouseFallback(
        document.querySelector<HTMLCanvasElement>('#scene canvas')?.dataset
          .cameraFallback === 'true',
      );
      setNetwork(controller.network());
      setPad(controller.gamepad());
      setTouchActive(controller.touch.active());
      setMetrics({ ...controller.metrics() });
      setPaused(controller.isPaused());
      setDebug(controller.debugOpen());
      setMenu(open);
      if (open || controller.training().match?.phase !== 'playing')
        setScoreboard(false);
    }, 100);
    return () => window.clearInterval(timer);
  }, [controller]);
  const diagnostics = debug ? controller.networkDiagnostics?.() : undefined;
  const networkDebug = diagnostics && (
    <NetworkDebug diagnostics={diagnostics} metrics={metrics} />
  );
  const networkOverlay = networkDebug && (
    <aside className="debug-panel network-debug-overlay">
      <div className="panel-heading">
        F2
        <button
          className="close"
          onClick={() => controller.toggleDebug()}
          aria-label="Cerrar diagnóstico P2P"
        >
          ×
        </button>
      </div>
      {networkDebug}
    </aside>
  );
  if (menu)
    return (
      <>
        <MenuV3 controller={controller} />
        {networkOverlay}
      </>
    );
  const touch = touchActive && !pad.active;
  const human = session.participants[0]!;
  const state = human.character;
  if (!menu && session.match && session.match.phase !== 'playing')
    return (
      <MatchResults
        key={`${session.match.round}-${session.match.phase}`}
        match={session.match}
        looks={session.options.looks}
        controller={controller}
      />
    );
  return (
    <div
      className={`game-ui${hidden || touch ? ' ui-hidden' : ''}${touch ? ' touch-ui' : ''}`}
    >
      {(network.role === 'guest' || hidden) && networkOverlay}
      <header>
        <a className="wordmark" href="/">
          SHIT HAPPENS<span>PHYSICS FIRST.</span>
        </a>
        <span className="lab-badge">
          <span className="dot" />{' '}
          {network.role
            ? `P2P / ${network.role === 'host' ? 'ANFITRIÓN' : 'INVITADO'}`
            : 'LOCAL / ENTRENAMIENTO'}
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
      {!menu && hidden && !touch && (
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
          {!touch && (
            <div className="mouse-camera-hint">
              {pad.active
                ? 'Mando · sticks: mover / mirar · A/✕: saltar · X/□: agarrar · Start: menú'
                : session.options.arena === 'loot' && inspection !== 'gameplay'
                  ? `Inspeccion: ${inspection} - F6 siguiente vista`
                  : mouseFallback
                    ? 'Mouse libre dentro de la ventana · Rueda: zoom · Esc: menú'
                    : mouseCaptured
                      ? 'Mouse: mirar · Rueda: zoom · Esc: menú'
                      : 'Clic en el escenario para controlar la cámara'}
            </div>
          )}
          {(mouseCaptured || mouseFallback || pad.active || touch) && (
            <div className="camera-reticle" aria-hidden="true" />
          )}
          {session.start &&
            (session.start.remainingSeconds > 0 ||
              session.start.goSeconds > 0) && (
              <div
                className="start-countdown"
                role="status"
                aria-label="Inicio de ronda"
              >
                {session.start.remainingSeconds > 0
                  ? Math.ceil(session.start.remainingSeconds)
                  : '¡YA!'}
              </div>
            )}
          <LootHud session={session} gamepad={pad.active} touch={touch} />
          <DeliveryBanner session={session} />
          {session.match && (
            <MatchHud
              match={session.match}
              touch={touch}
              showScoreboard={() => setScoreboard((v) => !v)}
            />
          )}
          {scoreboard && session.match && (
            <Scoreboard
              match={session.match}
              touch={touch}
              close={() => setScoreboard(false)}
            />
          )}
          <main className="lab-intro">
            <div className="eyebrow">
              {session.options.arena === 'loot'
                ? 'EL BOTIN / GREYBOX LOCAL - F6 VISTAS'
                : session.options.arena === 'vertical'
                  ? 'H4 / ARENA ABIERTA'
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
              {network.role
                ? 'Partida compartida con un amigo.'
                : session.options.bots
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
                <kbd>MOUSE ↔</kbd> Mirar libremente
              </p>
              <p>
                <kbd>RUEDA</kbd> Acercar / alejar
              </p>
              <p>
                <kbd>C</kbd>Centrar detrás del personaje
              </p>
              <p>
                <kbd>SHIFT</kbd> Impulso rápido
              </p>
              <p>
                <kbd>F</kbd> Agarrar o recoger la caca
              </p>
              <p>
                <kbd>Q E R</kbd> Orina, vómito o trampa
              </p>
              <p>
                <kbd>CLIC</kbd> Usar la elegida
              </p>
              <p>
                <kbd>TAB</kbd> Marcador
              </p>
              <p>
                <kbd>H</kbd> Ocultar la interfaz
              </p>
              <p>
                <kbd>F11</kbd> Pantalla completa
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
            <button
              disabled={network.role === 'guest'}
              onClick={() => controller.impact()}
            >
              Probar impacto <span>↗</span>
            </button>
            <button
              disabled={network.role === 'guest'}
              className="secondary"
              onClick={() => controller.reset()}
            >
              Reiniciar
            </button>
            <button
              disabled={network.role === 'guest'}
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
            respawning={human.respawning}
            touch={touch}
          />
          {touch && (
            <TouchHud
              controller={controller}
              combat={session.combat}
              respawning={human.respawning}
            />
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
          {debug && network.role !== 'guest' && (
            <DebugPanel
              controller={controller}
              snapshot={state}
              metrics={metrics}
              session={session}
            >
              {networkDebug}
            </DebugPanel>
          )}
          <footer>
            <span>
              {session.options.arena === 'loot'
                ? 'EL BOTIN - GREYBOX'
                : session.arena
                  ? 'H4 — ARENA ABIERTA'
                  : 'H3 — COMBATE LOCAL'}
            </span>
            <span>
              Q / E / R SELECCIONAR · IZQ USAR · SHIFT PEO · MOUSE CÁMARA
            </span>
            <span>60 Hz / RAPIER</span>
          </footer>
        </>
      )}
    </div>
  );
}
