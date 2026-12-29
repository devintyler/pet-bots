// Draws the little signs (hearts, dust, Zs) in one go: one small square for each, with its form worked out in the shader.
import { InstancedBufferAttribute, InstancedBufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { MOST_SIGNS, SIGNS, Signs } from '../motion/signs.ts';
import type { Shown } from '../motion/signs.ts';

const FRAGMENT = /* glsl */ `
varying vec2 q; varying vec3 vLook; varying vec3 vColor;
float seg(vec2 p, vec2 a, vec2 b){ p-=a; b-=a; return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.)); }
float heart(vec2 p){
  p.x=abs(p.x); p.y+=.55;
  if(p.y+p.x>1.) return length(p-vec2(.25,.75))-.3535;
  vec2 a=p-vec2(0.,1.), b=p-.5*max(p.x+p.y,0.);
  return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y);
}
// The little flame (I28): a still, small copy of the tree's fire ("picture", home/tree/hollow/surfaces.ts flames()), in the
// fire's own units (foot at the bottom, tips up to about 1): a round foot and three tongues melted into it.
float fsmin(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float ftongue(vec2 p, float x, float tipX, float tipY, float w, float foot){
  float s=clamp((p.y-foot)/max(.05,tipY-foot),0.,1.), cx=mix(x,tipX,s*s), hw=w*pow(1.-s,.7)*(1.+.25*sin(s*3.14));
  return p.y>tipY ? length(p-vec2(tipX,tipY)) : max(abs(p.x-cx)-hw, foot-p.y);
}
float fshape(vec2 p, float foot, float span, float wide){
  float d=length(p-vec2(0.,foot))-foot;
  d=fsmin(d, ftongue(p, -span, -span-.2, .58, .12*wide, foot), .08);
  d=fsmin(d, ftongue(p, .0, .03, .98, .14*wide, foot), .08);
  d=fsmin(d, ftongue(p, span, span+.2, .62, .12*wide, foot), .08);
  return d;
}
#define IS(name) (k==name)
void main(){
  int k=int(vLook.x+.5); vec2 p=q; float d;
  if(IS(PUFF)||IS(STEAM)) d=min(length(p+vec2(.25,.1))-.55,min(length(p-vec2(.35,.0))-.45,length(p-vec2(.0,.3))-.4));
  else if(IS(HEART)) d=heart(p*.62)/.62;
  else if(IS(STAR)){ vec2 e=abs(p); d=(e.x*e.y*7.+max(e.x,e.y)-.85)*.4; }
  else if(IS(TEAR)||IS(DROP)){
    d=p.y>-.3? (abs(p.x)-.52*smoothstep(1.,-.35,p.y))*.75 : length(p+vec2(0.,.3))-.52;
    if(p.y>.95) d=length(p-vec2(0.,.95))*.75; // the tip: a point, inked round (B23: cut off flat, it was open at the top)
  }
  else if(IS(Z)) d=min(seg(p,vec2(-.5,.6),vec2(.5,.6)),min(seg(p,vec2(.5,.6),vec2(-.5,-.6)),seg(p,vec2(-.5,-.6),vec2(.5,-.6))))-.17;
  else if(IS(NOTE)) d=min(length((p+vec2(.25,.55))*vec2(.85,1.1))-.27,min(seg(p,vec2(.02,-.5),vec2(.02,.7))-.08,seg(p,vec2(.02,.7),vec2(.5,.4))-.12));
  else if(IS(BANG)) d=min(seg(p,vec2(.05,.75),vec2(0.,-.1))-.2,length(p+vec2(0.,.68))-.21);
  else if(IS(ASK)){
    vec2 e=p-vec2(0.,.35);
    float r=abs(length(e)-.36)-.14;
    if(e.x<.0&&e.y<.0) r=length(e+vec2(.36,0.))-.14; // the curl ends round, inked like the rest (B23: it was cut off flat)
    d=min(r,min(seg(p,vec2(.0,.0),vec2(0.,-.2))-.14,length(p+vec2(0.,.68))-.19));
  }
  else if(IS(LEAF)){
    // an egg: an ellipse a little wider below (the same outline as before, |x| = a * sqrt(1 - y * y)), measured as an
    // ellipse is, so that its ink goes evenly round both ends (B23: measured sideways and cut off at y = 1, its ends were flat)
    vec2 r=vec2(.55*(1.15-.5*clamp(p.y*.5+.5,0.,1.)),1.);
    float k0=length(p/r), k1=length(p/(r*r));
    d=k0*(k0-1.)/k1*.8;
  }
  else if(IS(BUBBLE)) d=length(p)-.72;
  else if(IS(ENVY)){ d=length(p)-.98; } // a white round badge; what is on it is painted below
  else if(IS(SCRIBBLE)){
    // a knot of loops
    float a=atan(p.y,p.x), r=length(p);
    d=min(abs(r-.62-.17*sin(a*5.))-.11,min(abs(length((p-vec2(.16,.06))*vec2(1.,1.5))-.45)-.1,abs(length((p+vec2(.2,.1))*vec2(1.5,1.))-.4)-.1));
  }
  else if(IS(VEIN)){ // four bent strokes round a middle: the anger mark of picture books
    vec2 e=abs(p);
    d=min(abs(length(e-vec2(.78,.78))-.56)-.17, 1.);
    d=max(d,max(e.x,e.y)-.82);
  }
  else if(IS(ROCK)){ // a lumpy stone with flat sides
    d=max(max(dot(p,vec2(.0,1.))-.6,dot(p,vec2(.0,-1.))-.55),max(dot(p,vec2(.94,.34))-.78,dot(p,vec2(-.98,.2))-.72));
    d=max(d,max(max(dot(p,vec2(.6,.8))-.68,dot(p,vec2(-.57,.82))-.7),max(dot(p,vec2(.66,-.75))-.72,dot(p,vec2(-.7,-.71))-.7)));
  }
  else if(IS(FLAME)) d=fshape(vec2(p.x,p.y+.92)*.6,.37,.17,1.)/.6; // round below, narrow tongues on top
  else d=length(p)-.5;
  float w=fwidth(p.x)*1.1, all=1.-smoothstep(-w,w,d-.13), within=1.-smoothstep(-w,w,d);
  vec3 c=mix(vColor*.22+vec3(.0,.01,.05),vColor*(1.05+.2*smoothstep(-.4,.8,p.y)),within);
  if(IS(PUFF)||IS(STEAM)||IS(CRUMB)) c=mix(vColor*.72,vColor,within); // soft: no ink
  if(IS(FLAME)){ // as the big fire: red at the edge through orange to a yellow heart, inked in a dark red brown
    vec2 f=vec2(p.x,p.y+.92)*.6;
    float mid=fshape(f/.64,.37,.17,.9)*.64, core=fshape(vec2(f.x,f.y-.02)/.42,.37,.12,.8)*.42;
    vec3 fc=mix(vec3(.72,.08,.02),vec3(.95,.3,.03),smoothstep(.0,.25,-d)+.2*smoothstep(.1,-.2,p.x));
    fc=mix(fc,vec3(1.,.5,.07),1.-smoothstep(-.01,.01,mid));
    fc=mix(fc,mix(vec3(1.,.78,.16),vec3(1.,.92,.5),smoothstep(.0,.06,-core)),1.-smoothstep(-.01,.01,core));
    c=mix(vec3(.24,.05,.02),fc*1.1,within);
  }
  if(IS(TEAR)||IS(DROP)) c=mix(c,vec3(1.),1.-smoothstep(.1,.16,length(p-vec2(-.15,-.3))));
  if(IS(ENVY)){ // a cracked green heart on it, so that it is read at a glance
    c=mix(vColor*.22+vec3(.0,.01,.05),vec3(1.08,1.04,.96),within);
    vec2 h=(p-vec2(0.,.04))*.92;
    float hd=heart(h*.95)/.95;
    c=mix(c,vec3(.03,.1,.05),1.-smoothstep(-w,w,hd-.1));
    c=mix(c,vColor,1.-smoothstep(-w,w,hd));
    float crack=min(seg(p,vec2(.06,.46),vec2(-.14,.14)),min(seg(p,vec2(-.14,.14),vec2(.12,-.1)),seg(p,vec2(.12,-.1),vec2(-.03,-.5))));
    c=mix(c,vec3(.04,.12,.06),1.-smoothstep(-w,w,crack-.065));
  }
  float a=all*vLook.y;
  if(IS(BUBBLE)){ // thin and clear, with a rim and two small lights on it
    float rim=smoothstep(-.24,-.02,d), light=1.-smoothstep(.10,.17,min(length(p-vec2(-.26,.28)),length(p-vec2(.3,-.3))+.05));
    c=mix(mix(vColor,vec3(1.,.86,.96),smoothstep(-.6,.6,p.x+p.y)),vec3(1.05),light);
    a*=max(.22+.6*rim,light);
  }
  #ifdef SHARP
  if(a<.4||IS(PUFF)||IS(STEAM)) discard;
  gl_FragColor=vec4(0.);
  #else
  if(a<.01) discard;
  gl_FragColor=vec4(c,a);
  #endif
}`;

export class SignsDrawing {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  /**
   * The same signs once more, writing only how far away they are. The lens of the page blurs by distance, and what is see-
   * through usually leaves none behind: a heart was blurred as if it were painted on the trees behind it. Dust and steam
   * have no edge to keep sharp, so they are left out.
   */
  readonly sharp: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  /** The numbers that go to the shader. The soak test checks that all of them can be drawn. */
  readonly numbers: { at: InstancedBufferAttribute; look: InstancedBufferAttribute; color: InstancedBufferAttribute };

  constructor() {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const list = (n: number) => new InstancedBufferAttribute(new Float32Array(MOST_SIGNS * n), n);
    this.numbers = { at: list(4), look: list(3), color: list(3) };
    g.setAttribute('iAt', this.numbers.at); // x, y, z, size
    g.setAttribute('iLook', this.numbers.look); // which sign, opacity, turned
    g.setAttribute('iColor', this.numbers.color);
    g.instanceCount = 0;
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        defines: Object.fromEntries(SIGNS.map((name, i) => [name.toUpperCase(), i])),
        vertexShader: /* glsl */ `attribute vec4 iAt; attribute vec3 iLook, iColor; varying vec2 q; varying vec3 vLook, vColor;
          void main(){ q=position.xy*1.25; vLook=iLook; vColor=iColor; float c=cos(iLook.z), s=sin(iLook.z);
            vec4 p=modelViewMatrix*vec4(iAt.xyz,1.); p.xy+=mat2(c,s,-s,c)*q*iAt.w; gl_Position=projectionMatrix*p; }`,
        fragmentShader: FRAGMENT,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    const { vertexShader, fragmentShader, defines } = this.mesh.material;
    this.sharp = new Mesh(g, new ShaderMaterial({ vertexShader, fragmentShader, defines: { ...defines, SHARP: 1 }, colorWrite: false, transparent: true })); // see-through, only so that it comes after the others
    this.sharp.frustumCulled = false;
    this.sharp.renderOrder = 11;
  }
  /** `held`: signs that stay where they are put, beside those that come and go. */
  show(signs: Signs, held: readonly Shown[] = []): void {
    const { at, look, color } = this.numbers;
    let n = 0;
    for (const s of [...held, ...signs.list.map((sign) => Signs.look(sign))]) {
      if (!s || n >= MOST_SIGNS) continue;
      at.setXYZW(n, s.x, s.y, s.z, s.size);
      look.setXYZ(n, SIGNS.indexOf(s.name), s.opacity, s.turned);
      color.setXYZ(n++, ...s.color);
    }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = this.sharp.visible = n > 0;
    at.needsUpdate = look.needsUpdate = color.needsUpdate = true;
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    for (const m of [this.mesh, this.sharp]) {
      m.material.dispose();
      m.removeFromParent();
    }
  }
}
