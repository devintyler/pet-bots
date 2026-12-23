// The soft shadows under everything that moves. Each is one patch on the ground, in two parts: a small dark one right where
// it touches, and a wide pale one that leans away from the sun. All of them together are a single, cheap drawing.
//
// What was wrong in the visual test, where creatures were drawn into a shadow map: a creature is a card, so its shadow
// shrank to a line and vanished whenever it turned round or the sun stood sideways; the edges crawled; things had none at
// all and seemed to float; and the shadow of a creature still in its egg gave it away.
import { InstancedBufferAttribute, InstancedBufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { LIGHT } from '../ink/light.ts';

const MOST = 64;
export type Shadow = { x: number; ground: number; z: number; half: number; tall: number; up: number }; // up: how high above the ground

export class Shadows {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #at = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
  readonly #size = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3);

  constructor() {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    g.setAttribute('iAt', this.#at);
    g.setAttribute('iSize', this.#size);
    g.instanceCount = 0;
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true, // a hair above the ground, or the two would flicker
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
        uniforms: { uSun: LIGHT.uSun, uSunColor: LIGHT.uSunColor },
        vertexShader: /* glsl */ `attribute vec3 iAt, iSize; uniform vec3 uSun; varying vec2 at; varying vec3 size; varying vec2 lean;
          void main(){
            size=iSize;
            lean=clamp(-uSun.xz/max(uSun.y,.25),-1.6,1.6)*iSize.y*.5; // where the middle of its shadow falls
            vec2 reach=vec2(iSize.x*2.2+iSize.z)+abs(lean)*2.;
            at=position.xz*reach;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(iAt.x+at.x, iAt.y+.004, iAt.z+at.y, 1.);
          }`,
        fragmentShader: /* glsl */ `precision highp float; varying vec2 at; varying vec3 size; varying vec2 lean; uniform vec3 uSunColor;
          void main(){
            float w=size.x*(1.+size.z*.8), thin=1./(1.+size.z*3.2); // higher up: wider and paler
            vec2 v=(at-vec2(0.,.03))*vec2(1.,1.5)/w;
            float touch=.68*exp(-dot(v,v)*1.5)+.3*exp(-dot(v,v)*6.);
            // the wide one: how far are we from the line between its feet and where its head throws its shadow
            vec2 head=lean*2.; float t=clamp(dot(at,head)/max(dot(head,head),1e-4),0.,1.);
            vec2 d=(at-head*t)*vec2(1.,1.35)/(w*mix(1.,.75,t));
            float sun=clamp(dot(uSunColor,vec3(.4)),0.,1.);
            float thrown=.34*sun*exp(-dot(d,d)*1.8)*(1.-.75*t);
            float a=1.-(1.-touch*thin)*(1.-thrown*mix(1.,thin,.6));
            if(a<.004) discard;
            gl_FragColor=vec4(vec3(.03,.035,.09),a*.8);
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1; // before the signs, which are see-through too
  }
  show(list: Shadow[]): void {
    const n = Math.min(list.length, MOST);
    for (let i = 0; i < n; i++) {
      const s = list[i];
      this.#at.setXYZ(i, s.x, s.ground, s.z);
      this.#size.setXYZ(i, s.half, s.tall, Math.max(0, s.up));
    }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    this.#at.needsUpdate = this.#size.needsUpdate = true;
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
