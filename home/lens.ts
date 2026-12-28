// The lens: near and far go soft, bright things glow, and the colours are graded for the hour. It works on the finished
// picture, so it knows nothing of creatures or trees. Rebuilt from the visual test, with the blur made cheaper for phones.
//
//   scene -> main (sharp, with depth) -> half (small, with "how blurred" in alpha) -> soft (the blur)
//                                             \-> glow: smaller and smaller, and back up
//   main + soft + glow -> screen
import * as THREE from 'three';

const SCREEN = 'varying vec2 v; void main(){ v = position.xy*.5+.5; gl_Position = vec4(position.xy, 0., 1.); }';
const u = <T>(value: T) => ({ value });
const pass = (fragment: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, number> = {}) =>
  new THREE.ShaderMaterial({ vertexShader: SCREEN, fragmentShader: `varying vec2 v;\n${fragment}`, uniforms, defines, depthTest: false, depthWrite: false });

/** A small soft average of nine points, used by several passes. */
const NINE = /* glsl */ `
vec4 nine(sampler2D t, vec2 at, vec2 px){
  vec4 c=vec4(0.);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) c+=texture2D(t,at+vec2(i,j)*px)*(2.-abs(float(i)))*(2.-abs(float(j)))/16.;
  return c;
}`;

/** Alpha says how blurred: 0 is sharp, below 0 is in front of the sharp part, above 0 behind it. */
const HALF = /* glsl */ `
uniform sampler2D tColour, tDepth; uniform vec2 px; uniform float near, far, focus, range, blur, wide;
float depth(vec2 p){ float z=texture2D(tDepth,p).x*2.-1.; return 2.*near*far/(far+near-z*(far-near)); }
void main(){
  vec3 c=vec3(0.); float w=0., s=0.;
  for(int i=0;i<4;i++){
    vec2 p=v+px*(vec2(float(i&1),float(i>>1))-.5)*wide;
    vec3 t=min(texture2D(tColour,p).rgb,vec3(14.));
    float k=1./(1.+max(t.r,max(t.g,t.b))); // one very bright dot must not flicker
    c+=t*k; w+=k;
    float d=depth(p), e=d-focus, a=sign(e)*max(0.,abs(e)-range)/d*2.6*blur;
    s=(i==0||a<s)?a:s;
  }
  gl_FragColor=vec4(c/w, clamp(s,-1.,1.));
}`;

/** Points on a spiral around each pixel (after D. Gustafsson). A point only counts if its own blur reaches us. */
const SOFT = /* glsl */ `
uniform sampler2D tHalf; uniform vec2 px; uniform float most;
void main(){
  vec4 c=texture2D(tHalf,v);
  float own=abs(c.a)*most, front=0., total=1., angle=0.;
  vec3 sum=c.rgb;
  for(int i=0;i<POINTS;i++){
    float r=most*sqrt((float(i)+.7)/float(POINTS));
    angle+=2.39996; // the golden angle, as in a sunflower
    vec4 s=texture2D(tHalf, v+vec2(cos(angle),sin(angle))*px*r);
    float size=abs(s.a)*most;
    if(s.a>c.a) size=clamp(size,0.,own*2.); // what lies behind does not smear over something sharp in front of it
    float m=smoothstep(r-.7,r+.7,size);
    if(s.a<c.a-.04) front+=m;
    sum+=mix(sum/total,s.rgb,m);
    total+=1.;
  }
  gl_FragColor=vec4(sum/total, max(smoothstep(.25,1.6,own), clamp(front/total*2.4,0.,1.)));
}`;

const DOWN = /* glsl */ `
uniform sampler2D t; uniform vec2 px; uniform float first; ${NINE}
void main(){
  vec3 c=min(nine(t,v,px).rgb,vec3(9.));
  if(first>.5) c*=smoothstep(.95,1.7,max(c.r,max(c.g,c.b))); // only what is really bright glows
  gl_FragColor=vec4(c,1.);
}`;
const UP = /* glsl */ `
uniform sampler2D t, tBase; uniform vec2 px; ${NINE}
void main(){ gl_FragColor=vec4(nine(t,v,px).rgb+texture2D(tBase,v).rgb,1.); }`;

/**
 * Smooths jagged edges in the finished picture (FXAA, after T. Lottes). Drawing every edge four times over, as graphics cards
 * offer it, looks better, but took up to half of the time of a frame on the mini PC. See `fine` below.
 */
