// The one "ink and wash" shader that draws everything: creatures, items, plants and lanterns.
//  - shapes are lit through their blown-up surface, in two soft tones and a bright rim, like a painted cartoon
//  - skins and patterns are painted in resting coordinates, so they stretch with the body
//  - creatures get patterns, a light in the chest and a face on top (CREATURE)
import { DoubleSide, ShaderMaterial, Vector3, Vector4 } from 'three';
import type { IUniform } from 'three';
import { LIGHT } from './light.ts';
import { FACE_CODE } from './shader/face.ts';
import { LIGHT_CODE } from './shader/light.ts';
import { NOISE } from './shader/noise.ts';
import { PATTERNS_CODE } from './shader/patterns.ts';
import { SKINS_CODE } from './shader/skins.ts';
import { THROUGH_CODE } from './through.ts';

const VERTEX = /* glsl */ `
attribute vec2 aSlope; attribute vec4 aRest; attribute vec3 aColor; attribute vec4 aSurface;
#ifdef SWAY
attribute vec4 aSway; uniform float uTime, uWind;   // root x, root z, height above the root, looseness
uniform vec4 uJolt, uGust; uniform vec3 uGustLine; uniform float uJoltWide;   // what a finger does (light.ts)
#endif
varying vec3 vN, vW, vColor;
varying vec2 vRest;
varying float vEdge, vFar;
flat varying vec4 vSurface;
flat varying float vInk;
#ifdef THROUGH
attribute float aLarge; // a part of something large (still.ts); what does not say so is solid
flat varying float vLarge;
#endif
void main(){
  #ifdef THROUGH
  vLarge = aLarge;
  #endif
  vec3 p = position;
  #ifdef SWAY
  float k = aSway.z*aSway.z*aSway.w*uWind, ph = uTime*1.3 + aSway.x*1.1 + aSway.y*.7;
  p.x += k*(sin(ph)*.55 + sin(ph*2.3+aSway.x*3.)*.22 + .25); p.y -= k*.12*abs(sin(ph));
  if(uJolt.w>0.){ float j=uJolt.w*smoothstep(1.,.35,distance(p.xy,uJolt.xy)/uJoltWide)*step(abs(p.z-uJolt.z),.8); p.x += j*sin(uTime*34.+p.y*7.); p.y += j*.35*sin(uTime*47.+p.x*5.); }
  if(uGust.z>0.){ // bent hard as the front arrives, and swinging to rest behind it
    float d=uGust.y*(uGust.x-p.x)/uGust.w; // how far the front is past, downwind
    float wave=d<0.? exp(-d*d*2.) : exp(-d*.45)*cos(d*3.4);
    float reach=aSway.w>0.? min(.5, aSway.z*(.16+aSway.w*1.5)) : 0.; // grass, leaves, vines: whatever can move at all
    float high=abs(p.y-uGustLine.x-uGustLine.y*p.z);
    float bend=uGust.z*wave*reach*(1.-smoothstep(uGustLine.z,uGustLine.z*2.,high));
    reach*=1.-smoothstep(uGustLine.z,uGustLine.z*2.,high);
    p.x += uGust.y*bend; p.x += uGust.z*reach*.16*sin(uTime*23.+p.y*9.+aSway.x*5.)*exp(-abs(d)*.6); p.y -= abs(bend)*.35;
  }
  #endif
  vec4 w = modelMatrix*vec4(p,1.);
  vN = normalize(mat3(modelMatrix)*vec3(aSlope, sqrt(max(.02, 1.-dot(aSlope,aSlope))))); vW = w.xyz;
  vColor = aColor; vRest = aRest.xy; vEdge = aRest.z; vInk = aRest.w; vSurface = aSurface;
  vec4 mv = viewMatrix*w; vFar = -mv.z; gl_Position = projectionMatrix*mv;
}`;

const FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vN, vW, vColor;
varying vec2 vRest;
varying float vEdge, vFar;
flat varying vec4 vSurface;
flat varying float vInk;
${LIGHT_CODE}
${NOISE}
uniform vec3 uInk, uShade;
uniform float uOwnGlow;
uniform vec4 uLeak;       // light through the cracks of an egg: colour and strength
uniform float uFade;      // 1 all there, 0 gone. In between, fewer and fewer of its pixels are drawn, which looks see-through
uniform float uClip;      // hides what is below this height: a creature that is still in its egg
float line(float d, float w, float px){ return 1.-smoothstep(w-px, w+px, abs(d)); }
float fill(float d, float px){ return 1.-smoothstep(-px, px, d); }
#ifdef THROUGH
flat varying float vLarge;
${THROUGH_CODE}
#endif
#ifdef CREATURE
${PATTERNS_CODE}
#ifdef FACE
${FACE_CODE}
#endif
void wear(inout vec3 c, inout float glow, vec4 P, vec3 color, float bit, vec2 r, vec2 box, float isBody){
  if(P.w<=0.||bit<=0.||mod(floor(P.z/bit),2.)<.5) return;
  float a=pattern(P,r,box,isBody)*P.w;
  int k=int(P.x+.5);
  if(k==10||k==13) glow+=a*.8*step(.45,dot(color,vec3(.4))); // stars, and light in cracks
  c=mix(c,color,a);
}
#endif

