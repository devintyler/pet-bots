// Turns the sums of babble.ts into sound with WebAudio. Every voice is built from a buzz or a whistle, sent through two
// filters that stand for the mouth: moving them is what makes an "a" different from an "i". Nothing is recorded.
// No noise goes into a voice (no breath, no hissing consonants): beside the tone it was heard as grit.
import type { Sound, Voice, Vowel } from './babble.ts';

/** Where a mouth lets sound through, in Hz. A small creature has a small mouth: everything lies higher than in a person. */
const MOUTH: Record<Vowel, [number, number]> = { a: [1100, 1900], e: [750, 2600], i: [450, 3300], o: [700, 1300], u: [480, 1050] };

type Build = {
  wave: OscillatorType;
  mouth: number; // 0 = pure tone, 1 = all through the mouth
  size: number; // moves the filters up for a small mouth
  even: number; // makes all kinds about equally loud (measured)
  attack: number; // seconds until it is loud
  over?: [number, number]; // a second tone: how many times higher, and how loud
  hop?: number; // starts this many halftones off and jumps to the note: a chirp
};
const BUILD: Record<Voice['kind'], Build> = {
  chirp: { even: 0.9, wave: 'triangle', mouth: 0.45, size: 1.35, attack: 0.008, hop: -7 },
  coo: { even: 1.0, wave: 'triangle', mouth: 0.6, size: 1, attack: 0.03, over: [2, 0.12] },
  squeak: { even: 0.58, wave: 'square', mouth: 0.75, size: 1.5, attack: 0.006, hop: 4 },
  hum: { even: 1.4, wave: 'sawtooth', mouth: 0.8, size: 0.75, attack: 0.035 },
  growl: { even: 1.65, wave: 'sawtooth', mouth: 0.85, size: 0.7, attack: 0.02 },
  chime: { even: 0.6, wave: 'sine', mouth: 0.15, size: 1.2, attack: 0.004, over: [2.76, 0.22] }, // 2.76: how a small bell rings
};

/**
 * A saw or square wave buzzes, and was heard as distortion. Every voice built on one is rounded off: above so many Hz its
 * overtones fade (below, they stay), its wobble is held down, and `level` makes up the little loudness that goes with it.
 * It goes by the wave, so that a new creature, or a new kind of voice, gets it by itself.
 */
export const ROUND = { above: 3200, wobble: 0.5, level: 1.01 };
export const buzzes = (wave: OscillatorType): boolean => wave === 'sawtooth' || wave === 'square';

/** Plays the sounds one after the other, starting at `when` by the clock of `audio`. */
export function speak(audio: BaseAudioContext, out: AudioNode, voice: Voice, sounds: Sound[], when: number): void {
  let into = out;
  // A voice tuned brighter or softer has one more filter on its way.
  if (voice.tuned?.bright) {
    const shelf = audio.createBiquadFilter();
    shelf.type = 'highshelf';
    shelf.frequency.value = 2000;
    shelf.gain.value = voice.tuned.bright;
    shelf.connect(out);
    into = shelf;
  }
  for (const sound of sounds) syllable(audio, into, voice, sound, when + sound.at);
}

function syllable(audio: BaseAudioContext, out: AudioNode, voice: Voice, s: Sound, when: number): void {
  const b = BUILD[voice.kind];
  const ends = when + s.long;
  const rings = voice.kind === 'chime' ? 0.25 : 0.05; // a bell rings on
  const shape = audio.createGain(); // how loud it is from moment to moment
  // Punch, if tuned: a snappy start is quicker, goes higher for a moment and settles; a gentle one comes slowly.
  const punch = voice.tuned?.punch ?? 0;
  const attack = b.attack * 4 ** -punch;
  const top = s.loud * (1 + 0.5 * Math.max(0, punch));
  const held = s.loud * 0.85 * (1 - 0.15 * punch);
  const turn = when + Math.max(attack, s.long * 0.55);
  shape.gain.setValueAtTime(0, when);
  shape.gain.linearRampToValueAtTime(top, when + attack);
  let level = top, settled = when + attack;
  if (punch > 0 && when + attack + 0.04 < turn - 0.006) {
    [level, settled] = [s.loud, when + attack + 0.04];
    shape.gain.linearRampToValueAtTime(level, settled);
  }
  // Halfway through it eases down. Over 12 ms: all at once it ticks. In a syllable too short for that, just after.
  const early = Math.max(settled, turn - 0.012);
  const [from, to] = turn - early > 0.004 ? [early, turn] : [turn, turn + 0.006];
  shape.gain.setValueAtTime(level, from);
  shape.gain.linearRampToValueAtTime(held, to);
  shape.gain.exponentialRampToValueAtTime(0.001, ends + rings);
  const even = audio.createGain();
  even.gain.value = b.even * (buzzes(b.wave) ? ROUND.level : 1);
  shape.connect(even).connect(out);

  // The two filters of the mouth, side by side, with a little of the plain tone.
  const throat = audio.createGain();
  const plain = audio.createGain();
  plain.gain.value = 1 - b.mouth;
  throat.connect(plain).connect(shape);
  for (const [i, hz] of MOUTH[s.vowel].entries()) {
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    const at = hz * b.size * s.mouth;
    filter.frequency.setValueAtTime(at * (s.start === 'pop' ? 0.7 : 1), when); // the lips open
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
    // The wobble of the voice: a slow, small wave in the pitch.
    const wave2 = audio.createOscillator();
    const deep = audio.createGain();
    wave2.frequency.value = 6 + 2.5 * s.shake; // whoever is scared trembles faster, too
    deep.gain.value = s.high * times * 0.035 * ((buzzes(b.wave) ? Math.min(voice.wobble, ROUND.wobble) : voice.wobble) + s.shake);
    wave2.connect(deep).connect(o.frequency);
    const level = audio.createGain();
    level.gain.value = loudness;
    if (buzzes(wave)) {
      const round = audio.createBiquadFilter();
      round.type = 'lowpass';
      round.frequency.value = Math.max(ROUND.above, 3 * s.high * times); // a high note keeps its first overtones
      round.Q.value = -3; // in dB: no bump at the edge
      o.connect(round).connect(level).connect(throat);
    } else o.connect(level).connect(throat);
    for (const x of [o, wave2]) (x.start(when), x.stop(ends + rings + 0.02));
  };
  tone(1, 0.5 * (1 - 0.65 * s.breath), b.wave);
  if (s.second[1]) tone(s.second[0], s.second[1] * (1 - 0.5 * s.breath), b.wave === 'square' ? 'triangle' : b.wave);
  if (b.over) tone(b.over[0], b.over[1], 'sine');
}

const airs = new WeakMap<BaseAudioContext, AudioBuffer>();
function airOf(audio: BaseAudioContext): AudioBuffer {
  let air = airs.get(audio);
  if (!air) {
    air = audio.createBuffer(1, audio.sampleRate / 2, audio.sampleRate);
    const data = air.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    airs.set(audio, air);
  }
  return air;
}
/** A short puff of air: a footstep and the like, in sounds.ts. Not for voices. */
export function puff(audio: BaseAudioContext, out: AudioNode, when: number, { long, hz, loud, sharp = 1 }: { long: number; hz: number; loud: number; sharp?: number }): void {
  const source = audio.createBufferSource();
  source.buffer = airOf(audio);
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = hz;
  filter.Q.value = sharp;
  const shape = audio.createGain();
  shape.gain.setValueAtTime(loud, when);
  shape.gain.exponentialRampToValueAtTime(0.0005, when + long);
  source.connect(filter).connect(shape).connect(out);
  source.start(when, Math.random() * 0.2, long + 0.02);
}
