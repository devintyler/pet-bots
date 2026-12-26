// Sound as plain numbers: reading a recording, playing a piece of it faster or slower without new grit, and soft edges.
// Nothing here needs a browser, so the same sums can be measured and tested with node (home/tools/measure-voices.ts).

/** A recording as numbers from -1 to 1. Stereo becomes one channel. Takes the common kinds of WAV: 16, 24 and 32 bits. */
export function readWav(bytes: ArrayBuffer): { samples: Float32Array; rate: number } {
  const view = new DataView(bytes);
  const name = (at: number) => String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3));
  if (name(0) !== 'RIFF' || name(8) !== 'WAVE') throw new Error('not a WAV file');
  let kind = 1, channels = 1, rate = 48000, bits = 16;
  for (let at = 12; at + 8 <= view.byteLength; ) {
    const size = view.getUint32(at + 4, true);
    if (name(at) === 'fmt ') [kind, channels, rate, bits] = [view.getUint16(at + 8, true), view.getUint16(at + 10, true), view.getUint32(at + 12, true), view.getUint16(at + 22, true)];
    if (name(at) === 'data') {
      const wide = bits / 8, count = Math.floor(Math.min(size, view.byteLength - at - 8) / (wide * channels));
      const one = (p: number): number =>
        bits === 16 ? view.getInt16(p, true) / 32768
        : bits === 24 ? ((view.getInt8(p + 2) << 16) | view.getUint16(p, true)) / 8388608
        : kind === 3 ? view.getFloat32(p, true)
        : view.getInt32(p, true) / 2147483648;
      if (![16, 24, 32].includes(bits)) throw new Error(`a WAV with ${bits} bits is not read here`);
      const samples = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        let sum = 0;
        for (let c = 0; c < channels; c++) sum += one(at + 8 + (i * channels + c) * wide);
        samples[i] = sum / channels;
      }
      return { samples, rate };
    }
    at += 8 + size + (size % 2);
  }
  throw new Error('a WAV without sound');
}

/** The numbers as a 16-bit WAV with one channel, for the measuring tools. */
export function writeWav(samples: Float32Array, rate: number): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2), view = new DataView(bytes.buffer);
  const text = (at: number, word: string) => [...word].forEach((letter, i) => view.setUint8(at + i, letter.charCodeAt(0)));
  text(0, 'RIFF'), view.setUint32(4, 36 + samples.length * 2, true), text(8, 'WAVEfmt ');
  [16, 1, 1].forEach((n, i) => (i ? view.setUint16(18 + i * 2, n, true) : view.setUint32(16, n, true)));
  view.setUint32(24, rate, true), view.setUint32(28, rate * 2, true), view.setUint16(32, 2, true), view.setUint16(34, 16, true);
  text(36, 'data'), view.setUint32(40, samples.length * 2, true);
  samples.forEach((x, i) => view.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, x)) * 32767), true));
  return bytes;
}

// ---- playing faster or slower ----
// A recording played faster sounds higher. To do that one needs its value between two samples. Taking the nearest sample
// (as animalese.js does) adds a hiss that follows the voice; so here every value is worked out from 16 neighbours on each
// side, weighted by a curve (a "windowed sinc") that leaves the recording as it is and adds nothing above what can be heard.
const SIDES = 16; // neighbours on each side
const FINE = 256; // steps of the curve between two neighbours
const CURVE = Float32Array.from({ length: SIDES * FINE + 2 }, (_, i) => {
  const x = i / FINE;
  if (x >= SIDES) return 0;
  const sinc = x ? Math.sin(Math.PI * x) / (Math.PI * x) : 1;
  return sinc * (0.42 + 0.5 * Math.cos((Math.PI * x) / SIDES) + 0.08 * Math.cos((2 * Math.PI * x) / SIDES)); // Blackman
});
/** The value of `from` at the place `at`, which may lie between two samples. `keep` below 1 leaves out the highest tones. */
function between(from: Float32Array, at: number, keep: number): number {
  const reach = SIDES / keep, last = Math.min(from.length - 1, Math.floor(at + reach));
  let sum = 0;
  for (let n = Math.max(0, Math.ceil(at - reach)); n <= last; n++) {
    const x = Math.abs(at - n) * keep * FINE, i = x | 0;
    sum += from[n] * (CURVE[i] + (CURVE[i + 1] - CURVE[i]) * (x - i));
  }
  return sum * keep;
}
/**
 * `count` samples of `from`, beginning at `start`, played `speed` times as fast: 2 is an octave higher and half as long.
 * `bend` in halftones glides the pitch over the piece: it begins that much below `speed` and ends that much above.
 * Played faster, the tones that would land above what a speaker can play are left out first: they would come back as grit.
 */
