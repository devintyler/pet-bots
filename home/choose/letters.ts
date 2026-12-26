// Talking in letters: every letter of what is said gets one short sound, quickly one after the other, and a word is a
// little run of them. This file works out which letter sounds when, how high and how long (`spell`), and each creature's
// own way of doing it (`wayOf`). Only sums: the sound itself comes from a recording (`sayLetters`) or is made (grown.ts).
import type { Feel } from '../../shared/verbs.ts';
import { hash, mannerOf, syllables } from '../babble.ts';
import type { Manner, Voice } from '../babble.ts';
import type { Bank } from './cut.ts';
import { faster, soften, within } from './samples.ts';

/** One letter being said (or one syllable, for a voice that talks in syllables). */
export type Said = {
  text: string; // a to z or 0 to 9; or a syllable as it is written
  at: number; // seconds from the start
  long: number; // seconds
  steps: number; // halftones above the creature's own pitch
  bend: number; // halftones it glides while it sounds: above 0 upwards
  loud: number; // 0 to 1
};

/** How one creature talks in letters, whatever it says: from its voice and its name, so it stays itself for ever. */
export type Way = {
  hz: number; // its own pitch
  long: number; // seconds for a letter
  tune: Manner['tune']; // the melody of a sentence
  range: number; // halftones that melody spans
  hop: number; // halftones a letter may jump up or down by luck
  stress: number; // halftones the first letter of a word sits higher
  rhythm: readonly number[]; // how long the letters are, in turn
  vowels: number; // how much longer it holds a vowel than a consonant
  gap: number; // the pause between two words, in letters
  crisp: number; // how much of its time a letter sounds: below 1 there is a little air after each
};

/** The middle of each kind of voice, in Hz, as in babble.ts (which does not hand it out). */
const RANGE: Record<Voice['kind'], [number, number]> = { chirp: [430, 1150], coo: [215, 560], squeak: [520, 1300], hum: [130, 400], growl: [85, 230], chime: [430, 1100] };
const RHYTHMS: Record<Manner['rhythm'], readonly number[]> = { even: [1], skips: [1.25, 0.8], gallops: [0.82, 0.82, 1.36], drawls: [1, 1.1, 1.25] };
/** Letters need a pitch at which a mouth can still be heard: from a low talker to a very small one. */
const LOWEST = 150, HIGHEST = 520;

export function wayOf(voice: Voice, who: string): Way {
  const manner = mannerOf(who || voice.kind), luck = (what: string) => hash(`${who || voice.kind} letters ${what}`);
  const [low, high] = RANGE[voice.kind];
  const today = low * (high / low) ** voice.pitch * 2 ** (manner.shift / 12);
  // Today's voices go from 85 to 1300 Hz. Above about 600 a voice is a whistle with no mouth in it, so the same order is
  // kept (who is higher stays higher) inside the span where talking sounds like talking.
  const where = Math.max(0, Math.min(1, Math.log(today / 90) / Math.log(1300 / 90)));
  return {
    hz: LOWEST * (HIGHEST / LOWEST) ** where,
    long: 0.105 - 0.045 * voice.speed,
    tune: manner.tune,
    range: 2.5 + 4.5 * luck('range'),
    hop: 0.3 + 2 * luck('hop'),
    stress: 0.5 + 2.5 * luck('stress'),
    rhythm: RHYTHMS[manner.rhythm],
    vowels: 1 + 0.45 * luck('vowels'),
    gap: 0.8 + 1.2 * luck('gap'),
    crisp: 0.8 + 0.2 * luck('crisp'),
  };
}

/** What a feeling does: halftones up, how fast, how loud, and how far the melody swings. Smaller steps than in babble.ts. */
const MOOD: Record<Feel, [up: number, fast: number, loud: number, lively: number]> = {
  calm: [0, 1, 0.8, 1], happy: [2, 1.12, 0.95, 1.4], joy: [4, 1.28, 1, 1.8], love: [1, 0.8, 0.7, 1.1], curious: [2, 0.95, 0.8, 1.4], surprised: [5, 1.2, 1, 1.7],
  proud: [-2, 0.85, 1, 1.2], shy: [2, 0.9, 0.5, 0.6], sad: [-3, 0.66, 0.6, 0.6], scared: [4, 1.4, 0.75, 0.9], cross: [-3, 1.15, 1, 0.7], sleepy: [-4, 0.62, 0.5, 0.4],
};
/** The line of the melody through a sentence, from -0.5 to 0.5. `t` runs from 0 to 1, `word` counts the words. */
const TUNES: Record<Manner['tune'], (t: number, word: number) => number> = {
  falls: (t) => 0.5 - t,
  climbs: (t) => 0.8 * (t - 0.5),
  hangs: (t) => Math.sin(Math.PI * t) - 0.6,
  bounces: (t, word) => (word % 2 ? 0.35 : -0.2) - 0.3 * t,
  rolls: (t, word) => 0.45 * Math.sin(word * 1.9 + 1) - 0.25 * t,
};
const MOST = 160; // letters: nobody goes on for longer

/** The sentences of a text, each with the signs at its end. */
export const sentences = (words: string): string[] => words.match(/[^.!?…~]+[.!?…~]*/g)?.map((x) => x.trim()).filter(Boolean) ?? [];

/**
 * Which letter sounds when. The same words from the same creature always come out the same.
 * `by` syllables, the same melody and rhythm are laid over the syllables of each word instead, each 1.7 times as long as a letter.
 */
