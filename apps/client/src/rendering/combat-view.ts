import * as THREE from 'three';
import type {
  LookChoices,
  CombatSnapshot,
  ParticipantSnapshot,
} from '@sh/shared';
import { createHeadPoopView } from './head-poop-view';
import { createLiquidView } from './liquid/view';
import { createVomitView } from './liquid/vomit-view';

/** Silent procedural signals only: effects never create physics bodies. */
export function createCombatView(
  scene: THREE.Scene,
  extent: number,
  obstacles: THREE.Object3D[] = [],
  vertical = false,
  surface?: {
    floorSupport(x: number, z: number): boolean;
    height(x: number, z: number, below: number): number | null;
  },
  reducedEffects = false,
) {
  const headPoop = createHeadPoopView(scene);
  const liquid = createLiquidView(
    scene,
    extent,
    obstacles,
    vertical,
    surface,
    reducedEffects,
  );
  const vomit = createVomitView(
    scene,
    extent,
    obstacles,
    vertical,
    surface,
    reducedEffects,
  );
  const trapGeometry = new THREE.ConeGeometry(0.32, 0.3, 9);
  const brown = new THREE.MeshStandardMaterial({
    color: '#814a27',
    roughness: 0.95,
  });
  const traps = new Map<number, THREE.Mesh>();
  const stuck = new Map<string, THREE.Mesh>();
  const flashes = new Map<
    number,
    THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  >();
  const ring = new THREE.RingGeometry(0.7, 1, 32);
  const starGeometry = new THREE.OctahedronGeometry(0.07);
  const starMaterial = new THREE.MeshBasicMaterial({ color: '#f7ff9c' });
  const markers = new Map<string, THREE.Group>();
  const windups = new Map<
    string,
    THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>
  >();
  return {
    update(
      snapshot: CombatSnapshot,
      participants: readonly ParticipantSnapshot[],
      dt: number,
      tick: number,
      looks?: LookChoices,
    ) {
      headPoop.update(snapshot, participants);
      liquid.update(snapshot, participants, dt, tick);
      vomit.update(snapshot, participants, dt, tick, looks);
      for (const trap of snapshot.traps) {
        let mesh = traps.get(trap.id);
        if (!mesh) {
          mesh = new THREE.Mesh(trapGeometry, brown);
          mesh.castShadow = true;
          traps.set(trap.id, mesh);
          scene.add(mesh);
        }
        mesh.position.set(
          trap.position.x,
          trap.position.y + 0.12,
          trap.position.z,
        );
        mesh.scale.setScalar(
          trap.age < snapshot.config.trapArmSeconds ? 0.75 : 1,
        );
        mesh.visible =
          trap.remaining > 2 || Math.floor(trap.remaining * 8) % 2 === 0;
      }
      for (const [id, mesh] of traps)
        if (!snapshot.traps.some((trap) => trap.id === id)) {
          scene.remove(mesh);
          traps.delete(id);
        }
      for (const event of snapshot.events.slice(-64)) {
        if (event.kind !== 'trap-trigger') continue;
        let mesh = flashes.get(event.id);
        if (!mesh) {
          mesh = new THREE.Mesh(
            ring,
            new THREE.MeshBasicMaterial({
              color: '#b97945',
              transparent: true,
              opacity: 0.4,
              depthWrite: false,
              side: THREE.DoubleSide,
            }),
          );
          flashes.set(event.id, mesh);
          scene.add(mesh);
        }
        mesh.position.set(
          event.position.x,
          Math.max(0.065, event.position.y - 0.6),
          event.position.z,
        );
        mesh.material.opacity = (event.remaining / 0.35) * 0.45;
        mesh.rotation.set(-Math.PI / 2, 0, 0);
        mesh.scale.setScalar(0.8 * (1 - (event.remaining / 0.35) * 0.5));
      }
      for (const [id, mesh] of flashes)
        if (!snapshot.events.slice(-64).some((event) => event.id === id)) {
          mesh.material.dispose();
          scene.remove(mesh);
          flashes.delete(id);
        }
      for (const participant of participants) {
        let marker = markers.get(participant.id);
        if (!marker) {
          marker = new THREE.Group();
          for (let i = 0; i < 3; i++) {
            const star = new THREE.Mesh(starGeometry, starMaterial);
            marker.add(star);
          }
          markers.set(participant.id, marker);
          scene.add(marker);
        }
        const s = snapshot.actors[participant.id];
        marker.visible = !!s && s.stunRemaining > 0 && !participant.respawning;
        const p = participant.character.body.position;
        let puddle = stuck.get(participant.id);
        if (!puddle) {
          puddle = new THREE.Mesh(trapGeometry, brown);
          puddle.scale.set(1.7, 1.1, 1.7);
          stuck.set(participant.id, puddle);
          scene.add(puddle);
        }
        const { radius, halfSegment } = participant.character.config;
        puddle.visible = !!s?.trappedRemaining && !participant.respawning;
        puddle.position.set(p.x, p.y - radius - halfSegment + 0.14, p.z);
        let warning = windups.get(participant.id);
        if (!warning) {
          warning = new THREE.Mesh(
            ring,
            new THREE.MeshBasicMaterial({
              color: '#b7ee72',
              transparent: true,
              opacity: 0.6,
              depthWrite: false,
              side: THREE.DoubleSide,
            }),
          );
          warning.rotation.x = -Math.PI / 2;
          windups.set(participant.id, warning);
          scene.add(warning);
        }
        warning.visible = !!s?.windup && !participant.respawning;
        warning.position.set(p.x, 0.055, p.z);
        warning.scale.setScalar(0.45 + (s?.windup?.remaining ?? 0));
        warning.material.color.set(
          s?.windup?.ability === 'trap' ? '#bf8758' : '#b7ee72',
        );
        marker.position.set(p.x, p.y + 0.9, p.z);
        for (const [index, star] of marker.children.entries()) {
          const angle = (s?.stunRemaining ?? 0) * 8 + (index / 3) * Math.PI * 2;
          star.position.set(
            Math.cos(angle) * 0.3,
            Math.sin(angle * 2) * 0.05,
            Math.sin(angle) * 0.3,
          );
        }
      }
    },
    dispose() {
      for (const object of [
        ...traps.values(),
        ...stuck.values(),
        ...flashes.values(),
        ...markers.values(),
        ...windups.values(),
      ])
        scene.remove(object);
      for (const mesh of flashes.values()) mesh.material.dispose();
      for (const mesh of windups.values()) mesh.material.dispose();
      headPoop.dispose();
      liquid.dispose();
      vomit.dispose();
      trapGeometry.dispose();
      brown.dispose();
      ring.dispose();
      starGeometry.dispose();
      starMaterial.dispose();
    },
  };
}
