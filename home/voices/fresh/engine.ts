// The mouth and throat: turns a description of a voice over time into samples.
//
// How it works. A voice is a buzz from the throat (a pitch and all its overtones) shaped by the mouth, which lets some
// frequencies through more than others (the formants: three of them tell "a" from "i" from "u"). Here every overtone is
// its own sine wave, and its loudness is worked out from the formants directly. That has two good sides: nothing can
// alias or overload, so the sound cannot turn gritty; and it runs the same in Node (to measure) and in the browser
// (to play, through an AudioBuffer). Hiss, for "h", "sh" and the little pop of a "t", is filtered noise beside it.
//
// The description is a set of tracks: one value every STEP seconds for pitch, loudness, formants and so on. `speak.ts`
// writes the tracks from a line of text; this file knows nothing about words.

/** Seconds between two control points. */
export const STEP = 0.0025;

export interface Tracks {
  n: number; // control points
  hz: Float32Array; // pitch
  amp: Float32Array; // loudness of the voiced sound, 0..1
  f1: Float32Array; // the three formants that the tongue and lips move, in Hz
  f2: Float32Array;
  f3: Float32Array;
  nasal: Float32Array; // 0..1: how much the sound goes through the nose (m, n)
  noise: Float32Array; // loudness of the hiss, 0..1
  noiseHz: Float32Array; // where the hiss sits
}

/** What stays the same for one line: whose throat it is and how it is used. */
export interface Timbre {
  tract: number; // 1 = a grown man's mouth; 1.15 a woman's; 1.4 a small child's. Moves the upper formants up.
  tilt: number; // Hz above which the overtones fall away faster. Lower is softer and darker.
  ring: number; // 1 = normal; under 1 the formants ring more clearly, over 1 they blur
  breath: number; // 0..1: air mixed into the voice
  even: number; // 0..1: how far loud and quiet vowels are evened out ("a" is naturally louder than "i")
  soft?: number; // 0 = a speaking voice; towards 1 the upper overtones fall away, to a rounder, flute-like tone
  hollow?: number; // 0..1: takes away every second overtone, which gives the hollow sound of an ocarina
}

export const newTracks = (n: number): Tracks => ({
  n,
  hz: new Float32Array(n),
  amp: new Float32Array(n),
  f1: new Float32Array(n),
  f2: new Float32Array(n),
  f3: new Float32Array(n),
  nasal: new Float32Array(n),
  noise: new Float32Array(n),
  noiseHz: new Float32Array(n),
});

const MOST = 80; // overtones at most
const TOP = 8500; // nothing voiced above this: a phone speaker gains nothing there, and it only adds glare

