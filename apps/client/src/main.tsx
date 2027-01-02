/// <reference lib="dom" />
import './style.css';
import { gameSound } from './game-sound';
import { createRoot } from 'react-dom/client';
import { LocalGameSession, FixedStepper } from '@sh/simulation';
import { DEFAULT_MATCH, validateRoomSettings } from '@sh/shared';
import type {
  CharacterConfig,
  TrainingOptions,
  CombatConfig,
} from '@sh/shared';
import { createScene } from './rendering/scene';
import { interpolateTraining } from './rendering/interpolate-snapshot';
import { createPlayerInput } from './input/player-input';
import { App } from './ui/App';
import type { LabController, LabMetrics } from './ui/controller';
import { savedLook, saveLook } from './look';
import { wakeSignalServer } from './networking/signal-url';
import { PeerGame } from './networking/peer-game';
import { createGamepadControls } from './input/gamepad-controls';
import { createTouchControls, enterFullscreen } from './input/touch-controls';
import { toggleFullscreenKey } from './input/fullscreen-key';

/** Guests glide to each new state over the usual gap between two of them. */
const REMOTE_BLEND_MS = 50;

async function start() {
  const container = document.querySelector<HTMLElement>('#scene');
  const ui = document.querySelector<HTMLElement>('#ui');
  if (!container || !ui) throw new Error('Missing application containers');
  let simulation = await LocalGameSession.create({ bots: 0 });
  let view: ReturnType<typeof createScene>;
  try {
    view = createScene(
      container,
      simulation.config,
      simulation.options.arena ?? 'flat',
      1,
      simulation.options.lootMap,
    );
  } catch (error) {
    simulation.dispose();
    throw error;
  }
  let stepper = new FixedStepper(simulation.config.fixedDelta);
  let currentSnapshot = simulation.snapshot();
  let previousSnapshot = currentSnapshot;
  function syncPresentation() {
    currentSnapshot = simulation.snapshot();
    previousSnapshot = currentSnapshot;
  }
  let paused = false;
  let menu = true;
  let hudRevision = 0;
  let debug = false;
  let colliders = false;
  let previousTime = performance.now();
  let frame = 0;
  let disposed = false;
  let revision = 0;
  const metrics: LabMetrics = {
    fps: 0,
    frameMs: 0,
    stepMs: 0,
    frames: 0,
    cappedFrames: 0,
  };
  let sampleTime = 0;
  let sampleFrames = 0;
  let sampleFramePeakMs = 0;
  let sampleRemoteFrames = 0;
  let sampleRemoteGapMs = 0;
  let stepTime = 0;
  let steps = 0;
  let skipUnlock = false,
    wasLocked = false;
  let windowFocused = document.hasFocus();
  // F11 on a PC goes through the page's own full screen.
  window.addEventListener('keydown', (event) => {
    toggleFullscreenKey(event, document);
  });
  function releaseMouse() {
    if (document.pointerLockElement) {
      skipUnlock = true;
      document.exitPointerLock();
    }
  }
  let look = savedLook();
  let remoteMode = false,
    remotePaused = false,
    receipt = 0,
    lastGuestSend = 0;
  const peer = new PeerGame({
    look: () => look,
    frame(frame, start) {
      if (!start && !remoteMode) return;
      if (start) {
        hudRevision++;
        releaseMouse();
        const nextView = createScene(
          container!,
          frame.snapshot.participants[0]!.character.config,
          frame.snapshot.options.arena ?? 'flat',
          frame.snapshot.participants.length,
          frame.snapshot.options.lootMap,
        );
        view.dispose();
        view = nextView;
        remoteMode = true;
        menu = false;
        paused = false;
        input.clear();
        previousSnapshot = frame.snapshot;
      }
      const receivedAt = performance.now();
      // Continue from what is on screen: states never arrive perfectly spaced,
      // and starting from the last one would make everybody jump.
      if (!start)
        previousSnapshot = interpolateTraining(
          previousSnapshot,
          currentSnapshot,
          Math.min(1, (receivedAt - receipt) / REMOTE_BLEND_MS),
        );
      currentSnapshot = frame.snapshot;
      if (start || remotePaused || frame.paused || menu || document.hidden) {
        sampleRemoteFrames = sampleRemoteGapMs = 0;
      } else {
        sampleRemoteFrames++;
        sampleRemoteGapMs = Math.max(sampleRemoteGapMs, receivedAt - receipt);
      }
      remotePaused = frame.paused;
      receipt = receivedAt;
      if (currentSnapshot.match?.phase !== 'playing') input.clear();
    },
    roster() {
      if (peer.room.snapshot().role !== 'host' || menu) return;
      simulation.setHumanControllers(
        peer.room.snapshot().players!.map((p) => p.id),
      );
      syncPresentation();
      broadcast();
    },
    lobby() {
      menu = true;
      input.clear();
      previousSnapshot = currentSnapshot;
    },
    closed() {
      remoteMode = false;
      remotePaused = false;
      menu = true;
      paused = false;
      input.clear();
      peer.clearInputs();
      syncPresentation();
      stepper.reset();
    },
  });
  const host = () => peer.room.snapshot().role === 'host';
  const guest = () => peer.room.snapshot().role === 'guest';
  const broadcast = (start = false) =>
    peer.broadcast(
      currentSnapshot,
      paused || menu || document.hidden,
      start,
      !start,
    );
  async function replaceSession(
    options: TrainingOptions,
    config: Readonly<CharacterConfig>,
    combatConfig: Readonly<CombatConfig> = simulation.combatConfig,
  ): Promise<boolean> {
    const version = ++revision;
    const next = await LocalGameSession.create(options, config, combatConfig);
    if (disposed || version !== revision) {
      next.dispose();
      return false;
    }
    let nextView: ReturnType<typeof createScene>;
    try {
      nextView = createScene(
        container!,
        next.config,
        next.options.arena ?? 'flat',
        (next.options.humans ?? 1) + next.options.bots,
        next.options.lootMap,
      );
    } catch (error) {
      next.dispose();
      throw error;
    }
    simulation.dispose();
    view.dispose();
    simulation = next;
    hudRevision++;
    view = nextView;
    stepper = new FixedStepper(next.config.fixedDelta);
    syncPresentation();
    input.clear();
    previousTime = performance.now();
    sampleTime = sampleFrames = stepTime = steps = 0;
    sampleFramePeakMs = sampleRemoteFrames = sampleRemoteGapMs = 0;
    return true;
  }
  const input = createPlayerInput({
    gameplayEnabled: () => !menu,
    toggleDebug: () => controller.toggleDebug(),
    reset: () => controller.reset(),
    impact: () => controller.impact(),
    menu: () => controller.openMenu(),
    channeling: () =>
      !!currentSnapshot.combat.actors[currentSnapshot.participants[0]!.id]
        ?.channeling,
  });
  const touch = createTouchControls({
    input,
    gameplay: () => !controller.isPaused() && !view.inspecting,
    lootInReach: () =>
      !!currentSnapshot.loot?.targets[currentSnapshot.participants[0]!.id],
    look: (dx, dy) => view.orbitDrag(dx, dy),
  });
  const controller: LabController = {
    touch,
    look: () => look,
    chooseLook(next) {
      saveLook((look = next));
      if (guest()) peer.sendLook(next);
    },
    hudRevision: () => hudRevision,
    releaseMouse,
    network: () => peer.room.snapshot(),
    networkDiagnostics: () => peer.room.diagnostics(),
    async createRoom(settings) {
      peer.reset();
      await peer.room.open(
        'host',
        '',
        settings ?? {
          capacity: 10,
          bots: 9,
          arena: simulation.options.arena ?? 'vertical',
          ...(simulation.options.lootMap
            ? { lootMap: simulation.options.lootMap }
            : {}),
          botConfig: { ...simulation.options.botConfig },
          match: simulation.options.match ?? DEFAULT_MATCH,
        },
      );
    },
    async joinRoom(code) {
      peer.reset();
      await peer.room.open('guest', code);
    },
    leaveRoom() {
      peer.room.leave();
      peer.reset();
      simulation.setHumanControllers(['player-0']);
      remoteMode = false;
      remotePaused = false;
      menu = true;
      paused = false;
      input.clear();
      syncPresentation();
      stepper.reset();
    },
    configureRoom(settings) {
      validateRoomSettings(settings);
      if (host()) peer.room.configure(settings);
    },
    resumeRoom() {
      if (guest() && peer.room.snapshot().phase === 'playing') {
        menu = false;
        input.clear();
      }
    },
    snapshot: () => currentSnapshot.participants[0]!.character,
    training: () => currentSnapshot,
    metrics: () => metrics,
    menuOpen: () => menu,
    openMenu() {
      releaseMouse();
      if (host()) {
        peer.room.send({ type: 'lobby' }, true);
        peer.room.lobby();
        peer.clearInputs();
      }
      menu = true;
      debug = false;
      colliders = false;
      input.clear();
      stepper.reset();
      if (!remoteMode) syncPresentation();
      previousTime = performance.now();
    },
    async startTraining(
      bots,
      botConfig = { ...simulation.options.botConfig },
      arena = simulation.options.arena ?? 'vertical',
      match = simulation.options.match ?? DEFAULT_MATCH,
      lootMap = simulation.options.lootMap,
    ) {
      if (guest()) throw new Error('El anfitrión inicia la partida.');
      if (host()) {
        if (!peer.room.snapshot().connected)
          throw new Error('Espera a que se conecte el invitado.');
        validateRoomSettings({ bots, botConfig, arena, match, lootMap });
      }
      // Before the first await, while the tap still allows it.
      if (touch.active()) void enterFullscreen();
      const humanIds = host()
        ? peer.room.snapshot().players!.map((p) => p.id)
        : ['player-0'];
      remoteMode = false;
      remotePaused = false;
      if (
        await replaceSession(
          {
            ...simulation.options,
            bots,
            botConfig,
            arena,
            lootMap: arena === 'loot' ? lootMap : undefined,
            match,
            humans: humanIds.length,
            humanIds,
            looks: { ...peer.guestLooks(), 'player-0': look },
            respawnSeconds: arena === 'loot' ? 3 : 2,
            countdownSeconds: arena === 'loot' ? 3 : 0,
          },
          simulation.config,
        )
      ) {
        menu = false;
        paused = false;
        peer.clearInputs();
        broadcast(true);
        // Fingers have no pointer to capture.
        if (touch.active()) view.setControlsEnabled(true);
        else view.captureMouse();
      }
    },
    reset() {
      if (menu || guest()) return;
      simulation.reset();
      hudRevision++;
      syncPresentation();
      stepper.reset();
      input.clear();
      view.resetCamera();
      previousTime = performance.now();
      peer.clearInputs();
      broadcast(true);
    },
    nextRound() {
      if (menu || guest() || !simulation.nextRound()) return;
      hudRevision++;
      syncPresentation();
      stepper.reset();
      input.clear();
      paused = false;
      previousTime = performance.now();
      peer.clearInputs();
      broadcast(true);
    },
    rematch() {
      if (menu || guest()) return;
      simulation.reset();
      hudRevision++;
      syncPresentation();
      stepper.reset();
      input.clear();
      paused = false;
      debug = false;
      colliders = false;
      view.resetCamera();
      previousTime = performance.now();
      peer.clearInputs();
      broadcast(true);
    },
    recenterCamera() {
      view.recenterCamera();
    },
    impact() {
      if (!controller.isPaused() && !guest()) simulation.applyImpact();
    },
    togglePause() {
      if (
        menu ||
        guest() ||
        (currentSnapshot.match && currentSnapshot.match.phase !== 'playing')
      )
        return;
      paused = !paused;
      if (paused) releaseMouse();
      syncPresentation();
      stepper.reset();
      input.clear();
      previousTime = performance.now();
      peer.clearInputs();
      broadcast();
    },
    isPaused: () =>
      paused ||
      menu ||
      (!windowFocused && !host()) ||
      remotePaused ||
      !!(currentSnapshot.match && currentSnapshot.match.phase !== 'playing'),
    debugOpen: () => debug,
    toggleDebug() {
      debug = !debug;
      if (debug && !menu) releaseMouse();
      if (!debug) colliders = false;
    },
    showColliders(value) {
      colliders = value;
    },
    async applyConfig(config) {
      if (guest()) throw new Error('Solo el anfitrión cambia la física.');
      await replaceSession({ ...simulation.snapshot().options }, config);
      broadcast(true);
    },
    async applyLootConfig(config) {
      if (host() || guest() || simulation.options.arena !== 'loot')
        throw new Error('Mercancia disponible solo en El Botin local.');
      await replaceSession(
        { ...simulation.snapshot().options, lootConfig: config },
        simulation.config,
      );
    },
    async applyCombatConfig(config) {
      if (guest()) throw new Error('Solo el anfitrión cambia el combate.');
      await replaceSession(
        { ...simulation.snapshot().options },
        simulation.config,
        config,
      );
      broadcast(true);
    },
    useAbility(ability) {
      if (!controller.isPaused()) input.useAbility(ability);
    },
    selectedSkill: () => input.selectedSkill(),
    gamepad: () => gamepad.status(),
  };
  const root = createRoot(ui);
  const gamepad = createGamepadControls({
    input,
    gameplay: () =>
      !controller.isPaused() &&
      !view.inspecting &&
      (currentSnapshot.start?.remainingSeconds ?? 0) <= 0 &&
      currentSnapshot.match?.phase !== 'finished' &&
      currentSnapshot.match?.phase !== 'round-over',
    menuOpen: () =>
      menu ||
      (!!currentSnapshot.match && currentSnapshot.match.phase !== 'playing'),
    menu: controller.openMenu,
    look: (x, y, dt) => view.orbitStick(x, y, dt),
    zoom: (value, dt) => view.zoomStick(value, dt),
    recenter: controller.recenterCamera,
  });
  function pointerLockChanged() {
    const locked = !!document.pointerLockElement;
    input.clear();
    if (
      wasLocked &&
      !locked &&
      !skipUnlock &&
      !view.inspecting &&
      !menu &&
      windowFocused &&
      document.hasFocus()
    )
      controller.openMenu();
    skipUnlock = false;
    wasLocked = locked;
  }
  document.addEventListener('pointerlockchange', pointerLockChanged);
  function windowBlur() {
    windowFocused = false;
    releaseMouse();
    input.clear();
    peer.clearInputs();
    stepper.reset();
  }
  function windowFocus() {
    windowFocused = true;
    input.clear();
    stepper.reset();
    previousTime = performance.now();
  }
  window.addEventListener('blur', windowBlur);
  window.addEventListener('focus', windowFocus);
  wakeSignalServer();
  const sound = gameSound(controller.network);
  root.render(<App controller={controller} />);
  function visibilityChanged() {
    if (!remoteMode) syncPresentation();
    stepper.reset();
    input.clear();
    previousTime = performance.now();
    sampleTime = sampleFrames = 0;
    sampleFramePeakMs = sampleRemoteFrames = sampleRemoteGapMs = 0;
    peer.clearInputs();
    broadcast();
  }
  document.addEventListener('visibilitychange', visibilityChanged);
  function animate(now: number) {
    const elapsed = Math.max(0, (now - previousTime) / 1000);
    previousTime = now;
    if (!document.hidden) {
      gamepad.update(elapsed);
      touch.update();
      if (!controller.isPaused() && !remoteMode) {
        if (elapsed > simulation.config.fixedDelta * 8) metrics.cappedFrames++;
        stepper.advance(elapsed, () => {
          const start = performance.now();
          previousSnapshot = currentSnapshot;
          if (
            view.inspecting ||
            (currentSnapshot.start?.remainingSeconds ?? 0) > 0
          )
            input.clear();
          const command = input.read(
            view.yaw,
            view.aim(
              input.pointer(),
              currentSnapshot.participants[0]!.character.body.position,
            ),
            false,
          );
          view.setMovement(command.moveX, command.moveZ);
          simulation.step(
            command,
            host() ? peer.consumeInputs(performance.now()) : undefined,
          );
          stepTime += performance.now() - start;
          currentSnapshot = simulation.snapshot();
          if (host()) peer.stepped(currentSnapshot);
          if (
            currentSnapshot.match &&
            currentSnapshot.match.phase !== 'playing'
          )
            input.clear();
          if (currentSnapshot.match?.phase !== 'playing') broadcast();
          steps++;
        });
      }
      if (
        remoteMode &&
        !controller.isPaused() &&
        now - lastGuestSend >= 1000 / 30
      ) {
        lastGuestSend = now;
        const command = input.read(
          view.yaw,
          view.aim(
            input.pointer(),
            currentSnapshot.participants[0]!.character.body.position,
          ),
          false,
        );
        view.setMovement(command.moveX, command.moveZ);
        peer.sendInput(command);
      }
      view.setSelectedSkill(input.selectedSkill());
      const controlsEnabled = !controller.isPaused();
      view.setControlsEnabled(controlsEnabled);
      if (!controlsEnabled) releaseMouse();
      if (
        !menu &&
        (!currentSnapshot.match || currentSnapshot.match.phase === 'playing')
      )
        view.draw(
          interpolateTraining(
            previousSnapshot,
            currentSnapshot,
            controller.isPaused()
              ? 1
              : remoteMode
                ? Math.min(1, (performance.now() - receipt) / REMOTE_BLEND_MS)
                : stepper.alpha,
          ),
          Math.min(elapsed, 0.1),
          debug && colliders ? simulation.debugRender() : undefined,
          controller.isPaused() ? 0 : Math.min(elapsed, 0.05),
        );
      sound.update(currentSnapshot, menu, controller.isPaused(), now);
      metrics.frames++;
      sampleFrames++;
      sampleTime += elapsed;
      sampleFramePeakMs = Math.max(sampleFramePeakMs, elapsed * 1000);
      if (sampleTime >= 0.5) {
        metrics.fps = sampleFrames / sampleTime;
        metrics.frameMs = (sampleTime * 1000) / sampleFrames;
        metrics.stepMs = steps ? stepTime / steps : 0;
        metrics.peakFrameMs = sampleFramePeakMs;
        if (remoteMode && controlsEnabled) {
          metrics.remoteFrames = {
            perSecond: sampleRemoteFrames / sampleTime,
            longestGapMs: Math.max(
              sampleRemoteGapMs,
              performance.now() - receipt,
            ),
          };
        } else delete metrics.remoteFrames;
        sampleTime = sampleFrames = stepTime = steps = 0;
        sampleFramePeakMs = sampleRemoteFrames = sampleRemoteGapMs = 0;
      }
    }
    if (
      import.meta.env.DEV &&
      new URLSearchParams(location.search).get('playtest') === '1'
    ) {
      window.dispatchEvent(
        new CustomEvent('sh:playtest-frame', {
          detail: { snapshot: currentSnapshot, metrics: { ...metrics } },
        }),
      );
    }
    frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
  const restore = (event: PageTransitionEvent) => {
    if (event.persisted) window.location.reload();
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    revision++;
    cancelAnimationFrame(frame);
    input.dispose();
    sound.dispose();
    gamepad.dispose();
    touch.dispose();
    window.removeEventListener('pagehide', dispose);
    window.removeEventListener('pageshow', restore);
    document.removeEventListener('visibilitychange', visibilityChanged);
    document.removeEventListener('pointerlockchange', pointerLockChanged);
    window.removeEventListener('blur', windowBlur);
    window.removeEventListener('focus', windowFocus);
    root.unmount();
    peer.room.leave();
    view.dispose();
    simulation.dispose();
  };
  if (import.meta.hot) import.meta.hot.dispose(dispose);
  window.addEventListener('pagehide', dispose, { once: true });
  window.addEventListener('pageshow', restore);
}
const launch =
  new URLSearchParams(location.search).get('lab') === 'fart'
    ? () => import('./labs/fart-lab').then((module) => module.startFartLab())
    : start;
void launch().catch((error: unknown) => {
  console.error(error);
  const ui = document.querySelector('#ui');
  if (ui) {
    ui.textContent =
      'No se pudo iniciar el entrenamiento. Comprueba que WebGL2 esté disponible y recarga la página.';
    ui.setAttribute('role', 'alert');
  }
});
