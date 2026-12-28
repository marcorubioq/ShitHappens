/// <reference lib="dom" />
import { createRoot } from 'react-dom/client';
import { LocalGameSession, FixedStepper } from '@sh/simulation';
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
import './style.css';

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
      simulation.options.arena === 'vertical',
    );
  } catch (error) {
    simulation.dispose();
    throw error;
  }
  let stepper = new FixedStepper(simulation.config.fixedDelta);
  let currentSnapshot = simulation.snapshot();
  let previousSnapshot = currentSnapshot;
  let humanGeneration = currentSnapshot.participants[0]!.generation;
  function syncPresentation() {
    currentSnapshot = simulation.snapshot();
    previousSnapshot = currentSnapshot;
    humanGeneration = currentSnapshot.participants[0]!.generation;
  }
  let paused = false;
  let menu = true;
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
  let stepTime = 0;
  let steps = 0;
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
        next.options.arena === 'vertical',
      );
    } catch (error) {
      next.dispose();
      throw error;
    }
    simulation.dispose();
    view.dispose();
    simulation = next;
    view = nextView;
    stepper = new FixedStepper(next.config.fixedDelta);
    syncPresentation();
    input.clear();
    previousTime = performance.now();
    sampleTime = sampleFrames = stepTime = steps = 0;
    return true;
  }
  const controller: LabController = {
    snapshot: () => simulation.snapshot().participants[0]!.character,
    training: () => simulation.snapshot(),
    metrics: () => metrics,
    menuOpen: () => menu,
    openMenu() {
      menu = true;
      debug = false;
      colliders = false;
      input.clear();
      stepper.reset();
      syncPresentation();
      previousTime = performance.now();
    },
    async startTraining(
      bots,
      botConfig = { ...simulation.options.botConfig },
      arena = simulation.options.arena ?? 'vertical',
    ) {
      if (
        await replaceSession(
          { ...simulation.options, bots, botConfig, arena },
          simulation.config,
        )
      ) {
        menu = false;
        paused = false;
      }
    },
    reset() {
      if (menu) return;
      simulation.reset();
      syncPresentation();
      stepper.reset();
      input.clear();
      view.resetCamera();
      previousTime = performance.now();
    },
    recenterCamera() {
      view.recenterCamera();
    },
    impact() {
      if (!paused && !menu) simulation.applyImpact();
    },
    togglePause() {
      if (menu) return;
      paused = !paused;
      syncPresentation();
      stepper.reset();
      input.clear();
      previousTime = performance.now();
    },
    isPaused: () => paused || menu,
    debugOpen: () => debug,
    toggleDebug() {
      if (menu) return;
      debug = !debug;
      if (!debug) colliders = false;
    },
    showColliders(value) {
      colliders = value;
    },
    async applyConfig(config) {
      await replaceSession({ ...simulation.options }, config);
    },
    async applyCombatConfig(config) {
      await replaceSession(
        { ...simulation.options },
        simulation.config,
        config,
      );
    },
    useAbility(ability) {
      if (!paused && !menu) input.useAbility(ability);
    },
    selectSkill(skill) {
      if (!paused && !menu) input.selectSkill(skill);
    },
    selectedSkill: () => input.selectedSkill(),
  };
  const input = createPlayerInput({
    toggleDebug: controller.toggleDebug,
    reset: controller.reset,
    impact: controller.impact,
    menu: controller.openMenu,
  });
  const root = createRoot(ui);
  root.render(<App controller={controller} />);
  function visibilityChanged() {
    syncPresentation();
    stepper.reset();
    input.clear();
    previousTime = performance.now();
    sampleTime = sampleFrames = 0;
  }
  document.addEventListener('visibilitychange', visibilityChanged);
  function animate(now: number) {
    const elapsed = Math.max(0, (now - previousTime) / 1000);
    previousTime = now;
    if (!document.hidden) {
      if (!paused && !menu) {
        if (elapsed > simulation.config.fixedDelta * 8) metrics.cappedFrames++;
        stepper.advance(elapsed, () => {
          const start = performance.now();
          previousSnapshot = currentSnapshot;
          const command = input.read(
            view.yaw,
            view.aim(
              input.pointer(),
              currentSnapshot.participants[0]!.character.body.position,
            ),
            false,
          );
          view.setMovement(command.moveX, command.moveZ);
          simulation.step(command);
          stepTime += performance.now() - start;
          currentSnapshot = simulation.snapshot();
          steps++;
        });
      }
      const generation = currentSnapshot.participants[0]!.generation;
      if (generation !== humanGeneration) {
        humanGeneration = generation;
        view.resetCamera();
      }
      view.draw(
        interpolateTraining(
          previousSnapshot,
          currentSnapshot,
          paused || menu ? 1 : stepper.alpha,
        ),
        Math.min(elapsed, 0.1),
        debug && colliders ? simulation.debugRender() : undefined,
        paused || menu ? 0 : Math.min(elapsed, 0.05),
      );
      metrics.frames++;
      sampleFrames++;
      sampleTime += elapsed;
      if (sampleTime >= 0.5) {
        metrics.fps = sampleFrames / sampleTime;
        metrics.frameMs = (sampleTime * 1000) / sampleFrames;
        metrics.stepMs = steps ? stepTime / steps : 0;
        sampleTime = sampleFrames = stepTime = steps = 0;
      }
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
    window.removeEventListener('pagehide', dispose);
    window.removeEventListener('pageshow', restore);
    document.removeEventListener('visibilitychange', visibilityChanged);
    root.unmount();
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