export function faster(from: Float32Array, speed: number, start: number, count: number, bend = 0): Float32Array {
  const out = new Float32Array(count);
  let at = start;
  for (let i = 0; i < count; i++) {
    const now = speed * 2 ** ((bend * (i / count - 0.5)) / 12);
    out[i] = between(from, at, Math.min(1, 1 / now));
    at += now;
  }
  return out;
}
/** The same sound for another number of samples a second. */
export function atRate(samples: Float32Array, rate: number, wanted: number): Float32Array {
  return rate === wanted ? samples : faster(samples, rate / wanted, 0, Math.floor((samples.length * wanted) / rate));
}

/** Soft edges: a sound that begins or ends in the middle of a wave clicks. Half a cosine wave in, half out, in samples. */
export function soften(piece: Float32Array, rise: number, fall: number): Float32Array {
  rise = Math.min(rise, piece.length >> 1), fall = Math.min(fall, piece.length >> 1);
  for (let i = 0; i < rise; i++) piece[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / rise);
  for (let i = 0; i < fall; i++) piece[piece.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fall);
  return piece;
}

/** Never louder than a speaker can play: all of it is turned down together, so no wave is bent (bending is the grit). */
export function within(samples: Float32Array, most = 0.9): Float32Array {
  let peak = 0;
  for (const x of samples) peak = Math.max(peak, Math.abs(x));
  if (peak > most) for (let i = 0; i < samples.length; i++) samples[i] *= most / peak;
  return samples;
}

/**
 * As loud as the others: the root of the mean square of its loud parts becomes `loud`, and it still never reaches the top.
 * The quiet between words does not count, or a slow talker would be turned up.
 */
export function levelled(samples: Float32Array, rate: number, loud = 0.12): Float32Array {
  const size = Math.round(rate / 50), powers: number[] = [];
  for (let at = 0; at + size <= samples.length; at += size) {
    let sum = 0;
    for (let i = 0; i < size; i++) sum += samples[at + i] ** 2;
    powers.push(sum / size);
  }
  const top = powers.reduce((a, b) => Math.max(a, b), 0), heard = powers.filter((p) => p > top * 0.01);
  const now = Math.sqrt(heard.reduce((a, b) => a + b, 0) / (heard.length || 1));
  if (now) for (let i = 0; i < samples.length; i++) samples[i] *= loud / now;
  return within(samples);
}

/** How strong each tone is: the lengths of a Fourier transform of `size` samples (a power of two) from `start`, under a smooth window. */
export function spectrum(samples: Float32Array, start: number, size: number): Float32Array {
  const re = new Float64Array(size), im = new Float64Array(size);
  for (let i = 0; i < size; i++) re[i] = (samples[start + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  // put in the order the halving needs
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let half = 1; half < size; half <<= 1) {
    const turn = -Math.PI / half;
    for (let from = 0; from < size; from += half << 1)
      for (let k = 0; k < half; k++) {
        const c = Math.cos(turn * k), s = Math.sin(turn * k), a = from + k, b = a + half;
        const x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
        (re[b] = re[a] - x), (im[b] = im[a] - y), (re[a] += x), (im[a] += y);
      }
  }
  return Float32Array.from({ length: size >> 1 }, (_, i) => Math.hypot(re[i], im[i]));
}
