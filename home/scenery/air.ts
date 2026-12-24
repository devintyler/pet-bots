// What moves by itself in the air, and the sky behind it. The graphics card works out every movement from the time, so all
// of it together costs next to nothing.
import * as THREE from 'three';
import { LIGHT, colourOf, randomFrom, smooth } from '../../draw/ink/index.ts';
import type { Season } from '../../shared/season.ts';
import type { HourLook } from '../../draw/ink/index.ts';

export type Area = { left: number; right: number };
const spread = (from: number, to: number, t: number) => from + (to - from) * t;

/** Many small cards at once. `each` gives four numbers for every one; the vertex text puts it somewhere. */
export function many(count: number, each: (i: number) => [number, number, number, number], place: string, colour: string, uniforms: Record<string, THREE.IUniform> = {}, glows = true): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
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

/** What a place needs of its air: something to put into the scene, and to be told the hour. */
export type Airs = { readonly group: THREE.Group; update(look: HourLook, eyeX: number): void };
export class Air implements Airs {
  readonly group = new THREE.Group();
  #sky: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  #shafts: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  #fire = { value: 0 };
  #bulbsOn = { value: 1 };

  constructor({ left, right }: Area, { blossomAt, autumnAt, season = 'summer' }: { blossomAt?: number; autumnAt?: number; season?: Season } = {}) {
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
    // Dust in the light by day, sparks by night: far and small ones, only to be seen. The fireflies and butterflies that
    // creatures play with come from the world (draw/things/visitor.ts).
    this.group.add(many(
      Math.round(wide * 9), () => [spread(left - 1, right + 1, luck()), 0.15 + luck() * 2.6, -3 + luck() * 5, luck()],
      `float t=uTime*(.12+.2*k)+k*40.; vec3 p=aOne.xyz+vec3(sin(t*1.3)*.5, sin(t)*.3+.15*sin(t*2.7), cos(t*.9)*.4);
       seen=mix(.5+.5*sin(t*3.), pow(max(0.,sin(uTime*(.7+k)+k*50.)),3.)*step(aOne.w,.55), uFire);
       vec4 m=viewMatrix*vec4(p,1.); m.xy+=position.xy*mix(.016,.034,uFire)*(1.+k*.6); gl_Position=projectionMatrix*m;`,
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
    if (season === 'winter') this.group.add(this.#snow(left, right, luck), this.#steam(luck));
    const leaves = { spring: ['#b7dc74', '#f7cbd8'], summer: ['#8fb95a', '#a9bf62'], autumn: ['#dd8a35', '#c9553a'] } as const;
    if (season !== 'winter') this.group.add(drifting(Math.round(wide * (season === 'autumn' ? 2.4 : 0.6)), left, right, 3.2, 0.055, [...leaves[season]], 0.07));
    if (season === 'autumn' && autumnAt !== undefined) this.group.add(drifting(12, autumnAt - 1.8, autumnAt + 1.5, 2.9, 0.05, ['#dd8a35', '#c9553a'], 0.085));
    if (season === 'spring') {
      this.group.add(petals(Math.round(wide * 20), left - 7, right + 1, 6.2, luck));
      for (const x of [blossomAt, autumnAt]) if (x !== undefined) this.group.add(petals(80, x - 1.8, x + 1.4, 3.1, luck));
    }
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
  /** Snow that falls slowly, and sails a little sideways when the wind freshens. */
  #snow(left: number, right: number, luck: () => number): THREE.Mesh {
    return many(
      Math.round((right - left) * 20), () => [spread(left - 3, right + 3, luck()), 7.6, -5 + luck() * 8.5, luck()],
      `float life=fract(uTime*(.045+.03*k)+aOne.w*7.), t=uTime*(.5+k)+k*50.;
       vec3 p=vec3(aOne.x+sin(t)*.22+life*1.3*uWind, aOne.y*(1.-life), aOne.z+cos(t*.8)*.15); seen=smoothstep(0.,.05,life)*smoothstep(1.,.97,life);
       vec4 m=viewMatrix*vec4(p,1.); m.xy+=position.xy*(.016+.022*k); gl_Position=projectionMatrix*m;`,
      'gl_FragColor=vec4((uSky*1.15+uSunColor*.55),smoothstep(1.,.35,dot(q,q))*seen*.92);', {}, false,
    );
  }
  /** The spring is warm: a little steam over the pond. */
  #steam(luck: () => number): THREE.Mesh {
    return many(
      22, () => [-7 + (luck() - 0.5) * 3.4, 0.05, -3 + (luck() - 0.5) * 2.2, luck()],
      `float life=fract(uTime*.09*(.7+.6*k)+aOne.w); vec3 p=aOne.xyz+vec3(sin(uTime*.4+k*20.)*.2+life*.4*uWind, life*1.1, 0.); seen=smoothstep(0.,.25,life)*smoothstep(1.,.4,life);
       vec4 m=viewMatrix*vec4(p,1.); m.xy+=position.xy*vec2(.55,.32)*(.6+life); gl_Position=projectionMatrix*m;`,
      'gl_FragColor=vec4(uSky*1.3+uSunColor*.4,exp(-dot(q,q)*3.)*(1.-dot(q,q))*step(dot(q,q),1.)*.20*seen);', {}, false,
    );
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
    const much = Math.max(0, Math.min(1, 1.25 - look.lamps * 0.72));
    for (const s of this.#shafts) (s.material.uniforms.uMuch.value = much), (s.visible = much > 0.02);
  }
}

/** Cherry petals, each with its little notch, that sail a long way with the wind and turn over as they go. */
function petals(count: number, from: number, to: number, high: number, luck: () => number): THREE.Mesh {
  return many(
    count, () => [spread(from, to, luck()), high * (0.55 + luck() * 0.5), -3.6 + luck() * 6.4, luck()],
    `float life=fract(uTime*(.052+.034*k)+aOne.w*5.), t=uTime*(1.1+.7*k)+k*40.;
     vec3 p=vec3(aOne.x+life*(3.2+2.4*k)*(.75+.25*uWind)+sin(t*.8)*.3, aOne.y*(1.-life)+.03+.14*sin(t)*(1.-life), aOne.z+cos(t*.6)*.25);
     float a=t*1.2, b=sin(t*.7)*1.3+k*9.; vec2 r=mat2(cos(b),-sin(b),sin(b),cos(b))*(position.xy*vec2(.25+.75*abs(cos(a)),1.));
     seen=smoothstep(0.,.07,life)*smoothstep(1.,.94,life);
     vec4 m=viewMatrix*vec4(p,1.); m.xy+=r*(.046+.034*k); gl_Position=projectionMatrix*m;`,
    `float u=q.y*.5+.5, w=.78*pow(max(0.,sin(3.14159*pow(u,.72))),.75), notch=.22*smoothstep(.22,0.,abs(q.x)); if(abs(q.x)>w||q.y>.92-notch) discard;
     vec3 c=mix(vec3(.93,.50,.64),vec3(1.,.84,.89),smoothstep(-.9,.5,q.y+k*.5))*(uSky*.95+uSunColor*.62); gl_FragColor=vec4(c,seen*.96);`, {}, false,
  );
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
