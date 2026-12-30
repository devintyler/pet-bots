// The world's own dice. The number they stand at is part of the saved world, so the same start gives the same week.
export type Luck = { at: number };

/** A number from 0 up to 1. (The well-known "mulberry32".) */
export function roll(luck: Luck): number {
  luck.at = (luck.at + 0x6d2b79f5) >>> 0;
  let t = luck.at;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const between = (luck: Luck, least: number, most: number) => least + roll(luck) * (most - least);
export const chance = (luck: Luck, share: number) => roll(luck) < share;
export const one = <T>(luck: Luck, list: readonly T[]): T => list[Math.floor(roll(luck) * list.length)];

/** One of the list, where a bigger weight is a better chance. Weights of 0 and less never win. */
export function weighted<T>(luck: Luck, list: readonly (readonly [T, number])[]): T | undefined {
  const able = list.filter(([, w]) => w > 0);
  let left = roll(luck) * able.reduce((sum, [, w]) => sum + w, 0);
  for (const [item, w] of able) if ((left -= w) <= 0) return item;
  return able.at(-1)?.[0];
}

/**
 * Dice of their own, from a word: the same word always gives the same numbers, and the world's dice stay as they were. For
 * what is decided once for a day or a thing (does it ask you something today?) without saving it.
 */
export function dice(word: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
