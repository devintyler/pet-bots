// One "ink and wash" shader draws everything: creatures, items, plants and props.
//  - fills are lit through their inflated normals, in two soft tones plus a rim, like a painted cel
//  - skins (jelly, fur, stone...) and patterns (spots, bands...) are painted in the shape's own rest
//    coordinates, so they stretch with the soft body instead of swimming over it
//  - the face is drawn on a virtual sphere, so eyes slide round the head and foreshorten when it looks away
import * as THREE from 'three';

export const LIGHT = {
  // shared by every material: one object, so changing it relights the whole scene
  uSun: { value: new THREE.Vector3(-0.5, 0.75, 0.45) },
  uSunCol: { value: new THREE.Color(1, 0.9, 0.76) },
  uSky: { value: new THREE.Color(0.55, 0.62, 0.72) },
  uGnd: { value: new THREE.Color(0.42, 0.4, 0.34) },
  uFill: { value: 0.3 },
  uRim: { value: 0.6 },
  uPL: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -50, 0, 1)) }, // xyz, range
  uPC: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
  uFogCol: { value: new THREE.Color(0.7, 0.78, 0.76) },
  uFog: { value: new THREE.Vector2(9, 40) },
  uShadowMap: { value: null },
  uShadowMat: { value: new THREE.Matrix4() },
  uShadowOn: { value: 0 },
  uTime: { value: 0 },
  uWind: { value: 1 },
};

const NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p+n+17.3)); }
float vn(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y);
}
float fbm(vec2 p){ return vn(p)*.55 + vn(p*2.1+7.)*.3 + vn(p*4.3+3.)*.15; }
`;
export const LIGHTING = /* glsl */ `
uniform vec3 uSun, uSunCol, uSky, uGnd, uFogCol;
uniform float uFill, uRim, uShadowOn, uTime;
uniform vec2 uFog;
uniform vec4 uPL[6]; uniform vec3 uPC[6];
uniform highp sampler2DShadow uShadowMap; uniform mat4 uShadowMat;
float shadowAt(vec3 wp, float spread){
  if(uShadowOn < .5) return 1.;
  vec4 s = uShadowMat * vec4(wp, 1.); vec3 c = s.xyz/s.w*.5+.5;
  if(c.x<.0||c.x>1.||c.y<.0||c.y>1.||c.z>1.) return 1.;
  float a = fract(52.98*fract(dot(gl_FragCoord.xy, vec2(.0671,.00583))))*6.28, sum = 0.;
  for(int i=0;i<7;i++){
    float r = sqrt((float(i)+.5)/7.)*spread, t = float(i)*2.4+a;
    sum += texture(uShadowMap, vec3(c.xy+vec2(cos(t),sin(t))*r, c.z-.0012));
  }
  return sum/7.;
}
vec3 pointLights(vec3 wp, vec3 n, float wrap){
  vec3 sum = vec3(0.);
  for(int i=0;i<6;i++){
    vec3 d = uPL[i].xyz-wp;
    float l = length(d);
    float f = clamp(1.-l/uPL[i].w,0.,1.);
    if(f<=0.) continue;
    float nl = dot(n, d/l)*(1.-wrap)+wrap; sum += uPC[i]*f*f*max(nl,0.); }
  return sum;
}
vec3 fogged(vec3 c, float dist){ return mix(c, uFogCol, smoothstep(uFog.x, uFog.y, dist)); }
`;

const VERT = /* glsl */ `
attribute vec2 aNrm; attribute vec4 aRest; attribute vec3 aCol; attribute vec4 aMat;
#ifdef SWAY
attribute vec4 aSway; uniform float uTime, uWind;   // root x, root z, height above root, looseness
#endif
varying vec3 vN, vW, vCol;
varying vec2 vRest;
varying float vEdge, vDist;
flat varying vec4 vMat;
flat varying float vInk;
void main(){
  vec3 p = position;
  #ifdef SWAY
  float k = aSway.z*aSway.z*aSway.w*uWind, ph = uTime*1.3 + aSway.x*1.1 + aSway.y*.7;
  p.x += k*(sin(ph)*.55 + sin(ph*2.3+aSway.x*3.)*.22 + .25); p.y -= k*.12*abs(sin(ph));
  #endif
  vec4 w = modelMatrix*vec4(p,1.);
  vec2 n2 = aNrm; float nz = sqrt(max(.02, 1.-dot(n2,n2)));
  vN = normalize(mat3(modelMatrix)*vec3(n2, nz)); vW = w.xyz;
  vCol = aCol; vRest = aRest.xy; vEdge = aRest.z; vInk = aRest.w; vMat = aMat;
  vec4 mv = viewMatrix*w; vDist = -mv.z; gl_Position = projectionMatrix*mv;
}`;

const FRAG = /* glsl */ `
precision highp float;
varying vec3 vN, vW, vCol;
varying vec2 vRest;
varying float vEdge, vDist;
flat varying vec4 vMat;
flat varying float vInk;
${LIGHTING}
${NOISE}
// uLeak: light through an egg's cracks. uClip: hide what is below this height (a creature still in its egg)
uniform vec3 uInk, uShade;
uniform float uOwnGlow;
uniform vec4 uLeak;
uniform float uClip;
float line(float d, float w, float px){ return 1.-smoothstep(w-px, w+px, abs(d)); }
float fill(float d, float px){ return 1.-smoothstep(-px, px, d); }
#ifdef CREATURE
uniform vec4 uP1, uP2;            // pattern: kind, scale, where (bits: 1 body, 2 head, 4 limbs), strength
uniform vec3 uP1c, uP2c;
uniform vec4 uBox;                // body half-width, height; head half-width, height
uniform vec4 uHeart; uniform vec3 uHeartCol; // x, y, size, kind
uniform float uHeartOn, uSeed, uYawB, uHeartLift;
uniform vec4 uFace;               // centre x, y, radius x, y in the host's rest coordinates
uniform vec4 uLook;               // yaw, pitch, face unit, roll
uniform vec4 uEyeA, uEyeB, uEyeC, uEyeD; // see rig.js: setFace()
uniform vec4 uMouthA, uMouthB, uCheek, uNose, uBrow;
uniform vec3 uEyeCol, uEyeWhite, uCheekCol, uMouthCol, uNoseCol, uMuzzleCol, uLidCol;
uniform float uSquish;

