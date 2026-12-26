// A made voice that talks, grown from the one creature whose voice sounded like words (Steepwell: a low "coo" between 250
// and 500 Hz, with a mouth). Nothing is recorded. What makes it talk rather than sing:
//   - a pitch at which a mouth can be heard, for everybody (letters.ts, `wayOf`);
//   - a mouth with five places instead of two, that moves while a sound lasts ("a-i", and from each consonant into the vowel);
//   - consonants that are what the letter is: lips closing for b and m, a tick of air for t and k, a hiss only for s and f;
//   - short sounds with a quick beginning.
// The voice itself is a sum of pure tones (the overtones of the pitch), each as loud as the mouth lets it be at that moment.
// So there is no noise under it and no step in it. Air is only used where speech has air: inside s, f, h, and the tick of p, t, k.
import { hash } from '../babble.ts';
import type { Voice } from '../babble.ts';
import { lengthOf } from './letters.ts';
import type { Said, Way } from './letters.ts';
import { soften, within } from './samples.ts';

/** Where a mouth lets sound through, in Hz, for a grown person. A creature's is smaller: all of it times its `size`. */
type Mouth = readonly [number, number, number];
const A: Mouth = [730, 1090, 2440], E: Mouth = [530, 1840, 2480], I: Mouth = [280, 2250, 2900], O: Mouth = [570, 840, 2410], U: Mouth = [310, 870, 2250];
const SHORT_I: Mouth = [380, 1990, 2550], SHORT_U: Mouth = [450, 1030, 2380];

