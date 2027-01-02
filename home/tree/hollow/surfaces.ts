// The large surfaces of the inside of the tree, worked out on the graphics card: the wood of the trunk's own wall, the floor
// with the tree's growth rings, the cut edge of the trunk, a room's floor with its rug, and a room's wall with its paint,
// pattern and round window. They are lit by the same light as the creatures and the game's scenery (draw/ink/light.ts): the
// fire and the lamps reach them through `lampLight`, so a room's lamp colours its own wall.
//
// Small things (lanterns, beds, shelves, stones, the hammer and saw) are drawings in the game's own ink (pieces.ts).
import * as THREE from 'three';
import { LIGHT, LIGHT_CODE, NOISE } from '../../../draw/ink/index.ts';

/**
 * Where the tree stands in the world and how much larger it is drawn there: x, z, scale. On the look page nothing (0, 0,
 * 1); in the game the tree is far off to the right and larger (inside.ts). The patterns are drawn in the tree's own measure
 * (`loc`), the light comes from where things really are (`at`).
 */
export const TREE_AT = { value: new THREE.Vector4(0, 0, 1, 0) };
const VERTEX = /* glsl */ `
uniform vec4 uTreeAt;
varying vec3 at; varying vec3 loc; varying float far; varying vec2 vUv; varying vec3 vN;
void main(){
  vec4 w=modelMatrix*vec4(position,1.); at=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vUv=uv;
  loc=vec3((w.x-uTreeAt.x)/uTreeAt.z, w.y/uTreeAt.z, (w.z-uTreeAt.y)/uTreeAt.z);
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
const HEAD = `precision highp float; varying vec3 at; varying vec3 loc; varying float far; varying vec2 vUv; varying vec3 vN; ${LIGHT_CODE} ${NOISE} ${LIT}`;

/**
 * How much of the hollow is seen round a room that is looked at close: 1 all of it, 0 nothing (it has gone black). One
 * number shared by the trunk, the floor and the cut edge.
 */
export const FADE = { value: 1 };

const material = (fragment: string, uniforms: Record<string, THREE.IUniform> = {}, more: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: `${HEAD}\n${fragment}`, uniforms: { ...LIGHT, uTreeAt: TREE_AT, ...uniforms }, extensions: { derivatives: true } as never, ...more });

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

/** How much is seen of the old wood around the hollow (`woodAround`), 0 to 1. */
export const AROUND = { value: 0 };
/**
 * The tree goes on around its hollow: old wood in the dark, on a flat wall behind it. It is seen only while a panel lies beside the
 * picture or a room is opened at the side of the ring, for then one may look past the hollow's edge (home/beside.ts), which otherwise ended in black. `half` is the hollow's own
 * half width: near it the wood is lightest, as if a little of the fire came through.
 */
export function woodAround(half: number): THREE.ShaderMaterial {
  return material(/* glsl */ `
uniform float uFade, uAround, uHalf;
void main(){
  vec2 p=loc.xy;
  float grain=fbm(p*vec2(3.4,.3)+vec2(0.,fbm(p*vec2(.9,.2))*2.)), fibre=vn(p*vec2(17.,.9));
  vec3 c=mix(vec3(.30,.17,.09),vec3(.56,.35,.19),smoothstep(.25,.75,grain))*(.8+.32*fibre);
  float crack=smoothstep(.04,.0,abs(fract(p.x*.6+fbm(p*vec2(.6,.1))*1.6)-.5))*smoothstep(.4,.7,vn(p*vec2(.8,.12)+3.));
  c=mix(c,vec3(.05,.025,.015),crack*.8);
  float away=max(0.,abs(p.x)-uHalf)/uHalf, light=.115*exp(-away*.75)*mix(1.,.45,smoothstep(1.5,7.,p.y))*mix(1.,.5,smoothstep(0.,-5.,p.y));
  light*=.45+.55*smoothstep(0.,.16,away); // a soft dark corner where the hollow begins
  gl_FragColor=vec4(lin(c)*vec3(1.,.82,.66)*light*uFade*uAround,1.);
}`, { uFade: FADE, uAround: AROUND, uHalf: { value: half } });
}
/**
 * The floor of the hollow: the inside of the tree, cut across, so it shows its growth rings round the middle, with a few
 * cracks running out from it, and soot round the fire. `uEdge` is the radius of the trunk's inside.
 */
export function ringFloor(edge: number): THREE.ShaderMaterial {
  return material(/* glsl */ `
