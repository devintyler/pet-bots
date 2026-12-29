// The large surfaces of the inside of the tree, worked out on the graphics card: the wood of the trunk's own wall, the floor
// with the tree's growth rings, the cut edge of the trunk, a room's floor with its rug, and a room's wall with its paint,
// pattern and round window. They are lit by the same light as the creatures and the game's scenery (draw/ink/light.ts): the
// fire and the lamps reach them through `lampLight`, so a room's lamp colours its own wall.
//
// Small things (lanterns, beds, shelves, stones, the hammer and saw) are drawings in the game's own ink (pieces.ts).
import * as THREE from 'three';
import { LIGHT, LIGHT_CODE, NOISE } from '../../../draw/ink/index.ts';

const VERTEX = /* glsl */ `
varying vec3 at; varying float far; varying vec2 vUv; varying vec3 vN;
void main(){
  vec4 w=modelMatrix*vec4(position,1.); at=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vUv=uv;
  vec4 m=viewMatrix*w; far=-m.z; gl_Position=projectionMatrix*m;
}`;

/** How the game lights a surface that is not ink (as grounds.ts does), with a little of the ink's warmth in the shadows. */
const LIT = /* glsl */ `
vec3 litBy(vec3 n, vec3 at, float wrap){
  vec3 sun=normalize(uSun);
  return uSky*.55 + uGround*.25*max(-n.y,0.) + uFill*.35 + uSunColor*.55*max(dot(n,sun)*.7+.3,0.) + lampLight(at,n,wrap);
}
/** A line of ink, about one and a half pixels wide, where v crosses 0. */
/** The colours in these shaders are written as on a screen; light is added up in linear values (as draw/ink/colour.ts). */
vec3 lin(vec3 c){ return pow(max(c,vec3(0.)),vec3(2.2)); }
float ink(float v, float wide){ float w=fwidth(v)*wide; return 1.-smoothstep(w*.5,w,abs(v)); }
`;
const HEAD = `precision highp float; varying vec3 at; varying float far; varying vec2 vUv; varying vec3 vN; ${LIGHT_CODE} ${NOISE} ${LIT}`;

/**
 * How much of the hollow is seen round a room that is looked at close: 1 all of it, 0 nothing (it has gone black). One
 * number shared by the trunk, the floor and the cut edge.
 */
export const FADE = { value: 1 };

const material = (fragment: string, uniforms: Record<string, THREE.IUniform> = {}, more: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: `${HEAD}\n${fragment}`, uniforms: { ...LIGHT, ...uniforms }, extensions: { derivatives: true } as never, ...more });

/**
 * The trunk's own wall, seen from inside: long fibres of old wood, a few knots and cracks, darker as it rises into the
 * gloom, warm where the fire reaches. `uv.x` goes round, `uv.y` goes up; `uHigh` is its height and `uRound` how far round.
 */
export function trunkWall(round: number, high: number): THREE.ShaderMaterial {
  return material(/* glsl */ `
uniform float uHigh, uRound, uGloom, uFade;
void main(){
  vec2 p=vec2(vUv.x*uRound, vUv.y*uHigh);
  vec3 n=-normalize(vN); // we see its inside
  float grain=fbm(p*vec2(5.,.35)+vec2(0.,fbm(p*vec2(1.2,.2))*2.));
  float fibre=vn(p*vec2(26.,1.1));
  vec3 c=mix(vec3(.30,.17,.09),vec3(.56,.35,.19),smoothstep(.25,.75,grain));
  c*=.82+.3*fibre;
  // long cracks along the grain
  float crack=smoothstep(.035,.0,abs(fract(p.x*.9+fbm(p*vec2(.8,.12))*1.6)-.5)-.0)*smoothstep(.45,.7,vn(p*vec2(1.,.15)+3.));
  c=mix(c,vec3(.07,.035,.02),crack*.75);
  // knots: dark rings round a darker eye
  vec2 q=p*vec2(.55,.32), cell=floor(q); vec2 o=fract(q)-.5-(vec2(h21(cell),h21(cell+4.))-.5)*.5;
  float k=length(o*vec2(1.,.7)), has=step(.72,h21(cell+9.));
  c=mix(c,c*.55,has*(1.-smoothstep(.08,.2,k))*(.6+.4*sin(k*90.)));
  c=mix(c,vec3(.08,.04,.02),has*(1.-smoothstep(.03,.07,k)));
  // the light: warm low down, lost in the dark high up
  vec3 lit=litBy(n,at,.45);
  float up=smoothstep(.8,uGloom,p.y);
  vec3 col=lin(c)*lit*mix(1.,.18,up);
  // where it meets the floor, a soft dark corner
  col*=.55+.45*smoothstep(0.,.5,p.y);
  gl_FragColor=vec4(misty(col,far)*uFade,1.);
}`, { uHigh: { value: high }, uRound: { value: round }, uGloom: { value: 5 }, uFade: FADE }, { side: THREE.BackSide });
}

