import * as THREE from 'three';
import {
  CANNON_CONFIG,
  cannonBall,
  cannonClock,
  FACTORY_CONFIG,
  LIFT_THICKNESS,
  liftTop,
  lootCarryPosition,
} from '@sh/shared';
import type { FactoryLayout, TrainingSnapshot, Vector3 } from '@sh/shared';
import { deliveryInfo, ENDS } from '../delivery';
import { createFactoryArenaView } from './factory-arena-view';
import { loadVaivenModel } from './vaiven-model';

const H = FACTORY_CONFIG.height;
const CLOSED = new THREE.Color('#5b5563');
const WHITE = new THREE.Color('#ffffff');
const BEAM_HEIGHT = 16;
const LID_OPEN = 1.75;
/** Chevrons painted on the ramps of each route, this many per ramp. */
const PER_RAMP = 4;

/**
 * El vaivén as people see it. The Blender model replaces plain shapes that are
 * there from the first frame, so no obstacle is ever invisible while loading.
 */
export function createVaivenView(scene: THREE.Scene, layout: FactoryLayout) {
  const base = createFactoryArenaView(scene, layout, false);
  const root = new THREE.Group();
  root.name = 'vaiven';
  scene.add(root);
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const geometry = <T extends THREE.BufferGeometry>(g: T) => {
    geometries.add(g);
    return g;
  };
  const material = <T extends THREE.Material>(m: T) => {
    materials.add(m);
    return m;
  };
  /** Named places that the model fills in once it arrives. */
  const slots: { part: string; mesh: THREE.Mesh }[] = [];
  const slot = (
    part: string,
    parent: THREE.Object3D,
    placeholder?: THREE.BufferGeometry,
    color = '#8a8197',
  ) => {
    const mesh = new THREE.Mesh(
      geometry(placeholder ?? new THREE.BufferGeometry()),
      material(new THREE.MeshStandardMaterial({ color, roughness: 0.7 })),
    );
    mesh.name = part;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.visible = !!placeholder;
    parent.add(mesh);
    slots.push({ part, mesh });
    return mesh;
  };
  const group = (x = 0, y = 0, z = 0, parent: THREE.Object3D = root) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  slot('trims', root).castShadow = false;
  slot('pillars', root).castShadow = false;
  const sewer = new THREE.Mesh(
    geometry(new THREE.CircleGeometry(48, 48)),
    material(
      new THREE.MeshBasicMaterial({
        color: '#40571d',
        vertexColors: true,
        transparent: true,
        depthWrite: false,
      }),
    ),
  );
  {
    // Bright under the map and gone before its edge: no horizon line.
    const count = sewer.geometry.getAttribute('position').count;
    const fade = new Float32Array(count * 4).fill(1);
    for (let i = 1; i < count; i++) fade[i * 4 + 3] = 0;
    sewer.geometry.setAttribute('color', new THREE.BufferAttribute(fade, 4));
  }
  sewer.renderOrder = -1;
  sewer.rotation.x = -Math.PI / 2;
  sewer.position.y = -8.4;
  root.add(sewer);

  const beamGeometry = geometry(
    new THREE.CylinderGeometry(H, H, BEAM_HEIGHT, 32, 1, true),
  );
  {
    // Fades towards the top through its vertex colours.
    const at = beamGeometry.getAttribute('position');
    const fade = new Float32Array(at.count * 4).fill(1);
    for (let i = 0; i < at.count; i++) fade[i * 4 + 3] = at.getY(i) > 0 ? 0 : 1;
    beamGeometry.setAttribute('color', new THREE.BufferAttribute(fade, 4));
  }
  const ringGeometry = geometry(new THREE.RingGeometry(H * 0.86, H, 48));
  const chevronGeometry = geometry(new THREE.BufferGeometry());
  chevronGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        // A flat arrow head that points to +x.
        -0.25, 0, -0.6, 0.05, 0, -0.6, 0.45, 0, 0, 0.15, 0, 0, 0.15, 0, 0, 0.45,
        0, 0, 0.05, 0, 0.6, -0.25, 0, 0.6,
      ],
      3,
    ),
  );
  chevronGeometry.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6]);
  const ends = layout.stations.map((station) => {
    const { x, y, z } = station.position;
    const side = Math.sign(x);
    const look = ENDS[station.id]!;
    const color = new THREE.Color(look.color);
    const place = group(x, y, z);
    // Everything here is modelled facing +x; both ends face the middle.
    place.rotation.y = side > 0 ? Math.PI : 0;
    slot(
      'toilet',
      place,
      new THREE.CylinderGeometry(0.5, 0.35, 0.8, 12).translate(0, 0.4, 0),
      '#f6f1e7',
    );
    const lid = group(-0.5, 0.84, 0, place);
    slot('toilet-lid', lid);
    slot('arch', place);
    const letterPaint = material(
      new THREE.MeshStandardMaterial({
        color: CLOSED,
        emissive: color,
        emissiveIntensity: 0,
        roughness: 0.5,
      }),
    );
    const letter = slot(`letter-${look.letter.toLowerCase()}`, place);
    letter.position.set(0.1, 5.6, 0);
    const glow = (opacity: number) =>
      material(
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
    const beamPaint = glow(0.2);
    beamPaint.vertexColors = true;
    const beam = new THREE.Mesh(beamGeometry, beamPaint);
    beam.position.y = BEAM_HEIGHT / 2;
    place.add(beam);
    const ringPaint = glow(0.9);
    ringPaint.blending = THREE.NormalBlending;
    const ring = new THREE.Mesh(ringGeometry, ringPaint);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    place.add(ring);
    // The way there: arrows on its ramps, from the middle to the end.
    const suffix = new RegExp(`^(center|base)-ramp-${station.id}-`);
    const arrows = layout.surfaces
      .filter((p) => suffix.test(p.id))
      .flatMap((ramp) => {
        const [a, b, c, d] = ramp.polygon as [
          readonly [number, number],
          readonly [number, number],
          readonly [number, number],
          readonly [number, number],
        ];
        const one = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2] as const;
        const two = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2] as const;
        const down =
          ramp.slopeX * (two[0] - one[0]) + ramp.slopeZ * (two[1] - one[1]) < 0;
        const [from, to] = down ? [one, two] : [two, one];
        const order = ramp.id.startsWith('center') ? 0 : PER_RAMP;
        return Array.from({ length: PER_RAMP }, (_, i) => {
          const t = (i + 1) / (PER_RAMP + 1);
          const px = from[0] + (to[0] - from[0]) * t,
            pz = from[1] + (to[1] - from[1]) * t;
          const py = ramp.top + ramp.slopeX * px + ramp.slopeZ * pz;
          const dx = to[0] - from[0],
            dz = to[1] - from[1];
          const forward = new THREE.Vector3(
            dx,
            ramp.slopeX * dx + ramp.slopeZ * dz,
            dz,
          ).normalize();
          const across = new THREE.Vector3(-dz, 0, dx).normalize();
          const up = across.clone().cross(forward);
          return {
            order: order + i,
            matrix: new THREE.Matrix4()
              .makeBasis(forward, up, across)
              .setPosition(px, py + 0.035, pz),
          };
        });
      });
    const trail = new THREE.InstancedMesh(
      chevronGeometry,
      material(
        new THREE.MeshBasicMaterial({
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        }),
      ),
      arrows.length,
    );
    arrows.forEach((arrow, i) => {
      trail.setMatrixAt(i, arrow.matrix);
      trail.setColorAt(i, color);
    });
    trail.computeBoundingSphere();
    root.add(trail);
    return {
      id: station.id,
      position: station.position,
      color,
      lid,
      letter,
      letterPaint,
      beam,
      beamPaint,
      ring,
      trail,
      arrows,
      openness: 0,
    };
  });

  const pads = (layout.trampolines ?? []).map((t) => {
    const mesh = slot(
      'trampoline',
      group(t.x, t.y, t.z),
      new THREE.CylinderGeometry(t.radius, t.radius, 0.08, 24),
      '#2f7df0',
    );
    return { ...t, mesh, kick: 0 };
  });
  const lifts = (layout.lifts ?? []).map((lift) => ({
    lift,
    mesh: slot(
      'lift',
      group(lift.x, 0, lift.z),
      new THREE.BoxGeometry(
        lift.halfX * 2,
        LIFT_THICKNESS,
        lift.halfZ * 2,
      ).translate(0, -LIFT_THICKNESS / 2, 0),
      '#f25fb4',
    ),
  }));
  const { rotor } = layout;
  const bar = group(rotor.x, rotor.y, rotor.z);
  for (let i = 0; i < rotor.blades; i++) {
    const arm = slot(
      'bar',
      bar,
      new THREE.BoxGeometry(
        rotor.length - rotor.inner,
        rotor.halfHeight * 2,
        rotor.halfWidth * 2,
      ).translate((rotor.length + rotor.inner) / 2, 0, 0),
      '#e5383b',
    );
    arm.rotation.y = (i * Math.PI * 2) / rotor.blades;
  }
  const cannons = (layout.cannons ?? []).map((cannon) => {
    const y = layout.height(cannon.x, cannon.z)!;
    const turned = group(cannon.x, y, cannon.z);
    turned.rotation.y = Math.atan2(-cannon.dz, cannon.dx);
    const pipe = slot(
      'cannon',
      turned,
      new THREE.BoxGeometry(1.4, 1.2, 1).translate(-0.1, 0.6, 0),
      '#7d6a73',
    );
    const ball = group();
    slot(
      'poop-ball',
      ball,
      new THREE.SphereGeometry(CANNON_CONFIG.radius, 12, 8),
      '#7a4322',
    );
    const lanePaint = material(
      new THREE.MeshBasicMaterial({
        color: '#ff4a3d',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    // Dashes on the floor show where the ball is about to roll.
    const dash = geometry(new THREE.PlaneGeometry(0.5, 0.16));
    const lane = group();
    for (let d = 1; d < cannon.range; d += 0.8) {
      const px = cannon.x + cannon.dx * d,
        pz = cannon.z + cannon.dz * d;
      const mesh = new THREE.Mesh(dash, lanePaint);
      mesh.position.set(px, (layout.height(px, pz) ?? y) + 0.03, pz);
      const ahead = layout.height(px + cannon.dx * 0.2, pz + cannon.dz * 0.2);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = Math.atan2(-cannon.dz, cannon.dx) + Math.PI / 2;
      mesh.rotation.x =
        -Math.PI / 2 -
        Math.atan2((ahead ?? y) - (layout.height(px, pz) ?? y), 0.2);
      lane.add(mesh);
    }
    return { cannon, pipe, ball, lane, lanePaint };
  });

  // Over the local carrier, pointing at the open end.
  const guidePaint = material(
    new THREE.MeshBasicMaterial({ depthTest: false, transparent: true }),
  );
  const outline = material(
    new THREE.MeshBasicMaterial({
      color: '#1d1822',
      depthTest: false,
      transparent: true,
    }),
  );
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0.62, 0);
  for (const [x, y] of [
    [0.1, 0.42],
    [0.1, 0.17],
    [-0.5, 0.17],
    [-0.5, -0.17],
    [0.1, -0.17],
    [0.1, -0.42],
  ] as const)
    arrowShape.lineTo(x, y);
  const arrowGeometry = geometry(
    new THREE.ShapeGeometry(arrowShape).rotateX(-Math.PI / 2),
  );
  const guide = group();
  for (const [paint, size, order] of [
    [outline, 1.22, 20],
    [guidePaint, 1, 21],
  ] as const) {
    const mesh = new THREE.Mesh(arrowGeometry, paint);
    mesh.scale.setScalar(size);
    mesh.renderOrder = order;
    guide.add(mesh);
  }
  // Over the loot, seen through walls from anywhere.
  const markerPaint = material(
    new THREE.MeshBasicMaterial({
      color: '#ffd23e',
      depthTest: false,
      transparent: true,
      opacity: 0.95,
      fog: false,
    }),
  );
  const marker = new THREE.Mesh(
    geometry(new THREE.ConeGeometry(0.28, 0.5, 4).rotateX(Math.PI)),
    markerPaint,
  );
  marker.renderOrder = 19;
  root.add(marker);

  let disposed = false;
  /** Meshes keep the model's shared geometry; only their paint is their own. */
  void loadVaivenModel().then(
    (parts) => {
      if (disposed) return;
      const adopt = (mesh: THREE.Mesh, name: string) => {
        const part = parts.get(name);
        if (!part) return;
        mesh.geometry = part.geometry;
        mesh.material = material(
          (part.material as THREE.MeshStandardMaterial).clone(),
        );
        mesh.visible = true;
      };
      for (const { part, mesh } of slots) adopt(mesh, part);
      for (const mesh of base.obstacles)
        if (mesh instanceof THREE.Mesh) adopt(mesh, mesh.name);
      base.hideOutlines();
      for (const end of ends) end.letter.material = end.letterPaint;
    },
    () => console.warn('El mapa usa formas simples: no cargó su modelo.'),
  );

  let time = 0;
  const tint = new THREE.Color();
  return {
    obstacles: base.obstacles,
    update(angle: number, snapshot?: TrainingSnapshot, dt = 0) {
      time += dt;
      bar.rotation.y = angle;
      for (const { lift, mesh } of lifts)
        mesh.position.y = liftTop(lift, angle);
      for (const { cannon, pipe, ball, lane, lanePaint } of cannons) {
        const at = cannonBall(cannon, angle, rotor.speed);
        ball.visible = !!at;
        if (at) {
          const travelled = Math.hypot(at.x - cannon.x, at.z - cannon.z);
          ball.position.set(
            at.x,
            (layout.height(at.x, at.z) ?? 0) + CANNON_CONFIG.radius,
            at.z,
          );
          ball.rotation.set(
            (travelled / CANNON_CONFIG.radius) * cannon.dz,
            0,
            0,
          );
        }
        const turn = (Math.PI * 2) / rotor.speed;
        const until = turn - cannonClock(cannon, angle, rotor.speed);
        const near = Math.max(0, 1 - until / CANNON_CONFIG.warning);
        lanePaint.opacity = at
          ? 0.8
          : near && 0.35 + 0.45 * Math.abs(Math.sin(until * 9));
        lane.visible = lanePaint.opacity > 0;
        pipe.scale.set(1 - near * 0.15, 1 + near * 0.22, 1 + near * 0.22);
      }
      if (!snapshot) return;
      for (const pad of pads) {
        const hit = snapshot.participants.some(
          ({ character: c, respawning }) => {
            const p = c.body.position;
            return (
              !respawning &&
              c.body.velocity.y > 6 &&
              p.y - pad.y < 2 &&
              p.y > pad.y &&
              Math.hypot(p.x - pad.x, p.z - pad.z) < pad.radius + 0.5
            );
          },
        );
        pad.kick = hit ? 1 : Math.max(0, pad.kick - dt * 2.5);
        pad.mesh.scale.y =
          1 + Math.sin(pad.kick * Math.PI * 3) * pad.kick * 1.4;
      }
      const info = deliveryInfo(snapshot);
      if (!info) return;
      const blink = Math.sin(time * 14) > 0;
      for (const end of ends) {
        const open = end.id === info.active;
        const coming = info.warning && !open;
        end.openness +=
          ((open ? 1 : 0) - end.openness) * (1 - Math.exp(-9 * dt));
        // The lid closes flat over the bowl and rattles just before it moves.
        end.lid.rotation.z =
          end.openness * LID_OPEN +
          (info.warning ? Math.abs(Math.sin(time * 22)) * 0.12 : 0);
        const lit = open ? !info.warning || blink : coming && blink;
        end.letterPaint.color.copy(lit ? end.color : CLOSED);
        end.letterPaint.emissiveIntensity = lit ? 0.75 : 0;
        end.letter.scale.setScalar(open ? 1.12 : 0.85);
        end.beam.visible = end.ring.visible = lit;
        end.beamPaint.opacity = open ? 0.2 : 0.08;
        end.ring.scale.setScalar(1 + 0.06 * Math.sin(time * 5));
        end.trail.visible = open;
        if (open) {
          end.arrows.forEach(({ order }, i) => {
            const wave = (((time * 7 - order) % 8) + 8) % 8;
            end.trail.setColorAt(
              i,
              tint.copy(end.color).lerp(WHITE, wave < 1.6 ? 0.75 : 0),
            );
          });
          end.trail.instanceColor!.needsUpdate = true;
        }
      }
      const self = snapshot.participants[0]!;
      const item = snapshot.loot!.items[0]!;
      const mine = item.carrierId === self.id && !self.respawning;
      const target = ends.find((e) => e.id === info.active)!;
      guide.visible = mine;
      if (mine) {
        const p = self.character.body.position;
        guide.position.set(p.x, p.y + 1.75 + 0.06 * Math.sin(time * 5), p.z);
        guide.rotation.y = Math.atan2(
          -(target.position.z - p.z),
          target.position.x - p.x,
        );
        guidePaint.color.copy(info.warning && blink ? WHITE : target.color);
      }
      const carrier = snapshot.participants.find(
        (p) => p.id === item.carrierId,
      );
      marker.visible = !mine && item.state !== 'recovery_pending';
      if (marker.visible) {
        const p: Vector3 = carrier
          ? lootCarryPosition(carrier.character, snapshot.loot!.config)
          : item.position;
        marker.position.set(p.x, p.y + 1 + 0.12 * Math.sin(time * 5), p.z);
        marker.rotation.y = time * 2;
        markerPaint.color.set(carrier ? '#ff5147' : '#ffd23e');
      }
    },
    dispose() {
      disposed = true;
      base.dispose();
      scene.remove(root);
      for (const end of ends) end.trail.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
