import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FART_PLATFORMS } from '@sh/simulation';
import type { FartLabSnapshot } from '@sh/simulation';
import type { FartLabConfig } from '@sh/shared';
import { FART_DEFAULTS, PARTICIPANT_COLORS } from '@sh/shared';
import { createCharacterView } from '../character-view';
import { createFollowCamera } from '../../camera/follow-camera';
import { FartVFX, buttSocket } from './fart-vfx';
import { FartBodyAnimation } from './body-animation';
import { AirDistortion } from './air-distortion';

export function createFartLabView(container: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setClearColor('#111914');
  renderer.shadowMap.enabled = true;
  renderer.domElement.setAttribute(
    'aria-label',
    'Fart VFX Lab — escenario de pruebas',
  );
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#111914', 22, 55);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.enableDamping = true;
  orbit.mouseButtons.LEFT = null;
  orbit.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
  orbit.minDistance = 4;
  orbit.maxDistance = 26;
  orbit.maxPolarAngle = Math.PI * 0.47;
  orbit.target.set(0, 0.9, 0);
  camera.position.set(6, 5, 8);
  let mode: 'orbit' | 'gameplay' = 'orbit';
  const follow = createFollowCamera(
    renderer.domElement,
    camera,
    () => mode === 'gameplay',
    { distance: 6.5, pitch: 0.42, yaw: Math.PI },
    true,
  );
  let config: FartLabConfig = { ...FART_DEFAULTS };
  scene.add(new THREE.HemisphereLight('#f1ffcd', '#3b3227', 2.6));
  const sun = new THREE.DirectionalLight('#ffefc6', 3.5);
  sun.position.set(6, 14, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -12,
    right: 12,
    top: 12,
    bottom: -12,
  });
  scene.add(sun);
  const flash = new THREE.PointLight('#d7f66e', 0, 7, 2);
  scene.add(flash);
  const staticMeshes: THREE.Mesh<
    THREE.BufferGeometry,
    THREE.MeshStandardMaterial
  >[] = [];
  function platform(
    x: number,
    y: number,
    z: number,
    hx: number,
    hy: number,
    hz: number,
    color: string,
  ) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2),
      new THREE.MeshStandardMaterial({ color, roughness: 0.85 }),
    );
    mesh.position.set(x, y, z);
    mesh.receiveShadow = mesh.castShadow = true;
    scene.add(mesh);
    staticMeshes.push(mesh);
  }
  platform(0, -0.25, 0, 10, 0.25, 10, '#374538');
  FART_PLATFORMS.forEach((p) =>
    platform(p.x, p.y, p.z, p.hx, p.hy, p.hz, '#63734f'),
  );
  const grid = new THREE.GridHelper(20, 20, '#b3ca70', '#56644c');
  grid.position.y = 0.006;
  scene.add(grid);
  const border = new THREE.LineSegments(
    new THREE.EdgesGeometry(staticMeshes[0]!.geometry),
    new THREE.LineBasicMaterial({ color: '#afbe70' }),
  );
  border.position.y = -0.25;
  scene.add(border);
  const propGeometry = new THREE.BoxGeometry(2, 2, 2);
  const propMaterial = new THREE.MeshStandardMaterial({
    color: '#c6a361',
    roughness: 0.7,
  });
  const props = new THREE.InstancedMesh(propGeometry, propMaterial, 10);
  props.castShadow = props.receiveShadow = true;
  props.frustumCulled = false;
  scene.add(props);
  const radius = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.008, 4, 96),
    new THREE.MeshBasicMaterial({
      color: '#cce97b',
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  );
  radius.rotation.x = -Math.PI / 2;
  scene.add(radius);
  let showRadius = true;
  const movement = { x: 0, z: 0 };
  const characters = Array.from({ length: 4 }, (_, i) =>
    createCharacterView(scene, PARTICIPANT_COLORS[i]!),
  );
  const animators = Array.from({ length: 4 }, () => new FartBodyAnimation());
  const effects = new FartVFX(scene);
  const distortion = new AirDistortion();
  const seen = new Set<number>();
  let lastTick = -1;
  const generations = [-1, -1, -1, -1];
  const transform = new THREE.Object3D();
  let time = 0;
  let cameraKick = 0;
  const shakeOffset = new THREE.Vector3();
  function reset() {
    effects.reset();
    animators.forEach((a) => a.reset());
    seen.clear();
    follow.reset();
    cameraKick = 0;
  }
  function resize() {
    const width = container.clientWidth,
      height = container.clientHeight;
    renderer.setSize(width, height);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    distortion.resize(size.x, size.y);
  }
  window.addEventListener('resize', resize);
  resize();
  return {
    setMovement(x: number, z: number) {
      movement.x = x;
      movement.z = z;
    },
    get gameplayCamera() {
      return mode === 'gameplay';
    },
    configure(next: FartLabConfig) {
      config = { ...next };
      effects.configure(config);
    },
    cameraMode(value: 'orbit' | 'gameplay') {
      mode = value;
      orbit.enabled = mode === 'orbit';
      follow.reset();
      if (value === 'orbit') {
        orbit.target.set(0, 0.9, 0);
        camera.position.set(6, 5, 8);
      }
    },
    showRadius(value: boolean) {
      showRadius = value;
    },
    get yaw() {
      return mode === 'gameplay'
        ? follow.yaw
        : Math.atan2(
            camera.position.x - orbit.target.x,
            camera.position.z - orbit.target.z,
          );
    },
    get count() {
      return effects.count;
    },
    reset,
    draw(snapshot: FartLabSnapshot, dt: number) {
      if (snapshot.tick < lastTick) reset();
      lastTick = snapshot.tick;
      time += dt;
      camera.position.sub(shakeOffset);
      shakeOffset.set(0, 0, 0);
      if (mode === 'gameplay')
        follow.update(
          snapshot.characters[0]!.character.body.position,
          dt,
          undefined,
          {
            moveX: movement.x,
            moveZ: movement.z,
            facing: snapshot.characters[0]!.character.facing,
            grounded: snapshot.characters[0]!.character.grounded,
          },
        );
      else orbit.update();
      const sockets = snapshot.characters.map((p) =>
        buttSocket(p.character.body.position, p.character.body.rotation),
      );
      snapshot.characters.forEach((p, i) => {
        if (generations[i] !== p.generation) {
          effects.reset(i);
          animators[i]!.reset();
          generations[i] = p.generation;
        }
        characters[i]!.update(
          p.character,
          dt,
          animators[i]!.update(dt, p.phase.age, config),
        );
      });
      for (const id of seen)
        if (!snapshot.events.some((e) => e.id === id)) seen.delete(id);
      for (const event of snapshot.events)
        if (!seen.has(event.id)) {
          seen.add(event.id);
          effects.trigger(event.actor, sockets[event.actor]!);
          cameraKick = 1;
        }
      effects.update(dt, sockets, camera);
      snapshot.props.forEach((p, i) => {
        transform.position.copy(p.position);
        transform.quaternion.copy(p.rotation);
        transform.scale.setScalar(p.size);
        transform.updateMatrix();
        props.setMatrixAt(i, transform.matrix);
      });
      props.instanceMatrix.needsUpdate = true;
      radius.visible = showRadius;
      radius.position.set(
        snapshot.characters[0]!.character.body.position.x,
        snapshot.characters[0]!.character.body.position.y - 0.68,
        snapshot.characters[0]!.character.body.position.z,
      );
      radius.scale.setScalar(config.knockbackRadius);
      cameraKick *= Math.exp(-10 * dt);
      shakeOffset
        .set(Math.sin(time * 94), Math.cos(time * 77) * 0.65, 0)
        .multiplyScalar(cameraKick * config.cameraShake * 0.16);
      camera.position.add(shakeOffset);
      flash.position.copy(sockets[0]!.position);
      flash.intensity = cameraKick * 35;
      if (config.distortion)
        distortion.render(
          renderer,
          scene,
          camera,
          sockets.map((s, i) => ({
            position: s.position,
            strength:
              snapshot.characters[i]!.phase.age >= 0.18 &&
              snapshot.characters[i]!.phase.age < 0.18 + config.duration
                ? 1
                : 0,
          })),
          time,
        );
      else renderer.render(scene, camera);
    },
    dispose() {
      window.removeEventListener('resize', resize);
      orbit.dispose();
      follow.dispose();
      characters.forEach((c) => c.dispose());
      effects.dispose();
      distortion.dispose();
      staticMeshes.forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
      });
      props.dispose();
      propGeometry.dispose();
      propMaterial.dispose();
      radius.geometry.dispose();
      radius.material.dispose();
      grid.geometry.dispose();
      (Array.isArray(grid.material) ? grid.material : [grid.material]).forEach(
        (m) => m.dispose(),
      );
      border.geometry.dispose();
      border.material.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