/**
 * The floor of the hollow: the inside of the tree, cut across, so it shows its growth rings round the middle, with a few
 * cracks running out from it, and soot round the fire. `uEdge` is the radius of the trunk's inside.
 */
export function ringFloor(edge: number): THREE.ShaderMaterial {
  return material(/* glsl */ `
uniform float uEdge, uFade, uZ;
void main(){
  vec2 p=at.xz-vec2(0.,uZ); // from the middle of the trunk
  float r=length(p), a=atan(p.y,p.x);
  float wob=fbm(vec2(a*3.,r*.6))*.5+fbm(p*.8)*.25;
  float rings=r*5.2+wob*2.4;
  float line=smoothstep(.08,.0,abs(fract(rings)-.5)-.38);
  vec3 light=vec3(.74,.53,.32), dark=vec3(.55,.36,.20);
  vec3 c=mix(light,dark,smoothstep(.2,.9,fract(rings))*.7);
  c=mix(c,vec3(.40,.24,.13),line*.45);
  c*=.9+.18*vn(p*vec2(18.,3.));
  // the heart of the tree is darker, and the old wood near the bark lighter
  c=mix(vec3(.38,.22,.11),c,smoothstep(.2,1.4,r));
  // soot and ash round the fire
  c=mix(c,vec3(.10,.07,.06),(1.-smoothstep(.3,1.25,r))*.55);
  // the floor sinks into the dark at the trunk's foot
  vec3 col=lin(c)*litBy(vec3(0.,1.,0.),at,.3);
  col*=.45+.55*smoothstep(uEdge,uEdge-.9,r);
  gl_FragColor=vec4(misty(col,far)*uFade,1.);
}`, { uEdge: { value: edge }, uFade: FADE, uZ: { value: 0 } });
}

/** The edge where the trunk was cut away towards you: pale fresh wood with its rings, and dark bark outside. */
export function cutEdge(inner: number, outer: number): THREE.ShaderMaterial {
  return material(/* glsl */ `
uniform float uIn, uOut, uFade, uZ;
void main(){
  vec2 q=at.xz-vec2(0.,uZ);
  float r=length(q), t=(r-uIn)/(uOut-uIn);
  vec3 n=normalize(vN);
  vec3 c;
  if(n.y>.5){
    float rings=r*9.+fbm(q*1.5)*1.2;
    c=mix(vec3(.86,.66,.42),vec3(.72,.52,.30),smoothstep(.3,.9,fract(rings)));
    c=mix(c,vec3(.48,.30,.16),smoothstep(.06,.0,abs(fract(rings)-.5)-.4)*.6);
    c=mix(c,vec3(.25,.14,.08),smoothstep(.72,.8,t)); // the bark, cut
    c=mix(c,vec3(.16,.09,.05),ink(t-.05,1.6)+ink(t-.98,2.));
  } else {
    // the outside of the bark, seen below the cut
    vec2 p=vec2(atan(q.y,q.x)*uOut, at.y);
    float ridge=fbm(p*vec2(7.,.9));
    c=mix(vec3(.16,.09,.05),vec3(.34,.21,.12),smoothstep(.3,.7,ridge));
    c*=.25+.85*smoothstep(-.7,0.,at.y); // it goes down into the dark
  }
  vec3 col=lin(c)*litBy(n,at,.5);
  gl_FragColor=vec4(misty(col,far)*uFade,1.);
}`, { uIn: { value: inner }, uOut: { value: outer }, uFade: FADE, uZ: { value: 0 } });
}

