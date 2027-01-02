import { asset } from '../../asset';
import { levels, channels, volume } from '../../mixer';
import { useEffect, useState } from 'react';
import { NORMAL_LOOT_POINTS } from '@sh/shared';
import type { LabController } from '../controller';
import {
  LOOT_MAP_CARDS,
  MODES,
  STEPS,
  initialConfig,
  modeFor,
  roomSettings,
  minimumCapacity,
} from './catalog';
import type { Arena, MenuConfig, Screen } from './catalog';
import { Button, NumberControl } from './controls';
import { PlayersScreen } from './PlayersScreen';
import './menu.css';
function reducedPreference() {
  try {
    return localStorage.getItem('sh-v3-reduced-motion') === 'true';
  } catch {
    return false;
  }
}
export function MenuV3({ controller }: { controller: LabController }) {
  const [mix, setMix] = useState({ ...levels });
  const [network, setNetwork] = useState(() => controller.network());
  const [pad, setPad] = useState(() => controller.gamepad());
  const [config, setConfig] = useState<MenuConfig>(() =>
    initialConfig(controller.training(), controller.network().settings),
  );
  const [screen, setScreen] = useState<Screen>('home'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [reduced, setReduced] = useState(reducedPreference);
  const guest = network.role === 'guest';
  const active: MenuConfig =
    guest && network.settings
      ? {
          arena: network.settings.arena,
          lootMap: network.settings.lootMap,
          capacity: network.settings.capacity ?? network.settings.bots + 2,
          botConfig: network.settings.botConfig,
          match: network.settings.match,
        }
      : config;
  const roster =
    network.role && network.players?.length
      ? network.players.map((p) => p.id)
      : ['player-0'];
  const rosterKey = roster.join(',');
  const humans = roster.length;
  const mode = modeFor(active.arena),
    lootCard =
      active.arena === 'loot'
        ? (LOOT_MAP_CARDS.find((c) => c.id === (active.lootMap ?? 'factory')) ??
          LOOT_MAP_CARDS[0]!)
        : null,
    index = STEPS.indexOf(screen as (typeof STEPS)[number]),
    last = index === STEPS.length - 1;
  useEffect(() => {
    const timer = setInterval(() => {
      setNetwork(controller.network());
      setPad(controller.gamepad());
    }, 100);
    return () => clearInterval(timer);
  }, [controller]);
  useEffect(() => {
    if (network.role !== 'host') return;
    try {
      controller.configureRoom(
        roomSettings(config, humans, rosterKey.split(',')),
      );
    } catch {
      /* Invalid form fields remain editable until start. */
    }
  }, [controller, network.role, config, humans, rosterKey]);
  function go(next: Screen) {
    setError('');
    setScreen(next);
  }
  function back() {
    go(index > 0 ? STEPS[index - 1]! : 'home');
  }
  async function next() {
    if (index < 0 || busy) return;
    if (!last) {
      go(STEPS[index + 1]!);
      return;
    }
    if (guest) {
      setError('El anfitrión inicia la partida.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const settings = roomSettings(active, humans, roster);
      await controller.startTraining(
        settings.bots,
        settings.botConfig,
        settings.arena,
        settings.match,
        settings.arena === 'loot' ? settings.lootMap : undefined,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo iniciar.');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && screen !== 'home') {
        event.preventDefault();
        event.stopPropagation();
        setScreen(index > 0 ? STEPS[index - 1]! : 'home');
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [screen, index]);
  function choose(arena: Arena) {
    if (guest) return;
    setConfig((previous) =>
      previous.arena === arena
        ? previous
        : {
            ...previous,
            arena,
            ...(arena === 'loot'
              ? {
                  capacity: Math.max(minimumCapacity(roster), 4),
                  match: { ...previous.match, roundSeconds: 90 },
                }
              : {}),
          },
    );
  }
  function motion(value: boolean) {
    setReduced(value);
    try {
      localStorage.setItem('sh-v3-reduced-motion', String(value));
    } catch {
      /* Storage can be unavailable in private sessions. */
    }
  }
  return (
    <div
      data-screen={screen}
      className={`v3-menu ${reduced ? 'reduced' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Lobby de partida"
    >
      <div className="shell">
        {screen === 'home' && (
          <p
            className="gamepad-hint"
            role="status"
            aria-label="Estado del mando"
          >
            {pad.connected
              ? pad.supported
                ? 'Mando conectado | Stick o cruceta para mover | A siguiente | X atrás'
                : 'Mando sin mapeo estándar · Usa teclado y mouse'
              : 'Mando: conecta por USB/Bluetooth y pulsa un botón'}
          </p>
        )}
        {screen !== 'home' && (
          <header>
            <div className="brand">
              SHIT
              <br />
              <b>HAPPENS.</b>
            </div>
            {index >= 0 ? (
              <>
                <nav className="steps" aria-label="Progreso">
                  {STEPS.map((step, n) => (
                    <button
                      key={step}
                      type="button"
                      aria-label={`Paso ${n + 1}: ${['Partida', 'Jugadores'][n]}`}
                      aria-current={index === n ? 'step' : undefined}
                      className={
                        n === index ? 'current' : n < index ? 'past' : ''
                      }
                      disabled={n > index || busy}
                      onClick={() => go(step)}
                    />
                  ))}
                </nav>
                <span className="eyebrow">
                  {index + 1} / {STEPS.length}
                </span>
              </>
            ) : (
              <span className="eyebrow">MENÚ</span>
            )}
          </header>
        )}
        {screen === 'home' ? (
          <main className="main screen hero">
            <div>
              <div className="eyebrow">PARTY GAME / PRE-ALPHA</div>
              <h1>
                SHIT
                <br />
                <span className="accent">HAPPENS.</span>
              </h1>
              <div className="actions">
                <Button onClick={() => go('match')}>JUGAR</Button>
                <Button kind="secondary" onClick={() => go('settings')}>
                  OPCIONES
                </Button>
                <Button kind="ghost" onClick={() => go('credits')}>
                  CRÉDITOS
                </Button>
                {guest && network.phase === 'playing' && (
                  <Button
                    kind="secondary"
                    onClick={() => controller.resumeRoom()}
                  >
                    VOLVER A LA PARTIDA
                  </Button>
                )}
              </div>
            </div>
            <div className="hero-art">
              <img src={asset('/ui-v3/hero.svg')} alt="" />
            </div>
          </main>
        ) : (
          <main className="screen">
            {screen === 'match' && (
              <>
                <h1>
                  ARMA LA <span className="accent">PARTIDA.</span>
                </h1>
                <h2 className="eyebrow">Modo</h2>
                <div
                  className="cards modes"
                  role="radiogroup"
                  aria-label="Modo de juego"
                >
                  {MODES.map((m) => (
                    <button
                      type="button"
                      key={m.arena}
                      role="radio"
                      aria-label={m.name}
                      aria-checked={m.arena === active.arena}
                      className={`card ${m.arena === active.arena ? 'selected' : ''}`}
                      disabled={guest || busy}
                      tabIndex={m.arena === active.arena ? 0 : -1}
                      onKeyDown={(event) => {
                        const keys = [
                          'ArrowRight',
                          'ArrowDown',
                          'ArrowLeft',
                          'ArrowUp',
                          'Home',
                          'End',
                        ];
                        if (!keys.includes(event.key) || guest || busy) return;
                        event.preventDefault();
                        const current = MODES.findIndex(
                          (mode) => mode.arena === m.arena,
                        );
                        const next =
                          event.key === 'Home'
                            ? 0
                            : event.key === 'End'
                              ? MODES.length - 1
                              : (current +
                                  (event.key === 'ArrowLeft' ||
                                  event.key === 'ArrowUp'
                                    ? -1
                                    : 1) +
                                  MODES.length) %
                                MODES.length;
                        choose(MODES[next]!.arena);
                        const radios =
                          event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                            '[role=radio]',
                          );
                        radios?.[next]?.focus();
                      }}
                      onClick={() => choose(m.arena)}
                    >
                      <img src={asset(`/ui-v3/${m.art}.svg`)} alt="" />
                      <div>
                        <h3>{m.name}</h3>
                        <p>{m.description}</p>
                      </div>
                    </button>
                  ))}
                </div>
                <h2 className="eyebrow">Mapa</h2>
                <div className="cards maps" role="group" aria-label="Mapa">
                  {active.arena === 'loot' ? (
                    LOOT_MAP_CARDS.map((card) => (
                      <button
                        type="button"
                        key={card.id}
                        className={`card ${card.id === lootCard!.id ? 'selected' : ''}`}
                        aria-pressed={card.id === lootCard!.id}
                        aria-label={card.name}
                        disabled={guest || busy}
                        onClick={() =>
                          setConfig((previous) => ({
                            ...previous,
                            lootMap: card.id,
                          }))
                        }
                      >
                        <img src={asset(`/ui-v3/${card.image}.png`)} alt="" />
                        <h3>{card.name}</h3>
                      </button>
                    ))
                  ) : (
                    <div className="card selected">
                      <img
                        src={asset(`/ui-v3/map-${active.arena}.png`)}
                        alt=""
                      />
                      <h3>{mode.map}</h3>
                    </div>
                  )}
                </div>
                <h2 className="eyebrow">Duración</h2>
                <div className="controls">
                  <NumberControl
                    label="Cantidad de rondas"
                    value={active.match.rounds}
                    min={1}
                    max={9}
                    disabled={guest || busy}
                    onChange={(rounds) =>
                      setConfig({
                        ...config,
                        match: { ...config.match, rounds },
                      })
                    }
                  />
                  <NumberControl
                    label="Tiempo por ronda"
                    value={active.match.roundSeconds}
                    min={30}
                    max={600}
                    step={15}
                    disabled={guest || busy}
                    onChange={(roundSeconds) =>
                      setConfig({
                        ...config,
                        match: { ...config.match, roundSeconds },
                      })
                    }
                  />
                </div>
                <p className="note">
                  {active.arena === 'loot'
                    ? `F recoge la mercancía; en el celular se recoge al pasar sobre ella. Llévala a cualquiera de los dos baños: ${NORMAL_LOOT_POINTS} puntos. Cada KO y cada caca en la cabeza suman 1 punto. El empate se resuelve por entregas.`
                    : 'Cada KO y cada caca en la cabeza suman 1 punto. Desempate por menos caídas.'}
                </p>
              </>
            )}
            {screen === 'players' && (
              <PlayersScreen
                controller={controller}
                network={network}
                config={active}
                onChange={setConfig}
                busy={busy}
                match={`${mode.name} · ${lootCard?.name ?? mode.map} · ${active.match.rounds} × ${active.match.roundSeconds} s`}
              />
            )}
            {screen === 'settings' && (
              <>
                <h1>
                  OPCIONES<span className="accent">.</span>
                </h1>
                <div className="settings">
                  {(Object.keys(channels) as (keyof typeof channels)[]).map(
                    (key) => (
                      <label key={key}>
                        {channels[key]}
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={mix[key]}
                          aria-label={channels[key]}
                          onChange={(e) => {
                            volume(key, e.target.valueAsNumber);
                            setMix({ ...levels });
                          }}
                        />
                        <output>{mix[key]}%</output>
                      </label>
                    ),
                  )}
                  <label>
                    Reducir animaciones{' '}
                    <input
                      type="checkbox"
                      checked={reduced}
                      onChange={(e) => motion(e.target.checked)}
                    />
                  </label>
                  <p className="note">
                    WASD mueve · mouse gira cámara · rueda zoom · Q mea · E
                    vomita · R caga · clic izquierdo repite la última · Shift
                    dash · F recoge · H auxiliares · Tab marcador.
                  </p>
                  <p className="note">
                    En el celular: palanca izquierda mueve · arrastra a la
                    derecha para girar · toca una habilidad para lanzarla y
                    arrastra para apuntar.
                  </p>
                  <a href="/?lab=fart">Abrir Fart VFX Lab ↗</a>
                  <p className="note">
                    Durante la partida: F2 abre diagnóstico físico; F6 cambia
                    las vistas de El Botín. Pausa, reinicio y menú se conservan
                    en la interfaz auxiliar (H).
                  </p>
                </div>
              </>
            )}
            {screen === 'credits' && (
              <>
                <h1>
                  CRÉDITOS<span className="accent">.</span>
                </h1>
                <h2>SHIT HAPPENS</h2>
                <p>Juego de arena física en desarrollo.</p>
                <p className="note">
                  Interfaz V3 integrada desde la referencia proporcionada para
                  este proyecto.
                </p>
              </>
            )}
          </main>
        )}
        {(error || (network.phase === 'closed' && screen !== 'players')) && (
          <p role="alert" className="notice">
            {error || network.message}
          </p>
        )}
        <footer>
          {screen === 'home' ? (
            <>
              <span className="eyebrow">PRE-ALPHA / VERSIÓN {__BUILD__}</span>
              <span className="note">
                {network.role ? `SALA P2P · ${network.code}` : 'PARTIDA LOCAL'}
              </span>
            </>
          ) : (
            <>
              <Button
                kind="ghost"
                disabled={busy}
                onClick={back}
                menuAction="back"
              >
                ‹ ATRÁS
              </Button>
              {index >= 0 && (
                <Button
                  disabled={
                    busy ||
                    (last &&
                      (guest ||
                        (network.role === 'host' && !network.connected)))
                  }
                  menuAction={last ? 'start' : 'next'}
                  onClick={(event) => {
                    // CONTINUAR sits in the same place: its second click must not start.
                    if (!last || event.detail < 2) void next();
                  }}
                >
                  {busy ? 'PREPARANDO…' : last ? '¡A JUGAR!' : 'CONTINUAR ›'}
                </Button>
              )}
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
