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
  // ---- its colour: see voices.ts ----
  mouth: number; // below 1 a larger, darker mouth; above 1 a small, bright one
  breath: number; // 0 clear, 1 a whisper: the tone is softer (no noise is added)
  shake: number; // trembling of the pitch, on top of the wobble of the voice
  rough: number; // 0 smooth, 1 snarling. Not sounded: the rattle it made was heard as distortion
  second: [times: number, loud: number]; // a second tone, so many times higher
};

type Mood = { up: number; fast: number; loud: number; lively: number; slide?: number; short?: number; gap?: number; mouth?: number; breath?: number; shake?: number; rough?: number };
/**
 * What a feeling does to a voice. `up`: halftones; `lively`: how far the melody jumps; `slide`: every syllable glides, in
 * halftones; `short`: how much of its time a syllable really sounds; `gap`: pauses between words, in syllables.
 */
const MOOD: Record<Feel, Mood> = {
  calm: { up: 0, fast: 1, loud: 0.8, lively: 1 },
  happy: { up: 3, fast: 1.2, loud: 0.95, lively: 1.6, mouth: 1.08 },
  joy: { up: 7, fast: 1.45, loud: 1, lively: 2.3, short: 0.72, mouth: 1.15, slide: 2 },
  love: { up: 1, fast: 0.7, loud: 0.65, lively: 1.3, slide: -2, breath: 0.35, shake: 0.25, mouth: 0.92 },
  curious: { up: 3, fast: 0.95, loud: 0.8, lively: 1.5, slide: 3, gap: 0.8 },
  surprised: { up: 9, fast: 1.25, loud: 1, lively: 1.9, slide: -4, gap: 0.9, mouth: 1.12 },
  proud: { up: -3, fast: 0.78, loud: 1, lively: 1.4, mouth: 0.8, gap: 0.8 },
  shy: { up: 4, fast: 0.9, loud: 0.42, lively: 0.5, breath: 0.55, gap: 1.5, short: 0.7, mouth: 1.12 },
  sad: { up: -5, fast: 0.52, loud: 0.6, lively: 0.6, slide: -3.5, shake: 0.7, breath: 0.2, mouth: 0.86 },
  scared: { up: 8, fast: 1.7, loud: 0.7, lively: 0.8, shake: 2, short: 0.6, breath: 0.25, mouth: 1.15 },
  cross: { up: -4, fast: 1.2, loud: 1, lively: 0.7, slide: -2.5, short: 0.55, rough: 0.8, mouth: 0.8, gap: 0.7 },
  sleepy: { up: -7, fast: 0.46, loud: 0.48, lively: 0.35, slide: -3, breath: 0.5, mouth: 0.82, gap: 1 },
};
/** The middle of each voice, in Hz: from a creature with `pitch` 0 to one with `pitch` 1. */
const RANGE: Record<Voice['kind'], [number, number]> = {
  chirp: [430, 1150],
  coo: [215, 560],
  squeak: [520, 1300],
  hum: [130, 400],
  growl: [85, 230],
  chime: [430, 1100],
};

/**
 * How one creature talks, whatever it says and feels. The record only gives its kind of voice; this comes from its name, so
 * two with the same kind of voice can still be told apart with your eyes shut, and each stays itself for ever.
 */
