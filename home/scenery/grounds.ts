// The ground with its path and stones, the water, and wooden and mossy floors. The ground is painted once into a picture;
// after that every frame only lights that picture.
import * as THREE from 'three';
import { LIGHT, LIGHT_CODE, NOISE } from '../../draw/ink/index.ts';
import { now } from './season.ts';

const VERTEX = 'varying vec3 at; varying float far; void main(){ vec4 w=modelMatrix*vec4(position,1.); at=w.xyz; vec4 m=viewMatrix*w; far=-m.z; gl_Position=projectionMatrix*m; }';
/** What the picture covers: x from -SIZE.x to SIZE.x, and this much of z. Beyond it everything is blurred and repeats. */
const SIZE = { x: 18, near: 4.5, far: -8.5 };
/** The same curve in both languages: where the middle of the path is. */
export const pathAt = (x: number): number => 0.42 + 0.24 * Math.sin(x * 0.75 + 0.6) + 0.07 * Math.sin(x * 2.7);
const PATH = 'float pathAt(float x){ return .42+.24*sin(x*.75+.6)+.07*sin(x*2.7); }';

const paint = () => { const [dark, grass, pale] = now.look.ground; return /* glsl */ `precision highp float; varying vec2 q; ${NOISE} ${PATH}
void main(){
  vec2 p=vec2(mix(-${SIZE.x}.,${SIZE.x}.,q.x), mix(${SIZE.far.toFixed(1)},${SIZE.near.toFixed(1)},q.y));
  float n=fbm(p*1.1), f=fbm(p*5.);
  vec3 g=mix(vec3(${dark}),vec3(${grass}),smoothstep(.3,.62,n));
  g=mix(g,vec3(${pale}),smoothstep(.56,.74,n+f*.16)*.7);
  vec2 s=p*vec2(15.,30.); s.x+=vn(p*8.)*2.;
  float blades=vn(s);
  float snow=${now.season === 'winter' ? '1.' : '0.'}; // on snow no blades are seen, only soft dents
  g*=mix((.88+.26*smoothstep(.5,.72,blades))*(1.-.2*smoothstep(.36,.22,blades)),.93+.12*f,snow);
  // the trodden path, with flat stones in it
  float d=abs(p.y-pathAt(p.x))-.46-.1*fbm(p*2.6), path=1.-smoothstep(-.09,.05,d), inside=smoothstep(.02,-.14,d);
  vec3 e=mix(vec3(.43,.285,.155),vec3(.62,.45,.27),fbm(p*2.7+4.))*(.9+.16*vn(p*vec2(9.,22.)));
  vec2 c=p*vec2(1.45,2.3), cell=floor(c), id=vec2(0.);
  float near=9.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 o=cell+vec2(i,j); float h=h21(o+2.7);
    vec2 v=(c-(o+.5+(vec2(h,h21(o+9.))-.5)*.55))*vec2(.8+.3*h,1.);
    float r=length(v)*(1.+.12*sin(atan(v.y,v.x)*3.+h*20.))-mix(.16,.42,h)*step(.36,h);
    if(r<near){ near=r; id=o; }
  }
  float w=fwidth(near)*1.2;
  vec3 st=mix(vec3(.46,.43,.42),vec3(.62,.58,.52),h21(id+5.))*(.9+.2*fbm(p*7.));
  st=mix(st*1.16,st*.82,smoothstep(-.2,0.,near)*.6);
  e=mix(e,e*.55,(1.-smoothstep(0.,.10,near))*inside);
  e=mix(e,st,(1.-smoothstep(-w,w,near))*inside);
  e=mix(e,vec3(.09,.055,.05),(1.-smoothstep(.012,.012+w,abs(near)))*inside*.8);
  g=mix(g,g*mix(.62,.84,snow),(1.-smoothstep(0.,.16,d))*smoothstep(-.02,.03,d));
  // where they walk the snow is trodden, and the stones look out of it
  path*=mix(1.,.30+.55*smoothstep(.45,.62,fbm(p*1.9+11.)),snow);
  gl_FragColor=vec4(sqrt(mix(g,e,path)),1.); // the root: dark greens need more steps than 8 bits would give them
}`; };

export class Ground {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  #picture: THREE.WebGLRenderTarget | null = null;
  #painted = ''; // for this season

