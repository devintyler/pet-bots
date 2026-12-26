// See-through windows: where scenery stands in front of somebody, only some of its pixels are drawn, in a fine grid of dots
// (a "screen door"). This file holds what the shader reads and makes the material that does it. Where the windows are is
// the page's business (home/through.ts).
//
// A shader that may throw a pixel away cannot skip hidden pixels early, which a phone's graphics is good at. So scenery
// keeps its usual material, and wears this twin of it only while a window lies over it.
import { ShaderMaterial, Vector4 } from 'three';

/** How many windows there can be at once. */
export const WINDOWS = 8;

/** One set of uniforms for all twins: the page changes the numbers in place. */
export const THROUGH = {
  /** A window on the screen, in pixels of the picture from its lower left: middle x, middle y, radius. */
  uWindow: { value: Array.from({ length: WINDOWS }, () => new Vector4(0, 0, 1, 0)) },
  /** What it opens: only what is nearer than x (world z) and higher than y. z is how far open it is, 0 to 1. */
  uBehind: { value: Array.from({ length: WINDOWS }, () => new Vector4(0, 0, 0, 0)) },
  /** How many pixels of the picture one dot is wide. */
  uDot: { value: 2 },
};

/** The part of the ink shader (material.ts) that does it; there with THROUGH. */
export const THROUGH_CODE = /* glsl */ `
uniform vec4 uWindow[${WINDOWS}], uBehind[${WINDOWS}];
uniform float uDot;
// 0 to 1 in a grid of 4 by 4 dots, spread so that half of them make a chequerboard
float dotGrid(vec2 p){
  vec2 a=mod(floor(p),2.), b=mod(floor(p*.5),2.);
  return (4.*mod(2.*a.x+3.*a.y,4.)+mod(2.*b.x+3.*b.y,4.)+.5)/16.;
}
void seeThrough(vec3 at){
  float open=0.;
  for(int i=0;i<${WINDOWS};i++){
    vec4 w=uWindow[i], b=uBehind[i];
    if(b.z<=0.||at.z<b.x) continue;
    float round_=1.-smoothstep(.6,1.,length(gl_FragCoord.xy-w.xy)/w.z); // soft at the rim
    open=max(open,b.z*round_*smoothstep(b.y,b.y+.2,at.y)); // grass and pebbles at the feet stay whole
  }
  if(dotGrid(gl_FragCoord.xy/uDot)<open*.5) discard; // at most every other dot
}`;

const twins = new WeakMap<ShaderMaterial, ShaderMaterial>();

/** The same material, but it can be seen through. It shares the uniforms, and is made only once. */
export function throughTwin(solid: ShaderMaterial): ShaderMaterial {
  let twin = twins.get(solid);
  if (!twin) {
    twin = new ShaderMaterial({
      vertexShader: solid.vertexShader,
      fragmentShader: solid.fragmentShader,
      defines: { ...solid.defines, THROUGH: 1 },
      side: solid.side,
      uniforms: { ...solid.uniforms, ...THROUGH },
    });
    twins.set(solid, twin);
    solid.addEventListener('dispose', () => twin!.dispose());
  }
  return twin;
}
