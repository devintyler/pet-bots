// The light. There is one for the whole page: every ink material looks at the same numbers, so changing them here lights
// everything anew, scenery and creatures alike.
import { Color, Data3DTexture, DataUtils, HalfFloatType, LinearFilter, Matrix4, RGBAFormat, Vector2, Vector3, Vector4 } from 'three';
import type { Texture } from 'three';
import { lerp, smooth } from './maths.ts';
import { LAMPS } from './shader/light.ts';

export const LIGHT = {
  uSun: { value: new Vector3(-0.5, 0.75, 0.45) },
  uSunColor: { value: new Color(1, 0.9, 0.76) },
  uSky: { value: new Color(0.55, 0.62, 0.72) },
  uGround: { value: new Color(0.42, 0.4, 0.34) },
  uFill: { value: 0.3 },
  uRim: { value: 0.6 },
  uLamp: { value: Array.from({ length: LAMPS }, () => new Vector4(0, -50, 0, 1)) },
  uLampColor: { value: Array.from({ length: LAMPS }, () => new Vector3()) },
  uGlowMap: { value: null as Data3DTexture | null },
  uGlowAim: { value: null as Data3DTexture | null },
  uGlowFrom: { value: new Vector3() },
  uGlowSize: { value: new Vector3(1, 1, 1) },
  uGlow: { value: 0 }, // how bright the lamps that stand still are now; 0: none, or it is day
  uMistColor: { value: new Color(0.7, 0.78, 0.76) },
  uMist: { value: new Vector2(9.5, 27) },
  uShadowMap: { value: null as Texture | null },
  uShadowMatrix: { value: new Matrix4() },
  uShadowOn: { value: 0 },
  uTime: { value: 0 }, // seconds, for jelly, water, twinkling and wind
  uWind: { value: 1 },
  // What a finger does to scenery (material.ts, only what can sway): a shake round one spot, and a gust that runs along.
  uJolt: { value: new Vector4(0, 0, 0, 0) }, // x, y, z of the spot, and how far it is thrown
  uJoltWide: { value: 1 }, // how far round the spot it reaches
  uGust: { value: new Vector4(0, 0, 0, 1) }, // where the front is (x), which way it blows, how hard, and how wide it is
  uGustLine: { value: new Vector3(0, 0, 1000) }, // how high it blows: at z = 0, how that rises towards the watcher, and how far above and below
};

/** All the colours of one hour. The first group lights things; the second is for the sky and the whole picture. */
export type HourLook = {
  sun: number[]; sunColor: number[]; sky: number[]; ground: number[]; fill: number; rim: number; mist: number[];
  skyTop: number[]; skyLow: number[]; skyGlow: number[]; stars: number;
  lamps: number; // how bright lanterns should burn
  warmth: number; exposure: number;
};
const MORNING: HourLook = {
  sun: [-0.6, 0.62, -0.32], sunColor: [0.98, 0.9, 0.72], sky: [0.5, 0.6, 0.66], ground: [0.36, 0.4, 0.3], fill: 0.3, rim: 0.9, mist: [0.7, 0.8, 0.76],
  skyTop: [0.4, 0.66, 0.8], skyLow: [0.86, 0.9, 0.78], skyGlow: [0.5, 0.45, 0.25], stars: 0, lamps: 0.25, warmth: 0, exposure: 1,
};
const NOON: HourLook = {
  sun: [-0.55, 0.75, 0.2], sunColor: [1.05, 0.96, 0.8], sky: [0.5, 0.58, 0.64], ground: [0.4, 0.42, 0.3], fill: 0.3, rim: 0.7, mist: [0.72, 0.82, 0.8],
  skyTop: [0.32, 0.6, 0.85], skyLow: [0.8, 0.9, 0.86], skyGlow: [0.3, 0.3, 0.2], stars: 0, lamps: 0.2, warmth: 0, exposure: 1,
};
const GOLDEN: HourLook = {
  sun: [-0.72, 0.42, -0.42], sunColor: [1.45, 0.88, 0.46], sky: [0.42, 0.42, 0.52], ground: [0.42, 0.33, 0.24], fill: 0.24, rim: 1.35, mist: [0.92, 0.66, 0.42],
  skyTop: [0.42, 0.5, 0.62], skyLow: [1.05, 0.7, 0.4], skyGlow: [1.3, 0.75, 0.3], stars: 0, lamps: 0.75, warmth: 0.35, exposure: 1,
};
const DUSK: HourLook = {
  sun: [-0.8, 0.3, -0.42], sunColor: [0.72, 0.36, 0.34], sky: [0.34, 0.33, 0.5], ground: [0.24, 0.2, 0.26], fill: 0.17, rim: 1, mist: [0.44, 0.3, 0.42],
  skyTop: [0.16, 0.16, 0.36], skyLow: [0.8, 0.4, 0.36], skyGlow: [0.9, 0.35, 0.2], stars: 0.25, lamps: 1.35, warmth: 0.12, exposure: 1.06,
};
const NIGHT: HourLook = {
  sun: [0.5, 0.7, -0.35], sunColor: [0.2, 0.28, 0.48], sky: [0.155, 0.2, 0.36], ground: [0.09, 0.11, 0.18], fill: 0.1, rim: 1.2, mist: [0.075, 0.11, 0.2],
  skyTop: [0.02, 0.035, 0.1], skyLow: [0.09, 0.14, 0.26], skyGlow: [0.05, 0.07, 0.12], stars: 1, lamps: 1.8, warmth: -0.1, exposure: 1.18,
};
// In between, one flows into the next. Before sunrise the sky passes through the colours of dusk.
const DAY: [hour: number, look: HourLook][] = [
  [0, NIGHT], [5, NIGHT], [6.5, DUSK], [8, MORNING], [11, NOON], [15, NOON], [18, GOLDEN], [20, DUSK], [21.5, NIGHT], [24, NIGHT],
];