export type RoomPaint = {
  uWall: { value: THREE.Color }; uRoomLamp: { value: THREE.Color }; uRug: { value: THREE.Color };
  uPattern: { value: number }; uWas: { value: number }; uMix: { value: number };
  uLit: { value: number }; uBuilt: { value: number }; uGold: { value: number }; uWinSky: { value: THREE.Color }; uSeed: { value: number };
  uFade: { value: number };
};
export const roomPaint = (seed: number): RoomPaint => ({
  uWall: { value: new THREE.Color() }, uRoomLamp: { value: new THREE.Color() }, uRug: { value: new THREE.Color() },
  uPattern: { value: 0 }, uWas: { value: 0 }, uMix: { value: 1 }, uLit: { value: 1 }, uBuilt: { value: 1 }, uGold: { value: 0 },
  uWinSky: { value: new THREE.Color() }, uSeed: { value: seed }, uFade: { value: 1 },
});

/** The six patterns of look.ts as masks, 0 or 1, in units of the wall (a room's radius is 1). */
const PATTERN_CODE = /* glsl */ `
float patternOf(float kind, vec2 p){
  if(kind<.5) return 0.;
  if(kind<1.5) return smoothstep(.02,.0,abs(fract(p.x*3.2)-.5)-.18);                                 // stripes
  if(kind<2.5){ vec2 g=fract(p*vec2(4.,4.)+vec2(floor(p.y*4.)*.5,0.))-.5; return smoothstep(.15,.12,length(g)); } // dots
  if(kind<3.5){ vec2 g=abs(fract(p*vec2(3.,3.6))-.5); return smoothstep(.02,0.,g.x+g.y-.36)*(1.-smoothstep(.02,0.,g.x+g.y-.22)); } // diamonds
  if(kind<4.5) return smoothstep(.03,.0,abs(fract(p.y*3.6+sin(p.x*9.)*.12)-.5)-.12);               // waves
  vec2 g=fract(p*vec2(2.6,2.6)+vec2(floor(p.y*2.6)*.5,0.))-.5; g*=mat2(.8,-.6,.6,.8);
  return smoothstep(.02,0.,length(g*vec2(1.,2.6))-.17);                                              // leaves
}`;

/**
 * A room's floor, seen from above: boards that run towards the fire, and the rug in the middle, with a border, a pattern
 * and a fuzzy edge. A room still being built has bare grey boards with gaps and sawdust.
 */