type Consonant = {
  hold: number; // seconds it lasts before the mouth opens
  mouth: Mouth; // where the mouth is meanwhile
  voice: number; // how much of the voice sounds through it
  dark?: boolean; // closed lips or nose: only the low tones come through
  hiss?: [hz: number, loud: number]; // air all through it
  tick?: [hz: number, loud: number]; // a tick of air as it opens
  air?: number; // seconds of breath between the tick and the voice: p, t, k
  glide: number; // seconds the mouth takes from here to the vowel
};
const CONSONANTS: Record<string, Consonant> = {
  b: { hold: 0.03, mouth: [220, 900, 2300], voice: 0.22, dark: true, tick: [900, 0.5], glide: 0.03 },
  d: { hold: 0.03, mouth: [220, 1800, 2700], voice: 0.22, dark: true, tick: [3800, 0.5], glide: 0.03 },
  g: { hold: 0.03, mouth: [220, 2200, 2400], voice: 0.22, dark: true, tick: [2200, 0.55], glide: 0.035 },
  p: { hold: 0.012, mouth: [300, 900, 2300], voice: 0, tick: [1000, 0.8], air: 0.02, glide: 0.03 },
  t: { hold: 0.012, mouth: [300, 1800, 2700], voice: 0, tick: [4200, 0.9], air: 0.02, glide: 0.03 },
  k: { hold: 0.012, mouth: [300, 2200, 2400], voice: 0, tick: [2300, 0.9], air: 0.025, glide: 0.035 },
  m: { hold: 0.045, mouth: [250, 1000, 2200], voice: 0.5, dark: true, glide: 0.012 },
  n: { hold: 0.045, mouth: [250, 1600, 2600], voice: 0.5, dark: true, glide: 0.012 },
  l: { hold: 0.04, mouth: [360, 1100, 2900], voice: 0.7, glide: 0.03 },
  r: { hold: 0.04, mouth: [350, 1150, 1550], voice: 0.7, glide: 0.04 },
  w: { hold: 0.025, mouth: [300, 650, 2300], voice: 0.7, glide: 0.05 },
  y: { hold: 0.025, mouth: [270, 2300, 3000], voice: 0.7, glide: 0.05 },
  s: { hold: 0.055, mouth: [300, 1800, 2600], voice: 0, hiss: [6500, 0.8], glide: 0.02 },
  z: { hold: 0.045, mouth: [250, 1800, 2600], voice: 0.35, dark: true, hiss: [6500, 0.45], glide: 0.02 },
  f: { hold: 0.045, mouth: [300, 1100, 2300], voice: 0, hiss: [4500, 0.4], glide: 0.02 },
  v: { hold: 0.04, mouth: [250, 1100, 2300], voice: 0.35, dark: true, hiss: [4500, 0.22], glide: 0.02 },
  h: { hold: 0.035, mouth: [500, 1500, 2500], voice: 0, hiss: [1700, 0.4], glide: 0.01 },
  c: { hold: 0.05, mouth: [300, 2000, 2700], voice: 0, hiss: [3300, 0.75], glide: 0.025 }, // "sh" and "ch"
  j: { hold: 0.045, mouth: [250, 2000, 2700], voice: 0.3, dark: true, hiss: [3300, 0.45], glide: 0.025 },
};
/** A consonant, a vowel that may move into a second one, and a consonant after it. */
type Spoken = { before?: string; vowel: Mouth; into?: Mouth; after?: string };
/** Each letter is said about as its name is: "bee", "ef", "kay". That is what talking in letters sounds like. */
const NAMES: Record<string, Spoken> = {
  a: { vowel: E, into: I }, b: { before: 'b', vowel: I }, c: { before: 's', vowel: I }, d: { before: 'd', vowel: I }, e: { vowel: I },
  f: { vowel: E, after: 'f' }, g: { before: 'j', vowel: I }, h: { vowel: E, into: I, after: 'c' }, i: { vowel: A, into: I },
  j: { before: 'j', vowel: E, into: I }, k: { before: 'k', vowel: E, into: I }, l: { vowel: E, after: 'l' }, m: { vowel: E, after: 'm' },
  n: { vowel: E, after: 'n' }, o: { vowel: O, into: U }, p: { before: 'p', vowel: I }, q: { before: 'k', vowel: I, into: U },
  r: { vowel: A, after: 'r' }, s: { vowel: E, after: 's' }, t: { before: 't', vowel: I }, u: { before: 'y', vowel: U },
  v: { before: 'v', vowel: I }, w: { before: 'w', vowel: SHORT_U, into: U }, x: { vowel: E, after: 'x' }, y: { before: 'w', vowel: A, into: I },
  z: { before: 'z', vowel: I },
  0: { before: 'z', vowel: I, into: O }, 1: { before: 'w', vowel: A, after: 'n' }, 2: { before: 't', vowel: U }, 3: { before: 'f', vowel: I },
  4: { before: 'f', vowel: O }, 5: { before: 'f', vowel: A, into: I }, 6: { before: 's', vowel: SHORT_I, after: 'x' }, 7: { before: 's', vowel: E, after: 'n' },
  8: { vowel: E, into: I }, 9: { before: 'n', vowel: A, into: I },
};

/** A value that moves in straight lines between the moments it was given. */
class Line {
  #points: [number, number][] = [];
  to(time: number, value: number): this {
    this.#points.push([Math.max(time, this.#points.at(-1)?.[0] ?? 0), value]);
    return this;
  }
  at(time: number): number {
    const p = this.#points;
    if (time <= p[0][0]) return p[0][1];
    for (let i = 1; i < p.length; i++) if (time < p[i][0]) return p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * (time - p[i - 1][0])) / (p[i][0] - p[i - 1][0] || 1);
    return p.at(-1)![1];
  }
}

