// How a room looks: the colour of its walls, a pattern on them, the colour of its lamp and of its rug. A creature chooses
// these itself, and not like its neighbours; here a seeded dice does it, so that the page shows the same rooms every time.

export type Rgb = [number, number, number];
export const PATTERNS = ['plain', 'stripes', 'dots', 'diamonds', 'waves', 'leaves'] as const;
export type Pattern = (typeof PATTERNS)[number];
export type Look = { wall: number; pattern: Pattern; lamp: number; rug: number; pillow: number };

const hex = (text: string): Rgb => [1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16)) as Rgb;
/** Walls: soft paints that sit well on wood, each with a darker pattern colour beside it. */
export const WALLS: Rgb[] = ['#e9b8a0', '#e8cf8c', '#b9d49a', '#8fcfc0', '#8fb8e0', '#b6a6e0', '#e0a6c8', '#f0a58a', '#c9c08a', '#9ccf9a', '#a0c4d8', '#d8b0a0'].map(hex);
export const LAMPS: Rgb[] = ['#ffcf6e', '#ff9a6a', '#ffe9a0', '#9fe6d0', '#c0b0ff', '#ff8fb8', '#a8d8ff', '#d8ff9a'].map(hex);
/** Pillows, in Deep: soft colours that stand out a little from any rug. The creature picks one, not like its neighbours'. */
export const PILLOWS: Rgb[] = ['#f4d27a', '#f2a0a8', '#a8d4f0', '#c8b4f0', '#b8e0a8', '#f6c49a', '#fff0d8', '#e8a8d8', '#9fd8d0', '#f0b878'].map(hex);
export const RUGS: Rgb[] = ['#c4584f', '#4f8fc4', '#d8a43c', '#6aa86a', '#9a6ac4', '#e27aa0', '#3fa8a0', '#d87a3c', '#7a8ad8', '#a8604a'].map(hex);

/** A small dice that gives the same numbers for the same seed. */
export function dice(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
const pickFrom = (size: number, avoid: number[], roll: () => number): number => {
  const free = Array.from({ length: size }, (_, i) => i).filter((i) => !avoid.includes(i));
  return free[Math.floor(roll() * free.length)] ?? 0;
};

/**
 * A look for a room that differs from its neighbours' (and from `old`, when it changes): in wall, lamp and rug. `others`
 * are the looks of the rooms next to it; the pattern may repeat a little, since there are fewer of them.
 */
export function pickLook(roll: () => number, others: Look[], old?: Look): Look {
  const not = (of: 'wall' | 'lamp' | 'rug' | 'pillow') => [...others.map((o) => o[of]), ...(old ? [old[of]] : [])];
  const patterns = PATTERNS.map((_, i) => i).filter((i) => PATTERNS[i] !== old?.pattern);
  return {
    wall: pickFrom(WALLS.length, not('wall'), roll),
    pattern: PATTERNS[patterns[Math.floor(roll() * patterns.length)]],
    lamp: pickFrom(LAMPS.length, not('lamp'), roll),
    rug: pickFrom(RUGS.length, not('rug'), roll),
    pillow: pickFrom(PILLOWS.length, not('pillow'), roll),
  };
}

export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = ([r, g, b]: Rgb, alpha = 1): string => `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${alpha})`;
export const shade = (c: Rgb, by: number): Rgb => (by < 0 ? mix(c, [20, 12, 8], -by) : mix(c, [255, 244, 220], by));
