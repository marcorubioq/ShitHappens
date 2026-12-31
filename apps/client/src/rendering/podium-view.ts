import * as THREE from 'three';
import { DEFAULT_CHARACTER, lookOf } from '@sh/shared';
import type { LookChoices, ScoreEntry, CharacterSnapshot } from '@sh/shared';
import { createCharacterView } from './character-view';

/** Silent presentation scene: podium bodies are visual copies, never gameplay physics. */
export function createPodiumView(
  container: HTMLElement,
  leaders: readonly ScoreEntry[],
  looks?: LookChoices,
) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.domElement.setAttribute(
    'aria-label',
    'Podio: primero baila, segundo salta, tercero en reposo',
  );
  container.append(renderer.domElement);
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  camera.position.set(0, 2.7, 5.8);
  camera.lookAt(0, 1.1, 0);
  scene.add(new THREE.HemisphereLight('#ffffff', '#4b623a', 3));
  const light = new THREE.DirectionalLight('#fff0c7', 3);
  light.position.set(3, 6, 5);
  scene.add(light);
  const stages: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>[] =
    [];
  const entries = leaders.slice(0, 3).map((leader, index) => {
    const x = [0, -1.65, 1.65][index]!,
      height = [1.1, 0.72, 0.4][index]!;
    const stage = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, height, 1.2),
      new THREE.MeshStandardMaterial({
        color: ['#c9a942', '#a2b6b2', '#a36b43'][index]!,
        roughness: 0.65,
      }),
    );
    stage.position.set(x, height / 2, 0);
    scene.add(stage);
    stages.push(stage);
    const position = { x, y: height + 0.65, z: 0 };
    const body = {
      id: leader.id,
      position,
      velocity: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const snapshot: CharacterSnapshot = {
      tick: 0,
      state: 'grounded',
      grounded: true,
      tilt: 0,
      facing: 0,
      jumps: 0,
      force: { x: 0, y: 0, z: 0 },
      jointError: 0,
      bodies: 0,
      joints: 0,
      config: DEFAULT_CHARACTER,
      body,
      limbs: [
        [-0.4, 0.05],
        [0.4, 0.05],
        [-0.2, -0.42],
        [0.2, -0.42],
      ].map(([dx, dy], i) => ({
        ...body,
        id: `${leader.id}/limb-${i}`,
        position: { x: x + dx!, y: position.y + dy!, z: 0 },
      })),
    };
    return {
      view: createCharacterView(
        scene,
        leader.color,
        'full',
        lookOf(looks, leader.id),
      ),
      snapshot,
      celebration: (['dance', 'jump', 'idle'] as const)[index]!,
    };
  });
  function resize() {
    const width = container.clientWidth,
      height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    const distance = Math.max(
      5.8,
      5.8 / (2 * Math.tan(THREE.MathUtils.degToRad(16)) * camera.aspect),
    );
    camera.position.set(0, 1.2 + distance * 0.25, distance);
    camera.lookAt(0, 1.2, 0);
    camera.updateProjectionMatrix();
  }
  renderer.domElement.dataset.celebrations = entries
    .map((e) => e.celebration)
    .join(',');
  resize();
  window.addEventListener('resize', resize);
  let frame = 0,
    previous = performance.now();
  const animate = (now: number) => {
    const dt = document.hidden ? 0 : Math.min((now - previous) / 1000, 0.05);
    previous = now;
    for (const entry of entries)
      entry.view.update(entry.snapshot, dt, undefined, undefined, undefined, {
        celebration: entry.celebration,
      });
    renderer.domElement.dataset.podiumTime = String(now);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(animate);
  };
  frame = requestAnimationFrame(animate);
  return {
    dispose() {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      entries.forEach((e) => e.view.dispose());
      stages.forEach((s) => {
        s.geometry.dispose();
        s.material.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