/** Everything that moves while one short sound is said: the three places of the mouth, the voice, and the air. */
function movesOf({ before, vowel, into, after }: Spoken, long: number) {
  const mouth = [new Line(), new Line(), new Line()], voice = new Line(), dark = new Line(), hiss = new Line(), hissHz = new Line();
  const reach = (time: number, to: Mouth) => mouth.forEach((line, i) => line.to(time, to[i]));
  const first = before ? CONSONANTS[before] : null, last = after && after !== 'x' && !'ptkbdg'.includes(after) ? CONSONANTS[after] : null;
  const stops = !!after && !last; // ends by closing: "k", "t", and the "ks" of x
  // A consonant never takes more than a good third of the time, however short the sound is.
  const squeeze = first ? Math.min(1, (0.4 * long) / (first.hold + (first.air ?? 0))) : 1;
  let opens = 0; // when the voice is fully there
  hiss.to(0, 0), hissHz.to(0, first?.hiss?.[0] ?? first?.tick?.[0] ?? 3000);
  if (first) {
    const hold = first.hold * squeeze, air = (first.air ?? 0) * squeeze;
    opens = hold + air;
    reach(0, first.mouth), reach(hold, first.mouth);
    voice.to(0, first.voice).to(hold + air, first.voice).to(hold + air + 0.006, 1);
    dark.to(0, first.dark ? 1 : 0).to(hold, first.dark ? 1 : 0).to(hold + 0.01, 0);
    if (first.hiss) hiss.to(0.006, first.hiss[1]).to(hold - 0.004, first.hiss[1]).to(hold + 0.01, 0);
    if (first.tick) {
      hiss.to(hold - 0.001, 0).to(hold + 0.001, first.tick[1]).to(hold + 0.009, air ? 0.2 : 0);
      hissHz.to(hold + 0.009, first.tick[0]);
      // the breath after p, t, k goes through the mouth of the vowel
      if (air) hissHz.to(hold + 0.012, vowel[1]), hiss.to(hold + air, 0.16).to(hold + air + 0.01, 0);
    }
    reach(opens + first.glide * squeeze, vowel);
  } else {
    reach(0, vowel), voice.to(0, 1), dark.to(0, 0);
  }
  const closes = long - (stops ? Math.min(0.07, 0.4 * long) : last ? Math.min(last.hold + 0.02, 0.45 * long) : 0);
  reach(closes, into ?? vowel);
  voice.to(closes, 0.85);
  if (last) {
    reach(closes + last.glide, last.mouth);
    voice.to(closes + 0.012, last.voice);
    dark.to(closes, 0).to(closes + 0.015, last.dark ? 1 : 0);
    if (last.hiss) hissHz.to(closes, last.hiss[0]), hiss.to(closes, 0).to(closes + 0.012, last.hiss[1]).to(long - 0.01, last.hiss[1] * 0.7);
  } else if (stops) {
    voice.to(closes + 0.01, 0);
    // "x" opens again into an s; the others stay shut, which is what makes a word end short
    if (after === 'x') hissHz.to(closes + 0.02, 6500), hiss.to(closes + 0.025, 0).to(closes + 0.035, 0.8).to(long - 0.008, 0.5);
  }
  return { mouth, voice, dark, hiss, hissHz, opens };
}

/** What makes one made voice different from another, besides how it talks. */
export type Timbre = {
  size: number; // the mouth: above 1 smaller than a grown person's, and so brighter
  tilt: number; // how quickly the overtones get quieter: 1 is a clear voice, more is softer
  even: number; // how loud every second overtone is: below 1 it sounds hollow, like a flute
};
/** From its kind of voice, as today's are built (voices.ts): a coo is soft and hollow, a growl has everything in it. */
const KINDS: Record<Voice['kind'], [tilt: number, even: number, size: number]> = {
  chirp: [0.95, 0.8, 1.15], coo: [1.05, 0.7, 1], squeak: [0.85, 0.55, 1.2], hum: [1, 1, 0.9], growl: [0.8, 1, 0.85], chime: [1.15, 0.9, 1.1],
};
export function timbreOf(voice: Voice, who: string, way: Way): Timbre {
  const [tilt, even, size] = KINDS[voice.kind];
  // Who talks higher has the smaller mouth: from 1.15 (a woman) to 1.6 (smaller than a small child).
  const small = 1.15 + 0.45 * (Math.log(way.hz / 150) / Math.log(520 / 150));
  return { tilt, even, size: small * size ** 0.5 * (0.94 + 0.12 * hash(`${who || voice.kind} mouth size`)) };
}