export function spell(words: string, way: Way, feel: Feel = 'calm', who = '', by: 'letters' | 'syllables' = 'letters'): Said[] {
  const [up, fast, loud, lively] = MOOD[feel];
  const letter = way.long / fast, beat = letter * (by === 'letters' ? 1 : 1.7); // pauses stay as long as they are for letters
  const said: Said[] = [];
  let time = 0;
  sentences(words).forEach((sentence, n) => {
    const asks = sentence.includes('?'), calls = sentence.includes('!'), trails = /\.\.|…/.test(sentence);
    // a comma is a pause; everything else that is not a letter or a number only parts words
    const parts = sentence.replace(/[,;:—–]/g, ' , ').split(/[^\p{L}\p{N},]+/u).filter(Boolean);
    const letters = (word: string) => [...word.toLowerCase().normalize('NFD')].filter((x) => /[a-z0-9]/.test(x));
    const plain = (word: string) => (by === 'letters' || /\d/.test(word) ? letters(word) : syllables(letters(word).join('')).map((s) => s.text));
    const count = parts.reduce((sum, word) => sum + plain(word).length, 0);
    const register = (hash(`${who} ${sentence} register`) - 0.5) * 3; // no two sentences begin at the same height
    const lastWord = parts.findLastIndex((word) => plain(word).length);
    let i = 0;
    parts.forEach((word, w) => {
      if (word === ',') return void (time += letter * 2);
      const units = plain(word), shouted = word.length > 1 && word === word.toUpperCase() && /\p{L}/u.test(word);
      units.forEach((text, k) => {
        if (said.length >= MOST) return;
        const luck = (what: string) => hash(`${who} ${sentence} ${i} ${what}`);
        const t = count > 1 ? i / (count - 1) : 1, inWord = units.length > 1 ? k / (units.length - 1) : 1;
        const last = i === count - 1, vowel = by === 'letters' && /[aeiou]/.test(text);
        let steps = up + register + way.range * lively * TUNES[way.tune](t, w) + way.hop * (luck('hop') * 2 - 1) + (k === 0 ? way.stress : 0);
        if (asks && w === lastWord) steps += 2 + 5 * inWord; // a question climbs through its last word
        if (calls) steps += 2;
        if (trails) steps -= 4 * t;
        const stretch = way.rhythm[i % way.rhythm.length] * (vowel ? way.vowels : 1) * (last ? 1.7 : k === units.length - 1 ? 1.15 : 1) * (trails ? 1 + 0.5 * t : 1);
        const long = beat * stretch;
        said.push({
          text,
          at: time,
          long: long * (last ? 1 : way.crisp),
          steps,
          bend: last ? (asks ? 3 : trails ? -3 : calls ? -1 : -2) : (luck('bend') - 0.6) * 1.5 * lively,
          loud: Math.min(1, loud * (k === 0 ? 1 : 0.88) * (calls || shouted ? 1.15 : 1) * (trails ? 1 - 0.4 * t : 1)),
        });
        time += long;
        i++;
      });
      time += letter * way.gap;
    });
    time += letter * (2.5 + 2 * hash(`${who} ${sentence} breath ${n}`));
  });
  return said;
}

/** How long it all takes, in seconds. */
export const lengthOf = (said: readonly { at: number; long: number }[]): number => said.reduce((end, s) => Math.max(end, s.at + s.long), 0);

/**
 * The letters as sound, from a recording of them. `pitch` is how many times higher than recorded this creature talks: the
 * recording is played that much faster, which also makes its mouth smaller, as with a tape. Every letter gets soft edges
 * and its own place in time, so nothing clicks, and all of it is turned down together if it would be too loud.
 */
export function sayLetters(said: readonly Said[], bank: Bank, pitch: number): Float32Array {
  const { rate } = bank;
  const out = new Float32Array(Math.ceil((lengthOf(said) + 0.08) * rate));
  for (const s of said) {
    const from = bank.letters.get(s.text);
    if (!from) continue;
    const speed = pitch * 2 ** (s.steps / 12);
    const tail = 0.014; // seconds it takes to die away, under the beginning of the next
    const count = Math.round((s.long + tail) * rate), needs = count * speed;
    // The piece of the letter that tells most: its beginning, or around the place where its sound turns.
    const start = from.turn === null ? 0 : Math.max(0, Math.min(from.samples.length - needs, from.turn - needs * 0.45));
    const piece = soften(faster(from.samples, speed, start, count, s.bend), Math.round(0.004 * rate), Math.round(tail * 1.5 * rate));
    const at = Math.round(s.at * rate);
    for (let i = 0; i < count; i++) out[at + i] += piece[i] * s.loud * 1.6;
  }
  return within(out);
}

/**
 * The way animalese.js does it, to hear the difference: 75 thousandths of a second from the beginning of each letter, the
 * nearest sample taken instead of the value in between, 256 steps of loudness (8 bits), and one letter cut straight into the next.
 */
export function sayRoughly(words: string, bank: Bank, pitch: number): Float32Array {
  const each = Math.floor(0.075 * bank.rate), letters = [...words.toLowerCase()];
  const out = new Float32Array(letters.length * each);
  letters.forEach((letter, n) => {
    const from = bank.letters.get(/[a-z]/.test(letter) ? letter : '')?.samples;
    if (from) for (let i = 0; i < each; i++) out[n * each + i] = Math.round((from[Math.floor(i * pitch)] ?? 0) * 1.6 * 127) / 127;
  });
  return within(out);
}
