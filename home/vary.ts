// No two of a kind quite alike. Whatever is heard again and again, and alone (a step, a hop, a drop), gets a little higher
// or lower, louder or softer, shorter or longer each time; where that is not enough there are a few versions of it, and the
// same one never comes twice running.

/** `v`, up or down by at most `by` of itself. */
export const vary = (v: number, by = 0.12, random = Math.random): number => v * (1 + (random() * 2 - 1) * by);

export type Shift = { pitch: number; loud: number; long: number };
/** For one sound: what to multiply its pitches, its loudness and its lengths with. All its parts get the same. */
export function shift(random = Math.random): Shift {
  return { pitch: 2 ** (vary(1.5, 1, random) / 12 - 1.5 / 12), loud: vary(1, 0.2, random), long: vary(1, 0.15, random) };
}

/** Which of `n` versions, for each `key` anything but the one of the last time. */
export function versions(random = Math.random): (key: string, n: number) => number {
  const last = new Map<string, number>();
  return (key, n) => {
    const before = last.get(key);
    let next = Math.floor(random() * (before === undefined ? n : n - 1));
    if (before !== undefined && next >= before) next++;
    last.set(key, next);
    return next;
  };
}
