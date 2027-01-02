import * as THREE from 'three';
import {
  lootCarryPosition,
  lootLayout,
  arenaBaseSafe,
  lookOf,
} from '@sh/shared';
import { headPoopContact } from '@sh/simulation';
import type {
  LootMap,
  CharacterConfig,
  TrainingSnapshot,
  Vector3,
  Ability,
} from '@sh/shared';
import { createFollowCamera } from '../camera/follow-camera';
import { createCharacterView } from './character-view';
import { createLootView } from './loot-view';
import { createCombatView } from './combat-view';
import { createFactoryArenaView } from './factory-arena-view';
import { createVaivenView } from './vaiven-view';
import { createArenaView } from './arena-view';
import { createArenaFartView } from './fart/arena-fart-view';
import { createFactoryInspection } from '../camera/factory-inspection';
import { RespawnFraming } from '../camera/respawn-framing';

export function createScene(
  container: HTMLElement,
  config: Readonly<CharacterConfig>,
  map: 'flat' | 'vertical' | 'loot' = 'flat',
  participantCount = 1,
  lootMap?: LootMap,
) {
  const layout = lootLayout(lootMap);
  const vertical = map !== 'flat';
  let controlsEnabled = false;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  const pixelRatio = Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(pixelRatio);
  let manyParticipants = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor('#111713');
  renderer.domElement.setAttribute(
    'aria-label',
    'Laboratorio de personaje dinámico',
  );
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(
    '#111713',
    map === 'loot' ? 65 : 25,
    map === 'loot' ? 160 : 65,
  );
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
  const follow = createFollowCamera(
    renderer.domElement,
    camera,
    () => controlsEnabled,
    { distance: 6.5, pitch: 0.42, yaw: Math.PI },
    true,
    true,
  );
  const inspection = createFactoryInspection(
    renderer.domElement,
    config.groundHalfExtent * 1.05,
    map === 'loot',
    () => {
      controlsEnabled = false;
    },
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
  if (map !== 'loot') scene.add(border);
  const arena =
    map === 'loot'
      ? layout.id === 'vaiven'
        ? createVaivenView(scene, layout)
        : createFactoryArenaView(scene, layout)
      : vertical
        ? createArenaView(scene)
        : null;
  renderer.domElement.dataset.map = map;
  ground.updateMatrixWorld(true);
  const cameraObstacles = arena ? arena.obstacles : undefined;
  const characters = new Map<string, ReturnType<typeof createCharacterView>>();
  const characterGenerations = new Map<string, number>();
  const reducedEffects = participantCount >= 9;
  const fart = createArenaFartView(scene, reducedEffects);
  const loot = map === 'loot' ? createLootView(scene) : null;
  const combat = createCombatView(
    scene,
    config.groundHalfExtent,
    arena?.obstacles ?? [],
    vertical,
    map === 'loot'
      ? {
          floorSupport: (x: number, z: number) => {
            const y = layout.height(x, z, 0);
            return y !== null && Math.abs(y) < 0.05;
          },
          height: layout.height,
        }
      : undefined,
    reducedEffects,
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
  const framing = new RespawnFraming();
  let faced = -1;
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
    inspection.resize(camera.aspect);
  }
  window.addEventListener('resize', resize);
  resize();
  return {
    get inspecting() {
      return inspection.active;
    },
    orbitStick(x: number, y: number, dt: number) {
      follow.orbitStick(x, y, dt);
    },
    orbitDrag(dx: number, dy: number) {
      follow.orbitDrag(dx, dy);
    },
    zoomStick(value: number, dt: number) {
      follow.zoomStick(value, dt);
    },
    captureMouse() {
      controlsEnabled = true;
      follow.capture();
    },
    setControlsEnabled(value: boolean) {
      controlsEnabled = value && !inspection.active;
    },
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
      if (
        document.pointerLockElement === renderer.domElement ||
        renderer.domElement.dataset.cameraFallback === 'true'
      )
        return { x: -Math.sin(follow.yaw), z: -Math.cos(follow.yaw) };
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
      const crowded = snapshot.participants.length >= 9;
      if (crowded !== manyParticipants) {
        manyParticipants = crowded;
        renderer.setPixelRatio(
          crowded ? Math.min(pixelRatio, 0.85) : pixelRatio,
        );
        sun.shadow.mapSize.setScalar(crowded ? 1024 : 2048);
        sun.shadow.dispose();
        sun.shadow.map = null;
        sun.shadow.needsUpdate = true;
      }
      const human = snapshot.participants[0]!;
      // Rounds on this map start looking at the loot, wherever one stands.
      if (
        layout.id === 'vaiven' &&
        map === 'loot' &&
        snapshot.tick === 0 &&
        faced !== human.generation
      ) {
        const { x, z } = human.character.body.position;
        faced = human.generation;
        follow.look(Math.atan2(x, z));
      }
      const frame = framing.update(human, dt, config.groundHalfExtent);
      renderer.domElement.dataset.respawnOverview = String(frame.overview);
      follow.update(
        frame.position,
        dt,
        inspection.active ? [] : cameraObstacles,
        {
          moveX: effectsDelta > 0 ? movement.x : 0,
          moveZ: effectsDelta > 0 ? movement.z : 0,
          facing: human.character.facing,
          relocating: frame.relocating,
          overview: frame.overview,
          lookHeight: 0.75,
          grounded: human.character.grounded,
          ...(human.character.grip
            ? { hanging: human.character.grip.anchor }
            : {}),
        },
      );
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
      arena?.update(snapshot.arena?.barAngle ?? 0, snapshot, effectsDelta);
      fart.update(
        snapshot.combat,
        snapshot.participants,
        effectsDelta,
        snapshot.tick,
        inspection.camera(camera),
      );
      renderer.domElement.dataset.fartParticles = String(fart.count);
      for (const participant of snapshot.participants) {
        let view = characters.get(participant.id);
        if (!view) {
          view = createCharacterView(
            scene,
            participant.color,
            participant.id === human.id ? 'full' : 'light',
            lookOf(snapshot.options.looks, participant.id),
          );
          characters.set(participant.id, view);
        }
        if (
          characterGenerations.get(participant.id) !== participant.generation
        ) {
          view.resetAnimation(characterGenerations.has(participant.id));
          characterGenerations.set(participant.id, participant.generation);
        }
        view.setVisible(!participant.respawning);
        const cue = snapshot.combat.events
          .slice()
          .reverse()
          .find(
            (e) =>
              e.actorId === participant.id &&
              (e.kind === 'vomit' ||
                e.kind === 'head-poop' ||
                e.kind === 'kick'),
          );
        view.update(
          participant.character,
          effectsDelta,
          fart.pose(participant.id),
          snapshot.combat.actors[participant.id],
          cue,
          {
            edge:
              participant.character.grounded &&
              (map === 'loot'
                ? layout.liftHeight(
                    participant.character.body.position.x,
                    participant.character.body.position.z,
                    0,
                  ) === null &&
                  !layout.walkable(
                    participant.character.body.position.x,
                    participant.character.body.position.z,
                    participant.character.body.position.y - 0.7,
                    0.8,
                  )
                : vertical
                  ? !arenaBaseSafe(
                      participant.character.body.position.x,
                      participant.character.body.position.z,
                      0.8,
                    )
                  : Math.max(
                      Math.abs(participant.character.body.position.x),
                      Math.abs(participant.character.body.position.z),
                    ) >
                    config.groundHalfExtent - 0.8),
            kos: participant.kos ?? 0,
            selfDash: snapshot.combat.events.some(
              (e) => e.kind === 'dash' && e.actorId === participant.id,
            ),
          },
          snapshot.loot?.items.some((i) => i.carrierId === participant.id)
            ? lootCarryPosition(participant.character, snapshot.loot.config)
            : undefined,
          snapshot.participants.find(
            (p) =>
              p.id === snapshot.combat.actors[participant.id]?.grab?.targetId,
          )?.character.body.position,
        );
        if (participant.id === human.id) {
          const q = participant.character.body.rotation;
          const fx = 2 * (q.x * q.z + q.y * q.w),
            fz = 1 - 2 * (q.x * q.x + q.y * q.y);
          renderer.domElement.dataset.aimAlignment = String(
            (fx * -Math.sin(follow.yaw) + fz * -Math.cos(follow.yaw)) /
              Math.max(0.001, Math.hypot(fx, fz)),
          );
          renderer.domElement.dataset.characterAnimation = view.animationMode;
          renderer.domElement.dataset.characterGesture = view.gestureMode;
        }
      }
      for (const [id, view] of characters)
        if (!snapshot.participants.some((p) => p.id === id)) {
          view.dispose();
          characters.delete(id);
          characterGenerations.delete(id);
        }
      combat.update(
        snapshot.combat,
        snapshot.participants,
        effectsDelta,
        snapshot.tick,
        snapshot.options.looks,
      );
      loot?.update(snapshot, effectsDelta);
      renderer.domElement.dataset.lootState =
        snapshot.loot?.items[0]?.state ?? 'none';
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
      renderer.render(scene, inspection.camera(camera));
    },
    dispose() {
      window.removeEventListener('resize', resize);
      follow.dispose();
      inspection.dispose();
      for (const character of characters.values()) character.dispose();
      scene.remove(headMarker);
      headMarker.geometry.dispose();
      headMarker.material.dispose();
      loot?.dispose();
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
