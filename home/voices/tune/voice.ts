// The game's way of making sound as it was before "Cleaned" and Gentle went in, with switches for both, and punch.
// Cleaned with Gentle gives the same samples as home/voices.ts today (check.ts). Nothing here is used by the game.
import type { Sound, Voice, Vowel } from '../../babble.ts';
import { puff } from '../../voices.ts';

/** What is taken out. */
export const REMOVABLE = {
  breath: 'The hiss that runs along with the words (breath noise)',
  hiss: 'The “sss” noise before some syllables',
  pop: 'The small noise click before p, t, k, b…',
  tick: 'A tick in the middle of every syllable (a sudden step in volume)',
  rattle: 'The fast rattle of growly and cross voices',
} as const;
export type Removed = Record<keyof typeof REMOVABLE, boolean>;
export const NOTHING: Removed = { breath: false, hiss: false, pop: false, tick: false, rattle: false };
/** What "cleaned" means until the owner says otherwise. The rattle is not noise, so it stays. */
export const CLEANED: Removed = { breath: true, hiss: true, pop: true, tick: true, rattle: false };

/**
 * "Smooth the buzz": a saw or square wave is rounded off above so many Hz (below it, every overtone stays as it was), the
 * wobble of the pitch is held down, and nothing rattles. `level` makes up the loudness that the rounding takes away.
 */
export const SMOOTH = [
  null, // off
  { name: 'Gentle', above: 3200, wobble: 0.5, shake: 1, level: 1.01 },
  { name: 'Medium', above: 2200, wobble: 0.35, shake: 0.7, level: 1.025 },
  { name: 'Strong', above: 1400, wobble: 0.2, shake: 0.5, level: 1.045 },
] as const;
export type Smooth = 0 | 1 | 2 | 3;

const MOUTH: Record<Vowel, [number, number]> = { a: [1100, 1900], e: [750, 2600], i: [450, 3300], o: [700, 1300], u: [480, 1050] };
type Build = { wave: OscillatorType; mouth: number; size: number; even: number; attack: number; over?: [number, number]; rough?: number; hop?: number };
const BUILD: Record<Voice['kind'], Build> = {
  chirp: { even: 0.9, wave: 'triangle', mouth: 0.45, size: 1.35, attack: 0.008, hop: -7 },
  coo: { even: 1.0, wave: 'triangle', mouth: 0.6, size: 1, attack: 0.03, over: [2, 0.12] },
  squeak: { even: 0.58, wave: 'square', mouth: 0.75, size: 1.5, attack: 0.006, hop: 4 },
  hum: { even: 1.4, wave: 'sawtooth', mouth: 0.8, size: 0.75, attack: 0.035 },
  growl: { even: 1.65, wave: 'sawtooth', mouth: 0.85, size: 0.7, attack: 0.02, rough: 27 },
  chime: { even: 0.6, wave: 'sine', mouth: 0.15, size: 1.2, attack: 0.004, over: [2.76, 0.22] },
};

export function speakWith(audio: BaseAudioContext, out: AudioNode, voice: Voice, sounds: Sound[], when: number, gone: Removed, punch = 0, smooth: Smooth = 0): void {
  for (const sound of sounds) syllable(audio, out, voice, sound, when + sound.at, gone, punch, smooth);
}

