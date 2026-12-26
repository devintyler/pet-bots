// A burst in a made-up language that gives the impression of a line, instead of saying it. The owner reads far faster
// than a creature can talk, so the voice is the sound of somebody talking and not the words: a few invented words with
// gaps between them, each a run of two to four syllables. No letter is ever sounded out, and no word of the line can be
// heard. What stays of the line: how many sentences, whether it asks, calls or trails off, and the feeling. The same word
// of a line always becomes the same invented word for the same creature, so one can get to know them.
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
  vowels: string[]; // what a syllable may have in its middle: "ai" glides from a to i
  closed: number; // how often a word ends on "n"
  long: number; // how long a syllable is, times the creature's own
  crisp: number; // how much of its time a syllable sounds
  gap: number; // the pause between two words, in syllables
  lilt: number; // how uneven the syllables of a word are: 0 all alike, 1 long and short ones
};
const PLAIN = ['a', 'a', 'e', 'i', 'i', 'o', 'o', 'u'];
export const TAKES: Take[] = [
  { id: 'A', name: 'Today’s voice, flowing', about: 'Today’s voice from the game, unchanged in sound, without breath noise. Words of two to four syllables, with soft, short gaps.', engine: 'today', onsets: 'mnlwbdptk', bare: 0.15, vowels: PLAIN, closed: 0, long: 1, crisp: 0.93, gap: 0.7, lilt: 0.3 },
  { id: 'D', name: 'Patter, slower', about: 'Round 4’s patter (the made voice, mixed consonants) at a talking pace.', engine: 'made', onsets: 'mnlwbdptk', bare: 0.1, vowels: PLAIN, closed: 0.12, long: 1, crisp: 0.9, gap: 0.9, lilt: 0.3 },
  { id: 'E', name: 'Patter, rounder', about: 'The made voice with more glides (w, y, l, r) and vowels that slide (ai, oi, ou). Meant to be the least like English.', engine: 'made', onsets: 'wyylrrbdptkn', bare: 0.12, vowels: [...PLAIN, 'ai', 'oi', 'ou', 'au', 'ia', 'ua'], closed: 0, long: 1.05, crisp: 0.94, gap: 0.8, lilt: 0.4 },
  { id: 'F', name: 'Patter, lilting', about: 'The made voice with long and short syllables in every word, and a little more air between words.', engine: 'made', onsets: 'mnlwybdptkr', bare: 0.12, vowels: [...PLAIN, 'ai', 'ou'], closed: 0.1, long: 0.95, crisp: 0.88, gap: 1.1, lilt: 1 },
];
/** How long a burst is: the most syllables it may have, whatever the line. */
export const SIZES = { fuller: 12, longer: 16, longest: 22 } as const;
export type Size = keyof typeof SIZES;
/** How fast: times the creature's own pace. */
export const PACES = { easy: 1.2, middle: 1, brisk: 0.82 } as const;
export type Pace = keyof typeof PACES;

const lettersOf = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/**
 * The invented word a creature has for a word of the line. From luck that depends only on the creature, the take and the
 * word, never on the word's letters one by one: nothing of how the word sounds comes through.
 */
export function invented(word: string, who: string, take: Take, syllables: number): string[] {
  // Each creature likes some sounds better, so its talk has a colour of its own: but it keeps enough of them not to repeat itself.
  const onsets = [...take.onsets].filter((c, i) => hash(`${who} likes onset ${c}${i}`) > 0.25), vowels = take.vowels.filter((v, i) => hash(`${who} likes vowel ${v}${i}`) > 0.2);
  const from = new Set(onsets).size >= 5 ? onsets : [...take.onsets], middles = new Set(vowels).size >= 4 ? vowels : take.vowels;
  const made: string[] = [];
  let before = '';
  for (let i = 0; i < syllables; i++) {
    const luck = (what: string, again = 0) => hash(`${who} ${take.id} ${lettersOf(word)} ${i} ${what} ${again}`);
    let onset = '', vowel = '';
    // Never the same consonant twice running, and never the same vowel after it either: "gogo" and "mama" are what made
    // the last round sound like a stutter. A few tries, each with new luck.
    for (let again = 0; again < 6; again++) {
      onset = luck('bare', again) < take.bare && before ? '' : from[Math.floor(luck('onset', again) * from.length)];
      vowel = middles[Math.floor(luck('vowel', again) * middles.length)];
      if (onset !== before && vowel !== made[i - 1]?.replace(/^[^aeiou]+|n$/g, '')) break;
    }
    before = onset;
    made.push(onset + vowel + (i === syllables - 1 && luck('closed') < take.closed && vowel.length === 1 ? 'n' : ''));
  }
  return made;
}

/**
 * The burst for a line: which invented syllable sounds when, how high and how long. `most` is the most syllables (SIZES),
 * `pace` above 1 is slower (PACES).
 */
