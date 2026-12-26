// Measuring a voice without ears: pitch, speed, gaps, brightness, cleanness. Used by `measure.ts` and the tests.
// Everything here works on plain samples (one channel, -1..1), so it measures exactly what the page plays.
import { readFileSync, writeFileSync } from 'node:fs';

export interface Sound {
  rate: number; // samples per second
  x: Float32Array;
}

/** Reads a 16-bit or float WAV, mixed down to one channel. */
export function readWav(path: string): Sound {
  const b = readFileSync(path);
  let at = 12;
  let rate = 48000;
  let channels = 1;
  let bits = 16;
  let format = 1;
  while (at + 8 <= b.length) {
    const name = b.toString('latin1', at, at + 4);
    const size = b.readUInt32LE(at + 4);
    if (name === 'fmt ') {
      format = b.readUInt16LE(at + 8);
      channels = b.readUInt16LE(at + 10);
      rate = b.readUInt32LE(at + 12);
      bits = b.readUInt16LE(at + 22);
    } else if (name === 'data') {
      const step = (bits / 8) * channels;
      const n = Math.floor(Math.min(size, b.length - at - 8) / step);
      const x = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        let sum = 0;
        for (let c = 0; c < channels; c++) {
          const p = at + 8 + i * step + c * (bits / 8);
          sum += format === 3 ? b.readFloatLE(p) : bits === 16 ? b.readInt16LE(p) / 32768 : b.readInt32LE(p) / 2147483648;
        }
        x[i] = sum / channels;
      }
      return { rate, x };
    }
    at += 8 + size + (size & 1);
  }
  throw new Error(`no sound in ${path}`);
}

export function writeWav(path: string, { rate, x }: Sound): void {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + x.length * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i]!)) * 32767), 44 + i * 2);
  writeFileSync(path, b);
}

export const slice = (s: Sound, from: number, to: number): Sound => ({
  rate: s.rate,
  x: s.x.slice(Math.round(from * s.rate), Math.round(to * s.rate)),
});

/** In-place FFT of a power-of-two length. */
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(ang * k);
        const s = Math.sin(ang * k);
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b]! * c - im[b]! * s;
        const ti = re[b]! * s + im[b]! * c;
        re[b] = re[a]! - tr;
        im[b] = im[a]! - ti;
        re[a] = re[a]! + tr;
        im[a] = im[a]! + ti;
      }
    }
  }
}