export function roomFloor(paint: RoomPaint): THREE.ShaderMaterial {
  return material(/* glsl */ `
uniform vec3 uWall, uRoomLamp, uRug, uWinSky; uniform float uLit, uBuilt, uGold, uSeed, uFade, uPattern;
uniform vec2 uMiddle; uniform float uSize, uTurn, uTop;
${PATTERN_CODE}
void main(){
  vec3 n=normalize(vN);
  vec2 d=(at.xz-uMiddle)/uSize; float r=length(d);
  vec2 b=mat2(cos(uTurn),-sin(uTurn),sin(uTurn),cos(uTurn))*d; // the boards run towards the fire
  vec3 c;
  if(n.y<.5){ // the edge of the floor, a dark band
    c=vec3(.28,.16,.09)*(.8+.3*vn(at.xz*30.));
    c=mix(c,vec3(.10,.05,.03),ink(at.y-uTop,1.8));
  } else {
    float board=b.x*5.5, row=floor(board);
    float h=h21(vec2(row,uSeed));
    vec3 wood=mix(vec3(.62,.42,.24),vec3(.78,.56,.33),h)*(.88+.2*vn(vec2(b.y*1.5+h*9.,board)*vec2(1.,9.)));
    wood=mix(wood,vec3(.25,.14,.07),smoothstep(.06,.0,abs(fract(board)-.5)-.44));
    // a seam across each board, at a different place
    wood=mix(wood,vec3(.3,.17,.09),smoothstep(.02,.0,abs(fract(b.y*.9+h*3.)-.5)-.48)*.8);
    vec3 bare=mix(vec3(.5,.45,.4),vec3(.62,.56,.5),h)*(.85+.2*vn(b*vec2(9.,40.)));
    bare=mix(bare,vec3(.2,.16,.13),smoothstep(.05,.0,abs(fract(board)-.5)-.44)); // gaps between loose boards
    float dust=smoothstep(.82,.9,vn(b*28.))*smoothstep(.75,.2,r);
    bare=mix(bare,vec3(.9,.78,.55),dust*.8);
    c=mix(bare,wood,uBuilt);
    // the rug: an oval with a border and the room's pattern, a little fuzzy at its edge
    float rr=length(b), edge=.62+.02*vn(vec2(atan(b.y,b.x)*30.,0.));
    float rug=(1.-smoothstep(edge-.02,edge,rr))*uBuilt;
    vec3 rc=uRug*(.85+.2*vn(b*60.));
    rc=mix(rc,mix(uRug,vec3(1.,.95,.85),.55),smoothstep(.04,.0,abs(rr-edge+.1)-.02)); // the border
    rc=mix(rc,uRug*.6,patternOf(uPattern,b*1.3)*.45*(1.-smoothstep(edge-.16,edge-.13,rr)));
    c=mix(c,rc,rug);
    c=mix(c,vec3(.12,.06,.03),ink(rr-edge,1.4)*uBuilt*.7);
    // its own rim, inked
    c=mix(c,vec3(.12,.07,.04),ink(r-.985,1.8));
    c=mix(c,mix(c,vec3(1.,.8,.3),.6),uGold*smoothstep(.95,.985,r)*(1.-smoothstep(.985,1.,r)));
  }
  vec3 lit=litBy(n,at,.35);
  lit*=mix(.55,1.,uLit);
  gl_FragColor=vec4(misty(lin(c)*lit,far)*uFade,1.);
}`, { ...paint, uMiddle: { value: new THREE.Vector2() }, uSize: { value: 1 }, uTurn: { value: 0 }, uTop: { value: 0.05 } });
}

/**
 * A room's wall, a ring of wood that stands round its floor, as high as each point needs (geometry made in inside.ts):
 * `uv.x` is the distance round, `uv.y` the height in room radii, and `aTop` (in the colour attribute) how high that point
 * of the wall is. Painted inside in the room's colour with its pattern over wood panelling; the round window shows the sky
 * of the hour. Outside, towards the trunk, it is plain rough wood. Being built, it is only a frame of posts.
 */
