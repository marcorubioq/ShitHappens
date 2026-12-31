import * as THREE from 'three';
import { FART_DEFAULTS } from '@sh/shared';
import type { FartLabConfig } from '@sh/shared';

export interface FartSocket {
  position: THREE.Vector3;
  backward: THREE.Vector3;
}
export function buttSocket(
  position: { x: number; y: number; z: number },
  rotation: { x: number; y: number; z: number; w: number },
): FartSocket {
  const q = new THREE.Quaternion().copy(rotation);
  return {
    position: new THREE.Vector3(0, -0.28, -0.34)
      .applyQuaternion(q)
      .add(position),
    backward: new THREE.Vector3(0, 0, -1).applyQuaternion(q).normalize(),
  };
}
const vertexShader = `
attribute float puffSize; attribute float puffAngle; attribute float puffAge; attribute float puffSeed;
varying vec2 vUv; varying float vAge; varying float vSeed; varying float vDepth;
void main() {
  vUv=uv; vAge=puffAge; vSeed=puffSeed;
  float c=cos(puffAngle),s=sin(puffAngle);
  vec2 p=mat2(c,-s,s,c)*position.xy*puffSize;
  vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
  vDepth=-center.z;
  gl_Position=projectionMatrix*(center+vec4(p,0.,0.));
}`;
const fragmentShader = `
uniform vec3 startColor; uniform vec3 endColor; uniform float opacity; uniform float cameraClearance;
varying vec2 vUv; varying float vAge; varying float vSeed; varying float vDepth;
void main() {
  vec2 p=(vUv-.5)*2.;
  float angle=atan(p.y,p.x);
  float lobes=1.+.12*sin(angle*5.+vSeed)+.065*sin(angle*9.-vSeed*2.);
  float r=length(p)/lobes;
  float edge=1.-smoothstep(.56,.97,r);
  float curl=sin(p.x*9.+sin(p.y*7.+vSeed)+vAge*5.)*.5+.5;
  float light=clamp(.85-p.y*.2+curl*.13,0.,1.3);
  vec3 color=mix(startColor,endColor,smoothstep(.05,1.,vAge));
  color=mix(color,color*vec3(.73,.68,.5),fract(vSeed*.73)*.3);
  float fade=smoothstep(0.,.06,vAge)*(1.-smoothstep(.35,1.,vAge));
  float alpha=edge*fade*opacity*(.72+curl*.28);
  if(cameraClearance>0.) alpha*=smoothstep(.3,cameraClearance,vDepth);
  if(alpha<.005) discard;
  gl_FragColor=vec4(color*light,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
/** Reusable pooled gas renderer. It has no dependency on FartAbility or Rapier. */
export class FartVFX {
  private config: FartLabConfig = { ...FART_DEFAULTS };
  private readonly particles = Array.from({ length: 2048 }, () => ({
    active: false,
    owner: 0,
    age: 0,
    life: 0,
    seed: 0,
    angle: 0,
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
  }));
  private readonly jets = new Map<number, { age: number; credit: number }>();
  private readonly geometry = new THREE.PlaneGeometry(2, 2);
  private readonly sizes = new THREE.InstancedBufferAttribute(
    new Float32Array(2048),
    1,
  );
  private readonly angles = new THREE.InstancedBufferAttribute(
    new Float32Array(2048),
    1,
  );
  private readonly ages = new THREE.InstancedBufferAttribute(
    new Float32Array(2048),
    1,
  );
  private readonly seeds = new THREE.InstancedBufferAttribute(
    new Float32Array(2048),
    1,
  );
  private readonly material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    uniforms: {
      startColor: { value: new THREE.Color() },
      endColor: { value: new THREE.Color() },
      opacity: { value: 0.7 },
      cameraClearance: { value: 0 },
    },
  });
  private readonly mesh = new THREE.InstancedMesh(
    this.geometry,
    this.material,
    2048,
  );
  private readonly ringGeometry = new THREE.TorusGeometry(1, 0.028, 6, 64);
  private readonly rings = Array.from({ length: 16 }, () => ({
    age: -1,
    owner: -1,
    mesh: new THREE.Mesh(
      this.ringGeometry,
      new THREE.MeshBasicMaterial({
        color: '#d9e982',
        transparent: true,
        depthWrite: false,
      }),
    ),
  }));
  private readonly lineGeometry = new THREE.CylinderGeometry(1, 1, 1, 4);
  private readonly lineMaterial = new THREE.MeshBasicMaterial({
    color: '#e7ef9f',
    transparent: true,
    opacity: 0.72,
  });
  private readonly lines = new THREE.InstancedMesh(
    this.lineGeometry,
    this.lineMaterial,
    128,
  );
  private readonly streaks = Array.from({ length: 128 }, () => ({
    age: -1,
    owner: -1,
    position: new THREE.Vector3(),
    direction: new THREE.Vector3(),
  }));
  private cursor = 0;
  private ringCursor = 0;
  private streakCursor = 0;
  private serial = 0;
  private readonly transform = new THREE.Object3D();
  private readonly up = new THREE.Vector3(0, 1, 0);
  constructor(private readonly scene: THREE.Scene) {
    this.geometry.setAttribute('puffSize', this.sizes);
    this.geometry.setAttribute('puffAngle', this.angles);
    this.geometry.setAttribute('puffAge', this.ages);
    this.geometry.setAttribute('puffSeed', this.seeds);
    this.mesh.name = 'fart-gas-billboards';
    this.lines.name = 'fart-speed-lines';
    for (const mesh of [this.mesh, this.lines]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
    }
    for (const ring of this.rings) {
      ring.mesh.visible = false;
      scene.add(ring.mesh);
    }
    for (const attribute of [this.sizes, this.angles, this.ages, this.seeds])
      attribute.setUsage(THREE.DynamicDrawUsage);
    this.configure(this.config);
  }
  configure(config: FartLabConfig) {
    this.config = { ...config };
    this.material.uniforms.startColor!.value.set(config.startColor);
    this.material.uniforms.endColor!.value.set(config.endColor);
    this.material.uniforms.opacity!.value = config.opacity;
    this.lineMaterial.visible = config.speedLines;
  }
  setCameraClearance(distance: number) {
    this.material.uniforms.cameraClearance!.value = Math.max(0, distance);
  }
  trigger(owner: number, socket: FartSocket) {
    this.jets.set(owner, { age: 0, credit: 0 });
    for (let i = 0; i < Math.round(this.config.density * 0.24); i++)
      this.emit(owner, socket, true);
    const ring = this.rings[this.ringCursor++ % this.rings.length]!;
    ring.age = 0;
    ring.owner = owner;
    ring.mesh.position.copy(socket.position);
    ring.mesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      socket.backward,
    );
    if (this.config.speedLines)
      for (let i = 0; i < 12; i++) {
        const streak = this.streaks[this.streakCursor++ % this.streaks.length]!;
        streak.age = 0;
        streak.owner = owner;
        const tangent = new THREE.Vector3(
          Math.sin(i * 2.399),
          Math.cos(i * 2.399),
          0,
        ).applyQuaternion(ring.mesh.quaternion);
        streak.position
          .copy(socket.position)
          .addScaledVector(tangent, 0.6 + (i % 3) * 0.13);
        streak.direction
          .copy(socket.backward)
          .addScaledVector(tangent, 0.3)
          .normalize();
      }
  }
  private emit(owner: number, socket: FartSocket, explosion: boolean) {
    const p = this.particles[this.cursor++ % this.particles.length]!;
    const n = ++this.serial;
    const angle = n * 2.399;
    const radius = Math.sqrt((n * 0.618034) % 1);
    const tangent = new THREE.Vector3()
      .crossVectors(socket.backward, this.up)
      .normalize();
    if (tangent.lengthSq() < 0.01) tangent.set(1, 0, 0);
    const vertical = new THREE.Vector3()
      .crossVectors(tangent, socket.backward)
      .normalize();
    p.active = true;
    p.owner = owner;
    p.age = 0;
    p.life = this.config.cloudLife * (0.8 + (n % 7) * 0.05);
    p.seed = n * 0.371;
    p.angle = angle;
    p.position
      .copy(socket.position)
      .addScaledVector(tangent, Math.cos(angle) * radius * 0.08)
      .addScaledVector(vertical, Math.sin(angle) * radius * 0.08);
    p.velocity
      .copy(socket.backward)
      .multiplyScalar(this.config.expansion * (explosion ? 0.6 : 1.1));
    const spread = this.config.expansion * (explosion ? 0.85 : 0.2);
    p.velocity
      .addScaledVector(tangent, Math.cos(angle) * radius * spread)
      .addScaledVector(vertical, Math.sin(angle) * radius * spread);
  }
  update(dt: number, sockets: readonly FartSocket[], camera: THREE.Camera) {
    dt = Math.min(dt, 0.05);
    for (const [owner, jet] of this.jets) {
      if (dt > 0) {
        jet.age += dt;
        jet.credit += this.config.density * dt;
        while (jet.credit >= 1 && jet.age <= this.config.duration) {
          jet.credit--;
          this.emit(owner, sockets[owner]!, false);
        }
        if (jet.age > this.config.duration) this.jets.delete(owner);
      }
    }
    for (const p of this.particles) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      const drag = Math.exp(-2.2 * dt);
      p.velocity.multiplyScalar(drag);
      p.velocity.y += dt * 0.5;
      const swirl = this.config.turbulence * dt;
      p.position.addScaledVector(p.velocity, dt);
      p.position.x += Math.sin(p.age * 6 + p.seed) * swirl;
      p.position.y += Math.cos(p.age * 5 + p.seed * 2) * swirl * 0.5;
      p.position.z += Math.cos(p.age * 7 - p.seed) * swirl;
      p.angle += dt * Math.sin(p.seed) * 0.7;
    }
    // Back-to-front ordering for transparent intersecting billboards.
    const live = this.particles
      .filter((p) => p.active)
      .sort(
        (a, b) =>
          b.position.distanceToSquared(camera.position) -
          a.position.distanceToSquared(camera.position),
      );
    for (const [i, p] of live.entries()) {
      this.transform.position.copy(p.position);
      this.transform.rotation.set(0, 0, 0);
      this.transform.scale.setScalar(1);
      this.transform.updateMatrix();
      this.mesh.setMatrixAt(i, this.transform.matrix);
      const age = p.age / p.life;
      this.sizes.setX(
        i,
        THREE.MathUtils.lerp(
          this.config.startSize,
          this.config.endSize,
          Math.sqrt(age),
        ) *
          (0.75 + (p.seed % 0.5)),
      );
      this.angles.setX(i, p.angle);
      this.ages.setX(i, age);
      this.seeds.setX(i, p.seed);
    }
    this.mesh.count = live.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const attribute of [this.sizes, this.angles, this.ages, this.seeds])
      attribute.needsUpdate = true;
    for (const ring of this.rings) {
      if (ring.age >= 0) ring.age += dt;
      ring.mesh.visible =
        ring.age >= 0 && ring.age < 0.45 && this.config.shockwave > 0;
      const t = Math.max(0, ring.age) / 0.45;
      ring.mesh.scale.setScalar(0.18 + t * 3 * this.config.shockwave);
      ring.mesh.material.opacity = Math.max(0, (1 - t) * 0.75);
    }
    let count = 0;
    for (const line of this.streaks) {
      if (line.age < 0) continue;
      line.age += dt;
      if (line.age > 0.24) {
        line.age = -1;
        continue;
      }
      line.position.addScaledVector(line.direction, dt * 13);
      this.transform.position.copy(line.position);
      this.transform.quaternion.setFromUnitVectors(this.up, line.direction);
      this.transform.scale.set(0.012, (1 - line.age / 0.24) * 1.1, 0.012);
      this.transform.updateMatrix();
      this.lines.setMatrixAt(count++, this.transform.matrix);
    }
    this.lines.count = count;
    this.lines.instanceMatrix.needsUpdate = true;
  }
  get count() {
    return this.mesh.count;
  }
  reset(owner?: number) {
    for (const p of this.particles)
      if (owner === undefined || p.owner === owner) p.active = false;
    for (const r of this.rings)
      if (owner === undefined || r.owner === owner) {
        r.age = -1;
        r.mesh.visible = false;
      }
    for (const l of this.streaks)
      if (owner === undefined || l.owner === owner) l.age = -1;
    if (owner === undefined) {
      this.jets.clear();
      this.mesh.count = this.lines.count = 0;
    } else this.jets.delete(owner);
  }
  dispose() {
    this.reset();
    this.scene.remove(this.mesh, this.lines);
    this.mesh.dispose();
    this.lines.dispose();
    this.geometry.dispose();
    this.material.dispose();
    this.lineGeometry.dispose();
    this.lineMaterial.dispose();
    this.ringGeometry.dispose();
    for (const r of this.rings) {
      this.scene.remove(r.mesh);
      r.mesh.material.dispose();
    }
  }
}
