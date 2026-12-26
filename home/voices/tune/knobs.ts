// The sliders of the tuning page, and today's babble with them in it. A copy of home/babble.ts: with every slider at
// rest it gives exactly the same sounds (tune.test.ts holds it to that). Nothing here is used by the game.
import { hash, mannerOf, syllables } from '../../babble.ts';
import type { Manner, Sound, Voice } from '../../babble.ts';
import type { Feel } from '../../../shared/verbs.ts';

/** `at` is where a slider rests: today's voice. */
export const SLIDERS = {
  pitch: { name: 'Pitch', low: 'lower', high: 'higher', min: -14, max: 14, step: 0.5, at: 0 }, // halftones
  speed: { name: 'Speed', low: 'slower', high: 'faster', min: 0.6, max: 1.6, step: 0.05, at: 1 },
  gaps: { name: 'Gaps between words', low: 'joined up', high: 'spaced out', min: 0, max: 2, step: 0.1, at: 1 },
  tune: { name: 'How much the tune moves', low: 'flat', high: 'sing-song', min: 0, max: 2.5, step: 0.1, at: 1 },
  variety: { name: 'Variety from line to line', low: 'same way', high: 'always new', min: 0, max: 1, step: 0.05, at: 0 },
  bright: { name: 'Brightness', low: 'softer', high: 'brighter', min: -12, max: 12, step: 1, at: 0 }, // dB above 2 kHz
  punch: { name: 'Punch', low: 'gentle', high: 'snappy', min: -1, max: 1, step: 0.1, at: 0 },
} as const;
export type Knob = keyof typeof SLIDERS;
export type Knobs = Record<Knob, number>;
export const KNOBS = Object.keys(SLIDERS) as Knob[];
export const rest = (): Knobs => Object.fromEntries(KNOBS.map((k) => [k, SLIDERS[k].at])) as Knobs;

// ---- the tables of home/babble.ts, which it does not hand out ----
type Mood = { up: number; fast: number; loud: number; lively: number; slide?: number; short?: number; gap?: number; mouth?: number; breath?: number; shake?: number; rough?: number };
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
const RANGE: Record<Voice['kind'], [number, number]> = {
  chirp: [430, 1150], coo: [215, 560], squeak: [520, 1300], hum: [130, 400], growl: [85, 230], chime: [430, 1100],
};
const TUNES: Record<Manner['tune'], (t: number, i: number) => number> = {
  falls: (t) => 2.5 - 5 * t,
  climbs: (t) => -2 + 4.5 * t,
  hangs: (t) => 3 * Math.sin(Math.PI * t) - 1,
  bounces: (_, i) => (i % 2 ? 3 : -1.5),
  rolls: (t, i) => 2.2 * Math.sin(i * 1.9) - t,
};
const RHYTHMS: Record<Manner['rhythm'], readonly number[]> = { even: [1], skips: [1.35, 0.7], gallops: [0.65, 0.65, 1.5], drawls: [1, 1.15, 1.3] };
const LONGEST = 24;
const PATIENCE = 4.2;

/** Where the middle of this creature's voice lies, in Hz, before any feeling. */
export function middleOf(voice: Voice, who: string, knobs: Knobs): number {
  const [low, high] = RANGE[voice.kind];
  return low * (high / low) ** voice.pitch * 2 ** ((mannerOf(who || voice.kind).shift + knobs.pitch) / 12);
}