float sdStar(vec2 p, float r){
  const float an=.628318, en=.5;
  vec2 acs=vec2(cos(an),sin(an)), ecs=vec2(cos(en*2.2),sin(en*2.2));
  float bn=mod(atan(p.x,p.y),2.*an)-an;
  p=length(p)*vec2(cos(bn),abs(sin(bn)));
  p-=r*acs;
  p+=ecs*clamp(-dot(p,ecs),0.,r*acs.y/ecs.y);
  return length(p)*sign(p.x);
}
float sdHeart(vec2 p){
  p.x=abs(p.x);
  p.y+=.55;
  if(p.y+p.x>1.) return sqrt(dot(p-vec2(.25,.75),p-vec2(.25,.75)))-.3535;
  vec2 a=p-vec2(0.,1.), b=p-.5*max(p.x+p.y,0.);
  return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y);
}
float emblem(vec2 q, float kind){ // signed distance, unit size
  if(kind<1.5) return length(q)-1.;
  if(kind<2.5) return sdStar(q,1.12)-.12;
  if(kind<3.5) return (sdHeart(q*.62)-.04)/.62;
  if(kind<4.5) return max(length(q)-1., .82-length(q-vec2(.42,.22)));
  if(kind<5.5) return (abs(q.x)*1.25+abs(q.y)-1.1)*.7;
  if(kind<6.5) return max(length(q-vec2(.55,0.))-1.15, length(q+vec2(.55,0.))-1.15);
  return min(length(q-vec2(0.,.25))-.55, max(abs(q.x)-.28-.25*(-q.y), max(q.y-.1,-q.y-.95)));
}

