import * as THREE from 'three';
import { headPoopContact } from '@sh/simulation';
import type {
  CharacterConfig,
  TrainingSnapshot,
  Vector3,
  Ability,
} from '@sh/shared';
import { createFollowCamera } from '../camera/follow-camera';
import { createCharacterView } from './character-view';
import { createCombatView } from './combat-view';
import { createArenaView } from './arena-view';
import { createArenaFartView } from './fart/arena-fart-view';

export function createScene(
  container: HTMLElement,
  config: Readonly<CharacterConfig>,
  vertical = false,
) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor('#111713');
  renderer.domElement.setAttribute(
    'aria-label',
    'Laboratorio de personaje dinámico',
  );
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#111713', 25, 65);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
  const follow = createFollowCamera(
    renderer.domElement,
    camera,
    () => true,
    { distance: 6.5, pitch: 0.42, yaw: Math.PI },
    true,
  );
  scene.add(new THREE.HemisphereLight('#ecffe0', '#32352a', 2.5));
  const sun = new THREE.DirectionalLight('#fff4d9', 4);
  sun.position.set(8, 15, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -22,
    right: 22,
    top: 22,
    bottom: -22,
  });
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(
      config.groundHalfExtent * 2,
      0.5,
      config.groundHalfExtent * 2,
    ),
    new THREE.MeshStandardMaterial({ color: '#434d3d', roughness: 0.95 }),
  );
  ground.position.y = -0.25;
  ground.receiveShadow = true;
  if (!vertical) scene.add(ground);
  const grid = new THREE.GridHelper(
    config.groundHalfExtent * 2,
    config.groundHalfExtent * 2,
    '#84996a',
    '#53634a',
  );
  grid.position.y = 0.005;
  if (!vertical) scene.add(grid);
  const border = new THREE.LineSegments(
    new THREE.EdgesGeometry(ground.geometry),
    new THREE.LineBasicMaterial({ color: '#d9f76a' }),
  );
  border.position.copy(ground.position);
  scene.add(border);
  const arena = vertical ? createArenaView(scene) : null;
  ground.updateMatrixWorld(true);
  const cameraObstacles = arena ? arena.obstacles : undefined;
  const characters = new Map<string, ReturnType<typeof createCharacterView>>();
  const fart = createArenaFartView(scene);
  const combat = createCombatView(
    scene,
    config.groundHalfExtent,
    arena?.obstacles ?? [],
    vertical,
  );
  const aimRay = new THREE.Raycaster();
  const movement = { x: 0, z: 0 };
  let headSkillArmed = false;
  const headMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.29, 24),
    new THREE.MeshBasicMaterial({
      color: '#ffe395',
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  headMarker.rotation.x = -Math.PI / 2;
  headMarker.visible = false;
  scene.add(headMarker);
  const headRay = new THREE.Raycaster();
  const headOrigin = new THREE.Vector3();
  const headDirection = new THREE.Vector3();
  const lastAlivePosition = new THREE.Vector3();
  let followInitialized = false;
  let followedGeneration = -1;
  let respawnBlend = 0;
  const debug = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false }),
  );
  debug.frustumCulled = false;
  debug.renderOrder = 10;
  debug.visible = false;
  scene.add(debug);
  function resize() {
    renderer.setSize(container.clientWidth, container.clientHeight);
    camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();
  return {
    setSelectedSkill(skill: Exclude<Ability, 'dash'> | null) {
      headSkillArmed = skill === 'trap';
      renderer.domElement.dataset.aiming = String(
        skill === 'pee' || skill === 'vomit',
      );
    },
    setMovement(x: number, z: number) {
      movement.x = x;
      movement.z = z;
    },
    recenterCamera() {
      follow.recenter();
    },
    aim(
      pointer: { x: number; y: number } | null,
      position: Vector3,
    ): { x: number; z: number } | undefined {
      if (!pointer) return undefined;
      const rect = renderer.domElement.getBoundingClientRect();
      aimRay.setFromCamera(
        new THREE.Vector2(
          ((pointer.x - rect.left) / rect.width) * 2 - 1,
          (-(pointer.y - rect.top) / rect.height) * 2 + 1,
        ),
        camera,
      );
      const hit = aimRay.ray.intersectPlane(
        new THREE.Plane(new THREE.Vector3(0, 1, 0), -position.y),
        new THREE.Vector3(),
      );
      if (!hit) return undefined;
      const dx = hit.x - position.x;
      const dz = hit.z - position.z;
      const length = Math.hypot(dx, dz);
      return length > 0.2 ? { x: dx / length, z: dz / length } : undefined;
    },
    get yaw() {
      return follow.yaw;
    },
    resetCamera() {
      follow.reset();
    },
    draw(
      snapshot: TrainingSnapshot,
      dt: number,
      lines?: { vertices: Float32Array; colors: Float32Array },
      effectsDelta = dt,
    ) {
      const human = snapshot.participants[0]!;
      if (!followInitialized) {
        lastAlivePosition.copy(human.character.body.position);
        followedGeneration = human.generation;
        followInitialized = true;
      }
      if (human.generation !== followedGeneration) {
        followedGeneration = human.generation;
        respawnBlend = 1;
      }
      if (
        !human.respawning &&
        human.character.state !== 'fallen' &&
        (human.character.body.position.y >= 0.2 || human.character.grip)
      )
        lastAlivePosition.copy(human.character.body.position);
      respawnBlend = Math.max(0, respawnBlend - dt);
      follow.update(lastAlivePosition, dt, cameraObstacles, {
        moveX: effectsDelta > 0 ? movement.x : 0,
        moveZ: effectsDelta > 0 ? movement.z : 0,
        facing: human.character.facing,
        relocating: respawnBlend > 0,
        grounded: human.character.grounded,
        ...(human.character.grip
          ? { hanging: human.character.grip.anchor }
          : {}),
      });
      headMarker.visible = false;
      const combatState = snapshot.combat.actors[human.id];
      if (
        headSkillArmed &&
        !human.respawning &&
        !human.character.grounded &&
        !['downed', 'recovering', 'fallen', 'hanging'].includes(
          human.character.state,
        ) &&
        !combatState?.airPoopUsed &&
        !combatState?.stunRemaining &&
        !combatState?.windup &&
        (combatState?.cooldowns.trap ?? 0) === 0
      ) {
        headOrigin.copy(human.character.body.position);
        headOrigin.y -= 0.18;
        let nearest = Infinity;
        for (const target of snapshot.participants) {
          if (
            target.id === human.id ||
            target.respawning ||
            (snapshot.combat.actors[target.id]?.immunityRemaining ?? 0) > 0
          )
            continue;
          const head = headPoopContact(
            human.character,
            target.character,
            snapshot.combat.config,
          );
          if (!head) continue;
          headDirection.set(head.x, head.y, head.z).sub(headOrigin);
          const distance = headDirection.length();
          headRay.set(headOrigin, headDirection.normalize());
          headRay.far = Math.max(0, distance - 0.03);
          if (
            distance < nearest &&
            headRay.intersectObjects(cameraObstacles ?? [], false).length === 0
          ) {
            nearest = distance;
            headMarker.position.set(head.x, head.y + 0.12, head.z);
            headMarker.visible = true;
          }
        }
      }
      renderer.domElement.dataset.headTarget = String(headMarker.visible);
      arena?.update(snapshot.arena?.barAngle ?? 0);
      fart.update(
        snapshot.combat,
        snapshot.participants,
        effectsDelta,
        snapshot.tick,
        camera,
      );
      renderer.domElement.dataset.fartParticles = String(fart.count);
      for (const participant of snapshot.participants) {
        let view = characters.get(participant.id);
        if (!view) {
          view = createCharacterView(scene, participant.color);
          characters.set(participant.id, view);
        }
        view.setVisible(!participant.respawning);
        view.update(participant.character, dt, fart.pose(participant.id));
      }
      for (const [id, view] of characters)
        if (!snapshot.participants.some((p) => p.id === id)) {
          view.dispose();
          characters.delete(id);
        }
      combat.update(
        snapshot.combat,
        snapshot.participants,
        effectsDelta,
        snapshot.tick,
      );
      debug.visible = !!lines;
      if (lines) {
        debug.geometry.dispose();
        debug.geometry = new THREE.BufferGeometry();
        debug.geometry.setAttribute(
          'position',
          new THREE.BufferAttribute(lines.vertices, 3),
        );
        debug.geometry.setAttribute(
          'color',
          new THREE.BufferAttribute(lines.colors, 4),
        );
      }
      renderer.render(scene, camera);
    },
    dispose() {
      window.removeEventListener('resize', resize);
      follow.dispose();
      for (const character of characters.values()) character.dispose();
      scene.remove(headMarker);
      headMarker.geometry.dispose();
      headMarker.material.dispose();
      combat.dispose();
      fart.dispose();
      arena?.dispose();
      ground.geometry.dispose();
      ground.material.dispose();
      grid.geometry.dispose();
      if (Array.isArray(grid.material))
        grid.material.forEach((material) => material.dispose());
      else grid.material.dispose();
      border.geometry.dispose();
      border.material.dispose();
      debug.geometry.dispose();
      debug.material.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