uniform float uEdge, uFade, uZ;
void main(){
  vec2 p=loc.xz-vec2(0.,uZ); // from the middle of the trunk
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
  vec2 q=loc.xz-vec2(0.,uZ);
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
    vec2 p=vec2(atan(q.y,q.x)*uOut, loc.y);
    float ridge=fbm(p*vec2(7.,.9));
    c=mix(vec3(.16,.09,.05),vec3(.34,.21,.12),smoothstep(.3,.7,ridge));
    c*=.25+.85*smoothstep(-.7,0.,loc.y); // it goes down into the dark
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
  /**
   * How far its colours have spread from its cushion, in room radii: beyond that it is bare wood, without a rug (the opening
   * of a room, raising.ts). Far more than any room is large: all of it painted, as a room is every other day.
   */
  uBloom: { value: number }; uFloor: { value: number };
  /** How far the frame of a room that is being built is opened, 0 to 1: its rough boards draw in to slender posts, for new boards to be nailed on. */
  uOpen: { value: number };
};
/** All of a room in its colours. */
export const PAINTED = 99;
export const roomPaint = (seed: number): RoomPaint => ({
  uWall: { value: new THREE.Color() }, uRoomLamp: { value: new THREE.Color() }, uRug: { value: new THREE.Color() },
  uPattern: { value: 0 }, uWas: { value: 0 }, uMix: { value: 1 }, uLit: { value: 1 }, uBuilt: { value: 1 }, uGold: { value: 0 },
  uWinSky: { value: new THREE.Color() }, uSeed: { value: seed }, uFade: { value: 1 }, uBloom: { value: PAINTED }, uFloor: { value: PAINTED }, uOpen: { value: 0 },
});

/**
 * The edge of the colours as they spread over bare wood: `bloomed` is 1 where they have come, 0 where not yet; `brim` is the
 * light that runs along the edge.
 */
