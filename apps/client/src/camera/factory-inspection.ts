import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/** Local greybox inspection, independent from the unchanged gameplay camera. */
export function createFactoryInspection(
  canvas: HTMLCanvasElement,
  extent: number,
  enabled: boolean,
  changed: () => void,
) {
  const orthographic = new THREE.OrthographicCamera(
    -extent,
    extent,
    extent,
    -extent,
    0.1,
    200,
  );
  const free = new THREE.PerspectiveCamera(48, 1, 0.1, 200);
  const orbit = enabled ? new OrbitControls(free, canvas) : null;
  if (orbit) {
    orbit.enabled = false;
    orbit.minDistance = 3;
    orbit.maxDistance = 100;
  }
  const modes = ['gameplay', 'isometric', 'top', 'free'] as const;
  let index = 0;
  const setView = () => {
    orthographic.position.set(40, 40, 40);
    orthographic.up.set(0, 1, 0);
    if (index === 2) {
      orthographic.position.set(0, 60, 0);
      orthographic.up.set(0, 0, -1);
    }
    orthographic.lookAt(0, 0, 0);
    orthographic.updateProjectionMatrix();
    free.position.set(30, 32, 38);
    free.lookAt(0, 0, 0);
    if (orbit) {
      orbit.enabled = index === 3;
      orbit.target.set(0, 0, 0);
      orbit.update();
    }
    canvas.dataset.inspection = modes[index]!;
  };
  const key = (event: KeyboardEvent) => {
    if (!enabled || event.code !== 'F6' || event.repeat) return;
    event.preventDefault();
    index = (index + 1) % modes.length;
    setView();
    changed();
    if (index !== 0 && document.pointerLockElement === canvas)
      document.exitPointerLock();
  };
  window.addEventListener('keydown', key);
  setView();
  return {
    get active() {
      return index !== 0;
    },
    camera(gameplay: THREE.Camera) {
      return index === 0 ? gameplay : index === 3 ? free : orthographic;
    },
    resize(aspect: number) {
      orthographic.left = -extent * Math.max(1, aspect);
      orthographic.right = -orthographic.left;
      orthographic.top = extent * Math.max(1, 1 / aspect);
      orthographic.bottom = -orthographic.top;
      orthographic.updateProjectionMatrix();
      free.aspect = aspect;
      free.updateProjectionMatrix();
    },
    dispose() {
      window.removeEventListener('keydown', key);
      orbit?.dispose();
    },
  };
}
