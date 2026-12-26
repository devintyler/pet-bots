// A short burst in a made-up language that gives the impression of a line, instead of saying it. The owner reads far
// faster than a creature can talk, so the voice is the sound of somebody talking and not the words: a few invented words
// with clear gaps between them, each a run of one to three punchy syllables. No letter is ever sounded out, and no
// word of the line can be heard. What stays of the line: how many sentences, whether it asks, calls or trails off, and the
// feeling. The same word of a line always becomes the same invented word for the same creature, so one can get to know them.
import type { Feel } from '../../shared/verbs.ts';
import { hash, mannerOf } from '../babble.ts';
import type { Sound, Voice, Vowel } from '../babble.ts';
import { MOOD, sentences, TUNES } from './way.ts';
import type { Said, Way } from './way.ts';

/** One way of making the blend. */
export type Take = {
  id: string;
  name: string;
  about: string;
  engine: 'today' | 'made'; // today's voice from the game (voices.ts), or the made voice with real consonants (grown.ts)
  onsets: string; // the consonants a syllable may begin with: one that is there twice comes twice as often
  bare: number; // how often a syllable begins with no consonant
  tails: string; // the consonants a word may end on
  closed: number; // how often a word does end on one
  long: number; // how long a syllable is, times the creature's own
  crisp: number; // how much of its time a syllable sounds
  gap: number; // the pause between two words, in syllables
  more: number; // how many syllables fit, times what the length setting allows
};
export const TAKES: Take[] = [
  { id: 'A', name: 'Today’s voice in bursts', about: 'Today’s voice from the game, unchanged in sound. New: few invented words, short syllables, clear gaps, no breath noise.', engine: 'today', onsets: 'mnlwbdptk', bare: 0.2, tails: '', closed: 0, long: 1, crisp: 0.72, gap: 1.3, more: 1 },
  { id: 'B', name: 'Soft babble', about: 'The made voice with real but gentle consonants: m, n, l, w, b, d. Round and cute.', engine: 'made', onsets: 'mmnnllwbd', bare: 0.15, tails: 'n', closed: 0.2, long: 1.05, crisp: 0.85, gap: 1.2, more: 1 },
  { id: 'C', name: 'Crisp', about: 'The made voice with hard beginnings: p, t, k, b, d, g. Shorter syllables, some words shut on k or t. The punchiest.', engine: 'made', onsets: 'pttkkbdg', bare: 0.05, tails: 'ktn', closed: 0.4, long: 0.85, crisp: 0.72, gap: 1.5, more: 1 },
  { id: 'D', name: 'Patter', about: 'The made voice, quick: about half as many syllables again in the same time, in tight little words. Nearest to animal-village talk.', engine: 'made', onsets: 'mnlwbdptk', bare: 0.1, tails: 'n', closed: 0.15, long: 0.62, crisp: 0.82, gap: 1.6, more: 1.5 },
];
/** How long a burst is: the most syllables it may have, whatever the line. */
export const SIZES = { glimpse: 4, short: 7, fuller: 12 } as const;
export type Size = keyof typeof SIZES;

const lettersOf = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/**
 * The invented word a creature has for a word of the line. From luck that depends only on the creature, the take and the
 * word, never on the word's letters one by one: nothing of how the word sounds comes through.
 */
export function invented(word: string, who: string, take: Take, syllables: number): string[] {
  // Each creature likes some sounds better: its talk has a colour of its own.
  const favourite = (all: string, what: string) => [...all].filter((_, i) => hash(`${who} likes ${what} ${all[i]}${i}`) > 0.3).join('') || all;
  const onsets = favourite(take.onsets, 'onset'), vowels = favourite('aaeiioou', 'vowel');
  const made: string[] = [];
  for (let i = 0; i < syllables; i++) {
    const luck = (what: string, again = 0) => hash(`${who} ${take.id} ${lettersOf(word)} ${i} ${what} ${again}`);
    let syllable = '';
    // not the same syllable twice in a row: that would be a stutter
    for (let again = 0; again < 4 && (!syllable || syllable === made[i - 1]); again++) {
      const onset = luck('bare', again) < take.bare ? '' : onsets[Math.floor(luck('onset', again) * onsets.length)];
      syllable = onset + vowels[Math.floor(luck('vowel', again) * vowels.length)];
    }
    if (i === syllables - 1 && take.tails && luck('closed') < take.closed) syllable += take.tails[Math.floor(luck('tail') * take.tails.length)];
    made.push(syllable);
  }
  return made;
}