function syllable(audio: BaseAudioContext, out: AudioNode, voice: Voice, s: Sound, when: number, gone: Removed, punch: number, smooth: Smooth): void {
  const b = BUILD[voice.kind];
  const soft = SMOOTH[smooth];
  const buzzes = b.wave === 'sawtooth' || b.wave === 'square';
  const ends = when + s.long;
  const rings = voice.kind === 'chime' ? 0.25 : 0.05;
  // Punch: a snappy start is quicker, goes higher for a moment and settles; a gentle one comes slowly.
  const attack = b.attack * 4 ** -punch;
  const top = s.loud * (1 + 0.5 * Math.max(0, punch));
  const held = s.loud * 0.85 * (1 - 0.15 * punch);
  const turn = when + Math.max(attack, s.long * 0.55);
  const shape = audio.createGain();
  shape.gain.setValueAtTime(0, when);
  shape.gain.linearRampToValueAtTime(top, when + attack);
  let level = top;
  if (punch > 0 && when + attack + 0.04 < turn - 0.006) {
    level = s.loud;
    shape.gain.linearRampToValueAtTime(level, when + attack + 0.04);
  }
  if (gone.tick) {
    // The same step, over the 12 ms before it, so that everything after it stays exactly as it was. In a syllable too
    // short for that, just after it.
    const early = Math.max(when + attack + (level === s.loud && punch > 0 ? 0.04 : 0), turn - 0.012);
    const [from, to] = turn - early > 0.004 ? [early, turn] : [turn, turn + 0.006];
    shape.gain.setValueAtTime(level, from);
    shape.gain.linearRampToValueAtTime(held, to);
  } else shape.gain.setValueAtTime(held, turn);
  shape.gain.exponentialRampToValueAtTime(0.001, ends + rings);
  const even = audio.createGain();
  even.gain.value = b.even * (soft && buzzes ? soft.level : 1);
  shape.connect(even).connect(out);

  const throat = audio.createGain();
  const plain = audio.createGain();
  plain.gain.value = 1 - b.mouth;
  throat.connect(plain).connect(shape);
  for (const [i, hz] of MOUTH[s.vowel].entries()) {
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    const at = hz * b.size * s.mouth;
    filter.frequency.setValueAtTime(at * (s.start === 'pop' ? 0.7 : 1), when);
    filter.frequency.exponentialRampToValueAtTime(at, when + 0.05);
    filter.Q.value = 5;
    const loud = audio.createGain();
    loud.gain.value = b.mouth * (i ? 1.1 : 2.2);
    throat.connect(filter).connect(loud).connect(shape);
  }

  const tone = (times: number, loudness: number, wave: OscillatorType) => {
    const o = audio.createOscillator();
    o.type = wave;
    const from = s.high * times * 2 ** (-s.bend / 24);
    const to = s.high * times * 2 ** (s.bend / 24);
    o.frequency.setValueAtTime(from * 2 ** ((b.hop ?? 0) / 12), when);
    o.frequency.exponentialRampToValueAtTime(from, when + (b.hop ? 0.025 : 0.001));
    o.frequency.exponentialRampToValueAtTime(to, ends);
    const wave2 = audio.createOscillator();
    const deep = audio.createGain();
    wave2.frequency.value = 6 + 2.5 * s.shake;
    deep.gain.value = s.high * times * 0.035 * (soft && buzzes ? Math.min(voice.wobble, soft.wobble) + s.shake * soft.shake : voice.wobble + s.shake);
    wave2.connect(deep).connect(o.frequency);
    const level = audio.createGain();
    level.gain.value = loudness;
    if (soft && (wave === 'sawtooth' || wave === 'square')) {
      const round = audio.createBiquadFilter();
      round.type = 'lowpass';
      round.frequency.value = Math.max(soft.above, 3 * s.high * times); // a high note keeps its first overtones
      round.Q.value = -3; // in dB: no bump at the edge
      o.connect(round).connect(level).connect(throat);
    } else o.connect(level).connect(throat);
    for (const x of [o, wave2]) (x.start(when), x.stop(ends + rings + 0.02));
  };
  tone(1, 0.5 * (1 - 0.65 * s.breath), b.wave);
  if (s.second[1]) tone(s.second[0], s.second[1] * (1 - 0.5 * s.breath), b.wave === 'square' ? 'triangle' : b.wave);
  if (s.breath && !gone.breath) breathe(audio, throat, when, ends, 0.5 * s.breath);
  if (b.over) tone(b.over[0], b.over[1], 'sine');

  if ((b.rough || s.rough) && !gone.rattle && !soft) {
    const tremble = audio.createOscillator();
    const deep = audio.createGain();
    tremble.frequency.value = (b.rough ?? 34) * (1 + 0.5 * s.rough);
    deep.gain.value = Math.min(0.75, (b.rough ? 0.35 : 0) + 0.55 * s.rough);
    tremble.connect(deep).connect(throat.gain);
    (tremble.start(when), tremble.stop(ends + rings));
  }
  if (s.start === 'pop' && !gone.pop) puff(audio, out, when, { long: 0.018, hz: 1400, loud: 0.18 * s.loud });
  if (s.start === 'hiss' && !gone.hiss) puff(audio, out, when, { long: 0.05, hz: 5200, loud: 0.07 * s.loud });
}

const airs = new WeakMap<BaseAudioContext, AudioBuffer>();
function breathe(audio: BaseAudioContext, throat: AudioNode, when: number, ends: number, loud: number): void {
  let air = airs.get(audio);
  if (!air) {
    air = audio.createBuffer(1, audio.sampleRate / 2, audio.sampleRate);
    const data = air.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    airs.set(audio, air);
  }
  const source = audio.createBufferSource(), level = audio.createGain();
  source.buffer = air;
  source.loop = true;
  level.gain.value = loud;
  source.connect(level).connect(throat);
  source.start(when, Math.random() * 0.3);
  source.stop(ends + 0.05);
}
