// Works out how a few words are babbled: one small sound per syllable. Only sums, no sound yet (see voices.ts).
// The same words from the same creature always sound the same, so that one can learn to know its words.
import type { CreatureRecord } from '../shared/creature.ts';
import type { Act } from '../shared/messages.ts';
import type { Feel } from '../shared/verbs.ts';

export type Voice = CreatureRecord['voice'];
export type Vowel = 'a' | 'e' | 'i' | 'o' | 'u';
export type Sound = {
  at: number; // seconds from the start
  long: number;
  high: number; // pitch at its middle, in Hz
  bend: number; // how far it glides, in halftones: above 0 it goes up
  vowel: Vowel;
  start: 'soft' | 'pop' | 'hiss'; // the consonant before it
  loud: number;
};

/** What a feeling does to a voice: halftones up or down, how fast, how loud, and how lively the melody is. */
const MOOD: Record<Feel, { up: number; fast: number; loud: number; lively: number }> = {
  calm: { up: 0, fast: 1, loud: 0.8, lively: 1 },
  happy: { up: 2, fast: 1.1, loud: 0.9, lively: 1.4 },
  joy: { up: 4, fast: 1.25, loud: 1, lively: 1.8 },
  love: { up: 1, fast: 0.85, loud: 0.7, lively: 1.2 },
  curious: { up: 2, fast: 1, loud: 0.8, lively: 1.3 },
  surprised: { up: 5, fast: 1.2, loud: 1, lively: 1.6 },
  proud: { up: -1, fast: 0.9, loud: 1, lively: 1.2 },
  shy: { up: 2, fast: 0.9, loud: 0.45, lively: 0.6 },
  sad: { up: -3, fast: 0.7, loud: 0.6, lively: 0.6 },
  scared: { up: 4, fast: 1.35, loud: 0.7, lively: 1.1 },
  cross: { up: -2, fast: 1.1, loud: 1, lively: 0.8 },
  sleepy: { up: -4, fast: 0.6, loud: 0.5, lively: 0.4 },
};
/** The middle of each voice, in Hz: from a creature with `pitch` 0 to one with `pitch` 1. */
const RANGE: Record<Voice['kind'], [number, number]> = {
  chirp: [420, 900],
  coo: [230, 520],
  squeak: [480, 1050],
  hum: [150, 380],
  growl: [95, 240],
  chime: [440, 980],
};
/** Pleasant steps to jump between, in halftones: a five-note scale, so that no melody sounds wrong. */
const STEPS = [-5, -3, 0, 2, 4, 7];
const LONGEST = 24; // syllables

export function babble(words: string, voice: Voice, feel: Feel = 'calm'): Sound[] {
  const mood = MOOD[feel];
  const [low, high] = RANGE[voice.kind];
  const middle = low * (high / low) ** voice.pitch;
  const beat = (0.2 - 0.09 * voice.speed) / mood.fast; // seconds per syllable
  const sounds: Sound[] = [];
  let time = 0;
  // Sentences first: the sign at the end decides the melody of the last syllables.
  for (const [, sentence, sign] of words.matchAll(/([^.!?…~]+)([.!?…~]*)/g)) {
    const parts = sentence.split(/[^\p{L}\p{N}'’-]+/u).filter(Boolean);
    const count = parts.reduce((n, w) => n + syllables(w).length, 0);
    const trails = /\.\.|…/.test(sign);
    const asks = sign.includes('?');
    const calls = sign.includes('!');
    let i = 0;
    for (const word of parts) {
      const loudWord = word.length > 1 && word === word.toUpperCase() && /\p{L}/u.test(word);
      for (const { text, vowel } of syllables(word)) {
        if (sounds.length === LONGEST) return sounds;
        const luck = hash(`${word}${i}`);
        const end = count > 1 ? i / (count - 1) : 1; // 0 at the first syllable, 1 at the last
        const last = i === count - 1;
        let steps = STEPS[Math.floor(luck * STEPS.length)] * 0.6 * mood.lively + mood.up;
        steps += asks ? 5 * end ** 3 : trails ? -4 * end : calls ? 3 : 1.5 - 3 * end; // telling falls a little
        const stretch = last ? (trails || sign.includes('~') ? 2.2 : 1.5) : 1;
        const long = beat * stretch * (1 + 0.25 * (trails ? end : 0));
        sounds.push({
          at: time,
          long: long * 0.88,
          high: middle * 2 ** (steps / 12),
          bend: last && asks ? 5 : last && trails ? -4 : (hash(text) - 0.5) * 4 * mood.lively,
          vowel,
          start: /^[pbtdkgcqj]/i.test(text) ? 'pop' : /^[sfzhvx]/i.test(text) ? 'hiss' : 'soft',
          loud: Math.min(1, mood.loud * (calls || loudWord ? 1.2 : 1) * (trails ? 1 - 0.4 * end : 1)),
        });
        time += long;
        i++;
      }
      time += beat * 0.35;
    }
    time += beat * (sign ? 1.6 : 0.4);
  }
  return sounds;
}

/** Cuts a word up so that each piece has one vowel. Roughly is good enough: nobody can check a babble. */
export function syllables(word: string): { text: string; vowel: Vowel }[] {
  const plain = word.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  // An e at the end is silent ("mine"), unless it is the only vowel ("me").
  const spoken = /[aeiouy].*[^aeiouy]e$/.test(plain) ? plain.slice(0, -1) : plain;
  const pieces = spoken.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]+$)?/g) ?? [spoken]; // "hmph" and "7" are one piece
  return pieces.map((text) => {
    const letter = /[aeiouy]/.exec(text)?.[0] ?? 'u';
    return { text, vowel: (letter === 'y' ? 'i' : letter) as Vowel };
  });
}

/** What is heard with an act, or null. Without words, somebody who talks murmurs, and a few verbs have a sound of their own. */
export function heardWith(act: Act): string | null {
  if (act.words) return act.words;
  const luck = hash(`${act.who}${act.about ?? ''}${act.do}`);
  const one = (...all: string[]) => all[Math.floor(luck * all.length)];
  switch (act.do) {
    case 'say':
      return one('mimu pa', 'nobo', 'lali du', 'wawo mi', 'tikki no') + ({ ask: '?', wow: '!', no: '!', sad: '…', love: '~' }[act.mark!] ?? '.');
    case 'laugh':
      return one('hihihi!', 'hahaha!', 'hohoho!');
    case 'scare':
      return 'BAWA!';
    case 'startled':
      return one('ip!', 'wa!', 'oh!');
    case 'refuse':
      return one('nu nu.', 'na na.');
    case 'nod':
      return 'mm.';
    case 'sulk':
      return 'hmph.';
    case 'nap':
      return 'uaah~';
    case 'hugged':
    case 'patted':
      return one('muu~', 'nini~');
    default:
      return null;
  }
}

/** Luck that is always the same for the same text, from 0 up to 1. */
export function hash(text: string): number {
  let h = 2166136261;
  for (const letter of text) h = Math.imul(h ^ letter.codePointAt(0)!, 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}
