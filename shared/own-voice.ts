// What the owner may change of one creature's voice on its own page: a little higher or lower, a little quicker or slower.
// Both are measured from the voice as it was before the first change, so that change after change never walks away from it.
// The page uses these sums to let you hear a setting, and the world to keep it: they must give the same.
import type { Tuned } from './creature.ts';

/** `pitch`: halftones up or down. `speed`: times. A way of 0 and 1 is the voice as it was. */
export const OWN_VOICE = { pitch: { most: 3, step: 0.5 }, speed: { least: 0.85, most: 1.15, step: 0.05 } } as const;
export type Way = { pitch: number; speed: number };
export const AS_IT_WAS: Way = { pitch: 0, speed: 1 };

/** A voice that nobody has tuned, written out (the same as AS_IS in home/babble.ts). */
export const UNTUNED: Tuned = { pitch: 0, speed: 1, gaps: 1, melody: 1, variety: 0, bright: 0, punch: 0 };

const two = (n: number) => Math.round(n * 100) / 100;
const within = (n: number, least: number, most: number) => Math.min(most, Math.max(least, n));

/** The setting of a voice that goes this way from how it was. The limits are those of `Tuned`. */
export const gone = (was: Tuned, way: Way): Tuned => ({ ...was, pitch: two(within(was.pitch + way.pitch, -14, 14)), speed: two(within(was.speed * way.speed, 0.6, 1.6)) });

/** Where on the two sliders a setting stands. */
export const wayOf = (was: Tuned, is: Tuned): Way => ({
  pitch: two(within(is.pitch - was.pitch, -OWN_VOICE.pitch.most, OWN_VOICE.pitch.most)),
  speed: two(within(is.speed / was.speed, OWN_VOICE.speed.least, OWN_VOICE.speed.most)),
});
