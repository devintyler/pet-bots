// From one recording of somebody saying letters, with a pause after each: the letters, each as a piece of its own.
// Used for the reference recording on the private test page, and it is what would be done with a recording of the owner's.
import { soften, spectrum } from './samples.ts';

export type Letter = {
  samples: Float32Array;
  /** Where the most happens in it, in samples: where "ef" turns from e to f. Null where that is the beginning ("bee"). */
  turn: number | null;
};
/** Letters to speak with. All at one pitch, and `rate` samples a second. */
export type Bank = { rate: number; letters: Map<string, Letter> };

/** How loud a recording is from moment to moment: one number for every 5 thousandths of a second. */
function loudness(samples: Float32Array, rate: number): { step: number; loud: Float32Array } {
  const step = Math.round(rate / 200);
  const loud = new Float32Array(Math.floor(samples.length / step));
  for (let i = 0; i < loud.length; i++) {
    let sum = 0;
    for (let j = i * step; j < (i + 1) * step; j++) sum += samples[j] ** 2;
    loud[i] = Math.sqrt(sum / step);
  }
  return { step, loud };
}

/**
 * The loud pieces of a recording, in seconds: what somebody would call "each thing that was said". A piece ends when it
 * has been quiet for 0.06 seconds (the stop inside "x" is shorter), and anything under 0.04 seconds is a click, not a letter.
 */
export function pieces(samples: Float32Array, rate: number): [from: number, to: number][] {
  const { loud } = loudness(samples, rate);
  const quiet = 0.03 * loud.reduce((a, b) => Math.max(a, b), 0);
  const found: [number, number][] = [];
  let began = -1;
  for (let i = 0; i <= loud.length; i++) {
    const on = i < loud.length && loud[i] > quiet;
    if (on && began < 0) began = i;
    if (!on && began >= 0) {
      const last = found.at(-1);
      if (last && began / 200 - last[1] < 0.06) last[1] = i / 200;
      else found.push([began / 200, i / 200]);
      began = -1;
    }
  }
  return found.filter(([from, to]) => to - from >= 0.04);
}

/** Where in a letter its sound changes most, in seconds, or null if that is in its first 0.06 seconds or nothing much changes. */
function turnOf(samples: Float32Array, rate: number): number | null {
  const size = 1024, hop = Math.round(rate / 100);
  const frames: number[][] = [], strong: number[] = [];
  for (let at = 0; at + size <= samples.length; at += hop) {
    const tones = spectrum(samples, at, size);
    // eight bands from 200 to 9000 Hz, each a little under an octave wide: about how an ear sorts sound
    frames.push(Array.from({ length: 8 }, (_, b) => {
      const from = (200 * 1.61 ** b * size) / rate, to = (200 * 1.61 ** (b + 1) * size) / rate;
      let sum = 1e-9;
      for (let k = Math.floor(from); k < to && k < tones.length; k++) sum += tones[k] ** 2;
      return Math.log(sum);
    }));
    strong.push(tones.reduce((sum, t) => sum + t * t, 0));
  }
  // What counts is a change of colour, not of loudness: a letter dying away gets quieter in every band alike, and tells
  // nothing. And only where both sides are well above the hum of the room (the quietest moment of the piece).
  const heard = 8 * strong.reduce((a, b) => Math.min(a, b), Infinity);
  let best = 0, where = -1;
  for (let i = 3; i < frames.length; i++) {
    if (strong[i] < heard || strong[i - 3] < heard) continue;
    const louder = frames[i].reduce((sum, x, b) => sum + x - frames[i - 3][b], 0) / 8;
    const change = frames[i].reduce((sum, x, b) => sum + Math.abs(x - frames[i - 3][b] - louder), 0);
    if (change > best) [best, where] = [change, i - 1.5];
  }
  const at = (where * hop + size / 2) / rate;
  return best > 11.5 && at > 0.06 ? at : null; // 11.5: found on the reference, where "el" and "en" reach 12 and a plain "ee" stays below
}

/**
 * The letters of a recording, given where each lies (seconds). Each one loses its silent edges, gets soft ends, and is made
 * about as loud as the others: an "s" is recorded much quieter than an "o", and would vanish in a sentence.
 */
export function bankOf(samples: Float32Array, rate: number, cuts: Record<string, [from: number, to: number]>): Bank {
  const letters = new Map<string, Letter>();
  for (const [letter, [from, to]] of Object.entries(cuts)) {
    // a little more at the end: an "f" or "s" there is quieter than what counts as loud
    const piece = samples.slice(Math.max(0, Math.round((from - 0.015) * rate)), Math.round((to + 0.05) * rate));
    if (piece.length < rate * 0.03) continue;
    const { step, loud } = loudness(piece, rate);
    // its loudest tenth of a second decides how loud it counts
    let most = 0;
    for (let i = 0; i + 20 <= loud.length || i === 0; i++) {
      let sum = 0;
      for (let j = i; j < Math.min(loud.length, i + 20); j++) sum += loud[j] ** 2;
      most = Math.max(most, Math.sqrt(sum / 20));
    }
    let peak = 0;
    for (const x of piece) peak = Math.max(peak, Math.abs(x));
    // as loud as the others, but never turned up more than four times (that would turn up the room too), and never to the top
    const gain = Math.min(0.11 / (most || 1), 4, 0.6 / (peak || 1));
    for (let i = 0; i < piece.length; i++) piece[i] *= gain;
    soften(piece, step, step * 2);
    const turn = turnOf(piece, rate);
    letters.set(letter.toLowerCase(), { samples: piece, turn: turn === null ? null : Math.round(turn * rate) });
  }
  return { rate, letters };
}
