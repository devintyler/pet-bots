// Rings on the water round whoever swims. All of them are one cheap drawing that lies flat on the pond.
import { Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import { LIGHT } from '../ink/light.ts';

const MOST = 60;
type Wave = { x: number; y: number; z: number; age: number; life: number; size: number };
/** One that stays: it is given anew for every picture. */
export type Ring = { x: number; y: number; z: number; size: number; pale: number };

export class Ripples {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  #list: Wave[] = [];
  readonly #at = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  readonly #pale = new InstancedBufferAttribute(new Float32Array(MOST), 1);

  constructor() {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    g.setAttribute('iAt', this.#at); // x, y, z, size
    g.setAttribute('iPale', this.#pale);
    g.instanceCount = 0;
    this.mesh = new Mesh(g, new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uSky: LIGHT.uSky, uSunColor: LIGHT.uSunColor },
      vertexShader: 'attribute vec4 iAt; attribute float iPale; varying vec2 q; varying float pale; void main(){ q=position.xz; pale=iPale; gl_Position=projectionMatrix*modelViewMatrix*vec4(iAt.xyz+vec3(position.x,0.,position.z*.7)*iAt.w,1.); }',
      fragmentShader: 'precision highp float; varying vec2 q; varying float pale; uniform vec3 uSky,uSunColor; void main(){ float r=length(q), a=smoothstep(.16,.0,abs(r-.8))+.45*smoothstep(.12,.0,abs(r-.5)); a*=pale; if(a<.01) discard; gl_FragColor=vec4((uSky+uSunColor*.4)*1.1,min(a,1.)); }',
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
  add(x: number, y: number, z: number, size: number, life = 1.6): void {
    if (this.#list.length >= MOST) this.#list.shift();
    this.#list.push({ x, y, z, size, life, age: 0 });
  }
  step(dt: number): void {
    for (const r of this.#list) r.age += dt;
    this.#list = this.#list.filter((r) => r.age < r.life);
  }
  show(rings: Ring[] = []): void {
    const waves = this.#list.map((r): Ring => {
      const u = r.age / r.life;
      return { ...r, size: r.size * (0.35 + 0.9 * Math.sqrt(u)), pale: 0.55 * (1 - u) };
    });
    const all = [...rings, ...waves].slice(0, MOST);
    all.forEach((r, i) => {
      this.#at.setXYZW(i, r.x, r.y, r.z, r.size);
      this.#pale.setX(i, r.pale);
    });
    this.mesh.geometry.instanceCount = all.length;
    this.mesh.visible = all.length > 0;
    this.#at.needsUpdate = this.#pale.needsUpdate = true;
  }
  clear(): void {
    this.#list = [];
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
