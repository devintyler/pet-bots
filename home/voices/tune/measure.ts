// What can be measured of the difference between today's voice and the cleaned one. Runs in the browser.
import { render } from './play.ts';
import type { Line, Who } from './play.ts';
import { rest } from './knobs.ts';
import type { Removed } from './voice.ts';

const RATE = 44100;
/** Loudness, the highest point, and where the weight of the sound lies (brightness), from the samples. */
export function facts(x: Float32Array): { loud: number; peak: number; bright: number; seconds: number } {
  let peak = 0, end = 0, sum = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]!);
    peak = Math.max(peak, a);
    if (a > 0.001) end = i;
  }
  for (let i = 0; i <= end; i++) sum += x[i]! * x[i]!;
  // brightness: the middle of the spectrum, taken in pieces of 2048 samples
  const size = 2048;
  let weighed = 0, all = 0;
  for (let from = 0; from + size <= end + size && from + size <= x.length; from += size) {
    const re = Float64Array.from({ length: size }, (_, i) => x[from + i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size)));
    const im = new Float64Array(size);
    spectrum(re, im);
    for (let k = 1; k < size / 2; k++) {
      const power = re[k]! ** 2 + im[k]! ** 2;
      weighed += power * ((k * RATE) / size);
      all += power;
    }
  }
  return { loud: 10 * Math.log10(sum / (end + 1) || 1e-12), peak, bright: weighed / (all || 1), seconds: end / RATE };
}
function spectrum(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j |= bit;
    if (i < j) [re[i], re[j]] = [re[j]!, re[i]!];
  }
  for (let len = 2; len <= n; len *= 2) {
    const turn = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len)
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(turn * k), s = Math.sin(turn * k), a = i + k, b = a + len / 2;
        const x = re[b]! * c - im[b]! * s, y = re[b]! * s + im[b]! * c;
        [re[b], im[b]] = [re[a]! - x, im[a]! - y];
        re[a] = re[a]! + x;
        im[a] = im[a]! + y;
      }
  }
}

/** The share of the sounding samples that are the same in both. */
export function same(a: Float32Array, b: Float32Array): number {
  let sounding = 0, equal = 0;
  for (let i = 0; i < a.length; i++) {
    if (Math.abs(a[i]!) < 0.001 && Math.abs(b[i]!) < 0.001) continue;
    sounding++;
    if (Math.abs(a[i]! - b[i]!) < 0.0005) equal++;
  }
  return sounding ? equal / sounding : 1;
}

/** Today beside cleaned, for one creature, averaged over the lines. */
export async function compare(who: Who, lines: Line[], gone: Removed) {
  const rows: { today: ReturnType<typeof facts>; cleaned: ReturnType<typeof facts> }[] = [];
  for (const line of lines) {
    const today = await render(who, line, null), cleaned = await render(who, line, { knobs: rest(), gone });
    rows.push({ today: facts(today), cleaned: facts(cleaned) });
  }
  const mean = (get: (r: (typeof rows)[number]) => number) => rows.reduce((n, r) => n + get(r), 0) / rows.length;
  const of = (side: 'today' | 'cleaned') => ({ loud: mean((r) => r[side].loud), peak: Math.max(...rows.map((r) => r[side].peak)), bright: mean((r) => r[side].bright), seconds: mean((r) => r[side].seconds) });
  return { today: of('today'), cleaned: of('cleaned') };
}