export function babbleWith(knobs: Knobs, words: string, voice: Voice, feel: Feel = 'calm', who = ''): Sound[] {
  const mood = MOOD[feel], manner = mannerOf(who || voice.kind);
  // Variety: luck that belongs to the whole line, so that another line goes another way and the same one the same way.
  const v = knobs.variety;
  const chance = (what: string) => hash(`${who} ${words} ${what}`);
  const sway = (what: string) => (chance(what) * 2 - 1) * v; // from -v to v
  const another = <T extends string>(what: string, all: Record<T, unknown>, own: T): T =>
    chance(`${what}?`) < v * 0.8 ? (Object.keys(all) as T[])[Math.floor(chance(what) * Object.keys(all).length)]! : own;
  const tune = another('tune', TUNES, manner.tune), rhythm = another('rhythm', RHYTHMS, manner.rhythm);
  const middle = middleOf(voice, who, knobs) * 2 ** ((sway('key') * 2.5) / 12);
  const pace = knobs.speed * (1 + sway('pace') * 0.18);
  const moves = knobs.tune * (1 + sway('moves') * 0.5); // how far the melody goes; what a feeling lifts stays
  const beat = (0.225 - 0.125 * voice.speed) / mood.fast / pace;
  const patience = PATIENCE / Math.min(1, knobs.speed); // or a slow speed would be squeezed back to today's
  const sounds: Sound[] = [];
  const colour = {
    mouth: manner.mouth * (mood.mouth ?? 1), breath: Math.min(0.8, manner.breath + (mood.breath ?? 0)), shake: mood.shake ?? 0, rough: mood.rough ?? 0, second: manner.second,
  };
  const add = (s: Omit<Sound, keyof typeof colour>) => sounds.push({ ...s, ...colour, high: Math.min(2600, Math.max(66, s.high)) });
  const inTime = () => {
    const last = sounds.at(-1), k = last ? Math.min(1, patience / (last.at + last.long)) : 1;
    return k === 1 ? sounds : sounds.map((s) => ({ ...s, at: s.at * k, long: s.long * k }));
  };
  let time = 0, words_ = 0;
  for (const [, sentence, sign] of words.matchAll(/([^.!?…~]+)([.!?…~]*)/g)) {
    const parts = sentence!.split(/[^\p{L}\p{N}'’-]+/u).filter(Boolean);
    const count = parts.reduce((n, w) => n + syllables(w).length, 0);
    const trails = /\.\.|…/.test(sign!);
    const asks = sign!.includes('?');
    const calls = sign!.includes('!');
    const slope = sway(`slope ${words_}`) * 4; // halftones from the start of the sentence to its end
    let i = 0;
    for (const word of parts) {
      const loudWord = word.length > 1 && word === word.toUpperCase() && /\p{L}/u.test(word);
      const step = words_++;
      const hurry = 1 + sway(`hurry ${step}`) * 0.22, lift = sway(`lift ${step}`) * 2;
      for (const { text, vowel } of syllables(word)) {
        if (sounds.length >= LONGEST) return inTime();
        const luck = hash(`${word}${i}`);
        const end = count > 1 ? i / (count - 1) : 1;
        const last = i === count - 1;
        const { scale, tail } = manner;
        let steps = scale[Math.floor(luck * scale.length)]! * 0.6 * mood.lively;
        steps = steps * moves + mood.up + lift + slope * (end - 0.5);
        steps += (asks ? 6 * end ** 3 : trails ? -5 * end : TUNES[tune](end, i) * Math.min(1.5, mood.lively) + (calls ? 3 : 0)) * moves;
        const own = RHYTHMS[rhythm], stretch = (last ? (trails || sign!.includes('~') ? 2.2 : 1.5) : 1) * own[i % own.length]!;
        const long = beat * stretch * (1 + 0.25 * (trails ? end : 0)) * hurry;
        const quirk = last && !asks && !trails ? tail : 'plain';
        const sound = {
          high: middle * 2 ** (steps / 12), vowel,
          start: /^[pbtdkgcqj]/i.test(text) ? 'pop' as const : /^[sfzhvx]/i.test(text) ? 'hiss' as const : 'soft' as const,
          loud: Math.min(1, mood.loud * (calls || loudWord ? 1.2 : 1) * (trails ? 1 - 0.4 * end : 1)),
        };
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
      time += beat * (mood.gap ?? 0.35) * knobs.gaps * (1 + sway(`gap ${step}`) * 0.6);
    }
    time += beat * (sign ? 1.6 : 0.4) * knobs.gaps;
  }
  return inTime();
}