export type Manner = {
  scale: readonly number[]; // the notes it likes to jump between, in halftones. All of them pleasant
  tune: 'falls' | 'climbs' | 'hangs' | 'bounces' | 'rolls'; // the melody of a sentence
  rhythm: 'even' | 'skips' | 'gallops' | 'drawls';
  twice: number; // how often it says a syllable double: "ba-banana"
  tail: 'plain' | 'flick' | 'drop' | 'trill'; // what it does with the end of a sentence
  shift: number; // halftones: some sit a little higher or lower than their kind
  mouth: number;
  breath: number;
  second: [number, number];
};
const SCALES = [[-5, -3, 0, 2, 4, 7], [-7, -4, 0, 3, 5], [-2, 0, 2], [-8, 0, 4, 7, 12], [-5, 0, 5], [-3, 0, 4, 9]] as const;
const SECONDS: [number, number][] = [[1, 0], [2, 0.2], [1.5, 0.18], [0.5, 0.3], [1.012, 0.34], [3, 0.12]];
export function mannerOf(who: string): Manner {
  const luck = (what: string) => hash(`${who} ${what}`);
  const one = <T>(what: string, all: readonly T[]): T => all[Math.floor(luck(what) * all.length)];
  return {
    scale: one('scale', SCALES),
    tune: one('tune', ['falls', 'climbs', 'hangs', 'bounces', 'rolls'] as const),
    rhythm: one('rhythm', ['even', 'skips', 'gallops', 'drawls'] as const),
    twice: luck('twice') < 0.35 ? 0.35 : 0.04,
    tail: one('tail', ['plain', 'flick', 'drop', 'trill'] as const),
    shift: (luck('shift') - 0.5) * 6,
    mouth: 0.78 + luck('mouth') * 0.55,
    breath: luck('breath') < 0.3 ? 0.3 : 0,
    second: one('second', SECONDS),
  };
}
/** The line of the melody through a sentence, in halftones. `t` goes from 0 to 1, `i` counts the syllables. */
const TUNES: Record<Manner['tune'], (t: number, i: number) => number> = {
  falls: (t) => 2.5 - 5 * t,
  climbs: (t) => -2 + 4.5 * t,
  hangs: (t) => 3 * Math.sin(Math.PI * t) - 1,
  bounces: (_, i) => (i % 2 ? 3 : -1.5),
  rolls: (t, i) => 2.2 * Math.sin(i * 1.9) - t,
};
/** How long the syllables are, in turn. */
const RHYTHMS: Record<Manner['rhythm'], readonly number[]> = { even: [1], skips: [1.35, 0.7], gallops: [0.65, 0.65, 1.5], drawls: [1, 1.15, 1.3] };
const LONGEST = 24; // syllables
const PATIENCE = 4.2; // seconds: nobody goes on for longer than about this, however sleepy. The bubble would be gone
function inTime(sounds: Sound[], patience: number): Sound[] {
  const last = sounds.at(-1), k = last ? Math.min(1, patience / (last.at + last.long)) : 1;
  return k === 1 ? sounds : sounds.map((s) => ({ ...s, at: s.at * k, long: s.long * k }));
}

/** A voice that nobody has tuned: see `Tuned` in shared/creature.ts. */
const AS_IS = { pitch: 0, speed: 1, gaps: 1, melody: 1, variety: 0, bright: 0, punch: 0 };

