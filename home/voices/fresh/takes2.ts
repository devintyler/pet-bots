// The second version: what changed after comparing the first with the game's own voice (Steepwell above all) and
// reading the owner's marks on earlier rounds. The README beside this file says what was learned.
//
// For all four: a higher own pitch, near where the game's Steepwell talks (the body still decides: 380 Hz for the
// smallest, 250 Hz for the largest); a talking pace instead of a racing one; no air or hiss anywhere; no "h", "sh", "g"
// or "uh"; no sound twice running inside a word; a tune that stays within a few semitones; a slightly smaller mouth.
import type { Second, Take } from './speak.ts';

const common: Second = { hz: [380, 250], mouth: 1.05, soft: 0, hollow: 0, bounce: 0.3, lean: 0.5, pop: 0.6, shut: 0.75, span: 4.5 };

/** The nearest to a small person talking: a flowing line with a speaking tune. */
const chatter: Take = {
  id: 'chatter2',
  name: 'Chatter',
  about: 'A small voice talking: flowing, with a speaking tune.',
  beat: 175,
  letters: 2.7,
  inWord: 3,
  inLine: 14,
  onsets: { l: 2.5, n: 2, m: 1.5, w: 2, j: 2, r: 2.5, b: 2, d: 2, p: 1.5, t: 2, k: 2, '': 1.2 },
  vowels: { a: 3, e: 2.5, i: 3, o: 2.5, u: 2 },
  pairs: 0.15,
  codas: 0.1,
  tune: 'speech',
  range: 0.85,
  glide: 50,
  last: 1.4,
  tilt: 2400,
  breath: 0,
  ring: 1,
  dip: 0.45,
  next: { ...common, soft: 0.15 },
};

/** What the game's Steepwell does, without its silences: a round, hollow tone, and every syllable a little note. */
const bounce: Take = {
  id: 'bounce',
  name: 'Bounce',
  about: 'Round little notes, one a syllable, like Steepwell today but joined up.',
  beat: 188,
  letters: 2.7,
  inWord: 3,
  inLine: 12,
  onsets: { p: 2.5, b: 2.5, t: 2, d: 2, k: 1.5, m: 1.5, n: 1.5, l: 2, w: 2, j: 1.5, r: 1.5, '': 0.8 },
  vowels: { a: 3, i: 3, u: 2.5, o: 3, e: 2 },
  pairs: 0.08,
  codas: 0,
  tune: 'notes',
  range: 1,
  glide: 26,
  last: 1.35,
  tilt: 2600,
  breath: 0,
  ring: 0.9,
  dip: 0.75,
  next: { ...common, soft: 0.6, hollow: 0.5, bounce: 1, mouth: 1.1 },
};

/** Quicker and lighter: short syllables, each on its own pitch. The nearest to Animal Crossing that is not a race. */
const patter: Take = {
  id: 'patter2',
  name: 'Patter',
  about: 'Quicker and lighter: short syllables, each on its own pitch.',
  beat: 150,
  letters: 2.2,
  inWord: 4,
  inLine: 16,
  onsets: { t: 2, k: 2, p: 1.5, b: 2, d: 2, n: 2, m: 1.5, l: 2, r: 2.5, w: 1.5, j: 1.5, '': 1 },
  vowels: { a: 3, e: 3, i: 3, o: 3, u: 2 },
  pairs: 0,
  codas: 0.05,
  tune: 'reset',
  range: 0.75,
  glide: 16,
  last: 1.35,
  tilt: 2400,
  breath: 0,
  ring: 1,
  dip: 0.7,
  next: { ...common, soft: 0.3, bounce: 0.6 },
};

/** The softest: mostly vowels and glides, sliding into each other. */
const coo: Take = {
  id: 'coo2',
  name: 'Coo',
  about: 'The softest: mostly vowels, sliding into each other.',
  beat: 205,
  letters: 3.4,
  inWord: 3,
  inLine: 10,
  onsets: { l: 3, w: 3, j: 2.5, n: 2, m: 1.5, r: 1.5, b: 1.5, d: 1, '': 1.5 },
  vowels: { o: 3, u: 3, a: 2, i: 1.5, e: 1.5 },
  pairs: 0.3,
  codas: 0.1,
  tune: 'speech',
  range: 0.7,
  glide: 85,
  last: 1.45,
  tilt: 2000,
  breath: 0,
  ring: 1.1,
  dip: 0.2,
  next: { ...common, soft: 0.45, hollow: 0.25, bounce: 0.15 },
};

export const SECOND: Take[] = [chatter, bounce, patter, coo];