export function roomWall(paint: RoomPaint): THREE.ShaderMaterial {
  return material(/* glsl */ `
uniform vec3 uWall, uRoomLamp, uWinSky; uniform float uLit, uBuilt, uGold, uSeed, uFade, uPattern, uWas, uMix, uWindow, uWindowHigh;
varying float top;
${PATTERN_CODE}
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  float u=vUv.x, v=vUv.y, h=top;
  if(h<.04) discard;
  float windowIn=0.; vec3 glass=vec3(0.);
  vec3 c;
  bool inner=gl_FrontFacing;
  // the frame of posts while it is built: everything between the posts is away
  float post=smoothstep(.05,.0,abs(fract(u*2.2)-.5)-.42);
  float rail=smoothstep(.03,.0,abs(v-h*.55)-.03);
  if(uBuilt<.5 && post<.5 && rail<.5 && v<h-.09) discard;
  if(inner && uBuilt>.5){
    vec2 p=vec2(u,v);
    float pat=mix(patternOf(uWas,p),patternOf(uPattern,p),uMix);
    vec3 paintC=mix(vec3(dot(uWall,vec3(.3,.55,.15))),uWall,1.3); // a little stronger than the paint chip: the fire's light makes all paint warm
    c=paintC*(.92+.12*vn(p*vec2(7.,9.)));
    c=mix(c,uWall*mix(vec3(.62),vec3(1.15,1.1,1.05),step(.5,fract(uSeed*.37))),pat*.55);
    // panels of wood below, with a rail on top of them
    float wains=1.-smoothstep(.31,.33,v);
    vec3 panel=mix(vec3(.47,.29,.16),vec3(.60,.39,.22),vn(vec2(u*3.,v*30.)))*(1.-.35*smoothstep(.04,.0,abs(fract(u*2.)-.5)-.45));
    c=mix(c,panel,wains);
    c=mix(c,vec3(.16,.09,.05),ink(v-.33,1.4));
    // the round window, where the wall is high enough. Its edges are smoothed over about a pixel (fwidth), so that the
    // circle and its bars do not step; the glass shines by itself and is laid over the lit wall at the end.
    float wr=.27, wv=uWindowHigh;
    vec2 w=vec2((u-uWindow), v-wv);
    float dw=length(w), aa=max(fwidth(dw),1e-4);
    windowIn=step(wv+wr+.12,h)*(1.-smoothstep(wr-aa,wr+aa,dw));
    float framed=step(wv+wr+.12,h)*(1.-smoothstep(wr+.06-aa,wr+.06+aa,dw));
    vec3 woodFrame=mix(vec3(.55,.35,.19),vec3(.70,.48,.27),vn(vec2(atan(w.y,w.x)*8.,dw*40.)));
    woodFrame=mix(woodFrame,vec3(.12,.06,.03),ink(dw-wr-.06,1.6));
    c=mix(c,woodFrame,framed);
    vec3 sky=uWinSky*(1.+.25*(w.y/wr));
    float bw=.012, bars=max(1.-smoothstep(bw-fwidth(w.x),bw+fwidth(w.x),abs(w.x)),1.-smoothstep(bw-fwidth(w.y),bw+fwidth(w.y),abs(w.y)));
    glass=mix(sky*2.,vec3(.25,.15,.08),bars);
    glass=mix(glass,vec3(.10,.06,.03),ink(dw-wr,1.6));
  } else {
    // rough wood, outside, and the bare frame
    c=mix(vec3(.36,.22,.12),vec3(.52,.34,.19),vn(vec2(u*4.,v*20.)))*(.85+.2*vn(vec2(u*30.,v*3.)));
    if(uBuilt<.5) c=mix(vec3(.62,.55,.45),vec3(.78,.7,.56),vn(vec2(u*9.,v*2.)));
  }
  // the cap along its top, of darker wood (or gold), inked
  float cap=smoothstep(h-.075,h-.06,v);
  vec3 capC=mix(vec3(.33,.19,.10),vec3(.95,.72,.30),uGold);
  c=mix(c,capC,cap);
  c=mix(c,vec3(.10,.05,.03),ink(v-h+.003,2.2)+ink(v-h+.07,1.3)*.8);
  vec3 lit=litBy(n,at,.4);
  lit*=mix(.5,1.,uLit);
  vec3 col=lin(c)*lit + uGold*cap*vec3(.35,.22,.05);
  col=mix(col,lin(glass),windowIn*(1.-cap)); // the window shines by itself
  gl_FragColor=vec4(misty(col,far)*uFade,1.);
}`, { ...paint, uWindow: { value: 0 }, uWindowHigh: { value: 1.08 } }, { side: THREE.DoubleSide });
}