void main(){
  #ifdef THROUGH
  if(vLarge>.5) seeThrough(vW); // a tree or a house in front of somebody (through.ts)
  #endif
  #ifdef CREATURE
  if(uFade<1. && fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>uFade) discard; // evenly spread, without a pattern
  if(vW.y<uClip) discard; // only here: a shader that may discard cannot skip hidden pixels early
  #endif
  // shapes are cards that face us, so the sun is cheated round to the front
  vec3 sun=normalize(vec3(uSun.xy, abs(uSun.z)*.55+.42));
  #ifdef FAR
  float sh=1.;
  #define LAMPLIGHT(n,wrap) vec3(0.)
  #else
  float sh=shadowAt(vW+uSun*.34, .0012); // from a little towards the sun, so that a card never shades itself
  #define LAMPLIGHT(n,wrap) lampLight(vW,n,wrap)
  #endif
  vec3 c=vColor;

  if(vInk>.5){ // lines take a little of the light, so they warm up near a lamp
    vec3 l=mix(uGround,uSky,.6)+uSunColor*sh*.5+LAMPLIGHT(vec3(0.,0.,1.),.6);
    vec3 o=c*(.35+.65*l);
    if(vInk>1.5) o=mix(o,uLeak.rgb*2.2+.35,clamp(uLeak.a,0.,1.));
    gl_FragColor=vec4(misty(o,vFar),1.);
    return;
  }

  vec3 N=normalize(vN);
  vec2 r=vRest;
  float selfLit=0., gloss=vSurface.y, glow=vSurface.z;
  int sk=int(vSurface.x+.5), cls=int(vSurface.w+.5);
${SKINS_CODE}
  #ifdef CREATURE
  vec2 box=cls==5?uBox.zw:uBox.xy;
  float isBody=(cls==0||cls==4)?1.:0.;
  float bit=isBody>.5?1.:cls==5?2.:cls==2?4.:0.;
  wear(c,glow,uPattern1,uPattern1Color,bit,r,box,isBody);
  wear(c,glow,uPattern2,uPattern2Color,bit,r,box,isBody);
  if(uDirt>.01){ // mud: splashes with a crisp edge, most of them low down, and small drops. The face is painted later, so it stays clear
    float low=isBody>.5?1.-clamp(r.y/uBox.y,0.,1.):cls==2?.8:cls==5?.3:.4, much=uDirt*(.42+.7*low);
    vec2 g=r*7.+uSeed*3.; float n=fbm(g), t=mix(.86,.40,much), pw=fwidth(n)*1.2+.006, mud=smoothstep(t-pw,t+pw,n);
    vec2 id=floor(r*17.), o=h22(id+uSeed); float drop=length(fract(r*17.)-.3-.4*o)-.30*o.x;
    mud=max(mud,step(1.-.42*much,o.y)*(1.-smoothstep(-.05,.05,drop)));
    float dark=dot(c,vec3(.4)); vec3 brown=dark<.16?vec3(.36,.25,.15):vec3(.20,.115,.06);
    c=mix(c,c*vec3(.86,.78,.68),.55*uDirt); // dusty all over
    c=mix(c,brown*(.86+.3*n),mud*.86);
    c*=1.-.25*mud*(1.-smoothstep(t,t+.05,n));
    gloss*=1.-.85*max(uDirt*.7,mud); glow*=1.-.6*mud;
  }
  if(uGleam>=0.){ float g=r.x*.7+r.y-mix(-.8,1.9,uGleam); c+=vec3(1.,.97,.86)*(exp(-g*g*130.)+.5*exp(-(g+.2)*(g+.2)*700.))*.55; }
  if(uHeart.w>.5&&isBody>.5){ // the light in the chest
    vec2 q=(r-uHeart.xy-vec2(uYawBody*uBox.x*.3,0.))/uHeart.z;
    float d=emblem(q,uHeart.w), px=fwidth(q.x)*.8;
    float hg=exp(-max(d,0.)*mix(1.7,2.6,jel))*uHeartOn;
    c=mix(c,uHeartColor,hg*.55);
    glow+=hg*.42*jel+hg*.16;
    vec3 hc=mix(uHeartColor*1.02,uHeartColor+vec3(.25,.22,.14),fill(length(q-vec2(0.,.05))-.62,.5));
    float in_=fill(d,px);
    c=mix(c,hc,in_);
    glow=mix(glow,.55*uHeartOn,in_);
    c=mix(c,vec3(1.,.99,.94),in_*fill(length((q-vec2(.32,.42))*vec2(1.,1.3))-.2,px)*.8);
    c=mix(c,uHeartColor*vec3(.72,.46,.3),line(d,uHeartLine/uHeart.z,px)*.8);
  }
  #ifdef FACE
  if(cls>=4) drawFace(c,selfLit,r);
  #endif
  #endif

  // light: two soft tones, sky and ground, lamps
  float back=smoothstep(.1,-.45,uSun.z); // the sun behind the scene: less light on the front, more round the edge
  float nl=dot(N,sun);
  float key=smoothstep(.02,.5,nl)*sh*(1.-.55*back), shade=smoothstep(-.35,.35,nl);
  vec3 lit=mix(uGround,uSky,N.y*.5+.5)+uFill*(.6+.4*N.z)+uSunColor*key+LAMPLIGHT(N,.35);
  vec3 tone=mix(shadeMul,vec3(1.),.35+.65*max(shade*mix(.55,1.,sh),jel*.6));
  vec3 o=c*lit*mix(tone,vec3(1.),selfLit*.6);
  // the sun on the edge that faces it, and a faint bright line just inside every outline
  vec2 toSun=normalize(uSun.xy+1e-4), flatN=normalize(N.xy+1e-4);
  float side=max(0.,dot(flatN,toSun));
  o+=c*uSunColor*uRim*(1.-smoothstep(.006,.030,edge))*side*side*sh*(1.1+1.3*back);
  o+=c*(.10+.05*jel)*(1.-smoothstep(.0,.022,edge))*lit;
  // painted highlights: a stroke and a dot that follow the edge nearest to the light
  if(gloss>.02){
    vec2 hd=normalize(toSun+vec2(0.,.35));
    float big=cls==0||cls>=4?1.:.55;
    float al=atan(hd.x*flatN.y-hd.y*flatN.x,dot(hd,flatN))*.30*big, e0=.050*big, rr=.0165*big;
    float d1=length(vec2(max(abs(al)-.058*big,0.),edge-e0))-rr, d2=length(vec2(al-.112*big,edge-e0))-rr*.85;
    float hl=(1.-smoothstep(-.0035,.0035,min(d1,d2)))*smoothstep(.15,.3,length(N.xy));
    o=mix(o,vec3(1.,1.,.97)*(.4+.7*(uSunColor*sh*.7+uSky)),hl*gloss*.8*max(0.,1.-selfLit)); // no highlight on what shines by itself
  }
  if(jel>.5) o+=c*uSunColor*.10*smoothstep(.25,-.5,nl)*sh; // light comes through
  if(sk==10) o=mix(o,c*1.25,selfLit*.35);
  o+=c*glow*(1.15+uOwnGlow);
  #ifdef CREATURE
  o=mix(o,uMistColor*1.15+vec3(.1,.07,.02),(1.-uFade)*.45); // paler, like somebody far down the path
  #endif
  gl_FragColor=vec4(misty(o,vFar),1.);
}`;

export type InkOptions = {
  creature?: boolean; // knows patterns and the light in the chest
  face?: boolean;
  sway?: boolean; // moves in the wind; needs the numbers that `Still` adds
  far?: boolean; // for the background: no shadows and no lamps, which makes it much cheaper
  uniforms?: Record<string, IUniform>;
};

/** The colours come out as light values (linear, and they may go above 1). See README.md for what comes after. */
export function inkMaterial({ creature, face, sway, far, uniforms = {} }: InkOptions = {}): ShaderMaterial {
  const defines: Record<string, number> = {};
  if (far) defines.FAR = 1;
  if (creature || face) defines.CREATURE = 1;
  if (face) defines.FACE = 1;
  if (sway) defines.SWAY = 1;
  const material = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    defines,
    side: DoubleSide,
    uniforms: {
      ...LIGHT,
      uInk: { value: new Vector3(0.02, 0.03, 0.07) },
      uShade: { value: new Vector3(0.6, 0.62, 0.8) }, // what the side away from the light is multiplied with
      uOwnGlow: { value: 0 },
      uLeak: { value: new Vector4(0, 0, 0, 0) },
      uClip: { value: -99 },
      uFade: { value: 1 },
      ...uniforms,
    },
  });
  material.userData.ink = true; // so that the page knows which scenery can be made see-through
  return material;
}
/** For the shadow map: the same shapes, but only how far away they are. */
export const shadowMaterial = (sway = false): ShaderMaterial =>
  new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }',
    defines: sway ? { SWAY: 1 } : {},
    side: DoubleSide,
    uniforms: { uTime: LIGHT.uTime, uWind: LIGHT.uWind },
  });
