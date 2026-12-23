// Small sums that everything here uses.
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (v: number, least: number, most: number): number => (v < least ? least : v > most ? most : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 0 below `a`, 1 above `b`, and a soft S in between. */
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** How much of the way to go in this step, to close in at `rate` per second whatever the step is. */
export const closing = (dt: number, rate: number): number => 1 - Math.exp(-dt * rate);

export type Random = () => number;
/** Random numbers from a seed (mulberry32), so the same record always gives the same creature. */
export function randomFrom(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** A whole number out of a text, to use as a seed. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
