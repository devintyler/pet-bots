// The mark that says where something will land that is held in the air: a soft shadow with a bright rim, and a dotted line down
// to it if there is a gap. The ground is seen from low above, so a flat patch would be only a line, and on a branch overhead
// nothing at all: this one faces the watcher a little, and is as easy to see on snow as on grass.
//
// It is drawn twice: what is in plain sight, and fainter what lies behind a bush. Only the one who is held always covers it.
import { Float32BufferAttribute, BufferGeometry, GreaterDepth, Group, LessEqualDepth, Mesh, ShaderMaterial, Vector3 } from 'three';
import { LIGHT } from '../ink/light.ts';

export type Landing = { x: number; y: number; z: number; half: number; from: { x: number; y: number; z: number } }; // from: its lowest point, in the air

export class LandingMark {
  readonly mesh = new Group();
  readonly at = new Vector3();
  readonly #from = new Vector3();
  readonly #half = { value: 0.3 };
  readonly #parts: Mesh<BufferGeometry, ShaderMaterial>[];

  constructor() {
    const g = new BufferGeometry();
    // two cards: the mark itself, and the line (`position.z` says which)
    g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0, -1, 0, 1, 1, 0, 1, 1, 1, 1, -1, 1, 1], 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    this.#parts = [false, true].map((hidden) => new Mesh(g, new ShaderMaterial({
      transparent: true, depthWrite: false, depthFunc: hidden ? GreaterDepth : LessEqualDepth, defines: hidden ? { HIDDEN: 1 } : {},
      uniforms: { uTime: LIGHT.uTime, uAt: { value: this.at }, uFrom: { value: this.#from }, uHalf: this.#half },
      vertexShader: /* glsl */ `uniform vec3 uAt, uFrom; uniform float uHalf; varying vec3 q; varying float gap, above;
        void main(){
          q=position; gap=distance(uAt,uFrom);
          vec4 m=viewMatrix*vec4(position.z<.5? uAt : mix(uAt,uFrom,position.y),1.);
          m.xy+=position.z<.5? position.xy*vec2(1.5,.48)*uHalf : vec2(position.x*.036,0.);
          gl_Position=projectionMatrix*m;
          vec4 feet=projectionMatrix*viewMatrix*vec4(uFrom,1.); above=gl_Position.y/gl_Position.w-feet.y/feet.w; // on the screen
          vec4 nearer=projectionMatrix*(m+vec4(0.,0.,.18,0.)); // grass that stands right there does not hide it; whoever is held still does
          gl_Position.z=nearer.z/nearer.w*gl_Position.w;
        }`,
      fragmentShader: /* glsl */ `precision highp float; uniform float uTime; varying vec3 q; varying float gap, above;
        void main(){
          float seen=1.;
          #ifdef HIDDEN
          if(above>0.) discard; // there is whoever is held
          seen=.6;
          #endif
          if(q.z>.5){ // the line: dots that run down
            float dots=smoothstep(.34,.26,abs(fract(q.y*gap*7.+uTime*.9)-.5));
            float a=dots*smoothstep(.22,.4,gap)*.85*smoothstep(1.,.85,abs(q.x)); if(a<.02) discard;
            gl_FragColor=vec4(mix(vec3(1.,.80,.28),vec3(.05,.06,.13),smoothstep(.40,.62,abs(q.x))),a*seen); return;
          }
          float r=length(q.xy), beat=.03*sin(uTime*4.), rim=smoothstep(.10,.03,abs(r-.80-beat)), dark=smoothstep(.17,.10,abs(r-.80-beat));
          float a=max(max(.72*smoothstep(1.,.3,r),.8*dark),rim); if(a<.01) discard;
          gl_FragColor=vec4(mix(vec3(.05,.06,.13),vec3(1.,.80,.28),rim),a*seen);
        }`,
    })));
    for (const part of this.#parts) Object.assign(part, { frustumCulled: false, renderOrder: 6 });
    this.mesh.add(...this.#parts);
    this.mesh.visible = false;
  }
  show(landing: Landing | null): void {
    this.mesh.visible = !!landing;
    if (!landing) return;
    const { x, y, z, half, from } = landing;
    this.at.set(x, y + 0.03, z);
    this.#from.set(from.x, Math.max(from.y, y + 0.03), from.z);
    this.#half.value = half;
  }
  dispose(): void {
    for (const { geometry, material } of this.#parts) (geometry.dispose(), material.dispose());
    this.mesh.removeFromParent();
  }
}