/** The colours of an hour, 0 to 24. `home/` paints its sky with them. */
export function hourLook(hour: number): HourLook {
  const h = ((hour % 24) + 24) % 24;
  const i = DAY.findLastIndex(([at]) => at <= h);
  const [from, a] = DAY[i],
    [to, b] = DAY[i + 1];
  return mixLooks(a, b, smooth(from, to, h));
}
/** Two looks, and everything in between: `part` 0 is all of the first. */
export const mixLooks = (a: HourLook, b: HourLook, part: number): HourLook => {
  const between = (p: number | number[], q: number | number[]) => (Array.isArray(p) ? p.map((v, k) => lerp(v, (q as number[])[k], part)) : lerp(p, q as number, part));
  return Object.fromEntries(Object.entries(a).map(([k, v]) => [k, between(v, b[k as keyof HourLook])])) as HourLook;
};
/** Lights everything for an hour, 0 to 24, and gives its colours back. */
export function lightHour(hour: number): HourLook {
  return useLook(hourLook(hour));
}
/** Lights everything with these colours, for instance those of a cave, where no hour is seen. */
export function useLook(look: HourLook): HourLook {
  LIGHT.uSun.value.fromArray(look.sun).normalize();
  LIGHT.uSunColor.value.fromArray(look.sunColor);
  LIGHT.uSky.value.fromArray(look.sky);
  LIGHT.uGround.value.fromArray(look.ground);
  LIGHT.uMistColor.value.fromArray(look.mist);
  LIGHT.uFill.value = look.fill;
  LIGHT.uRim.value = look.rim;
  return look;
}

export type Lamp = { x: number; y: number; z: number; reach: number; color: ArrayLike<number> }; // color: may go above 1
/** Lights these lamps and puts out the rest. If there are more than there is room for, the first ones win. */
export function lightLamps(lamps: Lamp[]): void {
  LIGHT.uLamp.value.forEach((at, i) => {
    const l = lamps[i];
    if (l) at.set(l.x, l.y, l.z, Math.max(l.reach, 0.01));
    else at.set(0, -50, 0, 1);
    if (l) LIGHT.uLampColor.value[i].fromArray(l.color);
    else LIGHT.uLampColor.value[i].set(0, 0, 0);
  });
}

/** Where light is worked out for lamps that stand still, and how finely: steps in x, y and z. */
const GLOW = { from: [-17, -0.5, -6.5], size: [34, 9, 11], steps: [136, 36, 40] } as const;
type Glow = { map: Data3DTexture; aim: Data3DTexture; from: number[]; size: number[]; deep?: boolean };
const glows = new Map<string, Glow>(); // what has been worked out, the newest last
const KEPT = 8; // two areas, a lamp of each that is out, and room for a change of season

/**
 * Lamps that never move, as many as one likes: works out once how much light reaches every point of the place, and from
 * where. Afterwards only `LIGHT.uGlow` changes, with the hour. An empty list puts all of them out. `middle`: the x around which
 * the place lies. The last few are kept, so that going to and fro between two areas costs nothing.
 */
