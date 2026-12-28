import * as THREE from 'three';

/** Optional full-screen refraction approximation. No extra pass when disabled. */
export class AirDistortion {
  readonly target = new THREE.WebGLRenderTarget(1, 1);
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      image: { value: this.target.texture },
      centers: {
        value: Array.from({ length: 4 }, () => new THREE.Vector2(-10, -10)),
      },
      strengths: { value: new Float32Array(4) },
      time: { value: 0 },
      aspect: { value: 1 },
    },
    vertexShader:
      'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D image; uniform vec2 centers[4]; uniform float strengths[4]; uniform float time; uniform float aspect; varying vec2 vUv;
    void main(){ vec2 warp=vec2(0.); for(int i=0;i<4;i++){vec2 delta=vUv-centers[i]; vec2 scaled=delta*vec2(aspect,1.); float d=length(scaled); float mask=1.-smoothstep(.01,.19,d); warp+=delta/(d+.03)*sin(d*100.-time*28.)*.0025*mask*strengths[i];} gl_FragColor=texture2D(image,clamp(vUv+warp,vec2(.001),vec2(.999)));
    #include <colorspace_fragment>
    }`,
  });
  private readonly quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    this.material,
  );
  constructor() {
    this.scene.add(this.quad);
  }
  resize(width: number, height: number) {
    this.target.setSize(width, height);
    this.material.uniforms.aspect!.value = width / height;
  }
  render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    sources: readonly { position: THREE.Vector3; strength: number }[],
    time: number,
  ) {
    const centers = this.material.uniforms.centers!.value as THREE.Vector2[];
    const strengths = this.material.uniforms.strengths!.value as Float32Array;
    for (let i = 0; i < 4; i++) {
      const source = sources[i];
      if (source) {
        const p = source.position.clone().project(camera);
        centers[i]!.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5);
        strengths[i] = p.z < 1 ? source.strength : 0;
      } else strengths[i] = 0;
    }
    this.material.uniforms.time!.value = time;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.target.dispose();
    this.quad.geometry.dispose();
    this.material.dispose();
  }
}