// ---- patterns: returns how much of the pattern colour to use at this point
float pattern(vec4 P, vec2 p, vec2 box, float isBody){
  int k = int(P.x+.5); float s = P.y; vec2 q = p/s; float px = fwidth(q.x)+fwidth(q.y);
  vec2 u = vec2(p.x/box.x, p.y/box.y);          // -1..1 across, 0..1 up
  if(k==1){
    vec2 g=q*5.2, c=floor(g);
    float d=9.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=c+vec2(i,j);
      vec2 r=h22(o+uSeed);
      float rad=mix(.12,.44,r.x*r.x)*step(.25,r.y);
      d=min(d,length(g-o-.5-(r-.5)*.5)-rad);
    }
    return fill(d,px*3.);
  }
  if(k==2){
    vec2 g=q*13., c=floor(g);
    float d=9.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=c+vec2(i,j);
      vec2 r=h22(o+uSeed);
      d=min(d,length(g-o-.5-(r-.5)*.7)-.13*step(.45,r.y));
    }
    return fill(d,px*6.)*.85;
  }
  if(k==3){ float y=q.y*6.+sin(p.x*9.+uSeed)*.22+u.x*u.x*.7; return fill(abs(fract(y)-.5)-.24,px*4.); }
  if(k==4){
    float y=q.y*7.+sin(uSeed)*.5;
    float side=smoothstep(.25,1.,abs(u.x));
    return fill(abs(fract(y+abs(u.x)*.35)-.5)-.34*side,px*4.)*step(.02,side);
  }
  if(k==5){
    if(isBody<.5) return 0.;
    vec2 c=vec2(uYawB*box.x*.42, box.y*.36);
    vec2 e=(p-c)/vec2(box.x*.64,box.y*.4);
    return fill(length(e)-1.+.03*sin(atan(e.y,e.x)*9.),px*1.2);
  }
  if(k==6){ float y=u.y-.34*s-.04*sin(p.x*22.+uSeed)-.03*sin(p.x*41.); return fill(y,px*.5); }
  if(k==7){ float y=.72-.1*s-u.y+.045*sin(p.x*19.+uSeed)+.1*u.x*u.x; return fill(y,px*.5); }
  if(k==8){ return fill(.56-fbm(q*3.4+uSeed),px*1.4); }
  if(k==9){
    float d=length((p-vec2(uYawB*box.x*.35,box.y*.42))/box.x)*4.2/s;
    return fill(abs(fract(d)-.5)-.16,px*4.)*step(d,2.5)*.75;
  }
  if(k==10){
    vec2 g=q*8., c=floor(g);
    float v=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=c+vec2(i,j);
      vec2 r=h22(o+uSeed);
      vec2 e=abs(g-o-.5-(r-.5)*.8);
      float tw=.6+.4*sin(uTime*(1.+r.x*2.)+r.y*30.);
      float a=.05+.2*r.x*r.x;
      v=max(v, step(.35,r.y)*tw*fill(e.x*e.y*60.*(1.-r.x*.6)+max(e.x,e.y)*1.1-a*2.2,.12));
    }
    return v;
  }
  if(k==11){
    vec2 g=q*7.;
    g.x+=mod(floor(g.y),2.)*.5;
    vec2 f=fract(g)-vec2(.5,1.);
    float d=length(f*vec2(1.,.95))-.62;
    return line(d,.05,px*3.)*.75;
  }
  if(k==12){ vec2 g=q*5.; vec2 f=floor(g); return mod(f.x+f.y,2.)*.8; }
  if(k==13){
    vec2 g=q*4.2, c=floor(g);
    float a=9.,b=9.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=c+vec2(i,j);
      float d=length(g-o-h22(o+uSeed));
      if(d<a){
        b=a;
        a=d;
      } else b=min(b,d);
    }
    return 1.-smoothstep(.03,.1+px,b-a);
  }
  if(k==14){ vec2 g=q*3.; float n=fbm(g+uSeed); return fill(abs(fract(n*4.+g.y*.6)-.5)-.17,px*5.); }
  return 0.;
}