export function burst(words: string, way: Way, feel: Feel, who: string, take: Take, most: number, pace = 1): Said[] {
  const [up, fast, loud, lively] = MOOD[feel];
  const all = sentences(words).map((sentence) => ({ sentence, words: sentence.split(/[^\p{L}\p{N}'’]+/u).filter((w) => lettersOf(w)) })).filter((s) => s.words.length);
  if (!all.length) return [];
  // How many invented words: about one for every 2.7 syllables. Each sentence keeps at least one, as long as there are enough;
  // with too few, the first sentences and the last one stay.
  const wanted = Math.max(1, Math.min(Math.round(most / 2.7), all.reduce((sum, s) => sum + s.words.length, 0)));
  const kept = all.length <= wanted ? all : [...all.slice(0, wanted - 1), all.at(-1)!];
  const total = kept.reduce((sum, s) => sum + s.words.length, 0);
  let left = wanted - kept.length;
  const counts = kept.map((s, n) => {
    const share = n === kept.length - 1 ? left : Math.round(((wanted - kept.length) * s.words.length) / total);
    const extra = Math.max(0, Math.min(left, s.words.length - 1, share));
    left -= extra;
    return 1 + extra;
  });
  // Which words of the sentence they stand for (evenly spread, the last one always), and how many syllables each has:
  // mostly two or three, now and then one or four.
  const plan = kept.map((s, n) =>
    Array.from({ length: counts[n] }, (_, j) => {
      const word = s.words[counts[n] === 1 ? s.words.length - 1 : Math.round((j * (s.words.length - 1)) / (counts[n] - 1))];
      const luck = hash(`${who} ${lettersOf(word)} how many`);
      return { word, syllables: luck < 0.12 ? 1 : luck < 0.55 ? 2 : luck < 0.88 ? 3 : 4 };
    }),
  );
  // Never more than `most`: the longest words lose a syllable first.
  for (let sum = plan.flat().reduce((a, w) => a + w.syllables, 0); sum > most; sum--) {
    const longest = plan.flat().reduce((a, w) => (w.syllables >= a.syllables ? w : a));
    if (longest.syllables === 1) break;
    longest.syllables--;
  }

  const beat = (way.long * take.long * pace) / fast;
  const said: Said[] = [];
  let time = 0;
  kept.forEach(({ sentence }, n) => {
    const asks = sentence.includes('?'), calls = sentence.includes('!'), trails = /\.\.|…/.test(sentence);
    const count = plan[n].reduce((sum, w) => sum + w.syllables, 0);
    const register = (hash(`${who} ${sentence} register`) - 0.5) * 2; // no two sentences begin at quite the same height
    let i = 0;
    plan[n].forEach(({ word, syllables }, w) => {
      const lastWord = w === plan[n].length - 1;
      invented(word, who, take, syllables).forEach((text, k) => {
        const luck = (what: string) => hash(`${who} ${sentence} ${i} ${what}`);
        const t = count > 1 ? i / (count - 1) : 1, last = i === count - 1;
        // Everything that moves the pitch inside a sentence: its melody, a little luck, the strong first syllable, a question, trailing off.
        let moves = way.range * lively * TUNES[way.tune](t, w) + way.hop * (luck('hop') * 2 - 1) + (k === 0 ? way.stress : 0);
        if (asks && lastWord) moves += 1.5 + 2.5 * (syllables > 1 ? k / (syllables - 1) : 1); // a question climbs through its last word
        if (trails) moves -= 3 * t;
        // ... and all of it together stays inside the creature's own span: it bends towards the edge and never crosses it.
        const steps = 0.6 * up + register + (calls ? 1 : 0) + (way.span / 2) * Math.tanh(moves / (way.span / 2));
        // the first syllable of a word is the strong one; with a lilt, long and short ones take turns
        const turn = take.lilt * [0.22, -0.2, 0.05, -0.12][k % 4] + (1 - take.lilt) * (way.rhythm[i % way.rhythm.length] - 1) * 0.5;
        const long = beat * (1 + turn) * (k === 0 ? 1.08 : 1) * (last ? (trails ? 1.8 : 1.35) : k === syllables - 1 ? 1.12 : 1) * (count === 1 ? 1.4 : 1);
        said.push({
          text,
          at: time,
          long: long * (k === syllables - 1 ? Math.max(take.crisp, 0.95) : take.crisp),
          steps,
          bend: last ? (asks ? 2 : trails ? -2.5 : -1.5) : (luck('bend') - 0.55) * 1.2,
          loud: Math.min(1, loud * (k === 0 ? 1 : 0.85) * (calls ? 1.12 : 1) * (trails ? 1 - 0.4 * t : 1)),
        });
        time += long;
        i++;
      });
      time += beat * take.gap * (0.7 + 0.3 * way.gap);
    });
    time += beat * (0.9 + 0.8 * hash(`${who} ${sentence} breath`));
  });
  return said;
}

/** What was said, to read: the syllables of a word joined, and a stroke between sentences. */
export function written(words: string, way: Way, who: string, take: Take, most: number): string {
  const said = burst(words, way, 'calm', who, take, most), beat = way.long * take.long, word = take.gap * (0.7 + 0.3 * way.gap);
  return said.map((s, i) => {
    const gap = i ? s.at - (said[i - 1].at + said[i - 1].long) : 0;
    return (i === 0 ? '' : gap > beat * (word + 0.7) ? ' / ' : gap > beat * word * 0.8 ? ' ' : '') + s.text;
  }).join('');
}

/**
 * The burst for today's voice from the game (voices.ts): the same syllables as its kind of sounds, with no breath in them,
 * and at the pitch this creature talks at here, not today's (which goes up to a bird's and down to a rumble).
 */
export function forToday(said: readonly Said[], voice: Voice, who: string, way: Way): Sound[] {
  const manner = mannerOf(who || voice.kind);
  return said.map((s) => ({
    at: s.at, long: s.long, loud: s.loud, bend: s.bend,
    high: way.hz * 2 ** (s.steps / 12),
    vowel: (/[aeiou]/.exec(s.text)?.[0] ?? 'a') as Vowel,
    start: /^[ptkbd]/.test(s.text) ? 'pop' : 'soft', // today's voice has a puff of air for these; its "hiss" is left out
    mouth: manner.mouth, breath: 0, shake: 0, rough: 0, second: manner.second,
  }));
}
