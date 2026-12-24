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
/**
 * Lamps that never move, as many as one likes: works out once how much light reaches every point of the place, and from
 * where. Afterwards only `LIGHT.uGlow` changes, with the hour. An empty list puts all of them out. `middle`: the x around which
 * the place lies.
 */
export function bakeLamps(lamps: Lamp[], middle = 0): void {
  LIGHT.uGlowMap.value?.dispose();
  LIGHT.uGlowAim.value?.dispose();
  LIGHT.uGlow.value = 0;
  LIGHT.uGlowMap.value = LIGHT.uGlowAim.value = null;
  if (!lamps.length) return;
  const { size, steps } = GLOW,
    from = [GLOW.from[0] + middle, GLOW.from[1], GLOW.from[2]],
    [nx, ny, nz] = steps,
    light = new Uint16Array(nx * ny * nz * 4),
    aim = new Uint16Array(nx * ny * nz * 4),
    half = DataUtils.toHalfFloat;
  for (let i = 0, k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let n = 0; n < nx; n++, i += 4) {
        const at = [from[0] + ((n + 0.5) / nx) * size[0], from[1] + ((j + 0.5) / ny) * size[1], from[2] + ((k + 0.5) / nz) * size[2]];
        let r = 0, g = 0, b = 0, x = 0, y = 0, z = 0, all = 0;
        for (const l of lamps) {
          const d = [l.x - at[0], l.y - at[1], l.z - at[2]], far = Math.hypot(d[0], d[1], d[2]) + 1e-3;
          if (far >= l.reach) continue;
          const f = (1 - far / l.reach) ** 2, w = (f * (l.color[0] + l.color[1] + l.color[2])) / far;
          r += l.color[0] * f; g += l.color[1] * f; b += l.color[2] * f;
          x += d[0] * w; y += d[1] * w; z += d[2] * w;
          all += w * far;
        }
        light.set([half(r), half(g), half(b), half(1)], i);
        if (all) aim.set([half(x / all), half(y / all), half(z / all), half(1)], i);
      }
  const picture = (data: Uint16Array) => {
    const t = new Data3DTexture(data, nx, ny, nz);
    Object.assign(t, { format: RGBAFormat, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, needsUpdate: true });
    return t;
  };
  LIGHT.uGlowMap.value = picture(light);
  LIGHT.uGlowAim.value = picture(aim);
  LIGHT.uGlowFrom.value.fromArray(from);
  LIGHT.uGlowSize.value.fromArray(size);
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