// ---- face ---------------------------------------------------------------------------------------------
void paint(inout vec3 c, inout float glow, vec3 col, float a, float g){ c=mix(c,col,a); glow=mix(glow,g,a); }
void drawEye(inout vec3 c, inout float selfLit, vec2 f, vec2 at, float r, float side, float px, vec3 skin){
  // uEyeA: open upper, open lower, arc, lid slope   uEyeB: pupil x, y, pupil size, squeeze
  // uEyeC: kind, tall, pupil shape, shine   uEyeD: ink width, -, -, tear
  if(uEyeC.x<.5||uEyeC.x>2.5) at+=uEyeB.xy*r*.32; vec2 q=(f-at)/r; q.x*=side; q.y/=uEyeC.y; float p=px/r;
  if(abs(q.x)>1.9||abs(q.y)>1.9) return;
  float lw=uEyeD.x/r, x=clamp(q.x,-1.,1.), E=sqrt(max(0.,1.-x*x));
  if(uEyeB.w>.5){ // squeezed shut: > <
    vec2 g=vec2(-q.x,abs(q.y));
    vec2 a=vec2(-.62,.58), b=vec2(.55,.02);
    float t=clamp(dot(g-a,b-a)/dot(b-a,b-a),0.,1.);
    float d=length(g-a-(b-a)*t);
    paint(c,selfLit,uInk,fill(d-lw*1.15,p),0.);
    return;
    }
  float m=uEyeA.z*(.42-.85*x*x);
  float su=smoothstep(0.,1.,uEyeA.x), sl=smoothstep(0.,1.,uEyeA.y);
  float up=mix(m, 1.25, su)+su*(1.-su)*(.55-1.5*x*x)+uEyeA.w*x*su*(1.6-su), lo=mix(m,-1.25,sl);
  float ell=length(q)-1., lid=max(q.y-up, lo-q.y), sd=max(ell,lid);
  float gapMax = min(up,1.)-max(lo,-1.);
  int kind=int(uEyeC.x+.5);
  float openA=smoothstep(.04,.22,gapMax);
  if(kind==1||kind==2||kind==4){ // lids over a rimmed eye
    paint(c,selfLit,uLidCol,fill(ell,p)*step(.0,lid)*openA*.9,0.);
    paint(c,selfLit,uInk,line(ell,lw*.75,p)*openA*step(q.y,1.2),0.); }
  float in_=fill(sd,p)*openA; vec2 pu=vec2(uEyeB.x*side,uEyeB.y);
  vec3 dark=mix(uInk,vec3(.012,.012,.03),.75);
  if(kind==0){
    paint(c,selfLit,dark,in_,.0);
    vec2 b=q-pu*.4;
    paint(c,selfLit,mix(dark,uEyeCol,.55),in_*fill(length(b-vec2(0.,-.55))-.62,.35),0.);
  }
  else if(kind==3){ paint(c,selfLit,uEyeCol*(1.1+.5*(1.-length(q))),in_,1.6); }
  else {
    paint(c,selfLit,uEyeWhite,in_,.25);
    vec2 b=q-pu; b.y*=mix(1.,uEyeC.y,.5); float ir=length(b)-uEyeB.z;
    if(kind==1){
      paint(c,selfLit,dark,in_*fill(ir,p),0.);
      paint(c,selfLit,mix(dark,uEyeCol,.7),in_*fill(ir+.12,p)*fill(length(b-vec2(.05,-.62*uEyeB.z*1.3))-.6*uEyeB.z,.12),0.);
    }
    else {
      vec3 ic=mix(uEyeCol*1.25,uEyeCol*.35,smoothstep(-.7,.75,b.y/uEyeB.z));
      paint(c,selfLit,ic,in_*fill(ir,p),.15);
      paint(c,selfLit,dark,in_*line(ir+.04,.07,p),0.);
      float ps; int sh=int(uEyeC.z+.5); vec2 e=b/uEyeB.z;
      if(sh==1) ps=length(e*vec2(2.6,1.05))-.72;
      else if(sh==2) ps=length(e*vec2(.9,2.4))-.62;
      else if(sh==3) ps=sdStar(e,.62);
      else if(sh==4) ps=(sdHeart(e*.95))-.02;
      else ps=length(e)-.52;
      paint(c,selfLit,dark,in_*fill(ps,p/uEyeB.z),0.);
      paint(c,selfLit,uEyeCol*2.2,in_*fill(length((e-vec2(.12,-.68))*vec2(.8,1.5))-.24,.16)*.6,.3); }
    // the lid's shadow on the eye
    paint(c,selfLit,mix(uInk,uEyeWhite,.3),in_*fill(-(q.y-min(up,sqrt(max(0.,1.-x*x)))+.26),.1)*.28,0.);
  }
  float s=uEyeC.w; vec2 hp=pu*.45; // shine: one big, one small
  float hl=max(fill(length((q-hp-vec2(-.3*side,.42))*vec2(1.,.92))-.3*s,p), fill(length(q-hp-vec2(.34*side,-.36))-.15*s,p));
  if(kind!=3) paint(c,selfLit,vec3(1.),in_*hl,.9);
  if(uEyeD.w>.01){
    float ty=lo+.05;
    paint(c,selfLit,vec3(.75,.93,1.),in_*fill(q.y+1.-.5*uEyeD.w+.1*sin(q.x*7.+uTime*3.),p)*.8,.6);
  }
  float th=lw*mix(1.,1.25,smoothstep(-.2,.6,q.y))*(kind==1?.75:1.);
  float closedLine=line((q.y-m)/sqrt(1.+pow(1.7*uEyeA.z*x,2.)),lw*1.1,p)*step(abs(q.x),1.02);
  float rim=line(sd,th,p)*step(abs(q.x),1.15);
  if(kind!=3) paint(c,selfLit,uInk,mix(closedLine,rim,openA),0.);
  else paint(c,selfLit,uInk,closedLine*(1.-openA),0.);
}
void drawFace(inout vec3 c, inout float selfLit, vec2 r){
  vec2 u=(r-uFace.xy)/uFace.zw; float d2=dot(u,u); if(d2>.99) return;
  float ro=uLook.w; vec3 P=vec3(u,sqrt(1.-d2));
  float cy=cos(uLook.x), sy=sin(uLook.x), cp=cos(uLook.y), sp=sin(uLook.y);
  P=vec3(P.x*cy-P.z*sy, P.y, P.x*sy+P.z*cy); P=vec3(P.x, P.y*cp-P.z*sp, P.y*sp+P.z*cp);
  if(P.z<.05) return;
  vec2 f=P.xy*uFace.zw/uLook.z; f.y*=uSquish; f=mat2(cos(ro),-sin(ro),sin(ro),cos(ro))*f;
  float px=length(vec2(dFdx(f.x),dFdy(f.x)))*.75+1e-4; px=min(px,.03); vec3 skin=c;
  float ey=uEyeC.y; 
  // muzzle, cheeks
  if(uNose.w>.01){
    vec2 q=(f-vec2(0.,uMouthA.y+.03))/vec2(.34,.24)/uNose.w;
    paint(c,selfLit,uMuzzleCol,fill(length(q)-1.,px*4.),selfLit);
  }
  if(uCheek.w>.01){
    vec2 q=vec2(abs(f.x)-uCheek.x,f.y-uCheek.y);
    float b=exp(-dot(q*vec2(1.,1.5),q*vec2(1.,1.5))/(uCheek.z*uCheek.z)*1.5);
    int ck=int(uBrow.w+.5);
    if(ck==1) paint(c,selfLit,uCheekCol,b*.62*uCheek.w,selfLit);
    if(ck==2){
      paint(c,selfLit,uCheekCol,b*.55*uCheek.w,selfLit);
      vec2 g=vec2(q.x+q.y*.45,q.y);
      float t=abs(fract(g.x/uCheek.z/.62+.5)-.5)*.62*uCheek.z;
      paint(c,selfLit,uCheekCol*.72,fill(max(t-.012,max(abs(q.y)-uCheek.z*.36,abs(g.x)-uCheek.z*.85)),px)*.8*uCheek.w,selfLit);
    }
    if(ck==3){
      float a=atan(q.y,q.x), l=length(q);
      paint(c,selfLit,uCheekCol,line(fract(l/uCheek.z*1.5-a/6.283+.5)-.5,.17,px*9.)*step(l,uCheek.z*.95)*uCheek.w,selfLit);
    }
    if(ck==4){
      vec2 g=q/uCheek.z*1.7;
      float dd=min(length(g)-.3,min(length(g-vec2(.8,.45))-.25,length(g-vec2(.72,-.5))-.22));
      paint(c,selfLit,uCheekCol,fill(dd,px*8.)*uCheek.w,selfLit);
    }
    }
  // eyes
  float es=uEyeD.y, sp2=uEyeD.z; int cnt=int(uMouthB.w+.5);
  if(cnt==1) drawEye(c,selfLit,f,vec2(0.,uBrow.z),es,1.,px,skin);
  else {
    float sd=f.x<0.?-1.:1.;
    drawEye(c,selfLit,f,vec2(sd*sp2,uBrow.z),es,sd,px,skin);
    if(cnt==3) drawEye(c,selfLit,f,vec2(0.,uBrow.z+es*2.15),es*.72,1.,px,skin);
  }
  // brows: only show up with feelings
  if(abs(uBrow.x)>.02){
    float sd=f.x<0.?-1.:1.;
    vec2 q=vec2(abs(f.x)-(cnt==1?es*.5:sp2)-es*.05, f.y-uBrow.z-es*(ey*1.32+uHeartLift*1.4));
    q.y-=uBrow.y*q.x;
    float d=length(vec2(max(abs(q.x)-es*.42,0.),q.y+q.x*q.x*1.2));
    paint(c,selfLit,uInk,fill(d-uEyeD.x*1.05,px)*abs(uBrow.x),0.);
  }
  // nose
  int nk=int(uNose.x+.5);
  if(nk>0){
    vec2 q=(f-vec2(0.,uNose.y))/uNose.z;
    float d;
    if(nk==1) d=length(q*vec2(1.,1.25))-.8;
    else if(nk==2){
      vec2 g=vec2(abs(q.x),-q.y);
      d=max(g.x*.8+g.y*.62-.62, -g.y-.45);
      d-=.12;
    } else d=sdHeart(vec2(q.x,q.y)*.62)/.62;
    paint(c,selfLit,uNoseCol,fill(d,px/uNose.z),0.);
    paint(c,selfLit,vec3(1.),fill(length(q-vec2(-.25,.3))-.18,px/uNose.z)*.7,0.);
  }
  // mouth.  uMouthA: open, y, half width, curve   uMouthB: kind, tongue, teeth
  int mk=int(uMouthB.x+.5);
  float open=uMouthA.x, w=uMouthA.z;
  vec2 q=vec2(f.x,f.y-uMouthA.y);
  float lw=uEyeD.x*.82;
  if(mk==2){ // beak
    q-=vec2(uLook.x*.07,uLook.y*.05); float sc=w*1.15; float hw=sc*(1.-smoothstep(0.,1.,abs(q.y)/(sc*.95))); 
    float gap=open*.16;
    float top=max(abs(q.x)-sc*sqrt(max(0.,1.-max(q.y,0.)/(sc*.72))), max(-q.y,q.y-sc*.7)), y2=q.y+gap;
    float bot=max(abs(q.x)-sc*.8*sqrt(max(0.,1.-max(-y2,0.)/(sc*.6))), max(y2,-y2-sc*.55));
    if(open>.03) paint(c,selfLit,uMouthCol,fill(max(abs(q.x)-sc*.72,max(q.y,-y2)),px),0.);
    float d=min(top,bot);
    paint(c,selfLit,uNoseCol,fill(d,px),selfLit);
    paint(c,selfLit,uInk,line(d,lw*.8,px),0.);
    paint(c,selfLit,vec3(1.),fill(length((q-vec2(-sc*.3,sc*.3))*vec2(1.,1.6))-sc*.14,px)*.6,0.);
    return;
    }
  float xn=clamp(q.x/w,-1.,1.), cv=uMouthA.w, yc;
  if(mk==1){
    float a=abs(xn)*2.-1.;
    yc=cv*w*.5*(a*a-.62)*1.;
  } else if(mk==5) yc=.016*sin(xn*5.2)+cv*w*.3*(xn*xn-.5);
  else yc=cv*w*.62*(xn*xn-.5);
  float slope=(mk==1?cv*.5*4.*(abs(xn)*2.-1.)*.5:cv*1.24*xn);
  float H=open*min(.36,w*1.75); float half_=sqrt(max(0.,1.-xn*xn));
  float yb=yc-H*half_*(mk==4?.9:1.);
  float dl=length(vec2(max(abs(q.x)-w,0.),(q.y-yc)/sqrt(1.+slope*slope)));
  if(open>.03){
    float reg=max(max(q.y-yc-H*.12*half_,yb-q.y),abs(q.x)-w);
    paint(c,selfLit,uMouthCol,fill(reg,px),0.);
    float ton=length((q-vec2(0.,yc-H*.98))/vec2(w*.66,H*.52))-1.;
    paint(c,selfLit,vec3(.86,.36,.38),fill(max(reg,ton*.1),px)*step(ton,0.),0.);
    float rl=min(abs(q.y-yc-H*.12*half_),abs(q.y-yb)/sqrt(1.+pow(H*xn/max(half_,.35)/w,2.)));
    paint(c,selfLit,uInk,fill(max(max(rl-lw,abs(q.x)-w-lw*.5),max(q.y-yc-H*.12*half_-lw,yb-lw-q.y)),px),0.);
    }
  else paint(c,selfLit,uInk,fill(dl-lw,px),0.);
  if(uMouthB.z>.5){
    float t=uMouthB.z<1.5? max(abs(abs(q.x)-w*.52)*2.1+(yc-q.y)-.1, q.y-yc) : max(max(abs(abs(q.x)-.033)-.03,q.y-yc),yc-.085-q.y);
    paint(c,selfLit,vec3(1.,.985,.94),fill(t,px),0.);
    paint(c,selfLit,uInk,line(t,lw*.55,px)*step(q.y,yc+lw),0.);
  }
}
#endif

