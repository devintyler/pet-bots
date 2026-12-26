// The first version of the fresh voices: four clearly different ways of talking, written before looking at the game's
// own voice. They stay as they were, to compare against; what came after is in `takes2.ts`.
import type { Take } from './speak.ts';

/** Quick separate little syllables, each on its own note: the nearest to the patter of Animal Crossing. */
const patter: Take = {
  id: 'patter',
  name: 'Patter',
  about: 'Quick little syllables, each on its own note.',
  beat: 92,
  letters: 2,
  inWord: 4,
  inLine: 18,
  onsets: { b: 3, d: 3, g: 2, m: 3, n: 3, l: 2, w: 2, j: 2, r: 2, k: 1.5, t: 1.5, p: 1.5, h: 0.5, '': 1.5 },
  vowels: { a: 3, e: 3, i: 3, o: 3, u: 2, y: 1 },
  pairs: 0,
  codas: 0,
  tune: 'reset',
  range: 1,
  glide: 14,
  last: 1.35,
  tilt: 2300,
  breath: 0.2,
  ring: 1,
  dip: 0.8,
};

/** Flowing made-up speech with a speaking tune: stress, a line that drifts down, questions that rise. */
const chatter: Take = {
  id: 'chatter',
  name: 'Chatter',
  about: 'Flowing made-up speech with a speaking tune.',
  beat: 135,
  letters: 2.7,
  inWord: 3,
  inLine: 13,
  onsets: { m: 3, n: 3, l: 3, w: 2, j: 2, b: 2.5, d: 2.5, g: 1.5, r: 2, k: 1.2, t: 1.2, p: 1.2, h: 0.8, x: 0.6, '': 1.5 },
  vowels: { a: 3, e: 2.5, i: 3, o: 2.5, u: 2, y: 1.5 },
  pairs: 0.18,
  codas: 0.15,
  tune: 'speech',
  range: 1,
  glide: 45,
  last: 1.45,
  tilt: 2400,
  breath: 0.25,
  ring: 1,
  dip: 0.45,
};

/** Soft and round, mostly vowels, gliding from one to the next. */
const coo: Take = {
  id: 'coo',
  name: 'Coo',
  about: 'Soft and round, mostly vowels, gliding.',
  beat: 165,
  letters: 3.4,
  inWord: 3,
  inLine: 10,
  onsets: { m: 3, n: 3, l: 3, w: 3, j: 2, b: 1, d: 1, '': 1.5 },
  vowels: { a: 2, e: 1, i: 1.5, o: 3.5, u: 3, y: 1 },
  pairs: 0.28,
  codas: 0.15,
  tune: 'speech',
  range: 0.8,
  glide: 80,
  last: 1.5,
  tilt: 1800,
  breath: 0.45,
  ring: 1.15,
  dip: 0.2,
};

/** Even syllables that step along a five-note scale, the pitch standing still on each: nearer to Tomodachi Life. */
const singsong: Take = {
  id: 'singsong',
  name: 'Singsong',
  about: 'Even syllables stepping along a little scale.',
  beat: 125,
  letters: 2.5,
  inWord: 4,
  inLine: 14,
  onsets: { n: 3, m: 2.5, l: 1, d: 2, b: 2, p: 1.5, t: 2, k: 2.5, j: 1.5, w: 1.5, r: 2.5, h: 1, '': 1.5 },
  vowels: { a: 3, i: 3, u: 2.5, e: 2.5, o: 3 },
  pairs: 0,
  codas: 0.1,
  tune: 'steps',
  range: 1,
  glide: 22,
  last: 1.3,
  tilt: 2600,
  breath: 0.1,
  ring: 0.9,
  dip: 0.6,
};

export const FIRST: Take[] = [patter, chatter, coo, singsong];
