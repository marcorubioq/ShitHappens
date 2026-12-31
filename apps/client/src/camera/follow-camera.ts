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
  freeMouse = false,
) {
  const mouseYaw = freeMouse ? 0.008 : 0.005;
  const mousePitch = freeMouse ? 0.006 : 0.004;
  let yaw = initial?.yaw ?? 0.55;
  let pitch = initial?.pitch ?? 0.5;
  let distance = initial?.distance ?? 7;
  let wantedDistance = distance;
  let dragging = false;
  let pointer = -1;
  const follow = new THREE.Vector3();
  let initialized = false;
  let overviewBlend = 0;
  const collisionRay = new THREE.Raycaster();
  const collisionDirection = new THREE.Vector3();
  const rig = new ChaseRig();
  const fader = new ObstacleFader();
  function lockError() {
    canvas.dataset.captureError = 'true';
    canvas.dataset.cameraFallback = 'true';
  }
  function capture() {
    if (!freeMouse || !enabled() || document.pointerLockElement === canvas)
      return;
    delete canvas.dataset.captureError;
    delete canvas.dataset.cameraFallback;
    try {
      void Promise.resolve(canvas.requestPointerLock()).catch(lockError);
    } catch {
      lockError();
    }
  }
  function down(event: PointerEvent) {
    if (!enabled() || event.pointerType === 'touch') return;
    if (freeMouse) {
      if (canvas.dataset.cameraFallback === 'true') return;
      if (event.button !== 0 || document.pointerLockElement === canvas) return;
      event.preventDefault();
      capture();
      return;
    }
    if (event.button !== 2) return;
    event.preventDefault();
    dragging = true;
    canvas.dataset.orbiting = 'true';
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
  }
  function move(event: MouseEvent) {
    if (
      !enabled() ||
      (freeMouse
        ? document.pointerLockElement !== canvas &&
          !(canvas.dataset.cameraFallback === 'true' && event.target === canvas)
        : !dragging)
    )
      return;
    orbit(event.movementX, event.movementY);
  }
  function orbit(dx: number, dy: number) {
    yaw -= dx * mouseYaw;
    pitch = THREE.MathUtils.clamp(
      pitch + dy * mousePitch,
      freeMouse ? -0.12 : 0.2,
      freeMouse ? 1.35 : 1.05,
    );
    rig.manual(yaw);
  }
  function up() {
    dragging = false;
    delete canvas.dataset.orbiting;
    if (pointer !== -1 && canvas.hasPointerCapture(pointer))
      canvas.releasePointerCapture(pointer);
    pointer = -1;
  }
  function blur() {
    up();
    if (freeMouse) delete canvas.dataset.cameraFallback;
  }
  function wheel(event: WheelEvent) {
    if (!enabled()) return;
    event.preventDefault();
    wantedDistance = THREE.MathUtils.clamp(
      wantedDistance +
        (freeMouse
          ? Math.sign(event.deltaY) *
            Math.min(Math.abs(event.deltaY), 160) *
            0.004
          : event.deltaY * 0.005),
      freeMouse ? 3.5 : 4,
      freeMouse ? 11 : initial ? 18 : 12,
    );
    if (!freeMouse) distance = wantedDistance;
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
  document.addEventListener('mousemove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', up);
  canvas.addEventListener('wheel', wheel, { passive: false });
  window.addEventListener('blur', blur);
  window.addEventListener('keydown', key);
  if (freeMouse) document.addEventListener('pointerlockerror', lockError);
  return {
    zoomStick(value: number, dt: number) {
      if (enabled())
        wantedDistance = THREE.MathUtils.clamp(
          wantedDistance + value * 3 * Math.min(dt, 0.05),
          3.5,
          11,
        );
    },
    orbitStick(x: number, y: number, dt: number) {
      if (!enabled()) return;
      const elapsed = Math.min(dt, 0.05);
      yaw -= x * 3.8 * elapsed;
      pitch = THREE.MathUtils.clamp(pitch + y * 2.7 * elapsed, -0.12, 1.35);
      if (x || y) rig.manual(yaw);
    },
    orbitDrag(dx: number, dy: number) {
      if (enabled()) orbit(dx, dy);
    },
    turn(radians: number) {
      if (enabled()) rig.manual((yaw += radians));
    },
    capture,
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
      if (freeMouse)
        distance +=
          (wantedDistance - distance) *
          (1 - Math.exp(-12 * Math.min(dt, 0.05)));
      canvas.dataset.mouseCaptured = String(
        document.pointerLockElement === canvas,
      );
      canvas.dataset.cameraYaw = String(yaw);
      canvas.dataset.cameraPitch = String(pitch);
      canvas.dataset.cameraDistance = String(distance);
      canvas.dataset.cameraZoomTarget = String(wantedDistance);
      if (chase && motion) {
        overviewBlend +=
          ((motion.overview ? 1 : 0) - overviewBlend) *
          (1 - Math.exp(-5 * Math.min(dt, 0.05)));
        if (dragging) rig.manual(yaw);
        rig.update(position, dt, motion);
        yaw = rig.yaw;
        const effectivePitch = pitch + (0.78 - pitch) * overviewBlend;
        const effectiveDistance =
          distance + (Math.max(distance, 13) - distance) * overviewBlend;
        camera.position.set(
          rig.target.x +
            Math.sin(yaw) * Math.cos(effectivePitch) * effectiveDistance,
          rig.target.y + Math.sin(effectivePitch) * effectiveDistance,
          rig.target.z +
            Math.cos(yaw) * Math.cos(effectivePitch) * effectiveDistance,
        );
        camera.position.y = Math.max(position.y - 0.4, camera.position.y);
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
      document.removeEventListener('mousemove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('lostpointercapture', up);
      canvas.removeEventListener('wheel', wheel);
      window.removeEventListener('blur', blur);
      window.removeEventListener('keydown', key);
      if (freeMouse)
        document.removeEventListener('pointerlockerror', lockError);
      fader.reset();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    },
  };
}
