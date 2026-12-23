// Colours, as [red, green, blue] in light (linear) values from 0 to 1. Changes are made in OKLCH, where even steps look
// even, so that every palette stays in one family.
import { DEG, clamp, lerp } from './maths.ts';

export type Colour = [r: number, g: number, b: number];

/** '#rrggbb' to a colour. */
export function colourOf(hex: string): Colour {
  const v = parseInt(hex.slice(1), 16);
  return [v >> 16, (v >> 8) & 255, v & 255].map((c) => toLight(c / 255)) as Colour;
}
const toLight = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** From a light value to what a screen or a picture file wants, 0 to 1. */
export const toScreen = (c: number): number => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

export type Lch = [lightness: number, strength: number, hue: number]; // hue in degrees
export function toLch([r, g, b]: Colour): Lch {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), (Math.atan2(B, A) / DEG + 360) % 360];
}
function fromLch(L: number, C: number, hue: number): Colour {
  const a = C * Math.cos(hue * DEG),
    b = C * Math.sin(hue * DEG);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
/** The nearest colour a screen can show: strength is taken away until it fits. */
export function lch(L: number, C: number, hue: number): Colour {
  for (let i = 0; i < 24; i++, C *= 0.9) {
    const c = fromLch(L, C, hue);
    if (Math.min(...c) > -0.002 && Math.max(...c) < 1.002) return c.map((v) => clamp(v, 0, 1)) as Colour;
  }
  return fromLch(L, 0, hue).map((v) => clamp(v, 0, 1)) as Colour;
}
export const mix = (a: Colour, b: Colour, t: number): Colour => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Lighter or darker by `light`, `strength` times as strong, and turned by `turn` degrees of hue. */
export function shade(c: Colour, light = 0, strength = 1, turn = 0): Colour {
  const [L, C, h] = toLch(c);
  return lch(clamp(L + light, 0.05, 0.985), C * strength, h + turn);
}
/** The same, but pulled a part of the way towards a hue. Shadows go to blue and light goes to yellow this way. */
export function towards(c: Colour, hue: number, part: number, light = 0, strength = 1): Colour {
  const [L, C, h] = toLch(c);
  return lch(clamp(L + light, 0.05, 0.985), C * strength, h + (((hue - h + 540) % 360) - 180) * part);
}
/** Pulls a colour that somebody chose into the house style: never too dark, too pale or too loud. */
export function house(c: Colour, { darkest = 0.42, lightest = 0.93, strongest = 0.165 } = {}): Colour {
  const [L, C, h] = toLch(c);
  return lch(clamp(L, darkest, lightest), Math.min(C, strongest), h);
}