  constructor() {
    const fragment = /* glsl */ `precision highp float; varying vec3 at; varying float far; uniform sampler2D uPicture; ${LIGHT_CODE} ${NOISE}
      void main(){
        vec2 p=at.xz;
        vec3 c=texture2D(uPicture,vec2(p.x/${SIZE.x * 2}.+.5,(p.y-(${SIZE.far.toFixed(1)}))/${(SIZE.near - SIZE.far).toFixed(1)})).rgb; c*=c;
        float leaves=smoothstep(.34,.58,fbm(p*.9+vec2(uTime*.03,sin(uTime*.31)*.12)+3.)); // the sun, through moving leaves
        float sun=shadowAt(at,.0012)*mix(.28,1.,leaves);
        vec3 lit=uSky*.86+uFill*.55+uSunColor*1.2*sun*max(uSun.y,0.)+lampLight(at,vec3(0.,1.,0.),.25);
        gl_FragColor=vec4(misty(c*lit,far),1.);
      }`;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(64, 36).rotateX(-Math.PI / 2).translate(0, 0, -12),
      new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: fragment, uniforms: { ...LIGHT, uPicture: { value: null } } }),
    );
  }
  /** Gives the picture's memory back. It is painted again when it is next needed. */
  release(): void {
    this.#picture?.dispose();
    this.#picture = null;
    this.#painted = '';
    this.mesh.material.uniforms.uPicture.value = null;
  }
  /** Paints the picture for the season, if that has not been done yet. */
  paint(gl: THREE.WebGLRenderer): void {
    if (this.#painted === now.season) return;
    this.#painted = now.season;
    this.#picture?.dispose();
    const wide = Math.min(4096, gl.capabilities.maxTextureSize);
    const picture = (this.#picture = new THREE.WebGLRenderTarget(wide, wide / 2, {
      depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, anisotropy: 8,
    }));
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: paint(), depthTest: false }));
    sheet.frustumCulled = false;
    const before = gl.getRenderTarget();
    gl.setRenderTarget(picture);
    gl.render(new THREE.Scene().add(sheet), new THREE.Camera());
    gl.setRenderTarget(before);
    sheet.geometry.dispose();
    sheet.material.dispose();
    this.mesh.material.uniforms.uPicture.value = picture.texture;
  }
}

