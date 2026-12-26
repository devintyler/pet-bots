// From a written line to a spoken one, in a language nobody knows.
//
// The steps: the words become made-up syllables (always the same ones for the same word and creature, so a creature has
// its own words); the syllables get lengths and a tune that follow the punctuation and the feeling; all of it becomes
// the tracks that `engine.ts` plays. The size of the body sets how high the voice is and how small its mouth sounds.
import type { Feel } from '../../../shared/verbs.ts';
import { STEP, dice, level, newTracks, render } from './engine.ts';
import type { Timbre } from './engine.ts';

/** What the voice needs to know of a creature: the fields are the ones in its record. */
export interface Speaker {
  name: string;
  size: number; // body.size, 0.72 (smallest) to 1.3 (largest)
  voice: { kind: string; pitch: number; speed: number; wobble: number };
}

/** One way of talking. The listening page offers a few; everything that differs between them is in here. */
export interface Take {
  id: string;
  name: string;
  about: string;
  beat: number; // milliseconds for a syllable when calm
  letters: number; // written letters that make one syllable
  inWord: number; // syllables in a word at most
  inLine: number; // syllables in a line at most: the sound need not last as long as the text
  onsets: Record<string, number>; // which consonants open a syllable, and how often ('' is none)
  vowels: Record<string, number>;
  pairs: number; // how often a vowel slides into a second one (0..1)
  codas: number; // how often a syllable closes on n, m or l (0..1)
  tune: 'speech' | 'reset' | 'steps'; // see `tuneOf`
  range: number; // how far the tune moves, 1 = normal
  glide: number; // milliseconds over which the pitch slides between targets
  last: number; // how much longer the last syllable is
  tilt: number; // see Timbre
  breath: number;
  ring: number;
  dip: number; // 0..1: how far the loudness falls between syllables (0 is one unbroken stream)
}

// The sounds. Formants are for a grown man's mouth and are scaled to the creature's.
type Three = readonly [number, number, number];
const VOWELS: Record<string, Three> = {
  a: [750, 1250, 2600],
  e: [480, 1950, 2650],
  i: [300, 2300, 3000],
  o: [500, 900, 2500],
  u: [330, 950, 2350],
  y: [560, 1400, 2550], // the "uh" in the middle of the mouth
};
const PAIRS = ['ai', 'ei', 'oi', 'au', 'ia', 'ua', 'ou', 'ui', 'eo'];

interface Consonant {
  ms: number;
  f: Three; // where the mouth is while it is held: the vowels slide to and from here, which is what tells b from d from g
  amp: number; // how much voice comes through
  nasal?: number;
  pop?: readonly [number, number]; // for p t k: loudness and Hz of the burst when it opens
  hiss?: readonly [number, number]; // for h and sh: loudness and Hz (0 Hz = wherever the next vowel is)
}
const CONSONANTS: Record<string, Consonant> = {
  m: { ms: 55, f: [250, 1000, 2300], amp: 0.4, nasal: 1 },
  n: { ms: 50, f: [250, 1650, 2600], amp: 0.4, nasal: 1 },
  l: { ms: 45, f: [340, 1150, 2800], amp: 0.6 },
  w: { ms: 50, f: [300, 650, 2300], amp: 0.55 },
  j: { ms: 45, f: [270, 2250, 3000], amp: 0.55 }, // the sound of "y" in "yes"
  r: { ms: 24, f: [420, 1350, 2000], amp: 0.3 }, // a quick tap of the tongue
  b: { ms: 42, f: [200, 800, 2200], amp: 0.07 },
  d: { ms: 40, f: [200, 1750, 2700], amp: 0.07 },
  g: { ms: 42, f: [200, 2100, 2350], amp: 0.07 },
  p: { ms: 40, f: [200, 800, 2200], amp: 0, pop: [0.22, 900] },
  t: { ms: 38, f: [200, 1750, 2700], amp: 0, pop: [0.26, 3400] },
  k: { ms: 40, f: [200, 2100, 2350], amp: 0, pop: [0.26, 1900] },
  h: { ms: 45, f: [0, 0, 0], amp: 0, hiss: [0.2, 0] },
  x: { ms: 60, f: [300, 1800, 2500], amp: 0, hiss: [0.3, 2500] }, // a soft "sh"
};