/** The top of a room's wall, seen from above: the wall has a thickness of wood (or gold), inked at both edges. `uv.y` is 0 inside, 1 outside. */
export function roomCap(paint: RoomPaint): THREE.ShaderMaterial {
  return material(/* glsl */ `
uniform float uGold, uFade, uLit; varying float top;
void main(){
  if(top<.04) discard;
  vec3 c=mix(mix(vec3(.42,.25,.13),vec3(.55,.35,.19),vn(vec2(vUv.x*6.,vUv.y*3.))),vec3(1.,.78,.36),uGold);
  c=mix(c,vec3(.10,.05,.03),ink(vUv.y-.02,2.)+ink(vUv.y-.98,2.));
  vec3 col=lin(c)*litBy(vec3(0.,1.,0.),at,.4)*mix(.5,1.,uLit)+uGold*vec3(.3,.2,.05);
  gl_FragColor=vec4(misty(col,far)*uFade,1.);
}`, paint, { side: THREE.DoubleSide });
}

/** The vertex shader of a wall passes on how high its own point of the wall is (`aTop`). */
export function withTop(m: THREE.ShaderMaterial): THREE.ShaderMaterial {
  m.vertexShader = m.vertexShader.replace('varying vec3 vN;', 'varying vec3 vN; attribute float aTop; varying float top;').replace('vUv=uv;', 'vUv=uv; top=aTop;');
  return m;
}

/**
 * Flames: soft tongues worked out from noise, brighter in the middle, on a card that turns to the camera. Very bright, so
 * that the lens makes them glow. `uKind` lets the glowing knot burn low and blue at its foot.
 */
/**
 * A flame as a cartoon draws it (round 4, after a picture the owner chose): a round foot and five tongues above it, inked
 * with a dark outline; red at its edge through orange to a yellow heart, which has an outline of its own. Each tongue keeps
 * its place and grows and shrinks a lot, in its own time, as real flames do; their tips lean a little.
 *
 * The shape is a distance worked out for each point (negative inside): the foot is a circle, each tongue a band that narrows
 * to its tip, and they melt into each other (`smin`). The layers are the same shape made smaller towards the foot, with
 * tongues of their own timing. The outline's width is measured on the screen (`fwidth`), so it stays an ink line however
 * near the view is. `uAspect` is the plane's width over its height; `uSpeed` and `uVary` come from the chosen style.
 */
export function flames(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `precision highp float; varying vec2 vUv; ${NOISE}
uniform float uTime, uLevel, uSeed, uSpeed, uVary, uAspect, uInk;
float smin(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
// one tongue: from its foot (x, .28) up to its tip, narrowing; above the tip, the distance to the tip
float tongue(vec2 p, float x, float tipX, float tipY, float w){
  float s=clamp((p.y-.28)/max(.05,tipY-.28),0.,1.);
  float cx=mix(x,tipX,s*s), hw=w*pow(1.-s,.7)*(1.+.25*sin(s*3.14)); // broad, then quickly to a point
  float d=max(abs(p.x-cx)-hw, .28-p.y-.2);
  return p.y>tipY ? length(p-vec2(tipX,tipY)) : d;
}
// how tall each tongue is just now: much taller and shorter in turn, each in its own time (0.55 to 1.15 of its own height)
float height(float i, float layer){
  float t=uTime*uSpeed*(.8+.17*i)+uSeed*13.+layer*5.3+i*2.1;
  return 1.-uVary*.5+uVary*(vn(vec2(t,i*7.+layer))*.75+vn(vec2(t*2.3,i*3.+layer))*.35);
}
// the whole flame at one size: the foot, and five tongues (the middle one tallest, the outer ones low, leaning outwards)
float shape(vec2 p, float layer){
  float d=length(p-vec2(0.,.27))-.27;
  for(int k=0;k<5;k++){
    float i=float(k), side=i/2.-1.;                       // -1 to 1, left to right
    float x=side*.17+(i==2.?-.02:0.), tall=(.98-.36*abs(side)-.08*float(k==3))*height(i,layer);
    float lean=side*.1+(i==2.?-.04:.03)*sin(uSeed+i);
    d=smin(d, tongue(p, x, x+lean, tall, .15-.03*abs(side)), .08);
  }
  return d;
}
void main(){
  vec2 p=vec2((vUv.x-.5)*uAspect, vUv.y)*1.2;             // room above 1 for a tongue at its tallest
  float px=fwidth(p.y);                                   // one pixel, in the flame's own units
  // the outer flame, the orange one inside it, and the yellow heart: the same shape made smaller towards the foot
  float outer=shape(p,0.);
  vec2 q=vec2(p.x/.74,(p.y-.02)/.74); float mid=shape(q,1.)*.74;
  vec2 r=vec2(p.x/.48,(p.y-.03)/.48); float heart=shape(r,2.)*.48;
  float ink=uInk*px;                                      // the outline: a few pixels wide
  if(outer>px) discard;
  vec3 red=vec3(.72,.08,.02), orange=vec3(.95,.3,.03), light=vec3(1.,.5,.07), yellow=vec3(1.,.78,.16), pale=vec3(1.,.92,.5);
  vec3 c=mix(red,orange,smoothstep(.0,.12,-outer)+.25*smoothstep(.1,-.2,p.x)); // lighter on the left, as lit from there      // red at the edge, orange further in
  c=mix(c,light,smoothstep(px,-px,mid));                  // the middle layer
  c=mix(c,mix(yellow,pale,smoothstep(.0,.12,-heart)),smoothstep(px,-px,heart)); // the heart, paler at its middle
  float line=max(smoothstep(-ink-px,-ink,outer), (1.-smoothstep(ink*.55,ink*.55+px,abs(heart)))*.9);
  c=mix(c,vec3(.24,.05,.02),line);                        // the ink: a dark red brown, as in the picture
  float a=1.-smoothstep(-px,px,outer);
  gl_FragColor=vec4(c*uLevel, a);
}`,
    uniforms: { uTime: LIGHT.uTime, uLevel: { value: 1 }, uSeed: { value: 0 }, uSpeed: { value: 1 }, uVary: { value: 0.6 }, uAspect: { value: 1 }, uInk: { value: 3 } },
    transparent: true, depthWrite: false, blending: THREE.NormalBlending,
  });
}