export function bakeLamps(lamps: Lamp[], middle = 0, deep?: { z: number; deep: number }): void {
  LIGHT.uGlow.value = 0;
  LIGHT.uGlowMap.value = LIGHT.uGlowAim.value = null;
  if (!lamps.length) return;
  const key = JSON.stringify([middle, deep, lamps.map((l) => [l.x, l.y, l.z, l.reach, l.color[0], l.color[1], l.color[2]])]);
  const glow = glows.get(key) ?? workOut(lamps, middle, deep);
  glows.delete(key);
  glows.set(key, glow);
  // A box of its own (the old tree's) changes whenever somebody comes or goes: only its newest is kept, so that it never
  // pushes out what the areas keep, nor fills the graphics' memory.
  if (deep) for (const [old, g] of glows) if (old !== key && g.deep) (g.map.dispose(), g.aim.dispose(), glows.delete(old));
  for (const [old, g] of glows) {
    if (glows.size <= KEPT) break;
    g.map.dispose();
    g.aim.dispose();
    glows.delete(old);
  }
  LIGHT.uGlowMap.value = glow.map;
  LIGHT.uGlowAim.value = glow.aim;
  LIGHT.uGlowFrom.value.fromArray(glow.from);
  LIGHT.uGlowSize.value.fromArray(glow.size);
}
function workOut(lamps: Lamp[], middle: number, deep?: { z: number; deep: number }): Glow {
  const { steps } = GLOW, size = [GLOW.size[0], GLOW.size[1], deep?.deep ?? GLOW.size[2]],
    from = [GLOW.from[0] + middle, GLOW.from[1], deep?.z ?? GLOW.from[2]],
    [nx, ny, nz] = steps,
    points = nx * ny * nz,
    sums = new Float64Array(points * 7); // red, green, blue, the way the light comes from, and how much of it
  // Lamp by lamp, and only the points in the box that it can reach: most of the place is far from any one lamp.
  for (const l of lamps) {
    const at = [l.x, l.y, l.z];
    const [first, end] = [-1, 1].map((side) => at.map((v, a) => Math.min(steps[a], Math.max(0, Math.floor(((v + side * l.reach - from[a]) / size[a]) * steps[a]) + (side > 0 ? 1 : 0)))));
    for (let k = first[2]; k < end[2]; k++) {
      const dz = l.z - (from[2] + ((k + 0.5) / nz) * size[2]);
      for (let j = first[1]; j < end[1]; j++) {
        const dy = l.y - (from[1] + ((j + 0.5) / ny) * size[1]);
        for (let n = first[0]; n < end[0]; n++) {
          const dx = l.x - (from[0] + ((n + 0.5) / nx) * size[0]);
          const far = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-3;
          if (far >= l.reach) continue;
          const f = (1 - far / l.reach) ** 2, w = (f * (l.color[0] + l.color[1] + l.color[2])) / far, i = ((k * ny + j) * nx + n) * 7;
          sums[i] += l.color[0] * f; sums[i + 1] += l.color[1] * f; sums[i + 2] += l.color[2] * f;
          sums[i + 3] += dx * w; sums[i + 4] += dy * w; sums[i + 5] += dz * w;
          sums[i + 6] += w * far;
        }
      }
    }
  }
  const light = new Uint16Array(points * 4), aim = new Uint16Array(points * 4), half = DataUtils.toHalfFloat, one = half(1), none = half(0);
  for (let p = 0, i = 0, s = 0; p < points; p++, i += 4, s += 7) {
    const all = sums[s + 6];
    light[i] = sums[s] ? half(sums[s]) : none;
    light[i + 1] = sums[s + 1] ? half(sums[s + 1]) : none;
    light[i + 2] = sums[s + 2] ? half(sums[s + 2]) : none;
    light[i + 3] = one;
    if (!all) continue;
    aim[i] = half(sums[s + 3] / all);
    aim[i + 1] = half(sums[s + 4] / all);
    aim[i + 2] = half(sums[s + 5] / all);
    aim[i + 3] = one;
  }
  const picture = (data: Uint16Array) => {
    const t = new Data3DTexture(data, nx, ny, nz);
    Object.assign(t, { format: RGBAFormat, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, needsUpdate: true });
    return t;
  };
  return { map: picture(light), aim: picture(aim), from, size, ...(deep && { deep: true }) };
}

/** Runs something in a calm, even daylight without shadows or mist, for portraits, and then puts the light back. */
export function inStudioLight<T>(draw: () => T): T {
  const { uSun, uSunColor, uSky, uGround, uMist, uFill, uRim, uShadowOn } = LIGHT;
  const kept = [uSun, uSunColor, uSky, uGround, uMist].map((u) => u.value.toArray());
  const [fill, rim, shadow, glow] = [uFill.value, uRim.value, uShadowOn.value, LIGHT.uGlow.value];
  const lamps = LIGHT.uLampColor.value.map((c) => c.clone());
  uSun.value.set(-0.5, 0.72, 0.42).normalize();
  uSunColor.value.setRGB(0.74, 0.68, 0.56);
  uSky.value.setRGB(0.5, 0.56, 0.62);
  uGround.value.setRGB(0.42, 0.42, 0.38);
  uFill.value = 0.26;
  uRim.value = 0.6;
  uMist.value.set(900, 1000);
  uShadowOn.value = LIGHT.uGlow.value = 0;
  for (const c of LIGHT.uLampColor.value) c.set(0, 0, 0);
  try {
    return draw();
  } finally {
    [uSun, uSunColor, uSky, uGround, uMist].forEach((u, i) => u.value.fromArray(kept[i] as [number, number, number]));
    [uFill.value, uRim.value, uShadowOn.value, LIGHT.uGlow.value] = [fill, rim, shadow, glow];
    lamps.forEach((c, i) => LIGHT.uLampColor.value[i].copy(c));
  }
}