const EDGES = /* glsl */ `
float bright(vec3 c){ return dot(c/(1.+c),vec3(.299,.587,.114)); }
vec3 edges(sampler2D t, vec2 at, vec2 px){
  vec3 m=texture2D(t,at).rgb;
  float a=bright(texture2D(t,at+vec2(-1.,-1.)*px).rgb), b=bright(texture2D(t,at+vec2(1.,-1.)*px).rgb),
        c=bright(texture2D(t,at+vec2(-1.,1.)*px).rgb), d=bright(texture2D(t,at+vec2(1.,1.)*px).rgb), e=bright(m);
  float least=min(e,min(min(a,b),min(c,d))), most=max(e,max(max(a,b),max(c,d)));
  if(most-least<max(.02,most*.10)) return m;
  vec2 along=vec2(-((a+b)-(c+d)),(a+c)-(b+d));
  along=clamp(along/(min(abs(along.x),abs(along.y))+max((a+b+c+d)*.03,.004)),-8.,8.)*px;
  vec3 near=.5*(texture2D(t,at+along*(1./3.-.5)).rgb+texture2D(t,at+along*(2./3.-.5)).rgb);
  vec3 wide=near*.5+.25*(texture2D(t,at-along*.5).rgb+texture2D(t,at+along*.5).rgb);
  float w=bright(wide);
  return w<least||w>most? near : wide;
}`;

const OUT = /* glsl */ `
uniform sampler2D tColour, tSoft, tGlow; uniform vec2 px, one; uniform float fine, blurred, glow, exposure, warmth, saturation, vignette, seed; ${NINE} ${EDGES}
// Bright colours are pressed together instead of cut off, and keep their hue (after the Khronos neutral tone mapper).
vec3 press(vec3 c){
  float x=min(c.r,min(c.g,c.b)), o=x<.08 ? x-6.25*x*x : .04;
  c-=o;
  float p=max(c.r,max(c.g,c.b)), s=.76;
  if(p<s) return c;
  float d=1.-s, n=1.-d*d/(p+d-s);
  c*=n/p;
  return mix(c,vec3(n),1.-1./(.15*(p-n)+1.));
}
void main(){
  vec3 c=fine>.5 ? texture2D(tColour,v).rgb : edges(tColour,v,one);
  if(blurred>.5){ vec4 b=nine(tSoft,v,px); c=mix(c,b.rgb,b.a); }
  c+=texture2D(tGlow,v).rgb*glow*.22;
  c*=exposure*vec3(1.+warmth*.10,1.+warmth*.01,1.-warmth*.12);
  float grey=dot(c,vec3(.2126,.7152,.0722));
  c=press(max(vec3(0.),mix(vec3(grey),c,saturation))+.012);
  vec2 q=v-.5;
  c*=1.-vignette*smoothstep(.12,.62,dot(q,q)*1.5);
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); // to the screen's own scale
  c+=(fract(sin(dot(gl_FragCoord.xy+seed,vec2(12.9898,78.233)))*43758.5453)-.5)*.012; // hides steps in soft skies
  gl_FragColor=vec4(c,1.);
}`;

export type Look = { focus: number; range: number; blur: number; glow: number; exposure: number; warmth: number; saturation: number; vignette: number };

const SOFT_HEIGHT = 420;

/**
 * How strong the blur is for this setting and distance. At 0.5 on the slider, seen from the usual distance, it is as strong as
 * in the visual test. Nearer by it grows, up to about double, as in a real lens; from far away there is a little less.
 */
export function blurFor(setting: number, far: number): number {
  const near = Math.min(1, Math.max(0, (8.2 - far) / 5)); // 0 at the usual distance, 1 as near as one can get
  return setting * 2 * (1 + 0.9 * near) * (far > 8.2 ? 8.2 / far : 1);
}

export class Lens {
  look: Look = { focus: 8, range: 1.6, blur: 1, glow: 0.5, exposure: 1, warmth: 0, saturation: 1.06, vignette: 0.25 };
  readonly main: THREE.WebGLRenderTarget; // the scene is drawn into this one
  #gl: THREE.WebGLRenderer;
  #half: THREE.WebGLRenderTarget;
  #soft: THREE.WebGLRenderTarget;
  #down: THREE.WebGLRenderTarget[];
  #up: THREE.WebGLRenderTarget[];
  #scene = new THREE.Scene();
  #camera = new THREE.Camera();
  #sheet: THREE.Mesh;
  #passes;

