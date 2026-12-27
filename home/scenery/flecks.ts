// Small things that a finger shakes loose: leaves, petals, snow, drops, glints. A few hundred at most, moved here and drawn
// as one mesh.
import * as THREE from 'three';
import { LIGHT, colourOf } from '../../draw/ink/index.ts';

export const SHAPES = ['leaf', 'petal', 'disc', 'glint', 'stroke', 'streak'] as const;
export type Shape = (typeof SHAPES)[number];
export type Fleck = {
  x: number; y: number; z: number;
  vx?: number; vy?: number;
  size: number; colour: string; shape: Shape;
  life: number; // seconds
  fall?: number; // how hard it is pulled down
  drag?: number; // how quickly it slows: a leaf much, a drop hardly
  floor?: number; // where it comes to lie
  wait?: number; // seconds before it appears
};
type Living = Required<Fleck> & { age: number; turn: number; spin: number };

const MOST = 260;

export class Flecks {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  #all: Living[] = [];
  #at = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); // x, y, z, size
  #look = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); // turn, shape, flutter, seen
  #colour = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);

  constructor() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iAt', this.#at);
    g.setAttribute('iLook', this.#look);
    g.setAttribute('iColour', this.#colour);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uSky: LIGHT.uSky, uSunColor: LIGHT.uSunColor },
      vertexShader: `attribute vec4 iAt, iLook; attribute vec3 iColour; varying vec2 q; varying vec3 c; varying float shape, seen;
        void main(){ q=position.xy; c=iColour; shape=iLook.y; seen=iLook.w;
          float a=iLook.x; vec2 r=mat2(cos(a),-sin(a),sin(a),cos(a))*(position.xy*vec2(iLook.z,1.));
          vec4 m=viewMatrix*vec4(iAt.xyz,1.); m.xy+=r*iAt.w; gl_Position=projectionMatrix*m; }`,
      // 0 leaf, 1 petal with its notch, 2 round (snow, a drop), 3 a glint that shines by itself, 4 a short stroke of ink, 5 a thin streak of wind
      fragmentShader: `precision highp float; varying vec2 q; varying vec3 c; varying float shape, seen; uniform vec3 uSky, uSunColor;
        void main(){
          float a;
          vec3 col=c*(uSky*.95+uSunColor*.6);
          if(shape<.5){ float w=(1.-q.y*q.y)*(.72-.2*q.y); a=step(abs(q.x),w); col*=1.-.3*smoothstep(.14,0.,abs(q.x)); }
          else if(shape<1.5){ float u=q.y*.5+.5, w=.8*pow(max(0.,sin(3.14159*pow(u,.72))),.75); a=step(abs(q.x),w)*step(q.y,.92-.22*smoothstep(.22,0.,abs(q.x))); }
          else if(shape<2.5){ a=smoothstep(1.,.55,dot(q,q)); }
          else if(shape<3.5){ a=smoothstep(1.,0.,abs(q.x)*3.5+abs(q.y))+smoothstep(1.,0.,abs(q.y)*3.5+abs(q.x)); col=c*1.9; }
          else if(shape<4.5){ a=step(abs(q.x),.24*(1.-q.y*q.y*.7)); col=c; }
          else { a=step(abs(q.x),.07*(1.-q.y*q.y))*.75; col=c; }
          a=clamp(a,0.,1.)*seen; if(a<.02) discard;
          gl_FragColor=vec4(col,a);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
  get count(): number {
    return this.#all.length;
  }
  add(f: Fleck, turn = Math.random() * 6.3): void {
    if (this.#all.length >= MOST) this.#all.shift();
    const spin = f.shape === 'stroke' || f.shape === 'streak' || f.shape === 'glint' ? 0 : (Math.random() - 0.5) * 7;
    this.#all.push({ vx: 0, vy: 0, fall: 0, drag: 0, floor: -9, wait: 0, ...f, age: 0, turn, spin });
  }
  clear(): void {
    this.#all = [];
    this.mesh.geometry.instanceCount = 0;
  }
  update(dt: number): void {
    let n = 0;
    this.#all = this.#all.filter((f) => {
      if (f.wait > 0) return (f.wait -= dt), true;
      f.age += dt;
      if (f.age >= f.life) return false;
      f.vy -= f.fall * dt;
      const slow = Math.exp(-f.drag * dt);
      [f.vx, f.vy] = [f.vx * slow, f.vy * slow];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      const lies = f.y <= f.floor;
      if (lies) [f.y, f.vx, f.vy] = [f.floor, 0, 0];
      else f.turn += f.spin * dt;
      // a leaf sails from side to side and turns its edge to us
      const leafy = f.shape === 'leaf' || f.shape === 'petal', t = f.age * 6 + f.spin * 3;
      if (leafy && !lies) f.x += Math.sin(t * 0.8) * 0.12 * dt;
      this.#at.setXYZW(n, f.x, f.y, f.z, f.size);
      this.#look.setXYZW(n, f.turn, SHAPES.indexOf(f.shape), leafy && !lies ? 0.25 + 0.75 * Math.abs(Math.cos(t)) : 1, Math.min(1, f.age * 12, (f.life - f.age) * 2.5));
      const [r, g, b] = colourOf(f.colour);
      this.#colour.setXYZ(n, r, g, b);
      n++;
      return true;
    });
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    this.#at.needsUpdate = this.#look.needsUpdate = this.#colour.needsUpdate = true;
  }
}
