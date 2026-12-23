// What moves by itself in the air, and the sky behind it. The graphics card works out every movement from the time, so all
// of it together costs next to nothing.
import * as THREE from 'three';
import { LIGHT, colourOf, randomFrom, smooth } from '../../draw/ink/index.ts';
import type { HourLook } from '../../draw/ink/index.ts';

export type Area = { left: number; right: number };
const spread = (from: number, to: number, t: number) => from + (to - from) * t;

/** Many small cards at once. `each` gives four numbers for every one; the vertex text puts it somewhere. */
function many(count: number, each: (i: number) => [number, number, number, number], place: string, colour: string, uniforms: Record<string, THREE.IUniform> = {}, glows = true): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aOne', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: count }, (_, i) => each(i)).flat()), 4));
  g.instanceCount = count;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: glows ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: LIGHT.uTime, uWind: LIGHT.uWind, uSunColor: LIGHT.uSunColor, uSky: LIGHT.uSky, ...uniforms },
    vertexShader: `attribute vec4 aOne; uniform float uTime, uWind; varying vec2 q; varying float k, seen; ${Object.keys(uniforms).map((u) => `uniform float ${u};`).join('')}
      void main(){ q=position.xy; k=fract(aOne.w*7.31+aOne.x*.37); seen=1.; ${place} }`,
    fragmentShader: `precision highp float; varying vec2 q; varying float k, seen; uniform float uTime; uniform vec3 uSunColor, uSky; ${Object.keys(uniforms).map((u) => `uniform float ${u};`).join('')}
      void main(){ ${colour} }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

export class Air {
  readonly group = new THREE.Group();
  #sky: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  #shafts: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  #fire = { value: 0 };
  #bulbsOn = { value: 1 };
  #day = { value: 1 };

  constructor({ left, right }: Area, { blossomAt }: { blossomAt?: number } = {}) {
    const luck = randomFrom(31);
    const wide = right - left;
    this.#sky = sky();
    this.group.add(this.#sky);

    // a string of small lights far behind, which the blur turns into discs
    const bulbs = Math.round(wide * 3.4);
    this.group.add(many(
      bulbs,
      (i) => {
        const x = spread(left - 5, right + 5, i / (bulbs - 1));
        return [x, 2.75 - Math.abs(Math.sin(x * 0.85)) * 0.6 + 0.2 * Math.sin(x * 0.6), -5 - 0.6 * Math.sin(x * 0.5), 0.05 + luck() * 0.025];
      },
      'vec4 m=viewMatrix*vec4(aOne.xyz,1.); m.y+=sin(uTime*.8+aOne.x)*.02; m.xy+=position.xy*aOne.w; gl_Position=projectionMatrix*m;',
      'if(dot(q,q)>1.) discard; vec3 c=k>.8? vec3(1.,.45,.4) : mix(vec3(1.,.62,.22),vec3(1.,.82,.45),k); gl_FragColor=vec4(c*(.7+4.*uOn*(.85+.15*sin(uTime*3.+k*40.))),1.);',
      { uOn: this.#bulbsOn }, false,
    ));
    // dust in the light by day, fireflies by night
    this.group.add(many(
      Math.round(wide * 9), () => [spread(left - 1, right + 1, luck()), 0.15 + luck() * 2.6, -3 + luck() * 5, luck()],
      `float t=uTime*(.12+.2*k)+k*40.; vec3 p=aOne.xyz+vec3(sin(t*1.3)*.5, sin(t)*.3+.15*sin(t*2.7), cos(t*.9)*.4);
       seen=mix(.5+.5*sin(t*3.), pow(max(0.,sin(uTime*(.7+k)+k*50.)),3.)*step(aOne.w,.55), uFire);
       vec4 m=viewMatrix*vec4(p,1.); m.xy+=position.xy*mix(.016,.05,uFire)*(1.+k*.6); gl_Position=projectionMatrix*m;`,
      'gl_FragColor=vec4(mix(uSunColor*.55,vec3(1.9,2.1,.55),uFire)*exp(-dot(q,q)*4.)*seen,1.);',
      { uFire: this.#fire },
    ));
    // a leaf falls now and then; under the blossom tree it is petals
    const drifting = (count: number, from: number, to: number, high: number, size: number, colours: [string, string], often: number) => {
      const [a, b] = colours.map((c) => colourOf(c).map((v) => v.toFixed(3)).join(','));
      return many(
        count, () => [spread(from, to, luck()), high * (0.85 + luck() * 0.25), -2.2 + luck() * 3.4, luck()],
        `float life=fract(uTime*${often.toFixed(3)}*(.7+.6*k)+aOne.w), t=uTime*1.6+k*30.;
         vec3 p=vec3(aOne.x+sin(t*.7)*.22+life*.9*uWind, aOne.y*(1.-life)+.02, aOne.z+cos(t*.5)*.15);
         float a=sin(t)*1.1, b=t*.6+k*9.; vec2 r=mat2(cos(b),-sin(b),sin(b),cos(b))*(position.xy*vec2(.55*abs(cos(a))+.08,1.));
         seen=smoothstep(0.,.06,life)*smoothstep(1.,.95,life);
         vec4 m=viewMatrix*vec4(p,1.); m.xy+=r*${size.toFixed(3)}; gl_Position=projectionMatrix*m;`,
        `float w=(1.-q.y*q.y)*(.75-.25*q.y); if(abs(q.x)>w) discard; vec3 c=mix(vec3(${a}),vec3(${b}),k)*(uSky*.9+uSunColor*.6); c*=1.-.35*smoothstep(.12,.0,abs(q.x)); gl_FragColor=vec4(c,seen);`,
        {}, false,
      );
    };
    this.group.add(drifting(Math.round(wide * 0.9), left, right, 3.2, 0.055, ['#8fb95a', '#d9a441'], 0.07));
    if (blossomAt !== undefined) this.group.add(drifting(16, blossomAt - 1.7, blossomAt + 1.4, 2.7, 0.034, ['#f7c6d6', '#fdeef2'], 0.1));
    // butterflies, by day only: two wings that beat
    this.group.add(many(
      Math.max(2, Math.round(wide / 5)) * 2,
      (i) => [spread(left + 1, right - 1, (Math.floor(i / 2) * 2 + 1) / (Math.max(2, Math.round(wide / 5)) * 2)), 0.75, -0.9, (i % 2) * 0.5 + 0.1 + (Math.floor(i / 2) * 0.13) % 0.4],
      `float one=mod(aOne.w,.5), side=aOne.w<.5?-1.:1., t=uTime*.35+one*60.; k=one*2.;
       vec3 p=aOne.xyz+vec3(sin(t)*1.5+sin(t*2.3)*.4, .35*sin(t*1.9)+.12*sin(uTime*5.+one*30.), .7*sin(t*1.3));
       float beat=abs(sin(uTime*11.+one*40.)); vec2 w=vec2((position.x*.5+.5)*side*(.25+.75*beat), position.y*.8+(position.x*.5+.5)*.35);
       q=vec2(position.x,position.y); vec4 m=viewMatrix*vec4(p,1.); m.xy+=w*.062; gl_Position=projectionMatrix*m;`,
      `if(uDay<.05) discard; vec2 v=vec2(q.x*.5+.5,q.y); float d=min(length((v-vec2(.55,.35))*vec2(1.1,1.25)),length((v-vec2(.42,-.45))*vec2(1.35,1.6))); if(d>.6) discard;
       vec3 c=k<.35?vec3(.95,.72,.25):k<.6?vec3(.45,.62,.92):vec3(.95,.92,.84); c=mix(c,vec3(.08,.05,.08),smoothstep(.45,.56,d)); gl_FragColor=vec4(c*(uSky*.9+uSunColor*.6),uDay);`,
      { uDay: this.#day }, false,
    ));
    // sun, falling in slanting shafts
    for (let i = 0; i < Math.round(wide / 1.5); i++) {
      const shaft = new THREE.Mesh(
        new THREE.PlaneGeometry(0.75 + 0.35 * (i % 3), 7),
        new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          uniforms: { uTime: LIGHT.uTime, uSunColor: LIGHT.uSunColor, uOne: { value: i }, uMuch: { value: 1 } },
          vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
          fragmentShader: `varying vec2 q; uniform vec3 uSunColor; uniform float uTime,uOne,uMuch;
            void main(){ float x=smoothstep(0.,.5,q.x)*smoothstep(1.,.5,q.x), s=.6+.4*sin(q.x*17.+uOne*3.+uTime*.25), y=smoothstep(.02,.45,q.y)*smoothstep(1.,.7,q.y);
              gl_FragColor=vec4(uSunColor*x*s*y*.085*uMuch*(.7+.3*sin(uTime*.4+uOne*2.)),1.); }`,
        }),
      );
      shaft.position.set(left + 0.4 + i * 1.5 + luck() * 0.5, 2.1, -1.4 - (i % 2) * 0.9);
      shaft.rotation.z = -0.62;
      shaft.renderOrder = 4;
      this.#shafts.push(shaft);
      this.group.add(shaft);
    }
  }
  update(look: HourLook, eyeX: number): void {
    const u = this.#sky.material.uniforms;
    u.uTop.value.fromArray(look.skyTop);
    u.uLow.value.fromArray(look.skyLow);
    u.uGlow.value.fromArray(look.skyGlow);
    u.uStars.value = look.stars;
    this.#sky.position.x = eyeX * 0.92; // so far away that it hardly moves
    this.#fire.value = smooth(0.9, 1.4, look.lamps);
    this.#bulbsOn.value = Math.min(1.3, look.lamps);
    this.#day.value = 1 - smooth(0.7, 1.2, look.lamps);
    const much = Math.max(0, Math.min(1, 1.25 - look.lamps * 0.72));
    for (const s of this.#shafts) (s.material.uniforms.uMuch.value = much), (s.visible = much > 0.02);
  }
}

function sky(): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 36),
    new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: { uTime: LIGHT.uTime, uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uStars: { value: 0 } },
      vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `precision highp float; varying vec2 q; uniform vec3 uTop,uLow,uGlow; uniform float uTime,uStars;
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5); }
        float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){
          vec3 c=mix(uLow,uTop,smoothstep(.36,.78,q.y));
          vec2 s=(q-vec2(.42,.46))*vec2(2.1,1.7); c+=uGlow*exp(-dot(s,s)*11.);
          float n=vn(q*vec2(16.,38.)+vec2(uTime*.02,0.))*.6+vn(q*vec2(38.,80.))*.4; // clouds
          c=mix(c,mix(uLow,vec3(1.),.35),smoothstep(.56,.72,n)*.45*smoothstep(.95,.5,q.y)*(1.-uStars*.85));
          vec2 g=q*vec2(210.,100.), i=floor(g);
          c+=uStars*step(.985,h(i))*smoothstep(.4,0.,length(fract(g)-.5))*(.6+.4*sin(uTime*2.+h(i+3.)*30.))*1.6;
          gl_FragColor=vec4(c,1.);
        }`,
    }),
  );
  mesh.position.set(0, 5, -30);
  mesh.renderOrder = -1;
  return mesh;
}
