// The light in an old ring of stone: slow rings of colour that turn inwards. Whoever goes through fades in front of it.
import * as THREE from 'three';
import { LIGHT, NOISE, colourOf } from '../../draw/ink/index.ts';

/** How brightly the rings shine: 0 as always, 1 when your hand holds somebody in front of one. The page sets it. */
export const EAGER = { value: 0 };

/** `size` as that of the ring that stands around it (landmarks.ts). `y` is the ground there. */
export function shimmer(x: number, y: number, z: number, size: number, [from, to]: [string, string]): THREE.Mesh {
  const vec = (hex: string) => `vec3(${colourOf(hex).map((c) => c.toFixed(3)).join(',')})`;
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.7, 40),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: LIGHT.uTime, uEager: EAGER },
      vertexShader: 'varying vec2 q; void main(){ q=position.xy/.7; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `precision highp float; varying vec2 q; uniform float uTime, uEager; ${NOISE}
        void main(){
          float r=length(q), a=atan(q.y,q.x), turn=a+r*3.2-uTime*(.35+.5*uEager);
          float n=vn(vec2(cos(turn),sin(turn))*2.2+vec2(r*3.+uTime*.25)), rings=.5+.5*sin(r*15.+n*5.+uTime*1.1);
          vec3 c=mix(${vec(from)},${vec(to)},n)*(.45+.55*rings)+vec3(.9,.95,1.)*pow(max(0.,1.-r),3.)*.5;
          // small lights that are drawn inwards, each on a spiral of its own; they come and go softly
          float sparks=0.;
          for(int i=0;i<14;i++){
            float h=h21(vec2(float(i)*3.7,1.3)), g=h21(vec2(float(i)*1.9,8.1)), life=fract(uTime*(.06+.07*h)+g), far=.92*(1.-life), way=h*40.+life*(3.+2.*g);
            vec2 d=q-far*vec2(cos(way),sin(way));
            sparks+=exp(-dot(d,d)*mix(700.,1500.,g))*sin(life*3.14159);
          }
          sparks*=.9+.8*uEager;
          gl_FragColor=vec4(c*(1.15+.9*uEager)+sparks, smoothstep(1.,.8,r)*(.78+.1*sin(uTime*.9)+.2*uEager));
        }`,
    }),
  );
  mesh.position.set(x, y + 0.6 * size, z);
  mesh.scale.setScalar(size);
  mesh.renderOrder = 3;
  return mesh;
}
