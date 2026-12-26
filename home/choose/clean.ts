// Today's voices with the grit taken out: the same recipe as voices.ts (same waves, same two filters for the mouth), and the
// words still come from babble.ts. What is different: no noise (today's breath and consonants are noise), no step in the
// loudness in the middle of a syllable (a click), the sharp waves lose their highest overtones, and the trembles are gentle.
import type { Sound, Voice, Vowel } from '../babble.ts';

const MOUTH: Record<Vowel, [number, number]> = { a: [1100, 1900], e: [750, 2600], i: [450, 3300], o: [700, 1300], u: [480, 1050] };
type Wave = 'sine' | 'triangle' | 'square' | 'sawtooth';
type Build = { wave: Wave; mouth: number; size: number; even: number; attack: number; over?: [number, number]; rough?: number; hop?: number };
// As in voices.ts, with `even` raised where the clean sound came out quieter.
const BUILD: Record<Voice['kind'], Build> = {
  chirp: { even: 0.9, wave: 'triangle', mouth: 0.45, size: 1.35, attack: 0.01, hop: -7 },
  coo: { even: 1.0, wave: 'triangle', mouth: 0.6, size: 1, attack: 0.03, over: [2, 0.12] },
  squeak: { even: 0.8, wave: 'square', mouth: 0.75, size: 1.5, attack: 0.009, hop: 4 },
  hum: { even: 1.5, wave: 'sawtooth', mouth: 0.8, size: 0.75, attack: 0.035 },
  growl: { even: 1.6, wave: 'sawtooth', mouth: 0.85, size: 0.7, attack: 0.022, rough: 27 },
  chime: { even: 0.75, wave: 'sine', mouth: 0.15, size: 1.2, attack: 0.008, over: [2.76, 0.1] },
};

/** The overtones of the four wave shapes, fading out above the 6th so that nothing buzzes. */
function overtones(shape: Wave): number[] {
  return Array.from({ length: 14 }, (_, i) => {
    const n = i + 1, fade = 1 / (1 + (n / 6) ** 4);
    if (shape === 'sine') return n === 1 ? 1 : 0;
    if (shape === 'triangle') return n % 2 ? ((n % 4 === 1 ? 1 : -1) / n ** 2) * fade : 0;
    if (shape === 'square') return n % 2 ? fade / n : 0;
    return fade / n;
  });
}

export function speakClean(audio: BaseAudioContext, out: AudioNode, voice: Voice, sounds: Sound[], when: number): void {
  const lid = audio.createBiquadFilter();
  [lid.type, lid.frequency.value, lid.Q.value] = ['lowpass', 6000, 0];
  const match = audio.createGain(); // as loud as today's, so that the two can be compared fairly (measured)
  match.gain.value = 0.55;
  lid.connect(match).connect(out);
  for (const sound of sounds) syllable(audio, lid, voice, sound, when + sound.at);
}

function syllable(audio: BaseAudioContext, out: AudioNode, voice: Voice, s: Sound, when: number): void {
  const b = BUILD[voice.kind];
  const ends = when + s.long, rings = voice.kind === 'chime' ? 0.2 : 0.045, stops = ends + rings + 0.02;
  const attack = Math.min(s.long * 0.45, b.attack);
  const shape = audio.createGain(); // every change is a ramp
  shape.gain.setValueAtTime(0, when);
  shape.gain.linearRampToValueAtTime(s.loud, when + attack);
  shape.gain.linearRampToValueAtTime(s.loud * 0.75, ends);
  shape.gain.linearRampToValueAtTime(0, ends + rings);
  const even = audio.createGain(), tremble = audio.createGain();
  even.gain.value = b.even;
  shape.connect(even).connect(tremble).connect(out);

  const throat = audio.createGain(), plain = audio.createGain();
  plain.gain.value = 1 - b.mouth;
  throat.connect(plain).connect(shape);
  for (const [i, hz] of MOUTH[s.vowel].entries()) {
    const filter = audio.createBiquadFilter(), loud = audio.createGain();
    filter.type = 'bandpass';
    const at = hz * b.size * s.mouth;
    filter.frequency.setValueAtTime(at * (s.start === 'pop' ? 0.7 : 1), when);
    filter.frequency.exponentialRampToValueAtTime(at, when + 0.05);
    filter.Q.value = 4;
    loud.gain.value = b.mouth * (i ? 1.1 : 2.2);
    throat.connect(filter).connect(loud).connect(shape);
  }

  // the consonant: a quick dip into the note instead of a puff of noise
  const pop = s.start === 'pop';
  const hop = (b.hop ?? 0) - (pop ? 5 : 0);
  const tone = (times: number, loudness: number, wave: Wave) => {
    const o = audio.createOscillator();
    const amounts = overtones(wave);
    o.setPeriodicWave(audio.createPeriodicWave(new Float32Array(amounts.length + 1), Float32Array.from([0, ...amounts])));
    const hz = Math.min(2800, s.high) * times;
    const from = hz * 2 ** (-s.bend / 24), to = hz * 2 ** (s.bend / 24);
    o.frequency.setValueAtTime(from * 2 ** (hop / 12), when);
    o.frequency.exponentialRampToValueAtTime(from, when + (hop ? 0.025 : 0.001));
    o.frequency.exponentialRampToValueAtTime(to, ends);
    const wobble = audio.createOscillator(), deep = audio.createGain(), level = audio.createGain();
    wobble.frequency.value = 6 + 1.5 * s.shake;
    deep.gain.value = hz * 0.022 * (voice.wobble + 0.7 * s.shake);
    wobble.connect(deep).connect(o.frequency);
    level.gain.value = loudness;
    o.connect(level).connect(throat);
    for (const x of [o, wobble]) (x.start(when), x.stop(stops));
  };
  // a love or sleepy voice was whispered with noise: now it is only a little softer
  const soft = 1 - 0.25 * s.breath;
  tone(1, 0.5 * soft, b.wave);
  // two tones a hair apart beat against each other: nearer together, that is warmth instead of roughness
  if (s.second[1]) tone(s.second[0] === 1.012 ? 1.004 : s.second[0], s.second[1] * 0.8 * soft, b.wave === 'square' ? 'triangle' : b.wave);
  if (b.over) tone(b.over[0], b.over[1], 'sine');

  if (b.rough || s.rough) {
    const shaker = audio.createOscillator(), deep = audio.createGain();
    shaker.frequency.value = b.rough ?? 30;
    deep.gain.value = Math.min(0.25, (b.rough ? 0.12 : 0) + 0.14 * s.rough);
    shaker.connect(deep).connect(tremble.gain);
    (shaker.start(when), shaker.stop(stops));
  }
}