/** How a feeling changes the voice. `st` is in semitones (12 to an octave). */
interface Mood {
  st: number; // higher or lower
  range: number; // a livelier or flatter tune
  rate: number; // faster or slower
  tilt: number; // brighter or softer
  breath: number; // air added
  loud: number;
  tremor: number; // a shake in the pitch, in semitones
  glide: number; // slower or quicker slides
  end: number; // where the last syllable goes, in semitones
}
const mood = (st: number, range: number, rate: number, tilt: number, breath: number, loud: number, tremor: number, glide: number, end: number): Mood =>
  ({ st, range, rate, tilt, breath, loud, tremor, glide, end });
export const MOODS: Record<Feel, Mood> = {
  calm: mood(0, 1, 1, 1, 0, 1, 0, 1, 0),
  happy: mood(1.5, 1.25, 1.06, 1.1, 0, 1, 0, 1, 0.5),
  joy: mood(3, 1.5, 1.13, 1.18, 0, 1.05, 0, 0.9, 1),
  love: mood(0.5, 0.9, 0.9, 0.85, 0.5, 0.9, 0, 1.5, 0),
  curious: mood(1, 1.15, 1, 1, 0, 1, 0, 1, 2),
  surprised: mood(3.5, 1.6, 1.08, 1.1, 0.2, 1.05, 0, 0.8, 2),
  proud: mood(-0.5, 1.2, 0.95, 1.1, 0, 1.05, 0, 1, -1),
  shy: mood(1, 0.6, 0.92, 0.8, 0.8, 0.7, 0.15, 1.2, 0),
  sad: mood(-2, 0.5, 0.86, 0.75, 0.5, 0.8, 0.12, 1.5, -2),
  scared: mood(3, 0.8, 1.14, 0.9, 0.7, 0.85, 0.35, 0.9, 1),
  cross: mood(-1.5, 1.1, 1.05, 1.3, 0, 1.08, 0, 0.7, -2),
  sleepy: mood(-3, 0.4, 0.8, 0.7, 0.7, 0.75, 0, 1.8, -1.5),
};

