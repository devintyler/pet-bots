// What the moment a heart fills sounds like, as a list of notes (so that it can be tested without sound; `Sounds.heart` plays it).
// Each heart sounds one step higher than the one before, on five notes in which nothing sounds wrong, up through two octaves.
// Heart 1 is a small bright pair; the bigger hearts (3, 6, 9, 10) add a rising run, a chord at the burst and a shower of small
// notes, and the golden tenth shimmers longest. Nothing is recorded: all of it is made by code.
import { BIG_HEARTS } from '../shared/together.ts';

export type HeartNote = { at: number; hz: number; long: number; loud: number };
/** When the heart bursts into small ones, in seconds from the beginning: the page's picture and the chord agree on it. */
export const BURST = 1.5;
const SCALE = [0, 2, 4, 7, 9];
const hz = (key: number) => 440 * 2 ** ((key - 69) / 12); // 69 is the A above the middle C
/** Nothing shrill: a note that would be too high is an octave lower. */
const low = (key: number): number => (key > 98 ? low(key - 12) : key);
/** The key (60 is the middle C) of heart `n` (1 to 10): a step higher for each. */
export const keyOf = (n: number): number => 72 + SCALE[(n - 1) % 5] + 12 * Math.floor((n - 1) / 5);

export function heartNotes(hearts: number): HeartNote[] {
  const key = keyOf(hearts), note = (at: number, k: number, long: number, loud: number): HeartNote => ({ at, hz: hz(low(k)), long, loud });
  const small = [note(0, key, 0.7, 0.2), note(0.13, key + 7, 0.6, 0.14), note(BURST, key + 12, 0.5, 0.1), note(BURST + 0.08, key + 16, 0.45, 0.08), note(BURST + 0.17, key + 19, 0.5, 0.07)];
  if (!BIG_HEARTS.includes(hearts)) return small;
  // A run up to the burst, then the chord and a shower: the golden one has more of both, and one more high shimmer.
  const run = [0, 4, 7, 12].map((step, i) => note(i * 0.28, key - 12 + step, 0.9, 0.12 + 0.03 * i));
  const chord = [0, 4, 7, 12].map((step) => note(BURST, key + step, hearts === 10 ? 3.6 : 2.4, 0.15));
  const drops = Array.from({ length: hearts === 10 ? 12 : 7 }, (_, i) => note(BURST + 0.12 + i * 0.13, key + 12 + SCALE[(i * 3) % 5] + 12 * (i % 2), 0.7, 0.08));
  return [...run, ...chord, ...drops];
}
/** How long it all lasts, in seconds. */
export const heartLength = (hearts: number): number => Math.max(...heartNotes(hearts).map((n) => n.at + n.long));
