// A gust as it passes: where its front is and how hard it blows, so that the scenery, the things and the creatures all
// feel it in the same moment. Times are seconds on the watcher's clock.
import { clamp } from '../ink/maths.ts';

export const CROSSES = 1.2; // from where the finger began to where it ended
export const LASTS = 2.8; // what it has passed goes on swinging, and settles
export const REACH = 0.8; // it is felt this far beyond its two ends

export type Gust = { from: number; to: number };
/** A short swipe blows a little way all the same. */
export const gustOf = (from: number, to: number): Gust => ({ from, to: from + (Math.sign(to - from) || 1) * Math.max(Math.abs(to - from), 2) });
export const wayOf = ({ from, to }: Gust): 1 | -1 => (to < from ? -1 : 1);
export const frontAt = ({ from, to }: Gust, age: number): number => from + ((to - from) * age) / CROSSES;
export const strengthAt = (age: number): number => clamp((LASTS - age) / (LASTS - CROSSES), 0, 1);
/** Does it reach this x, and has its front come there? */
export function reached(g: Gust, age: number, x: number): boolean {
  const way = wayOf(g);
  return x >= Math.min(g.from, g.to) - REACH && x <= Math.max(g.from, g.to) + REACH && way * (frontAt(g, age) - x) >= 0;
}
