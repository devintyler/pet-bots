// Says one line through the same way out as in the game (home/sounds.ts), and renders it to samples for measuring.
import { babble } from '../../babble.ts';
import type { Voice } from '../../babble.ts';
import type { Feel } from '../../../shared/verbs.ts';
import { babbleWith } from './knobs.ts';
import type { Knobs } from './knobs.ts';
import { NOTHING, speakWith } from './voice.ts';
import type { Removed, Smooth } from './voice.ts';

export type Line = { words: string; feel: Feel };
export type Who = { voice: Voice; id: string };
/** How to say it. `null` is the voice as it was before anything was taken out. */
export type How = { knobs: Knobs; gone: Removed; smooth?: Smooth } | null;

/** The game's way out: the loudness of somebody close by, the volume, and the compressor that keeps many from crackling. */
export function wayOut(audio: BaseAudioContext, volume: number, squeeze = true): { in: AudioNode; off: () => void } {
  const level = audio.createGain(), pan = audio.createStereoPanner(), all = audio.createGain();
  level.gain.value = 0.5;
  all.gain.value = volume ** 2;
  level.connect(pan).connect(all);
  if (squeeze) all.connect(audio.createDynamicsCompressor()).connect(audio.destination);
  else all.connect(audio.destination);
  return { in: level, off: () => level.disconnect() };
}

/** Returns how long it lasts, in seconds. */
export function say(audio: BaseAudioContext, out: AudioNode, who: Who, line: Line, how: How, when: number): number {
  const sounds = how ? babbleWith(how.knobs, line.words, who.voice, line.feel, who.id) : babble(line.words, { ...who.voice, tuned: undefined }, line.feel, who.id);
  if (!how) speakWith(audio, out, who.voice, sounds, when, NOTHING);
  else {
    let into = out;
    // Brightness is one more filter on the way, and only there when it is asked for.
    if (how.knobs.bright) {
      const shelf = audio.createBiquadFilter();
      shelf.type = 'highshelf';
      shelf.frequency.value = 2000;
      shelf.gain.value = how.knobs.bright;
      shelf.connect(out);
      into = shelf;
    }
    speakWith(audio, into, who.voice, sounds, when, how.gone, how.knobs.punch, how.smooth);
  }
  return Math.max(0, ...sounds.map((s) => s.at + s.long));
}

export async function render(who: Who, line: Line, how: How, { squeeze = true, rate = 44100 } = {}): Promise<Float32Array> {
  const audio = new OfflineAudioContext(2, Math.ceil(9 * rate), rate);
  say(audio, wayOut(audio, 1, squeeze).in, who, line, how, 0.02);
  return (await audio.startRendering()).getChannelData(0);
}