/** A small random-number maker that gives the same numbers for the same seed, so a line always sounds the same. */
export function dice(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The loudness of each overtone at control point `i`, as two numbers per overtone (for its sine and its cosine: the
 * mouth shifts the overtones in time as well as changing their size). Returns how many overtones there are.
 */
function overtones(tr: Tracks, v: Timbre, i: number, top: number, sin: Float64Array, cos: Float64Array): number {
  const f0 = tr.hz[i]!;
  const amp = tr.amp[i]!;
  sin.fill(0);
  cos.fill(0);
  if (amp < 1e-4 || f0 < 40) return 0;
  const nasal = tr.nasal[i]!;
  // A formant under the pitch would leave the voice thin; real high voices open the mouth to keep it above.
  const F = [Math.max(tr.f1[i]!, f0 * 0.98), tr.f2[i]!, tr.f3[i]!, 3500 * v.tract, 4500 * v.tract];
  // Widths of the formants. A wide first formant keeps the loudness even while the pitch slides across it.
  const B = [
    Math.max(70 * v.ring, f0 * 0.22) + nasal * 90,
    95 * v.ring * v.tract + nasal * 60,
    150 * v.ring * v.tract + nasal * 80,
    230 * v.tract,
    330 * v.tract,
  ];
  const nosePole = 270 * v.tract; // through the nose: a low hum is added,
  const noseZero = 520 * v.tract; // and a band above it is taken away
  const count = Math.min(MOST, Math.floor(top / f0));
  let power = 0;
  for (let k = 1; k <= count; k++) {
    const f = k * f0;
    // The throat: strongest near the pitch itself, then each octave half as loud, then faster above `tilt`.
    const r = f / f0;
    let size = (r / (1 + r * r)) / Math.sqrt(1 + (f / v.tilt) ** 2);
    if (v.soft) size *= k ** -v.soft;
    if (v.hollow && k % 2 === 0) size *= 1 - v.hollow;
    size *= (f * f) / (f * f + 150 * 150); // a little less of the deep hum no small speaker can play
    size *= Math.min(1, (top - f) / 1500); // fade out towards the top instead of stopping dead
    // The mouth: one resonance per formant, multiplied together (complex numbers: re and im).
    let re = 1;
    let im = 0;
    for (let m = 0; m < 5; m++) {
      const x = 1 - (f / F[m]!) ** 2;
      const y = (f * B[m]!) / (F[m]! * F[m]!);
      const d = x * x + y * y;
      const nr = (re * x + im * y) / d;
      im = (im * x - re * y) / d;
      re = nr;
    }
    if (nasal > 0.001) {
      const zr = 1 - (f / noseZero) ** 2;
      const zi = (f * 110) / (noseZero * noseZero);
      const pr = 1 - (f / nosePole) ** 2;
      const pi = (f * 110) / (nosePole * nosePole);
      const d = pr * pr + pi * pi;
      const hr = 1 - nasal + (nasal * (zr * pr + zi * pi)) / d;
      const hi = (nasal * (zi * pr - zr * pi)) / d;
      const nr = re * hr - im * hi;
      im = re * hi + im * hr;
      re = nr;
    }
    sin[k] = size * re;
    cos[k] = size * im;
    power += sin[k]! ** 2 + cos[k]! ** 2;
  }
  const gain = amp / Math.sqrt(power + 1e-12) ** v.even;
  for (let k = 1; k <= count; k++) {
    sin[k] = sin[k]! * gain;
    cos[k] = cos[k]! * gain;
  }
  return count;
}

/** One band of noise: a filter that lets through the frequencies around `hz`. */
function band() {
  let low = 0;
  let mid = 0;
  return (x: number, hz: number, sharp: number, rate: number): number => {
    const f = 2 * Math.sin((Math.PI * Math.min(hz, rate / 7)) / rate);
    const q = 1 / sharp;
    low += f * mid;
    const high = x - low - q * mid;
    mid += f * high;
    return mid * q;
  };
}

/** Turns tracks into samples at `rate` samples per second. Not yet levelled: see `level`. */
export function render(tr: Tracks, v: Timbre, rate: number, seed = 1): Float32Array {
  const per = Math.round(rate * STEP); // samples per control point
  const out = new Float32Array(Math.max(0, tr.n - 1) * per);
  const top = Math.min(TOP, rate * 0.45);
  let sinA = new Float64Array(MOST + 1);
  let cosA = new Float64Array(MOST + 1);
  let sinB = new Float64Array(MOST + 1);
  let cosB = new Float64Array(MOST + 1);
  const random = dice(seed);
  const hissA = band();
  const hissB = band();
  const air = band();
  let phase = 0;
  let countA = tr.n ? overtones(tr, v, 0, top, sinA, cosA) : 0;
  for (let i = 0; i + 1 < tr.n; i++) {
    const countB = overtones(tr, v, i + 1, top, sinB, cosB);
    const count = Math.max(countA, countB);
    const hz0 = tr.hz[i]!;
    const hz1 = tr.hz[i + 1]!;
    for (let s = 0; s < per; s++) {
      const u = s / per; // 0..1 between the two control points
      phase += (2 * Math.PI * (hz0 + (hz1 - hz0) * u)) / rate;
      if (phase > 2 * Math.PI) phase -= 2 * Math.PI;
      let y = 0;
      if (count) {
        // sin and cos of every multiple of the phase, each from the two before it (cheaper than calling Math.sin).
        const c1 = Math.cos(phase);
        let sPrev = 0;
        let cPrev = 1;
        let sNow = Math.sin(phase);
        let cNow = c1;
        for (let k = 1; k <= count; k++) {
          y += (sinA[k]! + (sinB[k]! - sinA[k]!) * u) * sNow + (cosA[k]! + (cosB[k]! - cosA[k]!) * u) * cNow;
          const sNext = 2 * c1 * sNow - sPrev;
          const cNext = 2 * c1 * cNow - cPrev;
          sPrev = sNow;
          cPrev = cNow;
          sNow = sNext;
          cNow = cNext;
        }
      }
      const white = random() * 2 - 1;
      const amp = tr.amp[i]! + (tr.amp[i + 1]! - tr.amp[i]!) * u;
      const noise = tr.noise[i]! + (tr.noise[i + 1]! - tr.noise[i]!) * u;
      if (noise > 1e-4) {
        const hz = tr.noiseHz[i]!;
        y += noise * 0.5 * (hissA(white, hz, 1.6, rate) + 0.5 * hissB(white, hz * 1.7, 1.6, rate));
      }
      if (v.breath > 0 && amp > 1e-4) {
        // Air in the voice comes in puffs with each beat of the throat, which is what makes it part of the voice.
        y += v.breath * amp * 0.09 * (0.6 + 0.4 * Math.cos(phase)) * air(white, tr.f2[i]! * 1.1, 1.2, rate);
      }
      out[i * per + s] = y;
    }
    [sinA, sinB] = [sinB, sinA];
    [cosA, cosB] = [cosB, cosA];
    countA = countB;
  }
  return out;
}

/**
 * Brings a rendered line to one loudness, by one multiplication for the whole line: nothing is squeezed or clipped, so
 * nothing is distorted. `loud` is the RMS of the loud parts; the peak stays under 0.89 whatever happens.
 */
export function level(x: Float32Array, rate: number, loud = 0.14): Float32Array {
  const win = Math.round(rate * 0.02);
  const each: number[] = [];
  let peak = 0;
  for (let at = 0; at + win <= x.length; at += win) {
    let sum = 0;
    for (let i = 0; i < win; i++) sum += x[at + i]! ** 2;
    each.push(Math.sqrt(sum / win));
  }
  for (const s of x) peak = Math.max(peak, Math.abs(s));
  each.sort((a, b) => a - b);
  const loudNow = each[Math.floor(each.length * 0.9)] || 1e-9;
  const gain = Math.min(loud / loudNow, 0.89 / (peak || 1e-9));
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = x[i]! * gain;
  return out;
}