/** `of`: the uniform that says how far: the floor has its own, so that a colour that is only tried is seen on the wall alone. */
const bloomCode = (of: 'uBloom' | 'uFloor') => /* glsl */ `
uniform float ${of};
float bloomed(float far, vec2 p){ if(${of}>50.) return 1.; return 1.-smoothstep(${of}-.05,${of},far+.16*fbm(p*3.)); }
float brim(float far, vec2 p){ if(${of}>50.) return 0.; float e=far+.16*fbm(p*3.)-${of}; return smoothstep(-.22,-.02,e)*(1.-smoothstep(-.02,.03,e)); }
`;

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
${PATTERN_CODE}${bloomCode('uFloor')}
void main(){
  vec3 n=normalize(vN);
  vec2 d=(loc.xz-uMiddle)/uSize; float r=length(d);
  vec2 b=mat2(cos(uTurn),-sin(uTurn),sin(uTurn),cos(uTurn))*d; // the boards run towards the fire
  vec3 c; float shine=0.;
  if(n.y<.5){ // the edge of the floor, a dark band
    c=vec3(.28,.16,.09)*(.8+.3*vn(loc.xz*30.));
    c=mix(c,vec3(.10,.05,.03),ink(loc.y-uTop,1.8));
  } else {
    float board=b.x*5.5, row=floor(board);
    float h=h21(vec2(row,uSeed));
    vec3 wood=mix(vec3(.62,.42,.24),vec3(.78,.56,.33),h)*(.88+.2*vn(vec2(b.y*1.5+h*9.,board)*vec2(1.,9.)));
    wood=mix(wood,vec3(.25,.14,.07),smoothstep(.06,.0,abs(fract(board)-.5)-.44));
    // a seam across each board, at a different place
    wood=mix(wood,vec3(.3,.17,.09),smoothstep(.02,.0,abs(fract(b.y*.9+h*3.)-.5)-.48)*.8);
    vec3 fresh=mix(vec3(.84,.64,.42),vec3(.96,.77,.54),h)*(.88+.18*vn(vec2(b.y*1.5+h*9.,board)*vec2(1.,9.)));
    fresh=mix(fresh,vec3(.36,.21,.11),smoothstep(.0,.03,abs(fract(board)-.5)-.45)*.8);
    wood=mix(fresh,wood,bloomed(r*.9,b)); // new boards are pale, until the room has its colours
    vec3 bare=mix(vec3(.5,.45,.4),vec3(.62,.56,.5),h)*(.85+.2*vn(b*vec2(9.,40.)));
    bare=mix(bare,vec3(.2,.16,.13),smoothstep(.05,.0,abs(fract(board)-.5)-.44)); // gaps between loose boards
    float dust=smoothstep(.82,.9,vn(b*28.))*smoothstep(.75,.2,r);
    bare=mix(bare,vec3(.9,.78,.55),dust*.8);
    c=mix(bare,wood,uBuilt);
    // the rug: an oval with a border and the room's pattern, a little fuzzy at its edge
    float rr=length(b), edge=.62+.02*vn(vec2(atan(b.y,b.x)*30.,0.));
    float rug=(1.-smoothstep(edge-.02,edge,rr))*uBuilt*bloomed(rr,b);
    shine=brim(rr,b)*uBuilt;
    vec3 rc=uRug*(.85+.2*vn(b*60.));
    rc=mix(rc,mix(uRug,vec3(1.,.95,.85),.55),smoothstep(.04,.0,abs(rr-edge+.1)-.02)); // the border
    rc=mix(rc,uRug*.6,patternOf(uPattern,b*1.3)*.45*(1.-smoothstep(edge-.16,edge-.13,rr)));
    c=mix(c,rc,rug);
    c=mix(c,vec3(.12,.06,.03),ink(rr-edge,1.4)*uBuilt*.7*bloomed(rr,b));
    // its own rim, inked
    c=mix(c,vec3(.12,.07,.04),ink(r-.985,1.8));
    c=mix(c,mix(c,vec3(1.,.8,.3),.6),uGold*smoothstep(.95,.985,r)*(1.-smoothstep(.985,1.,r)));
  }
  vec3 lit=litBy(n,at,.35);
  lit*=mix(.55,1.,uLit);
  gl_FragColor=vec4(misty(lin(c)*lit+shine*vec3(1.1,.62,.2),far)*uFade,1.);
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
uniform vec3 uWall, uRoomLamp, uWinSky; uniform float uLit, uBuilt, uGold, uSeed, uFade, uPattern, uWas, uMix, uWindow, uWindowHigh, uOpen;
varying float top;
${PATTERN_CODE}${bloomCode('uBloom')}
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  float u=vUv.x, v=vUv.y, h=top;
  if(h<.04) discard;
  float windowIn=0.; vec3 glass=vec3(0.);
  vec3 c; float shine=0.;
  bool inner=gl_FrontFacing;
  // the frame of posts while it is built: everything between the posts is away
  float post=smoothstep(.05,.0,abs(fract(u*2.2)-.5)-mix(.42,.035,uOpen));
  float rail=smoothstep(.03,.0,abs(v-h*.55)-.03);
  if(uBuilt<.5 && post<.5 && rail<.5 && v<h-.09) discard;
  if(inner && uBuilt>.5){
    vec2 p=vec2(u,v);
    float pat=mix(patternOf(uWas,p),patternOf(uPattern,p),uMix);
    vec3 paintC=mix(vec3(dot(uWall,vec3(.3,.55,.15))),uWall,1.3); // a little stronger than the paint chip: the fire's light makes all paint warm
    c=paintC*(.92+.12*vn(p*vec2(7.,9.)));
    c=mix(c,uWall*mix(vec3(.62),vec3(1.15,1.1,1.05),step(.5,fract(uSeed*.37))),pat*.55);
    // bare wood until its colours have come up the wall: upright boards, pale and new
    float plank=u*4.05, tone=h21(vec2(floor(plank),uSeed+3.));
    vec3 bare=mix(vec3(.96,.76,.52),vec3(1.06,.89,.65),tone)*(.86+.2*vn(vec2(u*34.,v*3.+tone*9.)));
    bare=mix(bare,vec3(.34,.2,.1),smoothstep(.0,.03,abs(fract(plank)-.5)-.455)*.8);
    c=mix(bare,c,bloomed(1.+v*.8,p)); shine=brim(1.+v*.8,p);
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
  col+=shine*(1.-cap)*vec3(1.1,.62,.2);
  col=mix(col,lin(glass),windowIn*(1.-cap)); // the window shines by itself
  gl_FragColor=vec4(misty(col,far)*uFade,1.);
}`, { ...paint, uWindow: { value: 0 }, uWindowHigh: { value: 1.08 } }, { side: THREE.DoubleSide });
}

/**
 * One board of a wall that is being built: raw wood, each of its own tone (`uTone`), inked round its edge, with the heads of its
 * nails (`uNails` 0 to 2). `uSeam`: light from inside the room, that shows along its edges;
 * `uWork`: a little warm light to work by, so that the building is seen at night too. `uv` is the board's face.
 */
export function rawBoard(tone: number): THREE.ShaderMaterial {
  return material(/* glsl */ `
uniform float uTone, uSeam, uFade, uNails, uWork; uniform vec2 uSize;
void main(){
  vec2 p=vUv*uSize; // in room radii
  vec3 n=normalize(vN);
  float grain=fbm(vec2(p.x*22.+uTone*31.,p.y*2.2+uTone*17.));
  vec3 c=mix(vec3(.66,.47,.28),vec3(.90,.71,.47),smoothstep(.2,.8,grain*.7+uTone*.45));
  vec2 k=(p-uSize*vec2(.35+.3*uTone,.3+.4*fract(uTone*7.)))*vec2(1.,.55); // a knot
  c=mix(c,vec3(.42,.26,.14),(1.-smoothstep(.012,.03,length(k)))*.8);
  c=mix(c,c*.72,smoothstep(.012,.0,abs(length(k)-.045)-.003)*.6);
  vec2 e=min(p,uSize-p); float edge=min(e.x,e.y);
  c=mix(c,vec3(.17,.09,.05),1.-smoothstep(.008,.02,edge));
  for(int i=0;i<2;i++){ if(float(i)+.5>uNails) break; float d=length(p-vec2(uSize.x*(i==0?.5:.38),uSize.y*(i==0?.52:.44))); c=mix(c,vec3(.24,.22,.24),1.-smoothstep(.014,.02,d)); }
  vec3 col=lin(c)*(litBy(n,at,.45)*.95+uWork*vec3(.34,.25,.15));
  col+=uSeam*(vec3(1.5,.8,.26)*(1.-smoothstep(.0,.05,e.x))+vec3(.3,.15,.05));
  gl_FragColor=vec4(misty(col,far)*uFade,1.);
}`, { uTone: { value: tone }, uSeam: { value: 0 }, uFade: { value: 1 }, uNails: { value: 0 }, uWork: { value: 0 }, uSize: { value: new THREE.Vector2(0.25, 1) } });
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
/** The kinds of flame to choose from (round 5): each is a set of numbers for the shader below. */
export type FlameLook = {
  tongues: number; // how many, side by side
  span: number; // how far apart the outer ones stand, in heights
  width: number; // how broad a tongue is at its foot
  drop: number; // how much lower the outer tongues are than the middle one
  curl: number; // how far the tips lean outwards
  lick: number; // how strongly licks run up the edges
  mid: number; // the size of the orange flame inside, against the whole (0: none)
  heart: number; // the size of the yellow heart
  heartInk: number; // how strong the heart's outline is (0: none)
  foot: number; // the round foot's radius
  speed: number; // how fast it all moves
  vary: number; // how much each tongue's height changes
};
export const FLAMES = {
  picture: { tongues: 5, span: 0.22, width: 0.14, drop: 0.44, curl: 0.21, lick: 0.025, mid: 0.64, heart: 0.42, heartInk: 0.45, foot: 0.37, speed: 0.7, vary: 0.5 },
  round: { tongues: 3, span: 0.14, width: 0.21, drop: 0.28, curl: 0.05, lick: 0.015, mid: 0.62, heart: 0.38, heartInk: 0, foot: 0.4, speed: 0.5, vary: 0.35 },
  tall: { tongues: 7, span: 0.21, width: 0.1, drop: 0.45, curl: 0.14, lick: 0.035, mid: 0.66, heart: 0.38, heartInk: 0.3, foot: 0.26, speed: 1.2, vary: 0.7 },
  licking: { tongues: 5, span: 0.16, width: 0.14, drop: 0.3, curl: 0.16, lick: 0.07, mid: 0.6, heart: 0.38, heartInk: 0.35, foot: 0.28, speed: 0.9, vary: 0.5 },
} satisfies Record<string, FlameLook>;

/**
 * A flame as a cartoon draws it (rounds 4 and 5, after a picture the owner chose): a round foot and tongues above it, inked
 * with a dark outline; red at its edge through orange to a yellow heart. Each tongue keeps its place and grows and shrinks
 * in its own time, and licks run up its edges (a sideways bend that travels upwards and grows towards the tip), so that the
 * edge moves like flame and not like a wave on a line.
 *
 * The shape is a distance worked out for each point (negative inside): the foot is a circle, each tongue a band that narrows
 * to its tip, and they melt into each other (`smin`). The layers inside are the same kind of shape, smaller, with fewer and
 * broader tongues of their own timing. The outline's width is measured on the screen (`fwidth`), so it stays an ink line
 * however near the view is. `uAspect` is the plane's width over its height; the rest come from a FlameLook.
 */
export function flames(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `precision highp float; varying vec2 vUv; ${NOISE}
uniform float uTime, uLevel, uSeed, uSpeed, uVary, uAspect, uInk;
uniform float uTongues, uSpan, uWidth, uDrop, uCurl, uLick, uMid, uHeart, uHeartInk, uFoot;
float smin(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
// one tongue: from the foot's middle up to its tip, narrowing; above the tip, the distance to the tip
float tongue(vec2 p, float x, float tipX, float tipY, float w){
  float base=uFoot, s=clamp((p.y-base)/max(.05,tipY-base),0.,1.);
  float cx=mix(x,tipX,s*s), hw=w*pow(1.-s,.7)*(1.+.25*sin(s*3.14));
  float d=max(abs(p.x-cx)-hw, base-p.y); // no lower than the foot's middle: below it the foot alone, round (round 5)
  return p.y>tipY ? length(p-vec2(tipX,tipY)) : d;
}
// how tall a tongue is just now: taller and shorter in turn, each in its own time
float height(float i, float layer){
  float t=uTime*uSpeed*(.8+.17*i)+uSeed*13.+layer*5.3+i*2.1;
  return 1.-uVary*.5+uVary*(vn(vec2(t,i*7.+layer))*.75+vn(vec2(t*2.3,i*3.+layer))*.35);
}
// the flame at one size: the foot, and n tongues (the middle tallest, the outer lower and leaning out)
float shape(vec2 p, float layer, float n, float wide){
  float t=uTime*uSpeed;
  // licks: a bend that runs upwards, more towards the top; each layer in its own time
  p.x+=sin(p.y*8.-t*5.-layer*1.7+uSeed)*uLick*smoothstep(uFoot*.6,1.,p.y)+sin(p.y*13.-t*7.3+layer)*uLick*.4*smoothstep(uFoot,1.,p.y);
  float d=length(p-vec2(0.,uFoot))-uFoot;
  for(int k=0;k<7;k++){
    float i=float(k); if(i>=n) break;
    float side=n<1.5?0.:i/(n-1.)*2.-1.;                   // -1 to 1, left to right
    float x=side*uSpan*wide, tall=(.98-uDrop*side*side)*height(i,layer);
    float lean=side*uCurl+.03*sin(uSeed*3.+i);
    d=smin(d, tongue(p, x, x+lean, tall, uWidth*(1.-.2*abs(side))*(n<4.?1.:1.)), .08);
  }
  return d;
}
void main(){
  vec2 p=vec2((vUv.x-.5)*uAspect, vUv.y)*1.2;             // room above 1 for a tongue at its tallest
  float px=fwidth(p.y);                                   // one pixel, in the flame's own units
  float outer=shape(p,0.,uTongues,1.);
  if(outer>px) discard;
  // the layers inside: fewer, broader tongues, standing on the foot
  float inner=max(3.,uTongues-2.);
  vec2 q=vec2(p.x/uMid,(p.y-.01)/uMid); float mid=uMid>0.?shape(q,1.,inner,.8)*uMid:1.;
  vec2 r=vec2(p.x/uHeart,(p.y-.02)/uHeart); float heart=shape(r,2.,3.,.6)*uHeart;
  float ink=uInk*px;                                      // the outline: a few pixels wide
  vec3 red=vec3(.72,.08,.02), orange=vec3(.95,.3,.03), light=vec3(1.,.5,.07), yellow=vec3(1.,.78,.16), pale=vec3(1.,.92,.5);
  vec3 c=mix(red,orange,smoothstep(.01,.18,-outer)+.2*smoothstep(.1,-.2,p.x)); // lighter on the left, as lit from there
  c=mix(c,light,smoothstep(px,-px,mid));                  // the orange flame inside
  c=mix(c,mix(yellow,pale,smoothstep(.0,.1,-heart)),smoothstep(px,-px,heart)); // the heart, paler at its middle
  // the heart's outline: thinner and warmer than the outer ink, a deep orange red, not brown
  c=mix(c,vec3(.7,.16,.03),(1.-smoothstep(ink*.35,ink*.35+px,abs(heart)))*uHeartInk);
  c=mix(c,vec3(.24,.05,.02),smoothstep(-ink-px,-ink,outer)); // the outer ink: a dark red brown, as in the picture
  float a=1.-smoothstep(-px,px,outer);
  gl_FragColor=vec4(c*uLevel, a);
}`,
    uniforms: {
      uTreeAt: TREE_AT,
      uTime: LIGHT.uTime, uLevel: { value: 1 }, uSeed: { value: 0 }, uSpeed: { value: 1 }, uVary: { value: 0.6 }, uAspect: { value: 1 }, uInk: { value: 3 },
      uTongues: { value: 5 }, uSpan: { value: 0.17 }, uWidth: { value: 0.15 }, uDrop: { value: 0.36 }, uCurl: { value: 0.1 }, uLick: { value: 0.03 }, uMid: { value: 0.64 }, uHeart: { value: 0.4 }, uHeartInk: { value: 0.45 }, uFoot: { value: 0.3 },
    },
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

/**
 * Small lights that are moved by the page, as many as `most`: each a soft dot with a bright middle (raising.ts). `put` says
 * where one is, how large (in the tree's units) and how bright; what was not put this time is dark.
 */
export class Lights {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  #at: Float32Array;
  #look: Float32Array;
  #used = 0;
  constructor(most: number) {
    this.#at = new Float32Array(most * 3);
    this.#look = new Float32Array(most * 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.#at, 3));
    g.setAttribute('aLook', new THREE.BufferAttribute(this.#look, 2));
    const m = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `attribute vec2 aLook; uniform float uTall; varying float vBright;
void main(){ vBright=aLook.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=aLook.y>0.?max(2.,aLook.x*uTall*projectionMatrix[1][1]/max(.1,-m.z)):0.; }`,
      fragmentShader: /* glsl */ `precision highp float; varying float vBright;
void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float halo=pow(1.-r,2.4), core=1.-smoothstep(.1,.24,r);
  gl_FragColor=vec4((vec3(1.,.58,.2)*halo*1.1+vec3(1.,.9,.62)*core*1.7)*vBright,1.); }`,
      uniforms: { uTall: { value: 400 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }
  /** `tall`: half the picture's height in pixels, times how much larger the tree is drawn. */
  begin(tall: number): void {
    this.#used = 0;
    this.#look.fill(0);
    this.points.material.uniforms.uTall.value = tall;
  }
  put(x: number, y: number, z: number, size: number, bright: number): void {
    if (bright <= 0.01 || this.#used * 2 >= this.#look.length) return;
    this.#at.set([x, y, z], this.#used * 3);
    this.#look.set([size, bright], this.#used * 2);
    this.#used++;
  }
  end(): void {
    for (const name of ['position', 'aLook']) this.points.geometry.attributes[name].needsUpdate = true;
  }
  dispose(): void {
    this.points.removeFromParent();
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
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
