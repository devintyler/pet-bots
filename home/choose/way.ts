// Each creature's own way of talking, whatever it says: pitch, speed, melody, rhythm and pauses, from its voice and its
// name, so it stays itself for ever (`wayOf`). And what a feeling does to it. Only sums: burst.ts decides what is said,
// grown.ts and voices.ts make the sound.
import type { Feel } from '../../shared/verbs.ts';
import { hash, mannerOf } from '../babble.ts';
import type { Manner, Voice } from '../babble.ts';

/** One syllable being said. */
export type Said = {
  text: string; // as it would be written: "ta", "min", "o"
  at: number; // seconds from the start
  long: number; // seconds
  steps: number; // halftones above the creature's own pitch
  bend: number; // halftones it glides while it sounds: above 0 upwards
  loud: number; // 0 to 1
};

/** How one creature talks, whatever it says. */
export type Way = {
  hz: number; // its own pitch
  today: number; // the middle of today's voice in the game, in Hz (babble.ts)
  long: number; // seconds for a syllable, before the take and the feeling have their say
  tune: Manner['tune']; // the melody of a sentence
  range: number; // how strongly a sentence has that melody, in halftones
  span: number; // halftones: the pitch never moves further than this within one sentence, whatever the melody, the feeling or a question ask for
  hop: number; // halftones a syllable may jump up or down by luck
  stress: number; // halftones the first syllable of a word sits higher
  rhythm: readonly number[]; // how long the syllables are, in turn
  gap: number; // how long its pauses between words are: 0.8 short, 2 long
};

/** The middle of each kind of voice, in Hz, as in babble.ts (which does not hand it out). */
const RANGE: Record<Voice['kind'], [number, number]> = { chirp: [430, 1150], coo: [215, 560], squeak: [520, 1300], hum: [130, 400], growl: [85, 230], chime: [430, 1100] };
const RHYTHMS: Record<Manner['rhythm'], readonly number[]> = { even: [1], skips: [1.25, 0.8], gallops: [0.82, 0.82, 1.36], drawls: [1, 1.1, 1.25] };
/**
 * Where creatures talk, in Hz: from a low man's speaking voice to a high woman's. Nothing bird-like and nothing too deep, and
 * all of it carries on a small speaker, since what a mouth adds lies above 300 Hz at every pitch here.
 */
export const LOWEST = 125, HIGHEST = 340;

export function wayOf(voice: Voice, who: string): Way {
  const manner = mannerOf(who || voice.kind), luck = (what: string) => hash(`${who || voice.kind} letters ${what}`); // "letters": the word stays, or every creature's way would change
  const [low, high] = RANGE[voice.kind];
  const today = low * (high / low) ** voice.pitch * 2 ** (manner.shift / 12);
  // Today's voices go from 85 to 1300 Hz. The same order is kept (who is higher stays higher) inside the span where people talk.
  const where = Math.max(0, Math.min(1, Math.log(today / 90) / Math.log(1300 / 90)));
  return {
    hz: LOWEST * (HIGHEST / LOWEST) ** where,
    today,
    long: 0.215 - 0.055 * voice.speed, // 4.7 to 6.3 syllables a second, as people talk; a quick creature is the quicker
    tune: manner.tune,
    range: 2.5 + 4.5 * luck('range'),
    span: 3 + 3 * luck('span'),
    hop: 0.3 + 2 * luck('hop'),
    stress: 0.5 + 2.5 * luck('stress'),
    rhythm: RHYTHMS[manner.rhythm],
    gap: 0.8 + 1.2 * luck('gap'),
  };
}

/** What a feeling does: halftones up, how fast, how loud, and how far the melody swings. Smaller steps than in babble.ts. */
export const MOOD: Record<Feel, [up: number, fast: number, loud: number, lively: number]> = {
  calm: [0, 1, 0.8, 1], happy: [2, 1.12, 0.95, 1.4], joy: [4, 1.28, 1, 1.8], love: [1, 0.8, 0.7, 1.1], curious: [2, 0.95, 0.8, 1.4], surprised: [5, 1.2, 1, 1.7],
  proud: [-2, 0.85, 1, 1.2], shy: [2, 0.9, 0.5, 0.6], sad: [-3, 0.66, 0.6, 0.6], scared: [4, 1.4, 0.75, 0.9], cross: [-3, 1.15, 1, 0.7], sleepy: [-4, 0.62, 0.5, 0.4],
};
/** The line of the melody through a sentence, from -0.5 to 0.5. `t` runs from 0 to 1, `word` counts the words. */
export const TUNES: Record<Manner['tune'], (t: number, word: number) => number> = {
  falls: (t) => 0.5 - t,
  climbs: (t) => 0.8 * (t - 0.5),
  hangs: (t) => Math.sin(Math.PI * t) - 0.6,
  bounces: (t, word) => (word % 2 ? 0.35 : -0.2) - 0.3 * t,
  rolls: (t, word) => 0.45 * Math.sin(word * 1.9 + 1) - 0.25 * t,
};
/** The sentences of a text, each with the signs at its end. */
export const sentences = (words: string): string[] => words.match(/[^.!?…~]+[.!?…~]*/g)?.map((x) => x.trim()).filter(Boolean) ?? [];

/** How long it all takes, in seconds. */
export const lengthOf = (said: readonly { at: number; long: number }[]): number => said.reduce((end, s) => Math.max(end, s.at + s.long), 0);