// A throat is a tube, and a tube lets sound through at ever higher places, about 1000 Hz apart. The lowest three are moved
// by the tongue and lips and say which vowel it is. The others stay, and are what makes a voice bright: without them it is dull.
const ABOVE = [3500, 4500, 5500, 6500, 7500, 8500];
const WIDE = [80, 100, 150, 220, 280, 360, 450, 550, 650]; // how wide each place is, in Hz: narrow rings, wide only lifts a little
/** Luck that can be asked for again and again, the same each time for the same beginning. */
function lucky(seed: number): () => number {
  let a = Math.floor(seed * 2 ** 32) | 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** One short sound: a letter or a syllable. It glides from `from` Hz to `to`. */
function utter(spoken: Spoken, long: number, from: number, to: number, timbre: Timbre, rate: number, seed: number): Float32Array {
  const moves = movesOf(spoken, long), count = Math.round(long * rate), out = new Float32Array(count);
  const block = Math.round(rate / 500); // the mouth is looked at 500 times a second, and moves evenly in between
  const most = Math.floor(Math.min(0.45 * rate, 15000) / Math.max(from, to)); // overtones up to the top of hearing, never beyond what the speaker can play
  let now = new Float64Array(most + 1), next = new Float64Array(most + 1);
  /** How loud each overtone is at one moment. */
  const loudness = (time: number, hz: number, into: Float64Array) => {
    const places = [...moves.mouth.map((line) => line.at(time) * timbre.size), ...ABOVE.map((hz) => hz * timbre.size)];
    const voice = moves.voice.at(time), dark = moves.dark.at(time);
    // A high voice has few overtones, and one that lands right on a place of the mouth would ring out: there the places are wider.
    const wider = 1 + hz / 400;
    for (let n = 1; n <= most; n++) {
      const f = n * hz;
      // One after the other, as in a throat: each place lifts what is near it, leaves what is below alone, and takes from what is above.
      let through = 1;
      for (let k = 0; k < places.length; k++) through *= places[k] ** 2 / Math.hypot(places[k] ** 2 - f ** 2, f * WIDE[k] * wider);
      into[n] = (voice * through * (n % 2 ? 1 : timbre.even)) / n ** timbre.tilt / (1 + dark * (f / 500) ** 2);
    }
  };
  const pitch = (time: number) => from * (to / from) ** Math.min(1, time / long);
  // The open vowel in the middle counts as loudness 1, so that the air of the consonants has something to be measured against:
  // an "s" is about a fifth as strong as the vowel beside it, as in the reference recording and in people.
  const middle = (moves.opens + long) / 2;
  loudness(middle, pitch(middle), now);
  const level = moves.voice.at(middle) / Math.sqrt(now.reduce((sum, a) => sum + a * a, 0) / 2 || 1);
  loudness(0, pitch(0), now);
  const air = lucky(seed);
  let phase = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let start = 0; start < count; start += block) {
    const t0 = start / rate, t1 = (start + block) / rate, hz0 = pitch(t0), hz1 = pitch(t1);
    loudness(t1, hz1, next);
    // the air goes through one filter that lets a band round `hissHz` through (a "bandpass", as in voices.ts)
    const h0 = moves.hiss.at(t0), h1 = moves.hiss.at(t1), w = (2 * Math.PI * Math.min(moves.hissHz.at(t0) * timbre.size ** 0.5, 0.4 * rate)) / rate;
    const alpha = Math.sin(w) / (2 * 1.3), a0 = 1 + alpha, b0 = alpha / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - alpha) / a0;
    for (let i = 0; i < block && start + i < count; i++) {
      const part = i / block;
      phase += (2 * Math.PI * (hz0 + (hz1 - hz0) * part)) / rate;
      if (phase > Math.PI) phase -= 2 * Math.PI;
      // every overtone is a sine wave; the next one follows from the two before it, which is quicker than asking for each
      const twice = 2 * Math.cos(phase);
      let before = 0, wave = Math.sin(phase), sum = 0;
      for (let n = 1; n <= most; n++) {
        sum += (now[n] + (next[n] - now[n]) * part) * wave;
        [before, wave] = [wave, twice * wave - before];
      }
      const x = air() * 2 - 1, y = b0 * (x - x2) - a1 * y1 - a2 * y2;
      [x2, x1, y2, y1] = [x1, x, y1, y];
      out[start + i] = sum * level + y * (h0 + (h1 - h0) * part);
    }
    [now, next] = [next, now];
  }
  // as loud as any other: by its loudest 0.03 seconds
  const span = Math.round(0.03 * rate);
  let sum = 0, loudest = 0;
  for (let i = 0; i < count; i++) {
    sum += out[i] ** 2 - (i >= span ? out[i - span] ** 2 : 0);
    loudest = Math.max(loudest, sum);
  }
  const gain = 0.2 / Math.sqrt(loudest / span || 1);
  for (let i = 0; i < count; i++) out[i] *= gain;
  return soften(out, Math.round((moves.opens ? 0.002 : 0.005) * rate), Math.round(0.012 * rate));
}

