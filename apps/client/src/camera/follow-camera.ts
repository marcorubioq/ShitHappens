import * as THREE from 'three';
import type { Vector3 } from '@sh/shared';
import { ChaseRig } from './chase-rig';
import type { ChaseMotion } from './chase-rig';
import { ObstacleFader } from './obstacle-fader';

export function createFollowCamera(
  canvas: HTMLCanvasElement,
  camera: THREE.PerspectiveCamera,
  enabled: () => boolean = () => true,
  initial?: { distance: number; pitch: number; yaw: number },
  chase = false,
) {
  let yaw = initial?.yaw ?? 0.55;
  let pitch = initial?.pitch ?? 0.5;
  let distance = initial?.distance ?? 7;
  let dragging = false;
  let pointer = -1;
  const follow = new THREE.Vector3();
  let initialized = false;
  const collisionRay = new THREE.Raycaster();
  const collisionDirection = new THREE.Vector3();
  const rig = new ChaseRig();
  const fader = new ObstacleFader();
  function down(event: PointerEvent) {
    if (!enabled()) return;
    if (event.button !== 2) return;
    event.preventDefault();
    dragging = true;
    canvas.dataset.orbiting = 'true';
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
  }
  function move(event: PointerEvent) {
    if (!dragging) return;
    yaw -= event.movementX * 0.005;
    pitch = THREE.MathUtils.clamp(pitch + event.movementY * 0.004, 0.2, 1.05);
    rig.manual(yaw);
  }
  function up() {
    dragging = false;
    delete canvas.dataset.orbiting;
    if (pointer !== -1 && canvas.hasPointerCapture(pointer))
      canvas.releasePointerCapture(pointer);
    pointer = -1;
  }
  function wheel(event: WheelEvent) {
    if (!enabled()) return;
    event.preventDefault();
    distance = THREE.MathUtils.clamp(
      distance + event.deltaY * 0.005,
      4,
      initial ? 18 : 12,
    );
  }
  function key(event: KeyboardEvent) {
    if (
      !chase ||
      !enabled() ||
      event.code !== 'KeyC' ||
      (event.target instanceof HTMLElement &&
        event.target.closest('input,textarea,select,[contenteditable="true"]'))
    )
      return;
    rig.recenter();
  }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', up);
  canvas.addEventListener('wheel', wheel, { passive: false });
  window.addEventListener('blur', up);
  window.addEventListener('keydown', key);
  return {
    get yaw() {
      return yaw;
    },
    reset() {
      initialized = false;
      rig.reset();
      fader.reset();
    },
    recenter() {
      rig.recenter();
    },
    update(
      position: Vector3,
      dt: number,
      obstacles?: readonly THREE.Object3D[],
      motion?: ChaseMotion,
    ) {
      if (chase && motion) {
        if (dragging) rig.manual(yaw);
        rig.update(position, dt, motion);
        yaw = rig.yaw;
        camera.position.set(
          rig.target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
          rig.target.y + Math.sin(pitch) * distance,
          rig.target.z + Math.cos(yaw) * Math.cos(pitch) * distance,
        );
        camera.lookAt(rig.target);
        fader.update(rig.target, camera.position, obstacles ?? [], dt);
        return;
      }
      const target = new THREE.Vector3(
        position.x,
        Math.max(-2, position.y) + 0.25,
        position.z,
      );
      if (!initialized) {
        follow.copy(target);
        initialized = true;
      }
      follow.lerp(target, 1 - Math.exp(-10 * dt));
      camera.position.set(
        follow.x + Math.sin(yaw) * Math.cos(pitch) * distance,
        Math.max(1.2, follow.y + Math.sin(pitch) * distance),
        follow.z + Math.cos(yaw) * Math.cos(pitch) * distance,
      );
      camera.lookAt(follow);
      if (obstacles?.length) {
        collisionDirection.subVectors(camera.position, follow);
        const length = collisionDirection.length();
        collisionDirection.normalize();
        collisionRay.set(follow, collisionDirection);
        collisionRay.far = length;
        const hit = collisionRay.intersectObjects([...obstacles], false)[0];
        if (hit)
          camera.position
            .copy(follow)
            .addScaledVector(
              collisionDirection,
              Math.max(0.35, hit.distance - 0.25),
            );
      }
    },
    dispose() {
      up();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('lostpointercapture', up);
      canvas.removeEventListener('wheel', wheel);
      window.removeEventListener('blur', up);
      window.removeEventListener('keydown', key);
      fader.reset();
    },
  };
}