  constructor(gl: THREE.WebGLRenderer, { points = 56 } = {}) {
    this.#gl = gl;
    const target = (more: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...more });
    this.main = target({ depthBuffer: true });
    this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.#half = target();
    this.#soft = target();
    this.#down = [0, 1, 2, 3].map(() => target());
    this.#up = [0, 1, 2].map(() => target());
    const px = () => u(new THREE.Vector2());
    this.#passes = {
      half: pass(HALF, { tColour: u(null), tDepth: u(null), px: px(), near: u(0.1), far: u(100), focus: u(8), range: u(1), blur: u(1), wide: u(1) }),
      soft: pass(SOFT, { tHalf: u(null), px: px(), most: u(15) }, { POINTS: points }),
      down: pass(DOWN, { t: u(null), px: px(), first: u(0) }),
      up: pass(UP, { t: u(null), tBase: u(null), px: px() }),
      out: pass(OUT, { tColour: u(null), tSoft: u(null), tGlow: u(null), px: px(), one: px(), fine: u(0), blurred: u(1), glow: u(0), exposure: u(1), warmth: u(0), saturation: u(1), vignette: u(0), seed: u(0) }),
    };
    // One big triangle covers the whole screen.
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.#sheet = new THREE.Mesh(g);
    this.#sheet.frustumCulled = false;
    this.#scene.add(this.#sheet);
  }
  /** The better and slower way of smoothing edges. */
  get fine(): boolean {
    return this.main.samples > 0;
  }
  set fine(fine: boolean) {
    if (fine === this.fine) return;
    this.main.samples = fine ? 4 : 0;
    this.main.dispose(); // it is made anew at the next picture
  }
  /** Gives the pictures' memory back. They are made anew at the next picture. */
  release(): void {
    for (const t of [this.main, this.#half, this.#soft, ...this.#down, ...this.#up]) t.dispose();
  }
  size(width: number, height: number): void {
    if (this.main.width === width && this.main.height === height) return;
    const fit = (t: THREE.WebGLRenderTarget, part: number) => t.setSize(Math.max(2, Math.ceil(width / part)), Math.max(2, Math.ceil(height / part)));
    fit(this.main, 1);
    // What is soft needs no fine detail: on a large screen these stay small, and the blur costs the same everywhere.
    const part = Math.max(2, height / SOFT_HEIGHT);
    fit(this.#half, part);
    fit(this.#soft, part);
    this.#down.forEach((t, i) => fit(t, part * (2 << i)));
    this.#up.forEach((t, i) => fit(t, part * (2 << i)));
  }
  /** Draws the scene and brings it to the screen. */
  draw(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    const { half, soft, down, up, out } = this.#passes;
    const look = this.look;
    const blurred = look.blur > 0.01;
    this.#gl.setRenderTarget(this.main);
    this.#gl.render(scene, camera);

    const h = half.uniforms;
    [h.tColour.value, h.tDepth.value] = [this.main.texture, this.main.depthTexture];
    [h.near.value, h.far.value, h.focus.value, h.range.value] = [camera.near, camera.far, look.focus, look.range];
    h.blur.value = look.blur;
    h.wide.value = this.main.height / this.#half.height / 2;
    this.#run(half, this.main, this.#half);
    if (blurred) {
      soft.uniforms.tHalf.value = this.#half.texture;
      soft.uniforms.most.value = Math.min(20, (30 * this.#half.height) / 1080);
      this.#run(soft, this.#half, this.#soft);
    }
    let from = this.#half;
    this.#down.forEach((to, i) => {
      down.uniforms.t.value = from.texture;
      down.uniforms.first.value = i ? 0 : 1;
      this.#run(down, from, to);
      from = to;
    });
    for (let i = this.#up.length - 1; i >= 0; i--) {
      up.uniforms.t.value = from.texture;
      up.uniforms.tBase.value = this.#down[i].texture;
      this.#run(up, from, this.#up[i]);
      from = this.#up[i];
    }
    const o = out.uniforms;
    [o.tColour.value, o.tSoft.value, o.tGlow.value] = [this.main.texture, this.#soft.texture, from.texture];
    o.one.value.set(1 / this.main.width, 1 / this.main.height);
    o.fine.value = this.fine ? 1 : 0;
    o.blurred.value = blurred ? 1 : 0;
    o.seed.value = Math.floor((performance.now() / 50) % 61);
    for (const k of ['glow', 'exposure', 'warmth', 'saturation', 'vignette'] as const) o[k].value = look[k];
    this.#run(out, this.#half, null);
  }
  #run(material: THREE.ShaderMaterial, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget | null): void {
    material.uniforms.px.value.set(1 / from.width, 1 / from.height);
    this.#sheet.material = material;
    this.#gl.setRenderTarget(to);
    this.#gl.render(this.#scene, this.#camera);
  }
}