/** The average power spectrum (Hann windows, half overlapping). `power[i]` belongs to the frequency `i * rate / size`. */
export function spectrum({ rate, x }: Sound, size = 2048): { power: Float64Array; hz: number } {
  const power = new Float64Array(size / 2);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  let frames = 0;
  for (let at = 0; at + size <= x.length || frames === 0; at += size / 2) {
    for (let i = 0; i < size; i++) {
      re[i] = (x[at + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
      im[i] = 0;
    }
    fft(re, im);
    for (let i = 0; i < size / 2; i++) power[i] = power[i]! + re[i]! ** 2 + im[i]! ** 2;
    frames++;
    if (at + size > x.length) break;
  }
  for (let i = 0; i < power.length; i++) power[i] = power[i]! / frames;
  return { power, hz: rate / size };
}

export const BANDS = [
  ['under 300', 0, 300],
  ['300-1k', 300, 1000],
  ['1k-3k', 1000, 3000],
  ['3k-6k', 3000, 6000],
  ['over 6k', 6000, 30000],
] as const;

/** Where the energy sits: the share of each band (0..1) and the centre of gravity in Hz. */
export function balance(s: Sound): { shares: number[]; centroid: number } {
  const { power, hz } = spectrum(s);
  let all = 0;
  let weighted = 0;
  const shares = BANDS.map(() => 0);
  for (let i = 1; i < power.length; i++) {
    const f = i * hz;
    all += power[i]!;
    weighted += power[i]! * f;
    BANDS.forEach(([, lo, hi], b) => {
      if (f >= lo && f < hi) shares[b] = shares[b]! + power[i]!;
    });
  }
  return { shares: shares.map((v) => v / (all || 1)), centroid: weighted / (all || 1) };
}

/** Loudness over time: RMS in dB of 10 ms windows, one value every 5 ms. */
export function loudness({ rate, x }: Sound): Float64Array {
  const hop = Math.round(rate * 0.005);
  const win = hop * 2;
  const out = new Float64Array(Math.max(0, Math.floor((x.length - win) / hop)));
  for (let f = 0; f < out.length; f++) {
    let sum = 0;
    for (let i = 0; i < win; i++) sum += x[f * hop + i]! ** 2;
    out[f] = 10 * Math.log10(sum / win + 1e-12);
  }
  return out;
}

/**
 * Timing from the loudness curve. A gap is a stretch more than 30 dB under the loudest moment; a dip is a valley at
 * least 6 dB under both its neighbours' peaks, which is how syllables are counted here.
 */
export function timing(s: Sound): { seconds: number; longestGap: number; gapShare: number; lowShare: number; beats: number; perSecond: number } {
  const db = loudness(s);
  const top = Math.max(...db);
  const quiet = top - 30;
  let first = db.findIndex((v) => v > quiet);
  let last = db.findLastIndex((v) => v > quiet);
  if (first < 0) first = last = 0;
  let longest = 0;
  let run = 0;
  let silent = 0;
  let low = 0;
  for (let i = first; i <= last; i++) {
    if (db[i]! <= top - 12) low++;
    if (db[i]! <= quiet) {
      run++;
      silent++;
      longest = Math.max(longest, run);
    } else run = 0;
  }
  // Count the beats: walk the curve, and call it a new beat each time it has fallen 6 dB and risen 6 dB again.
  let beats = 0;
  let high = -200;
  let valley = 200;
  let rising = true;
  for (let i = first; i <= last; i++) {
    const v = Math.max(db[i]!, quiet);
    if (rising) {
      high = Math.max(high, v);
      if (v < high - 6) {
        beats++;
        rising = false;
        valley = v;
      }
    } else {
      valley = Math.min(valley, v);
      if (v > valley + 6) {
        rising = true;
        high = v;
      }
    }
  }
  if (rising && high > quiet + 6) beats++;
  const seconds = ((last - first + 2) * 0.005);
  return { seconds, longestGap: longest * 0.005, gapShare: silent / (last - first + 1), lowShare: low / (last - first + 1), beats, perSecond: beats / seconds };
}

/**
 * Pitch every 10 ms by autocorrelation, with how periodic the sound is there (0..1). Unvoiced frames are left out.
 * `clean` near 1 is a pure, steady tone; grit, hoarseness and noise pull it down.
 */
export function pitch({ rate, x }: Sound, lo = 110, hi = 800): { t: number; hz: number; clean: number }[] {
  const win = Math.round(rate * 0.03);
  const hop = Math.round(rate * 0.01);
  const minLag = Math.floor(rate / hi);
  const maxLag = Math.ceil(rate / lo);
  const out: { t: number; hz: number; clean: number }[] = [];
  const all = loudness({ rate, x });
  const top = all.length ? Math.max(...all) : -120;
  for (let at = 0; at + win + maxLag < x.length; at += hop) {
    let e0 = 0;
    for (let i = 0; i < win; i++) e0 += x[at + i]! ** 2;
    if (10 * Math.log10(e0 / win + 1e-12) < top - 25) continue;
    let best = 0;
    let bestLag = 0;
    const r = new Float64Array(maxLag + 2);
    for (let lag = minLag - 1; lag <= maxLag + 1; lag++) {
      let num = 0;
      let e1 = 0;
      for (let i = 0; i < win; i++) {
        num += x[at + i]! * x[at + i + lag]!;
        e1 += x[at + i + lag]! ** 2;
      }
      r[lag] = num / Math.sqrt(e0 * e1 + 1e-20);
    }
    // The first clear peak, not the highest: a peak at twice the period is as high, and would read an octave low.
    let peak = 0;
    for (let lag = minLag; lag <= maxLag; lag++) peak = Math.max(peak, r[lag]!);
    for (let lag = minLag; lag <= maxLag; lag++) {
      if (r[lag]! > peak * 0.96 && r[lag]! >= r[lag - 1]! && r[lag]! >= r[lag + 1]!) {
        best = r[lag]!;
        bestLag = lag;
        break;
      }
    }
    if (best < 0.5 || !bestLag) continue;
    const a = r[bestLag - 1]!;
    const c = r[bestLag + 1]!;
    const fine = bestLag + (0.5 * (a - c)) / (a - 2 * best + c || 1); // a parabola through the three points
    out.push({ t: at / rate, hz: rate / fine, clean: best });
  }
  return out;
}

const sorted = (v: number[]) => [...v].sort((a, b) => a - b);
export const median = (v: number[]) => (v.length ? sorted(v)[Math.floor(v.length / 2)]! : 0);
export const quantile = (v: number[], q: number) => (v.length ? sorted(v)[Math.min(v.length - 1, Math.floor(v.length * q))]! : 0);
export const semitones = (a: number, b: number) => 12 * Math.log2(a / b);

/**
 * The resonances of the mouth (formants), by linear prediction on the sound brought down to about 11 kHz.
 * Returns the peaks of the smooth spectrum, lowest first. With a high voice these are rough: the harmonics are far apart.
 */
export function formants(s: Sound, order = 12): number[] {
  const step = Math.max(1, Math.round(s.rate / 11025));
  const rate = s.rate / step;
  // A plain average before taking every `step`-th sample is enough of a low-pass for this purpose.
  const n = Math.floor(s.x.length / step);
  const y = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = 0; k < step; k++) sum += s.x[i * step + k]!;
    y[i] = sum / step;
  }
  for (let i = n - 1; i > 0; i--) y[i] = (y[i]! - 0.97 * y[i - 1]!) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  const r = new Float64Array(order + 1);
  for (let k = 0; k <= order; k++) for (let i = k; i < n; i++) r[k] = r[k]! + y[i]! * y[i - k]!;
  // Levinson-Durbin
  const a = new Float64Array(order + 1);
  a[0] = 1;
  let err = r[0]! || 1e-9;
  for (let i = 1; i <= order; i++) {
    let acc = r[i]!;
    for (let j = 1; j < i; j++) acc += a[j]! * r[i - j]!;
    const k = -acc / err;
    const next = a.slice();
    for (let j = 1; j < i; j++) next[j] = a[j]! + k * a[i - j]!;
    next[i] = k;
    a.set(next);
    err *= 1 - k * k;
  }
  const peaks: number[] = [];
  const mag = (f: number) => {
    let re = 0;
    let im = 0;
    for (let k = 0; k <= order; k++) {
      re += a[k]! * Math.cos((-2 * Math.PI * f * k) / rate);
      im += a[k]! * Math.sin((-2 * Math.PI * f * k) / rate);
    }
    return 1 / (re * re + im * im);
  };
  let prev = mag(90);
  let cur = mag(100);
  for (let f = 110; f < rate / 2 - 100; f += 10) {
    const next = mag(f);
    if (cur > prev && cur >= next) peaks.push(f - 10);
    prev = cur;
    cur = next;
  }
  return peaks;
}