/** The six kinds of voice in a creature's record, as small leanings. None of them is rough: `growl` is only deeper. */
const KINDS: Record<string, { st: number; tract: number; tilt: number; breath: number; ring: number }> = {
  chirp: { st: 0.5, tract: 1.02, tilt: 1.12, breath: 0, ring: 1 },
  coo: { st: 0, tract: 1, tilt: 0.85, breath: 0.25, ring: 1.1 },
  squeak: { st: 1, tract: 1.04, tilt: 1.05, breath: 0, ring: 0.95 },
  hum: { st: -0.5, tract: 0.99, tilt: 0.8, breath: 0.15, ring: 1.15 },
  growl: { st: -1.5, tract: 0.96, tilt: 0.95, breath: 0.1, ring: 1.05 },
  chime: { st: 0.5, tract: 1.01, tilt: 1.05, breath: 0, ring: 0.85 },
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
function pick(random: () => number, weights: Record<string, number>): string {
  let all = 0;
  for (const k in weights) all += weights[k]!;
  let at = random() * all;
  for (const k in weights) {
    at -= weights[k]!;
    if (at <= 0) return k;
  }
  return Object.keys(weights)[0]!;
}

/** Where a body of this size speaks: small is high with a small mouth, large is lower with a larger one. */
export function throat(who: Speaker): { hz: number; tract: number } {
  const big = clamp((who.size - 0.72) / (1.3 - 0.72), 0, 1);
  const kind = KINDS[who.voice.kind] ?? KINDS.chirp!;
  // 345 Hz is a small child talking brightly; 225 Hz a grown woman. The record's own pitch moves it three semitones at most.
  const hz = 345 * (225 / 345) ** big * 2 ** ((kind.st + (who.voice.pitch - 0.5) * 3) / 12);
  return { hz, tract: (1.42 - 0.27 * big) * kind.tract };
}

export interface Syllable {
  onset: string; // a key of CONSONANTS, or ''
  vowel: string; // one or two keys of VOWELS
  coda: string;
  stress: boolean;
  word: number; // which word of the line it belongs to
  pause: 0 | 1 | 2; // after it: nothing, a comma, the end of a sentence
  end: '.' | '?' | '!' | '~'; // how its sentence ends ('~' trails off)
  place: number; // 0..1 through its sentence
  final: boolean; // the last of its sentence
}

/**
 * The made-up words of a line. A creature leans towards some sounds (from its name), so two creatures do not sound
 * alike even on the same line, and a word it has said before comes out the same again.
 */
export function syllables(text: string, who: Speaker, take: Take): Syllable[] {
  const lean = dice(hash(who.name));
  const onsets: Record<string, number> = {};
  const vowels: Record<string, number> = {};
  for (const k in take.onsets) onsets[k] = take.onsets[k]! * (0.4 + 1.4 * lean());
  for (const k in take.vowels) vowels[k] = take.vowels[k]! * (0.6 + 0.9 * lean());

  const out: Syllable[] = [];
  let word = 0;
  for (const token of text.split(/\s+/)) {
    const letters = token.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
    const mark = /[.!?…]+["')\]]*$/.exec(token)?.[0] ?? '';
    const pause = mark ? 2 : /[,;:–—-]["')\]]*$/.test(token) ? 1 : 0;
    const end = mark.includes('?') ? '?' : mark.includes('!') ? '!' : /…|\.\./.test(mark) ? '~' : '.';
    if (!letters) {
      const before = out.at(-1); // a dash or dots standing alone belong to the word before
      if (before && pause > before.pause) Object.assign(before, { pause, end });
      continue;
    }
    const random = dice(hash(who.name + '|' + letters));
    const count = clamp(Math.round(letters.length / take.letters), 1, take.inWord);
    for (let i = 0; i < count; i++) {
      // A word never begins on the tap "r", and the middle of a word always has a consonant to keep it moving.
      let onset = pick(random, onsets);
      if (i === 0 && onset === 'r') onset = 'l';
      if (i > 0 && onset === '') onset = pick(random, { n: 1, l: 1, m: 1, j: 1, w: 1 });
      let vowel = pick(random, vowels);
      const before = out.at(-1);
      if (before && before.onset === onset && before.vowel === vowel && before.word !== word) vowel = pick(random, { ...vowels, [vowel]: 0 }); // not "bo bo" by accident
      if (random() < take.pairs) vowel = PAIRS[Math.floor(random() * PAIRS.length)]!;
      const coda = random() < take.codas ? pick(random, { n: 3, m: 1, l: 1 }) : '';
      out.push({ onset, vowel, coda, stress: i === 0 && (count > 1 || letters.length > 3), word, pause: 0, end: '.', place: 0, final: false });
    }
    Object.assign(out.at(-1)!, { pause, end });
    word++;
  }
  if (!out.length) return out;

  // Too long: keep the beginning and the last word, so the line still ends the way it was written.
  let kept = out;
  if (out.length > take.inLine) {
    const lastWord = out.filter((s) => s.word === word - 1);
    const room = Math.max(1, take.inLine - lastWord.length);
    let head = out.slice(0, room);
    const cut = head.at(-1)!.word; // do not stop in the middle of a word
    if (out[room]?.word === cut) head = head.filter((s) => s.word !== cut);
    if (!head.length) head = out.slice(0, room);
    head.at(-1)!.pause ||= 1;
    kept = [...head.filter((s) => s.word !== word - 1), ...lastWord];
  }
  kept.at(-1)!.pause = 2;

  // Each syllable learns where it is in its sentence.
  let from = 0;
  for (let i = 0; i < kept.length; i++) {
    if (kept[i]!.pause !== 2) continue;
    for (let k = from; k <= i; k++) {
      kept[k]!.end = kept[i]!.end;
      kept[k]!.place = i === from ? 1 : (k - from) / (i - from);
    }
    kept[i]!.final = true;
    from = i + 1;
  }
  return kept;
}

/**
 * The tune: where each syllable starts and ends, in semitones around the creature's own pitch.
 * - `speech`: a line that drifts down, a lift on stressed syllables, and an ending that falls, or rises for a question.
 * - `reset`: every syllable takes its own pitch and falls a little, like quick separate notes.
 * - `steps`: the pitch stands still on each syllable and steps along a five-note scale, like humming a rhyme.
 */
function tuneOf(list: Syllable[], take: Take, m: Mood, random: () => number): [number, number][] {
  const SCALE = [-5, -3, 0, 2, 4, 7, 9, 12];
  let degree = 2;
  return list.map((s, i) => {
    const first = i === 0 || list[i - 1]!.final;
    const wide = take.range * m.range;
    let a: number;
    let b: number;
    if (take.tune === 'steps') {
      if (first) degree = s.end === '!' ? 4 : 3;
      else degree = clamp(degree + [-1, -1, 0, 1, 1, 2][Math.floor(random() * 6)]! + (s.stress ? 1 : 0), 0, 6);
      if (s.final) degree = s.end === '?' ? clamp(degree + 2, 4, 7) : s.end === '~' ? degree : s.end === '!' ? 2 : random() < 0.5 ? 2 : 0;
      a = b = SCALE[degree]! * wide * 0.75;
      if (s.final) b += m.end * 0.5;
    } else if (take.tune === 'reset') {
      const line = (0.5 - s.place) * 2.4;
      const own = (random() * 2 - 1) * 1.9 + (s.stress ? 1.2 : 0);
      a = (line + own) * wide + 0.9;
      b = (line + own) * wide - 0.4;
      if (s.final) {
        a += s.end === '?' ? 1 : s.end === '!' ? 2 : -1;
        b = a + (s.end === '?' ? 3.5 : s.end === '~' ? -0.5 : -3) * wide + m.end;
      }
    } else {
      const line = (0.5 - s.place) * 3.2 + (s.end === '!' ? 1 : 0);
      const lift = s.stress ? 2.4 : 0;
      const own = (random() * 2 - 1) * 0.7;
      a = (line + lift * 1.1 + own) * wide;
      b = (line + lift * 0.4 + own) * wide;
      if (first && s.end === '!') a += 2 * wide;
      if (s.final) {
        if (s.end === '?') [a, b] = [(line - 0.5) * wide, (line + 4) * wide + m.end];
        else if (s.end === '~') b = a - 1 + m.end * 0.5;
        else b = (line - (s.end === '!' ? 5 : 3.5)) * wide + m.end;
      }
    }
    // Never further than a voice goes when it is only talking.
    return [clamp(a, -7, 8.5), clamp(b, -7, 8.5)];
  });
}

/** Smooths a track both ways, so a change is prepared before it happens, as a mouth does. `ms` is how slow. */
function smooth(v: Float32Array, ms: number): void {
  const k = 1 - Math.exp(-STEP / (ms / 1000 / 2));
  for (let i = 1; i < v.length; i++) v[i] = v[i - 1]! + (v[i]! - v[i - 1]!) * k;
  for (let i = v.length - 2; i >= 0; i--) v[i] = v[i + 1]! + (v[i]! - v[i + 1]!) * k;
}

/** A line of text as sound: samples from -1 to 1 at `rate` per second. The same call always gives the same sound. */
export function speak(text: string, who: Speaker, feel: Feel, take: Take, rate: number): Float32Array {
  const m = MOODS[feel];
  const kind = KINDS[who.voice.kind] ?? KINDS.chirp!;
  const base = throat(who);
  const list = syllables(text, who, take);
  if (!list.length) return new Float32Array(0);
  const random = dice(hash(who.name + '|' + text + '|' + take.id));
  const tune = tuneOf(list, take, { ...m, range: m.range * (0.8 + 0.5 * who.voice.wobble) }, random);
  const pace = m.rate * (0.9 + 0.2 * who.voice.speed); // over 1 is faster
  const tract = base.tract;

  // First a list of stretches, each holding one position of the mouth; then the tracks are filled from it.
  interface Stretch { ms: number; f: Three; a0: number; a1: number; nasal: number; noise: number; noiseHz: number; syllable: number }
  const stretches: Stretch[] = [];
  const add = (syllable: number, ms: number, f: Three, a0: number, a1 = a0, nasal = 0, noise = 0, noiseHz = 1000) =>
    stretches.push({ ms, f, a0, a1, nasal, noise, noiseHz, syllable });
  const quick = Math.sqrt(take.beat / 128) / pace; // consonants shorten less than vowels when the talk is fast

  list.forEach((s, i) => {
    const v1 = VOWELS[s.vowel[0]!]!;
    const v2 = VOWELS[s.vowel[1] ?? s.vowel[0]!]!;
    const strong = s.stress ? 1 : 0.8;
    const consonant = (key: string) => {
      const c = CONSONANTS[key]!;
      const f = c.f[0] ? c.f : v1;
      const through = c.amp * (1 - take.dip * 0.5) + (c.amp > 0.2 ? (1 - take.dip) * 0.3 : 0);
      add(i, c.ms * quick, f, through * strong, through * strong, c.nasal ?? 0, c.hiss?.[0] ?? 0, Math.min(c.hiss?.[1] || v1[1] * tract, 4200));
      if (c.pop) {
        add(i, 8, f, 0, 0, 0, c.pop[0], Math.min(c.pop[1] * tract, 4500)); // the burst as the mouth opens
        add(i, 10, v1, 0, 0, 0, 0.08, v1[1] * tract); // a breath before the voice starts
      }
    };
    if (s.onset) consonant(s.onset);
    // `beat` is the whole syllable, so the vowel gets what the consonant leaves.
    let ms = (take.beat / pace) * (s.stress ? 1.12 : 0.92) - (s.onset ? CONSONANTS[s.onset]!.ms * quick : 0);
    if (s.final) ms *= take.last;
    else if (s.pause === 1) ms *= 1.2;
    ms = Math.max(ms, 50);
    const fade = s.final ? 0.35 : 1 - take.dip * 0.3; // a vowel is loudest as it opens
    if (s.vowel.length > 1) {
      add(i, ms * 0.5, v1, strong, strong * (1 + fade) / 2);
      add(i, ms * 0.5, v2, strong * (1 + fade) / 2, strong * fade);
    } else add(i, ms, v1, strong, strong * fade);
    if (s.coda) {
      const c = CONSONANTS[s.coda]!;
      add(i, c.ms * quick, c.f, c.amp * strong * fade, c.amp * strong * fade * 0.8, c.nasal ?? 0);
    }
    const lastOfAll = i === list.length - 1;
    if (lastOfAll) add(i, 60, v2, strong * fade * 0.5, 0); // let the voice die away
    else if (s.pause === 2) add(i, 50 / pace, v2, 0, 0); // a breath between sentences, never a long silence
    else if (s.pause === 1) add(i, 20 / pace, v2, strong * 0.3, strong * 0.3);
  });

  const lead = 8; // control points of silence before and after, so the sound starts and stops without a click
  const frames = stretches.map((s) => Math.max(2, Math.round(s.ms / 1000 / STEP)));
  const n = frames.reduce((a, b) => a + b, 0) + lead * 2;
  const tr = newTracks(n);
  const st = new Float32Array(n); // the tune, in semitones
  const span = list.map(() => [n, 0] as [number, number]); // where each syllable starts and ends
  let at = lead;
  stretches.forEach((s, k) => {
    for (let j = 0; j < frames[k]!; j++, at++) {
      const u = j / frames[k]!;
      tr.f1[at] = s.f[0] * tract;
      tr.f2[at] = s.f[1] * tract;
      tr.f3[at] = s.f[2] * tract;
      tr.amp[at] = s.a0 + (s.a1 - s.a0) * u;
      tr.nasal[at] = s.nasal;
      tr.noise[at] = s.noise;
      tr.noiseHz[at] = s.noiseHz;
    }
    const sp = span[s.syllable]!;
    sp[0] = Math.min(sp[0], at - frames[k]!);
    sp[1] = at;
  });
  span.forEach(([from, to], i) => {
    for (let j = from; j < to; j++) st[j] = tune[i]![0] + ((tune[i]![1] - tune[i]![0]) * (j - from)) / (to - from);
  });
  // The silent ends take the values next to them, so the smoothing has nothing to jump from.
  for (const v of [tr.f1, tr.f2, tr.f3, tr.noiseHz, st]) {
    v.fill(v[lead]!, 0, lead);
    v.fill(v[n - lead - 1]!, n - lead);
  }
  smooth(tr.f1, 22);
  smooth(tr.f2, 22);
  smooth(tr.f3, 22);
  smooth(tr.amp, 10);
  smooth(tr.nasal, 14);
  smooth(tr.noise, 5);
  smooth(st, take.glide * m.glide);

  // Small unevenness, as in any living voice: a slow drift, a shake when afraid, a little vibrato on a long last note.
  const p1 = random() * 6.28;
  const p2 = random() * 6.28;
  const lastSpan = span.at(-1)!;
  const long = (lastSpan[1] - lastSpan[0]) * STEP > 0.17;
  for (let i = 0; i < n; i++) {
    const t = i * STEP;
    // With the feeling added, never more than a fifth above the creature's own pitch: lively, but still a voice.
    let semis = clamp(st[i]! + m.st, -6, 7);
    semis += (0.1 + 0.15 * who.voice.wobble) * (Math.sin(t * 19.5 + p1) + 0.6 * Math.sin(t * 45.9 + p2));
    semis += m.tremor * Math.sin(t * 47 + p1);
    if (long && i > lastSpan[0]) semis += 0.3 * Math.min(1, ((i - lastSpan[0]) * STEP) / 0.12) * Math.sin((i - lastSpan[0]) * STEP * 35);
    tr.hz[i] = base.hz * 2 ** (semis / 12);
    tr.amp[i] = tr.amp[i]! * (1 + 0.04 * Math.sin(t * 31 + p2));
  }

  const timbre: Timbre = {
    tract,
    tilt: take.tilt * kind.tilt * m.tilt,
    ring: take.ring * kind.ring,
    breath: take.breath + kind.breath + m.breath,
    even: 0.75,
  };
  return level(render(tr, timbre, rate, hash(text) || 1), rate, 0.14 * m.loud);
}