function mix(pieces: { at: number; samples: Float32Array; loud: number }[], long: number, rate: number): Float32Array {
  const out = new Float32Array(Math.ceil((long + 0.08) * rate));
  for (const { at, samples, loud } of pieces) {
    const from = Math.round(at * rate);
    for (let i = 0; i < samples.length && from + i < out.length; i++) out[from + i] += samples[i] * loud * 1.5;
  }
  return within(out);
}

/** The consonant a syllable begins or ends with, as a sound we have: "ch" and "sh" are one, "c" is a k unless before e or i. */
function consonant(letters: string, next = ''): string | undefined {
  if (!letters) return undefined;
  const two = { sh: 'c', ch: 'c', th: 'f', ph: 'f', wh: 'w', qu: 'k', ck: 'k', ng: 'n' }[letters.slice(0, 2)];
  const one = letters[0] === 'c' ? (/[ei]/.test(next) ? 's' : 'k') : letters[0] === 'q' ? 'k' : letters[0] === 'x' ? 's' : letters[0];
  return two ?? (one in CONSONANTS ? one : undefined);
}
const VOWELS: Record<string, [Mouth, Mouth?]> = {
  a: [A], e: [E], i: [SHORT_I], o: [O], u: [SHORT_U], y: [I], ee: [I], ea: [I], oo: [U], ou: [A, U], ow: [A, U], ai: [E, I], ay: [E, I], oi: [O, I], oy: [O, I], ie: [A, I],
};
/** A syllable of the text as sounds: "rock" is r, o and a mouth that shuts. */
export function soundsOf(text: string): Spoken {
  const [, lead = '', middle = '', tail = ''] = /^([^aeiouy]*)([aeiouy]*)(.*)$/.exec(text.toLowerCase().replace(/[^a-z]/g, '')) ?? [];
  const [vowel, into] = VOWELS[middle.slice(0, 2)] ?? VOWELS[middle[0]] ?? [SHORT_U];
  const after = consonant(tail);
  // w, y and h do not end a syllable; a syllable ending in "x" keeps its "ks"
  return { before: consonant(lead, middle[0]), vowel, into, after: tail[0] === 'x' ? 'x' : after && 'wyhj'.includes(after) ? undefined : after };
}

/** One letter by itself, for measuring and testing. */
export const sayOne = (letter: string, long: number, hz: number, timbre: Timbre, rate: number): Float32Array => utter(NAMES[letter], long, hz, hz * 0.97, timbre, rate, 0.5);

/**
 * What letters.ts worked out, said by the made voice. In letters, each is said about as its name is; in syllables, each
 * begins and ends with its own consonants, and a syllable that ends in k or t ends short.
 */
export function sayGrown(said: readonly Said[], way: Way, timbre: Timbre, rate: number, by: 'letters' | 'syllables' = 'letters'): Float32Array {
  const pieces = said.flatMap((s, i) => {
    const spoken = by === 'letters' || /\d/.test(s.text) ? NAMES[s.text] : soundsOf(s.text);
    if (!spoken) return [];
    const hz = way.hz * 2 ** (s.steps / 12);
    return [{ at: s.at, loud: s.loud, samples: utter(spoken, s.long + 0.012, hz * 2 ** (-s.bend / 24), hz * 2 ** (s.bend / 24), timbre, rate, hash(`${s.text}${i}`)) }];
  });
  return mix(pieces, lengthOf(said), rate);
}
