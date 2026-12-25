// Rain and falling snow, over every area that has no roof. Like the rest of what moves in the air (air.ts), the graphics card
// works out every movement from the time: it costs one call and no work of ours for each frame. A phone gets half as much.
//
// The world says what the weather is (shared/sky.ts). `&weather=storm` in the address shows one without it, only for looking.
import * as THREE from 'three';
import { randomFrom } from '../../draw/ink/index.ts';
import { WEATHERS } from '../../shared/sky.ts';
import type { Weather } from '../../shared/sky.ts';
import { many } from './air.ts';

const SHOW = typeof location === 'undefined' ? undefined : WEATHERS.find((w) => w === new URLSearchParams(location.search).get('weather'));
const FEW = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 0.5 : 1;
const WIDE = 14; // on each side of where one looks

function rain(count: number, slant: number): THREE.Mesh {
  const luck = randomFrom(5);
  return many(
    Math.round(count * FEW), () => [(luck() - 0.5) * 2 * WIDE, 6 + luck() * 2, -4 + luck() * 7.5, luck()],
    `float life=fract(uTime*(1.05+.35*k)+aOne.w*7.);
     vec3 p=vec3(aOne.x+life*${slant.toFixed(2)}, aOne.y*(1.-life), aOne.z); seen=smoothstep(1.,.96,life);
     vec4 m=viewMatrix*modelMatrix*vec4(p,1.); m.x+=position.x*.012+position.y*${(-slant / 30).toFixed(3)}; m.y+=position.y*.22; gl_Position=projectionMatrix*m;`,
    'gl_FragColor=vec4((uSky*1.2+uSunColor*.5),(1.-q.x*q.x)*(.6+.4*q.y)*.75*seen);', {}, false,
  );
}
/** Heavier snow than the few flakes of every winter day. `drive`: how far the wind takes each flake. */
function snow(count: number, drive: number, speed: number): THREE.Mesh {
  const luck = randomFrom(9);
  return many(
    Math.round(count * FEW), () => [(luck() - 0.5) * 2 * WIDE - drive * 0.5, 4.5 + luck() * 3, -4 + luck() * 7.5, luck()],
    `float life=fract(uTime*(${speed.toFixed(3)}*(.8+.4*k))+aOne.w*7.), t=uTime*(1.+k)+k*50.;
     vec3 p=vec3(aOne.x+sin(t)*.2+life*${drive.toFixed(2)}, aOne.y*(1.-life)+.1*sin(t*1.7)*(1.-life), aOne.z); seen=smoothstep(0.,.05,life)*smoothstep(1.,.95,life);
     vec4 m=viewMatrix*modelMatrix*vec4(p,1.); m.xy+=position.xy*(.022+.028*k); gl_Position=projectionMatrix*m;`,
    'gl_FragColor=vec4((uSky*1.2+uSunColor*.55),smoothstep(1.,.3,dot(q,q))*seen*.95);', {}, false,
  );
}

export class Weathers {
  readonly group = new THREE.Group();
  #made = new Map<string, THREE.Mesh>();
  #weather: Weather = SHOW ?? 'clear';

  set(weather: Weather): void {
    this.#weather = SHOW ?? weather;
  }
  /** How dim the day is, and how hard the wind blows, against a clear one. */
  get overcast(): number {
    return { clear: 1, snow: 0.95, rain: 0.82, storm: 0.84 }[this.#weather];
  }
  get wind(): number {
    return this.#weather === 'storm' ? 3 : this.#weather === 'rain' ? 1.4 : 1;
  }
  /** Every frame. `open`: there is a sky here. */
  update(open: boolean, eyeX: number, winter: boolean): void {
    const what = !open || this.#weather === 'clear' ? null : this.#weather === 'storm' && !winter ? 'downpour' : this.#weather;
    for (const [name, mesh] of this.#made) mesh.visible = name === what;
    this.group.position.x = eyeX;
    if (!what || this.#made.has(what)) return;
    const mesh = what === 'rain' ? rain(380, 0.5) : what === 'downpour' ? rain(600, 2.6) : what === 'snow' ? snow(420, 0.8, 0.09) : snow(900, 9, 0.2);
    this.#made.set(what, mesh);
    this.group.add(mesh);
  }
}