/** The burst for a line: which invented syllable sounds when, how high and how long. `most` is the most syllables (SIZES). */
export function burst(words: string, way: Way, feel: Feel, who: string, take: Take, most: number): Said[] {
  const [up, fast, loud, lively] = MOOD[feel];
  most = Math.round(most * take.more);
  const all = sentences(words).map((sentence) => ({ sentence, words: sentence.split(/[^\p{L}\p{N}'’]+/u).filter((w) => lettersOf(w)) })).filter((s) => s.words.length);
  if (!all.length) return [];
  // How many invented words: about one for every 1.7 syllables. Each sentence keeps at least one, as long as there are enough;
  // with too few, the first sentences and the last one stay.
  const wanted = Math.max(1, Math.min(Math.round(most / 1.7), all.reduce((sum, s) => sum + s.words.length, 0)));
  const kept = all.length <= wanted ? all : [...all.slice(0, wanted - 1), all.at(-1)!];
  const total = kept.reduce((sum, s) => sum + s.words.length, 0);
  let left = wanted - kept.length;
  const counts = kept.map((s) => {
    const extra = Math.min(left, s.words.length - 1, Math.round(((wanted - kept.length) * s.words.length) / total));
    left -= extra;
    return 1 + extra;
  });
  // Which words of the sentence they stand for (evenly spread, the last one always), and how many syllables each has.
  const plan = kept.map((s, n) => {
    const from = Array.from({ length: counts[n] }, (_, j) => s.words[counts[n] === 1 ? s.words.length - 1 : Math.round((j * (s.words.length - 1)) / (counts[n] - 1))]);
    return from.map((word, j) => ({ word, syllables: 1 + (hash(`${who} ${lettersOf(word)} two`) < 0.6 ? 1 : 0) + (lettersOf(word).length > 5 && hash(`${who} ${lettersOf(word)} three`) < 0.5 ? 1 : 0), j }));
  });
  // Never more than `most`: the longest words lose a syllable first, from the end of the line.
  for (let sum = plan.flat().reduce((a, w) => a + w.syllables, 0); sum > most; sum--) {
    const longest = plan.flat().reduce((a, w) => (w.syllables >= a.syllables ? w : a));
    if (longest.syllables === 1) break;
    longest.syllables--;
  }

  const beat = (way.long * 1.25 * take.long) / fast;
  const said: Said[] = [];
  let time = 0;
  kept.forEach(({ sentence }, n) => {
    const asks = sentence.includes('?'), calls = sentence.includes('!'), trails = /\.\.|…/.test(sentence);
    const count = plan[n].reduce((sum, w) => sum + w.syllables, 0);
    const register = (hash(`${who} ${sentence} register`) - 0.5) * 3; // no two sentences begin at the same height
    let i = 0;
    plan[n].forEach(({ word, syllables }, w) => {
      const lastWord = w === plan[n].length - 1;
      invented(word, who, take, syllables).forEach((text, k) => {
        const luck = (what: string) => hash(`${who} ${sentence} ${i} ${what}`);
        const t = count > 1 ? i / (count - 1) : 1, last = i === count - 1;
        let steps = up + register + way.range * lively * TUNES[way.tune](t, w) + way.hop * (luck('hop') * 2 - 1) + (k === 0 ? way.stress + 1 : 0);
        if (asks && lastWord) steps += 2 + 4 * (syllables > 1 ? k / (syllables - 1) : 1); // a question climbs through its last word
        if (calls) steps += 2;
        if (trails) steps -= 4 * t;
        // the first syllable of a word is the strong one: a little longer, higher and louder
        const long = beat * way.rhythm[i % way.rhythm.length] * (k === 0 ? 1.12 : 1) * (last ? (trails ? 1.9 : 1.4) : 1) * (count === 1 ? 1.6 : 1); // a lone "mm" is held
        said.push({
          text,
          at: time,
          long: long * (last ? Math.max(take.crisp, 0.9) : take.crisp),
          steps,
          bend: last ? (asks ? 4 : trails ? -4 : -2) : (luck('bend') - 0.6) * 2 * lively,
          loud: Math.min(1, loud * (k === 0 ? 1 : 0.8) * (calls ? 1.15 : 1) * (trails ? 1 - 0.4 * t : 1)),
        });
        time += long;
        i++;
      });
      time += beat * take.gap * (0.7 + 0.3 * way.gap);
    });
    time += beat * (1 + hash(`${who} ${sentence} breath`));
  });
  return said;
}

/** What was said, to read: syllables of a word joined, sentences with their signs. */
export function written(words: string, way: Way, who: string, take: Take, most: number): string {
  const said = burst(words, way, 'calm', who, take, most);
  let text = '';
  said.forEach((s, i) => {
    const gap = i ? s.at - (said[i - 1].at + said[i - 1].long) : 0, beat = (way.long * 1.25 * take.long);
    text += (i === 0 ? '' : gap > beat * (take.gap * (0.7 + 0.3 * way.gap) + 0.9) ? ' / ' : gap > beat * 0.5 ? ' ' : '') + s.text;
  });
  return text;
}

/** The burst for today's voice from the game (voices.ts): the same syllables as its kind of sounds, with no breath in them. */
export function forToday(said: readonly Said[], voice: Voice, who: string, way: Way): Sound[] {
  const manner = mannerOf(who || voice.kind);
  return said.map((s) => ({
    at: s.at, long: s.long, loud: s.loud, bend: s.bend * 1.5,
    high: Math.min(2600, Math.max(66, way.today * 2 ** (s.steps / 12))),
    vowel: (/[aeiou]/.exec(s.text)?.[0] ?? 'a') as Vowel,
    start: /^[ptkbdg]/.test(s.text) ? 'pop' : 'soft', // today's voice has a puff of air for these; its "hiss" is left out
    mouth: manner.mouth, breath: 0, shake: 0, rough: 0, second: manner.second,
  }));
}
