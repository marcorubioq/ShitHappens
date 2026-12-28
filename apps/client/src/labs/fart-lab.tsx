import { createRoot } from 'react-dom/client';
import { FartLabSession, FixedStepper } from '@sh/simulation';
import type { FartLabConfig } from '@sh/shared';
import { createPlayerInput } from '../input/player-input';
import { createFartLabView } from '../rendering/fart/fart-lab-view';
import { interpolateSnapshot } from '../rendering/interpolate-snapshot';
import { FartLabPanel } from './fart-lab-panel';
import type { FartLabController } from './fart-lab-panel';
import './fart-lab.css';

export async function startFartLab() {
  const container = document.querySelector<HTMLElement>('#scene')!;
  const ui = document.querySelector<HTMLElement>('#ui')!;
  const simulation = await FartLabSession.create();
  let view: ReturnType<typeof createFartLabView>;
  try {
    view = createFartLabView(container);
  } catch (error) {
    simulation.dispose();
    throw error;
  }
  const stepper = new FixedStepper(1 / 60);
  let current = simulation.snapshot();
  let previous = current;
  let paused = false;
  let auto = false;
  let repeatTime = 0;
  let lastTime = performance.now();
  let frame = 0;
  let disposed = false;
  let sampleTime = 0;
  let sampleFrames = 0;
  let stepTime = 0;
  let steps = 0;
  const metrics = { fps: 0, frameMs: 0, stepMs: 0 };
  const pending = new Set<number>();
  function reset() {
    simulation.reset();
    current = previous = simulation.snapshot();
    stepper.reset();
    view.reset();
    input.clear();
    pending.clear();
    repeatTime = 0;
  }
  const controller: FartLabController = {
    configure(config: FartLabConfig) {
      simulation.configure(config);
      view.configure(config);
    },
    play(all) {
      if (paused) return;
      for (let i = 0; i < (all ? 4 : 1); i++) pending.add(i);
    },
    reset,
    pause() {
      paused = !paused;
      input.clear();
      pending.clear();
      stepper.reset();
      previous = current;
      lastTime = performance.now();
    },
    auto(value) {
      auto = value;
      repeatTime = 3.5;
    },
    camera(mode) {
      view.cameraMode(mode);
    },
    radius(value) {
      view.showRadius(value);
    },
    stats() {
      const p = current.characters[0]!.character.body.position;
      return {
        ...metrics,
        particles: view.count,
        seconds: current.seconds,
        bodies: current.bodies,
        cooldown: current.characters[0]!.phase.cooldown,
        paused,
        x: p.x,
        y: p.y,
        z: p.z,
      };
    },
  };
  const input = createPlayerInput({
    reset,
    toggleDebug() {},
    impact() {
      controller.play(false);
    },
  });
  const root = createRoot(ui);
  root.render(<FartLabPanel controller={controller} />);
  function visibility() {
    input.clear();
    pending.clear();
    stepper.reset();
    previous = current;
    lastTime = performance.now();
  }
  document.addEventListener('visibilitychange', visibility);
  function animate(now: number) {
    const elapsed = Math.max(0, (now - lastTime) / 1000);
    lastTime = now;
    if (!document.hidden) {
      if (!paused)
        stepper.advance(elapsed, () => {
          const start = performance.now();
          previous = current;
          const command = input.read(view.yaw);
          view.setMovement(command.moveX, command.moveZ);
          if (command.abilities?.dashPressed) pending.add(0);
          repeatTime += 1 / 60;
          if (auto && repeatTime >= 3.5) {
            for (let i = 0; i < 4; i++) pending.add(i);
            repeatTime = 0;
          }
          for (const i of pending) simulation.request(i);
          pending.clear();
          simulation.step(command);
          current = simulation.snapshot();
          stepTime += performance.now() - start;
          steps++;
        });
      const snapshot = {
        ...current,
        characters: current.characters.map((p, i) => ({
          ...p,
          character:
            previous.characters[i]!.generation === p.generation
              ? interpolateSnapshot(
                  previous.characters[i]!.character,
                  p.character,
                  paused ? 1 : stepper.alpha,
                )
              : p.character,
        })),
      };
      view.draw(snapshot, paused ? 0 : Math.min(elapsed, 0.05));
      sampleFrames++;
      sampleTime += elapsed;
      if (sampleTime >= 0.5) {
        metrics.fps = sampleFrames / sampleTime;
        metrics.frameMs = (sampleTime * 1000) / sampleFrames;
        metrics.stepMs = steps ? stepTime / steps : 0;
        sampleFrames = sampleTime = stepTime = steps = 0;
      }
    }
    frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
  function restore(event: PageTransitionEvent) {
    if (event.persisted) location.reload();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('pagehide', dispose);
    window.removeEventListener('pageshow', restore);
    input.dispose();
    root.unmount();
    view.dispose();
    simulation.dispose();
  }
  window.addEventListener('pagehide', dispose, { once: true });
  window.addEventListener('pageshow', restore);
  if (import.meta.hot) import.meta.hot.dispose(dispose);
}