export function babble(words: string, voice: Voice, feel: Feel = 'calm', who = ''): Sound[] {
  const mood = MOOD[feel], manner = mannerOf(who || voice.kind), set = voice.tuned ?? AS_IS;
  // Variety: luck that belongs to the whole line, so that another line goes another way and the same one the same way.
  const v = set.variety;
  const chance = (what: string) => hash(`${who} ${words} ${what}`);
  const sway = (what: string) => (chance(what) * 2 - 1) * v; // from -v to v
  const another = <T extends string>(what: string, all: Record<T, unknown>, own: T): T =>
    chance(`${what}?`) < v * 0.8 ? (Object.keys(all) as T[])[Math.floor(chance(what) * Object.keys(all).length)]! : own;
  const tune = another('tune', TUNES, manner.tune), rhythm = another('rhythm', RHYTHMS, manner.rhythm);
  const [low, high] = RANGE[voice.kind];
  const middle = low * (high / low) ** voice.pitch * 2 ** ((manner.shift + set.pitch) / 12) * 2 ** ((sway('key') * 2.5) / 12);
  const pace = set.speed * (1 + sway('pace') * 0.18);
  const moves = set.melody * (1 + sway('moves') * 0.5); // how far the melody goes; what a feeling lifts stays
  const beat = (0.225 - 0.125 * voice.speed) / mood.fast / pace; // seconds per syllable
  const patience = PATIENCE / Math.min(1, set.speed); // or a slow voice would be hurried back
  const sounds: Sound[] = [];
  const colour = {
    mouth: manner.mouth * (mood.mouth ?? 1), breath: Math.min(0.8, manner.breath + (mood.breath ?? 0)), shake: mood.shake ?? 0, rough: mood.rough ?? 0, second: manner.second,
  };
  const add = (s: Omit<Sound, keyof typeof colour>) => sounds.push({ ...s, ...colour, high: Math.min(2600, Math.max(66, s.high)) });
  let time = 0, spoken = 0; // words so far
  // Sentences first: the sign at the end decides the melody of the last syllables.
  for (const [, sentence, sign] of words.matchAll(/([^.!?…~]+)([.!?…~]*)/g)) {
    const parts = sentence.split(/[^\p{L}\p{N}'’-]+/u).filter(Boolean);
    const count = parts.reduce((n, w) => n + syllables(w).length, 0);
    const trails = /\.\.|…/.test(sign);
    const asks = sign.includes('?');
    const calls = sign.includes('!');
    const slope = sway(`slope ${spoken}`) * 4; // halftones from the start of the sentence to its end
    let i = 0;
    for (const word of parts) {
      const loudWord = word.length > 1 && word === word.toUpperCase() && /\p{L}/u.test(word);
      const step = spoken++;
      const hurry = 1 + sway(`hurry ${step}`) * 0.22, lift = sway(`lift ${step}`) * 2;
      for (const { text, vowel } of syllables(word)) {
        if (sounds.length >= LONGEST) return inTime(sounds, patience);
        const luck = hash(`${word}${i}`);
        const end = count > 1 ? i / (count - 1) : 1; // 0 at the first syllable, 1 at the last
        const last = i === count - 1;
        const { scale, tail } = manner;
        let steps = scale[Math.floor(luck * scale.length)] * 0.6 * mood.lively;
        steps = steps * moves + mood.up + lift + slope * (end - 0.5);
        steps += (asks ? 6 * end ** 3 : trails ? -5 * end : TUNES[tune](end, i) * Math.min(1.5, mood.lively) + (calls ? 3 : 0)) * moves;
        const own = RHYTHMS[rhythm], stretch = (last ? (trails || sign.includes('~') ? 2.2 : 1.5) : 1) * own[i % own.length];
        const long = beat * stretch * (1 + 0.25 * (trails ? end : 0)) * hurry;
        const quirk = last && !asks && !trails ? tail : 'plain';
        const sound = {
          high: middle * 2 ** (steps / 12), vowel,
          start: /^[pbtdkgcqj]/i.test(text) ? 'pop' as const : /^[sfzhvx]/i.test(text) ? 'hiss' as const : 'soft' as const,
          loud: Math.min(1, mood.loud * (calls || loudWord ? 1.2 : 1) * (trails ? 1 - 0.4 * end : 1)),
        };
        // some cannot wait and say the beginning twice
        if (hash(`${text}${i} twice`) < manner.twice && !last) {
          add({ ...sound, at: time, long: beat * 0.4, bend: 0 });
          time += beat * 0.5;
        }
        if (quirk === 'trill') {
          for (let k = 0; k < 3; k++) add({ ...sound, at: time + (k * long) / 3, long: long * 0.27, high: sound.high * 2 ** (((k % 2 ? 3 : 0) * moves) / 12), bend: 0, start: k ? 'soft' : sound.start });
        } else {
          const glide = (hash(text) - 0.5) * 4 * mood.lively + (mood.slide ?? 0);
          add({ ...sound, at: time, long: long * (mood.short ?? 0.88), bend: (last && asks ? 6 : last && trails ? -5 : quirk === 'flick' ? 6 : quirk === 'drop' ? -6 : glide) * moves });
        }
        time += long;
        i++;
      }
      time += beat * (mood.gap ?? 0.35) * set.gaps * (1 + sway(`gap ${step}`) * 0.6);
    }
    time += beat * (sign ? 1.6 : 0.4) * set.gaps;
  }
  return inTime(sounds, patience);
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