export interface Report {
  seconds: number;
  beats: number;
  perSecond: number;
  longestGapMs: number;
  gapShare: number;
  lowShare: number; // the share of the time spent more than 12 dB under the loudest moment: high means choppy
  pitchHz: number;
  pitchLowHz: number;
  pitchHighHz: number;
  rangeSemitones: number;
  clean: number;
  centroidHz: number;
  shares: number[];
  peak: number;
  crestDb: number;
  clipped: number;
}

/** Everything at once, for a table. */
export function report(s: Sound): Report {
  const t = timing(s);
  const p = pitch(s);
  const hz = p.map((v) => v.hz);
  const b = balance(s);
  let peak = 0;
  let sum = 0;
  let clipped = 0;
  for (const v of s.x) {
    peak = Math.max(peak, Math.abs(v));
    sum += v * v;
    if (Math.abs(v) >= 0.999) clipped++;
  }
  const lo = quantile(hz, 0.05);
  const hi = quantile(hz, 0.95);
  return {
    seconds: t.seconds,
    beats: t.beats,
    perSecond: t.perSecond,
    longestGapMs: Math.round(t.longestGap * 1000),
    gapShare: t.gapShare,
    lowShare: t.lowShare,
    pitchHz: median(hz),
    pitchLowHz: lo,
    pitchHighHz: hi,
    rangeSemitones: lo ? semitones(hi, lo) : 0,
    clean: median(p.map((v) => v.clean)),
    centroidHz: b.centroid,
    shares: b.shares,
    peak,
    crestDb: 20 * Math.log10(peak / Math.sqrt(sum / (s.x.length || 1)) + 1e-12),
    clipped,
  };
}