/** A soft round glow that adds light, for embers, the light over a lamp and the shaft from the knothole. */
export function glow(colour: THREE.Color, shape: 'round' | 'beam' = 'round'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `precision highp float; varying vec2 vUv; ${NOISE} uniform vec3 uColour; uniform float uStrength, uTime;
void main(){
  vec2 p=vUv*2.-1.;
  ${shape === 'round'
    ? 'float a=pow(max(0.,1.-length(p)),2.);'
    : 'float a=(1.-smoothstep(.0,1.,abs(p.x)/(.35+.65*(1.-vUv.y))))*smoothstep(0.,.25,vUv.y)*smoothstep(1.,.6,vUv.y)*(.75+.25*vn(vec2(p.x*3.+uTime*.05,vUv.y*2.)));'}
  gl_FragColor=vec4(uColour*a*uStrength, 1.);
}`,
    uniforms: { uColour: { value: colour }, uStrength: { value: 1 }, uTime: LIGHT.uTime },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

/** Sparks that rise from the fire and go out: points that move on the graphics card, never on the processor. */
export function sparks(count: number): THREE.Points {
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) seeds[i] = Math.random();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const m = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `uniform float uTime, uLevel, uPixels; varying float vLife;
void main(){
  float life=fract(uTime*(.25+.2*position.x)+position.y);
  vec3 p=vec3((position.x-.5)*.5+sin(life*6.+position.z*20.)*.18*life, life*(2.2+position.z*1.4)*uLevel, (position.z-.5)*.4);
  vLife=life;
  vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m;
  gl_PointSize=uPixels*(1.-life)*(.6+position.z)/max(1.,-m.z)*8.;
}`,
    fragmentShader: /* glsl */ `precision highp float; varying float vLife;
void main(){ vec2 d=gl_PointCoord-.5; float a=smoothstep(.5,.1,length(d))*(1.-vLife)*smoothstep(0.,.08,vLife);
  gl_FragColor=vec4(vec3(1.,.55,.2)*4.*a,1.); }`,
    uniforms: { uTime: LIGHT.uTime, uLevel: { value: 1 }, uPixels: { value: 3 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(g, m);
  points.frustumCulled = false;
  return points;
}
