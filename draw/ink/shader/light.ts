// How everything is lit: the sun with its shadow, sky and ground, lamps, and mist far away.
export const LAMPS = 6; // lamps that move and can shine at the same time: eggs, glowing hearts, a jar of light

export const LIGHT_CODE = /* glsl */ `
uniform vec3 uSun, uSunColor, uSky, uGround, uMistColor; // uSun points towards the sun
uniform float uFill, uRim, uShadowOn, uTime;
uniform vec2 uMist;                        // where the mist begins, and where it hides everything
uniform vec4 uLamp[${LAMPS}];              // x, y, z, how far it reaches
uniform vec3 uLampColor[${LAMPS}];
// The lamps that stand still, all of them, worked out once (bakeLamps in light.ts): how much light there is at a point, and
// from where. So none has to be switched off to make room for another.
uniform highp sampler3D uGlowMap, uGlowAim;
uniform vec3 uGlowFrom, uGlowSize;
uniform float uGlow;
uniform highp sampler2DShadow uShadowMap;
uniform mat4 uShadowMatrix;
// Four looks at the shadow map in a fixed little square. The graphics card smooths each of them, so this gives a soft edge
// without grain. (The visual test turned the looks at random for every pixel: on something that moves, that crawls.)
float shadowAt(vec3 at, float spread){
  if(uShadowOn < .5) return 1.;
  vec4 s = uShadowMatrix * vec4(at, 1.); vec3 c = s.xyz/s.w*.5+.5;
  vec2 rim = min(c.xy, 1.-c.xy);
  if(min(rim.x, rim.y) < 0. || c.z > 1.) return 1.;
  float sum = 0.;
  for(int i=0;i<4;i++) sum += texture(uShadowMap, vec3(c.xy+(vec2(float(i&1),float(i>>1))-.5)*spread, c.z-.0012));
  return mix(1., sum*.25, smoothstep(0., .05, min(rim.x, rim.y))); // fades out at the rim of the map: no hard edge
}
vec3 lampLight(vec3 at, vec3 n, float wrap){
  vec3 sum = vec3(0.), g = (at-uGlowFrom)/uGlowSize;
  if(uGlow>0. && all(greaterThan(g,vec3(0.))) && all(lessThan(g,vec3(1.))))
    sum = uGlow*texture(uGlowMap,g).rgb*max(dot(n,texture(uGlowAim,g).xyz)*(1.-wrap)+wrap,0.);
  for(int i=0;i<${LAMPS};i++){
    vec3 d = uLamp[i].xyz-at;
    float l = length(d)+1e-4;
    float f = clamp(1.-l/uLamp[i].w,0.,1.);
    if(f<=0.) continue;
    sum += uLampColor[i]*f*f*max(dot(n, d/l)*(1.-wrap)+wrap,0.);
  }
  return sum;
}
vec3 misty(vec3 c, float far){ return mix(c, uMistColor, smoothstep(uMist.x, uMist.y, far)); }
`;