/** A pond in the shape of a soft oval. It carries the colour of the sky, ripples, and the glints of the lamps. */
export function water({ x, y = 0.008, z, wide, deep }: { x: number; y?: number; z: number; wide: number; deep: number }): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(wide * 2.4, deep * 2.4).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      uniforms: { ...LIGHT, uMiddle: { value: new THREE.Vector4(x, z, wide, deep) } },
      fragmentShader: /* glsl */ `precision highp float; varying vec3 at; varying float far; uniform vec4 uMiddle; ${LIGHT_CODE} ${NOISE}
        void main(){
          vec2 p=at.xz, v=(p-uMiddle.xy)/uMiddle.zw;
          float edge=length(v)+.10*(fbm(p*1.3)-.5)*2.; // 1 at the bank
          if(edge>1.) discard;
          float t=uTime;
          float waves=vn(p*vec2(2.2,9.)+vec2(t*.35,t*.5))+.6*vn(p*vec2(5.,19.)-vec2(t*.45,-t*.3));
          float bank=smoothstep(.78,1.,edge), rings=smoothstep(.55,.95,sin((edge*24.+waves*1.6)-t*1.4))*smoothstep(.7,1.,edge);
          vec3 deepC=vec3(.02,.17,.20), shallow=vec3(.10,.34,.27);
          vec3 c=mix(deepC,shallow,bank+.25*waves*.5)*(uSky*1.5+uFill);
          c=mix(c,uMistColor*.5+uSky*.5,.10+.42*smoothstep(.85,1.25,waves)); // the sky in it
          c+=uSunColor*pow(smoothstep(.95,1.5,waves),2.)*.55*shadowAt(at,.0012);
          c+=lampLight(at+vec3(0.,.02,0.),vec3(0.,1.,0.),.5)*(.10+.5*smoothstep(.85,1.4,waves));
          c+=rings*.10*(uSky+uSunColor*.5);
          ${now.season === 'winter' ? `// a thin rim of ice; the middle stays open, because the spring is warm
          float ice=smoothstep(.80,.83,edge+.07*(fbm(p*3.)-.5)*2.), crack=smoothstep(.06,.0,abs(fbm(p*2.3+4.)-.5));
          c=mix(c,(vec3(.62,.76,.86)+.10*crack)*(uSky*.95+uFill*.5+uSunColor*.5*shadowAt(at,.0012)),ice*.88);` : ''}
          c=mix(c,vec3(.03,.035,.03),smoothstep(.965,.985,edge)*.75); // an inked bank
          gl_FragColor=vec4(misty(c,far),1.);
        }`,
    }),
  );
  mesh.position.set(x, y, z);
  return mesh;
}
/** Water running down over a stone, `high` from top to bottom. */
export function fall({ x, z, wide, high }: { x: number; z: number; wide: number; high: number }): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(wide, high).translate(0, high / 2, 0),
    new THREE.ShaderMaterial({
      transparent: true, uniforms: { ...LIGHT },
      vertexShader: 'varying vec2 q; varying vec3 at; void main(){ q=uv; vec4 w=modelMatrix*vec4(position,1.); at=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */ `precision highp float; varying vec2 q; varying vec3 at; ${LIGHT_CODE} ${NOISE}
        void main(){
          float side=abs(q.x-.5+.05*sin(q.y*7.))*2./mix(1.,.62,smoothstep(.1,.9,q.y)), n=vn(vec2(q.x*13.,q.y*4.+uTime*2.6))*.6+vn(vec2(q.x*30.,q.y*9.+uTime*4.))*.4;
          float foam=smoothstep(.22,0.,q.y+.10*vn(vec2(q.x*9.,uTime*2.)));
          float a=(1.-smoothstep(.6,1.,side+.5*(n-.5)))*(.7+.3*n)*smoothstep(1.,.93,q.y);
          vec3 c=mix(vec3(.30,.55,.60),vec3(.92,.98,1.),smoothstep(.45,.75,n)+foam*.6)*(uSky*1.2+uFill+uSunColor*.35)+lampLight(at,vec3(0.,0.,1.),.5)*.4;
          gl_FragColor=vec4(c,a);
        }`,
    }),
  );
  mesh.position.set(x, 0, z);
  return mesh;
}
/** The top of something one can stand on, seen from a little above: planks, or moss. */
export function floorOf(corners: { x: number; z: number }[], height: number, kind: 'planks' | 'moss' | 'grass' | 'cave'): THREE.Mesh {
  const shape = new THREE.Shape(corners.map((c) => new THREE.Vector2(c.x, -c.z)));
  const [dark, grass, pale] = now.look.ground, snowy = now.season === 'winter';
  const colour = {
    planks: 'vec3 c=vec3(.42,.26,.14)*(.8+.35*vn(p*vec2(3.,40.))); float gap=abs(fract(p.x*2.5)-.5); c*=1.-.65*smoothstep(.47,.49,gap);',
    // the colours of the ground, with a narrow trodden path along the middle of the bank (bank.ts)
    grass: `float n=fbm(p*1.1); vec3 c=mix(vec3(${dark}),vec3(${grass}),smoothstep(.3,.62,n)); c=mix(c,vec3(${pale}),smoothstep(.56,.74,n+fbm(p*5.)*.16)*.7);
      vec2 s=p*vec2(15.,30.); s.x+=vn(p*8.)*2.; float blades=vn(s); ${snowy ? 'c*=.93+.12*fbm(p*5.);' : 'c*=.88+.26*smoothstep(.5,.72,blades); c*=1.-.2*smoothstep(.36,.22,blades);'}
      c=mix(c,mix(vec3(.43,.285,.155),vec3(.62,.45,.27),fbm(p*2.7)),smoothstep(.34,.2,abs(p.y+3.75-.08*sin(p.x*1.3))+.12*fbm(p*3.))*${snowy ? '.4' : '.85'});`,
    // trodden earth with pebbles, and moss that creeps in from the edges
    cave: `float n=fbm(p*1.3); vec3 c=mix(vec3(.36,.26,.20),vec3(.56,.44,.34),smoothstep(.3,.7,n))*(.88+.2*vn(p*vec2(8.,20.)));
      vec2 q=p*vec2(2.1,3.4), cell=floor(q); float k=h21(cell+3.1); vec2 v=(q-(cell+.5+(vec2(k,h21(cell+9.))-.5)*.5)); float r=length(v)-mix(.1,.34,k)*step(.5,k);
      c=mix(c,mix(vec3(.42,.38,.42),vec3(.60,.54,.55),h21(cell+5.)),1.-smoothstep(-.02,.02,r)); c=mix(c,vec3(.10,.07,.08),(1.-smoothstep(.015,.05,abs(r)))*.6*step(.5,k));
      c=mix(c,mix(vec3(.13,.22,.09),vec3(.26,.36,.14),fbm(p*6.)),smoothstep(.52,.62,fbm(p*.8+7.)+.10*vn(p*14.)));`,
    moss: snowy ? 'vec3 c=mix(vec3(.55,.62,.73),vec3(.70,.75,.83),fbm(p*vec2(2.,5.)));' : 'vec3 c=mix(vec3(.15,.25,.06),vec3(.27,.36,.10),fbm(p*vec2(2.,5.)));',
  }[kind];
  const mesh = new THREE.Mesh(
    new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide, vertexShader: VERTEX, uniforms: { ...LIGHT },
      fragmentShader: `precision highp float; varying vec3 at; varying float far; ${LIGHT_CODE} ${NOISE}
        void main(){ vec2 p=at.xz; ${colour}
          vec3 lit=uSky*.86+uFill*.55+uSunColor*1.1*shadowAt(at+vec3(0.,.03,0.),.0012)*max(uSun.y,0.)+lampLight(at,vec3(0.,1.,0.),.3);
          gl_FragColor=vec4(misty(c*lit,far),1.); }`,
    }),
  );
  mesh.position.y = height;
  return mesh;
}