void main(){
  #ifdef CREATURE
  if(vW.y<uClip) discard; // only here: a shader that may discard cannot skip hidden pixels early
  #endif
  vec3 N=normalize(vN);
  vec3 c=vCol;
  float selfLit=0.;
  int sk=int(vMat.x+.5);
  float gloss=vMat.y, glow=vMat.z;
  int cls=int(vMat.w+.5);
  float dist=vDist;
  // cards face us, so cheat the key light round to the front
  vec3 sun=normalize(vec3(uSun.xy, abs(uSun.z)*.55+.42));
  #ifdef FAR
  float sh=1.;
  #define pointLights(a,b,c) vec3(0.)
  #else
  float sh=shadowAt(vW+uSun*.34, .0022);
  #endif
  // start a little towards the sun, so a flat card never shadows itself
  if(vInk>.5){ // line work: takes a little of the light, so outlines warm up near a lamp
    vec3 l=mix(uGnd,uSky,.6)+uSunCol*sh*.5+pointLights(vW,vec3(0.,0.,1.),.6);
    vec3 o=c*(.35+.65*l);
    if(vInk>1.5) o=mix(o,uLeak.rgb*2.2+.35,clamp(uLeak.a,0.,1.));
    gl_FragColor=vec4(fogged(o,dist),1.);
    return;
    }
  vec2 r=vRest;
  // skins
  float edge=vEdge; vec3 shadeMul=uShade; float jel=0.;
  if(sk==1){
    vec2 g=r*vec2(30.,16.);
    g.x+=vn(r*9.)*3.;
    float t=vn(g);
    c*=1.+(smoothstep(.62,.8,t)-smoothstep(.36,.2,t))*.07;
  }
  else if(sk==2){ // jelly: marbled layers with crisp edges, a paler skin all round, bubbles rising
    jel=1.;
    vec2 w=r*2.5+vec2(fbm(r*2.1+uTime*.05),fbm(r*2.1+9.-uTime*.04))*1.9;
    float n=fbm(w), pw=fwidth(n)*1.2+.004;
c=mix(c,c*1.17+.05,smoothstep(.52-pw,.52+pw,n)*.8);
c=mix(c,c*1.14+.045,smoothstep(.60-pw,.60+pw,n)*.8);
c=mix(c,c*vec3(.62,.80,.92),smoothstep(.45+pw,.45-pw,n)*.8);
c=mix(c,c*vec3(.70,.85,.95),smoothstep(.38+pw,.38-pw,n)*.8);
    float skin=1.-smoothstep(.026,.034,edge+(vn(r*7.)-.5)*.02); c=mix(c,c*1.18+.09,skin*.75);
    vec2 g=r*8.5;
    vec2 id=vec2(floor(g.x),0.);
    float sp=h21(id+3.);
    g.y-=uTime*(.12+.2*sp);
    id.y=floor(g.y);
    vec2 rr=h22(id);
    float bd=length(fract(g)-.5-(rr-.5)*.45)-(.08+.14*rr.x);
    float bon=step(.5,rr.y);
    float bp=fwidth(g.x);
    c+=bon*(line(bd,.018,bp)*.35+fill(length(fract(g)-.5-(rr-.5)*.45+vec2(.05,-.05))-.03,bp)*.6)*smoothstep(.03,.09,edge);
    }
  else if(sk==3){
    float n=fbm(r*9.);
    c*=.93+.16*n;
    vec2 g=r*22.;
    float p=h21(floor(g));
    c*=1.-.16*step(.9,p)*fill(length(fract(g)-.5)-.3,.2);
  }
  else if(sk==4){
    c=mix(c,vec3(1.),.12*smoothstep(.4,.7,fbm(r*4.+uTime*.02)));
    shadeMul=mix(uShade,vec3(.74,.78,.94),.6);
  }
  else if(sk==5){
    vec2 g=r*3.6,ci=floor(g);
    float a=9.;
    vec2 id=vec2(0.);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 o=ci+vec2(i,j);
      vec2 q=h22(o+3.7);
      float d=length(g-o-q);
      if(d<a){
        a=d;
        id=o;
      }
    }
    float f=h21(id+1.3);
    c*=.86+.32*f;
    N=normalize(N+vec3(h22(id+8.)-.5,0.)*.9);
    float tw=pow(max(0.,sin(uTime*.9+f*40.)),18.);
    glow+=tw*.35*step(.6,f);
  }
  else if(sk==6){
    float g=sin((r.x*34.+vn(r*vec2(5.,2.2))*7.));
    c*=.95+.09*smoothstep(-.2,.9,g);
    c*=1.-.16*smoothstep(.82,.95,g);
  }
  else if(sk==7){
    vec2 g=r*vec2(30.,24.);
    float s=mod(floor(g.x),2.);
    g.y+=(s*2.-1.)*fract(g.x)*.9;
    c*=.84+.24*smoothstep(0.,.5,abs(fract(g.y)-.5));
    c*=.9+.12*smoothstep(0.,.25,abs(fract(g.x)-.5));
  }
  else if(sk==8){ c*=1.+.05*(fbm(r*3.)-.5); }
  else if(sk==9){ c*=.95+.1*fbm(r*7.); }
  else if(sk==10){ selfLit=1.; }
  else if(sk==11){ // night: a sky that lives inside the drawing, brightening with the creature's mood
    vec2 g=r*13.;
    float v=0.;
    for(int k=0;k<2;k++){
      vec2 q=g*(k==0?1.:2.1)+float(k)*5.;
      vec2 c0=floor(q);
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        vec2 o=c0+vec2(i,j);
        vec2 rr=h22(o+3.1);
        vec2 e=abs(q-o-.5-(rr-.5)*.8);
        float tw=.55+.45*sin(uTime*(.8+rr.x*2.4)+rr.y*40.);
        float a=(k==0?.05+.16*rr.x*rr.x:.05);
        v=max(v,step(k==0?.45:.5,rr.y)*tw*(1.-smoothstep(-.1,.1,e.x*e.y*60.+max(e.x,e.y)*1.1-a*2.2))*(k==0?1.:.55));
      }
    }
    float band=smoothstep(.45,.75,fbm(r*4.+vec2(uTime*.02,0.)));
    c=mix(c,c*1.5+vec3(.05,.03,.10),band*.5);
    c=mix(c,vec3(1.,.93,.72),v);
    glow+=v*1.5;
    shadeMul=vec3(.72,.7,.9);
    }
  #ifdef CREATURE
  vec2 box=cls==1||cls==5?uBox.zw:uBox.xy;
  float isBody=(cls==0||cls==4)?1.:0.;
  float bit=isBody>.5?1.:cls==1||cls==5?2.:cls==2?4.:0.;
  if(uP1.w>0.&&bit>0.&&mod(floor(uP1.z/bit),2.)>.5){
    float a=pattern(uP1,r,box,isBody)*uP1.w;
    if(int(uP1.x+.5)==10||int(uP1.x+.5)==13){
      glow+=a*.8*step(.45,dot(uP1c,vec3(.4)));
    }
    c=mix(c,uP1c,a);
  }
  if(uP2.w>0.&&bit>0.&&mod(floor(uP2.z/bit),2.)>.5){
    float a=pattern(uP2,r,box,isBody)*uP2.w;
    if(int(uP2.x+.5)==10||int(uP2.x+.5)==13){
      glow+=a*.8*step(.45,dot(uP2c,vec3(.4)));
    }
    c=mix(c,uP2c,a);
  }
  float hg=0.;
  if(uHeart.w>.5&&isBody>.5){
    vec2 hp=uHeart.xy+vec2(uYawB*uBox.x*.3,0.);
    vec2 q=(r-hp)/uHeart.z;
    float d=emblem(q,uHeart.w), px=fwidth(q.x)*.8;
    float pulse=uHeartOn;
    hg=exp(-max(d,0.)*mix(1.7,2.6,jel))*pulse;
    c=mix(c,uHeartCol,hg*.55);
    glow+=hg*.42*jel+hg*.16;
    vec3 hc=mix(uHeartCol*1.02,uHeartCol+vec3(.25,.22,.14),fill(length(q-vec2(0.,.05))-.62,.5));
    float in_=fill(d,px);
    c=mix(c,hc,in_);
    glow=mix(glow,.55*pulse,in_);
    c=mix(c,vec3(1.,.99,.94),in_*fill(length((q-vec2(.32,.42))*vec2(1.,1.3))-.2,px)*.8);
    c=mix(c,uHeartCol*vec3(.72,.46,.3),line(d,uEyeD.x*.7/uHeart.z*uLook.z,px)*.8);
  }
  float before=selfLit; if(cls>=4){ drawFace(c,selfLit,r); if(selfLit!=before||true){} }
  #endif
  // light: two soft tones, sky and ground bounce, lamps
  float back=smoothstep(.1,-.45,uSun.z); // sun behind the scene: less light on the front, more round the edge
  float nl=dot(N,sun); float key=smoothstep(.02,.5,nl)*sh*(1.-.55*back); float shade=smoothstep(-.35,.35,nl);
  vec3 amb=mix(uGnd,uSky,N.y*.5+.5)+uFill*(.6+.4*N.z);
  vec3 lit=amb+uSunCol*key+pointLights(vW,N,.35);
  vec3 o=c*lit*mix(mix(shadeMul,vec3(1.),.35+.65*max(shade*mix(.55,1.,sh),jel*.6)),vec3(1.),selfLit*.6);
  // rim: the sun catching the edge that faces it; plus a faint light line just inside every outline
  vec2 l2=normalize(uSun.xy+1e-4);
  float side=max(0.,dot(normalize(N.xy+1e-4),l2));
  float band=1.-smoothstep(.006,.030,edge);
  o+=c*uSunCol*uRim*band*side*side*sh*(1.1+1.3*back); o+=c*(.10+.05*jel)*(1.-smoothstep(.0,.022,edge))*lit;
  // painted highlights: a stroke and a dot that follow the edge nearest the light
  if(gloss>.02){
    vec2 hd=normalize(l2+vec2(0.,.35));
    vec2 nd=normalize(N.xy+1e-4);
    float da=atan(hd.x*nd.y-hd.y*nd.x,dot(hd,nd));
    float big=cls==0||cls==1||cls>=4?1.:.55;
    float al=da*.30*big, e0=.050*big, rr=.0165*big;
    float d1=length(vec2(max(abs(al)-.058*big,0.),edge-e0))-rr, d2=length(vec2(al-.112*big,edge-e0))-rr*.85;
    float d=min(d1,d2), w=.0035;
    float hl=(1.-smoothstep(-w,w,d))*smoothstep(.15,.3,length(N.xy));
    o=mix(o,vec3(1.,1.,.97)*(.4+.7*(uSunCol*sh*.7+uSky)),hl*gloss*.8*(1.-selfLit)); }
  if(jel>.5){ o+=c*uSunCol*.10*smoothstep(.25,-.5,nl)*sh; } // light coming through
  o=mix(o,c*1.25,clamp(selfLit*.35,0.,1.)*step(.5,float(sk==10)));
  o+=c*glow*(1.15+uOwnGlow);
  gl_FragColor=vec4(fogged(o,dist),1.);
}`;

export function inkMaterial(creature, uniforms = {}, sway = false, far = false) {
  // far: background, no shadows or lamps
  const defines = {};
  if (far) defines.FAR = 1;
  if (creature) defines.CREATURE = 1;
  if (sway) defines.SWAY = 1;
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    defines,
    side: THREE.DoubleSide,
    uniforms: {
      ...LIGHT,
      uInk: { value: new THREE.Color(0.02, 0.03, 0.07) },
      uShade: { value: new THREE.Vector3(0.6, 0.62, 0.8) },
      uOwnGlow: { value: 0 },
      uLeak: { value: new THREE.Vector4(0, 0, 0, 0) },
      uClip: { value: -99 },
      ...uniforms,
    },
  });
}
// For the shadow pass: same shapes, depth only.
export const depthMaterial = (sway) =>
  new THREE.ShaderMaterial({
    vertexShader: VERT.replace('varying vec3 vN, vW, vCol;', 'varying vec3 vN, vW, vCol;'),
    fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }',
    defines: sway ? { SWAY: 1 } : {},
    side: THREE.DoubleSide,
    uniforms: { uTime: LIGHT.uTime, uWind: LIGHT.uWind },
  });
