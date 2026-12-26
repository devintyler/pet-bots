// Candidate voices, for the owner to choose from. The words, the melody and the feeling still come from babble.ts; only the
// sound is made differently from voices.ts. Two rules against grit: no noise anywhere (today's breath and consonants are
// noise), and every change of loudness is a ramp, never a jump (a jump is a click).
import type { Sound, Vowel } from '../babble.ts';

export type Recipe = {
  id: string; // its number on the page
  name: string;
  about: string;
  kind: 'chirp' | 'coo' | 'squeak' | 'hum'; // which range of pitch babble() works in
  pitch: number;
  speed: number;
  octave?: number; // halftones on top
  tempo?: number;
  wave?: number[]; // loudness of the 1st, 2nd, 3rd … overtone
  vowels?: { size: number; width: number; tilt: number }; // instead of `wave`: a mouth, worked into the overtones
  fm?: { ratio: number; much: number; fades: number }; // one tone shaking another: bells and boings
  bloop?: { from: number; time: number }; // every syllable starts so many halftones off and slides to its note
  rise?: number; // halftones it goes on climbing through the syllable
  attack?: number;
  hold?: number; // how loud it still is at the end of the syllable: 1 as at the start, 0 a pluck
  release?: number;
  short?: number; // how much of its time a syllable sounds
  vibrato?: { rate: number; depth: number }; // depth in halftones
  chorus?: number; // a second voice, so many cents off
  shimmer?: { times: number; loud: number };
  notes?: number[]; // one syllable as several quick notes, each so many halftones up
  wah?: [shut: number, open: number]; // a lid that opens and closes, in Hz
  soft?: number; // nothing above about this, in Hz
  echo?: number;
  level: number; // makes them about equally loud (measured)
};

const PURE = [1];
const ROUND = [1, 0.18, 0.05];
export const RECIPES: Recipe[] = [
  { id: '1', name: 'Bubble', about: 'Pure tones that pop up from below, like bubbles.', kind: 'coo', pitch: 0.75, speed: 0.55, wave: PURE, bloop: { from: -10, time: 0.06 }, hold: 0.5, level: 0.76 },
  { id: '2', name: 'Dewdrop', about: 'Tiny high drops that rise as they fall, with a little room around them.', kind: 'chirp', pitch: 0.7, speed: 0.6, wave: PURE, rise: 9, short: 0.6, hold: 0.15, echo: 0.28, level: 1.4 },
  { id: '3', name: 'Mochi', about: 'A soft round mouth that says its vowels, in the middle.', kind: 'coo', pitch: 0.8, speed: 0.5, vowels: { size: 1.15, width: 260, tilt: 1.3 }, bloop: { from: -3, time: 0.05 }, attack: 0.025, level: 0.68 },
  { id: '4', name: 'Pipsqueak', about: 'Very small, very high, very quick, with vowels.', kind: 'chirp', pitch: 0.75, speed: 0.75, octave: 4, vowels: { size: 1.7, width: 350, tilt: 1.1 }, bloop: { from: -4, time: 0.03 }, short: 0.75, level: 0.81 },
  { id: '5', name: 'Kitten', about: 'A little mew: the mouth opens and shuts on every syllable.', kind: 'chirp', pitch: 0.25, speed: 0.35, wave: [1, 0.5, 0.33, 0.2, 0.12, 0.08], wah: [700, 3800], bloop: { from: -5, time: 0.09 }, tempo: 0.9, short: 0.95, level: 0.81 },
  { id: '6', name: 'Wood block', about: 'Hollow wooden bonks, like a toy xylophone.', kind: 'coo', pitch: 0.7, speed: 0.55, fm: { ratio: 3.5, much: 1.6, fades: 0.03 }, attack: 0.004, hold: 0.05, release: 0.08, level: 0.99 },
  { id: '7', name: 'Glass bell', about: 'Clear little bells that ring on.', kind: 'chirp', pitch: 0.45, speed: 0.45, fm: { ratio: 2, much: 1.2, fades: 0.12 }, attack: 0.004, hold: 0.2, release: 0.22, level: 1.24 },
  { id: '8', name: 'Jelly', about: 'Wobbly boings that shake like pudding.', kind: 'coo', pitch: 0.6, speed: 0.3, wave: ROUND, vibrato: { rate: 13, depth: 1.6 }, bloop: { from: -7, time: 0.08 }, tempo: 0.9, short: 0.95, level: 0.68 },
  { id: '9', name: 'Chickadee', about: 'A tiny bird: every syllable is a quick tweet of two notes.', kind: 'chirp', pitch: 0.55, speed: 0.55, octave: 7, wave: PURE, notes: [0, 5], rise: 3, short: 0.75, level: 0.91 },
  { id: '10', name: 'Duckling', about: 'A small nasal voice, a bit cheeky.', kind: 'coo', pitch: 0.85, speed: 0.6, vowels: { size: 1.35, width: 110, tilt: 0.6 }, bloop: { from: 3, time: 0.05 }, short: 0.75, soft: 5500, level: 0.82 },
  { id: '11', name: 'Toy flute', about: 'Gentle and whistling, holding its notes.', kind: 'chirp', pitch: 0.35, speed: 0.45, wave: [1, 0.08, 0.14], vibrato: { rate: 6, depth: 0.25 }, attack: 0.035, hold: 0.85, level: 0.63 },
  { id: '12', name: 'Music box', about: 'Plucked and twinkling.', kind: 'chirp', pitch: 0.4, speed: 0.4, wave: [1, 0, 0.12], shimmer: { times: 4, loud: 0.14 }, attack: 0.004, hold: 0.05, release: 0.18, echo: 0.2, level: 1.06 },
  { id: '13', name: 'Pocket game', about: 'Rounded old-handheld bleeps that hop through three notes.', kind: 'chirp', pitch: 0.35, speed: 0.4, wave: [1, 0, 0.33, 0, 0.2, 0, 0.1], notes: [0, 4, 7], soft: 4000, hold: 0.9, level: 0.66 },
  { id: '14', name: 'Marshmallow', about: 'Low, very soft and cuddly, two voices together.', kind: 'coo', pitch: 0.45, speed: 0.3, wave: ROUND, chorus: 9, bloop: { from: -3, time: 0.09 }, attack: 0.05, hold: 0.7, release: 0.1, level: 0.78 },
  { id: '15', name: 'Giggle', about: 'Bouncy: each syllable is said twice, the second higher.', kind: 'chirp', pitch: 0.35, speed: 0.35, vowels: { size: 1.3, width: 280, tilt: 1.2 }, notes: [0, 4], bloop: { from: -5, time: 0.03 }, short: 0.85, level: 0.75 },
  { id: '16', name: 'Pudding', about: 'A big gentle one: a deep round hum.', kind: 'hum', pitch: 0.75, speed: 0.3, vowels: { size: 0.85, width: 200, tilt: 1.5 }, bloop: { from: -5, time: 0.1 }, attack: 0.04, soft: 2200, level: 0.68 },
  { id: '17', name: 'Squeeze toy', about: 'Squeaks upward like a rubber duck being squeezed, but cleaner.', kind: 'chirp', pitch: 0.45, speed: 0.45, fm: { ratio: 1, much: 1.4, fades: 0.09 }, bloop: { from: -12, time: 0.09 }, hold: 0.8, level: 0.64 },
  { id: '18', name: 'Blup', about: 'Underwater: each syllable drops and bobs up again.', kind: 'coo', pitch: 0.5, speed: 0.45, wave: ROUND, bloop: { from: 9, time: 0.05 }, rise: 7, soft: 2500, short: 0.8, level: 0.72 },
  { id: '19', name: 'Fairy', about: 'Bright, with a sparkle an octave up and an echo.', kind: 'chirp', pitch: 0.65, speed: 0.5, wave: PURE, shimmer: { times: 2.003, loud: 0.3 }, vibrato: { rate: 8, depth: 0.3 }, bloop: { from: -4, time: 0.04 }, echo: 0.35, level: 0.92 },
  { id: '20', name: 'Little singer', about: 'Sings its words: longer notes, a round mouth, a wobble.', kind: 'coo', pitch: 0.95, speed: 0.25, vowels: { size: 1.25, width: 180, tilt: 1.2 }, vibrato: { rate: 5.5, depth: 0.45 }, tempo: 0.85, short: 0.98, attack: 0.04, hold: 0.85, level: 0.63 },
];

const MOUTH: Record<Vowel, [number, number]> = { a: [1000, 1600], e: [600, 2400], i: [380, 2900], o: [600, 950], u: [420, 800] };

/** The overtones of one vowel at one pitch: loud where they fall into the mouth's two hollows. */
export function overtones(hz: number, vowel: Vowel, { size, width, tilt }: NonNullable<Recipe['vowels']>): number[] {
  const count = Math.max(2, Math.min(32, Math.floor(9000 / hz)));
  return Array.from({ length: count }, (_, i) => {
    const at = hz * (i + 1);
    const hollow = MOUTH[vowel].reduce((sum, f, k) => sum + (k ? 0.6 : 1) / (1 + ((at - f * size) / width) ** 2), 0);
    return (0.12 + hollow) / (i + 1) ** tilt + (i ? 0 : 0.5); // the note itself always stays
  });
}

function waveOf(audio: BaseAudioContext, loud: number[]): PeriodicWave {
  return audio.createPeriodicWave(new Float32Array(loud.length + 1), Float32Array.from([0, ...loud]));
}

/** Says the sounds in the voice of the recipe, starting at `when` by the clock of `audio`. */
export function sing(audio: BaseAudioContext, out: AudioNode, r: Recipe, sounds: Sound[], when: number): void {
  const bus = audio.createGain();
  bus.gain.value = r.level;
  let end: AudioNode = bus;
  if (r.soft) {
    const lid = audio.createBiquadFilter();
    [lid.type, lid.frequency.value, lid.Q.value] = ['lowpass', r.soft, 0];
    end = bus.connect(lid);
  }
  end.connect(out);
  if (r.echo) {
    const later = audio.createDelay(0.5), again = audio.createGain(), back = audio.createGain();
    [later.delayTime.value, again.gain.value, back.gain.value] = [0.13, 0.35, r.echo];
    end.connect(later).connect(back).connect(out);
    later.connect(again).connect(later);
  }
  const tempo = r.tempo ?? 1, notes = r.notes ?? [0];
  for (const s of sounds) {
    const long = (s.long / tempo) * (r.short ?? 1), each = long / notes.length;
    notes.forEach((up, i) => note(audio, bus, r, s, when + s.at / tempo + i * each, each, s.high * 2 ** (((r.octave ?? 0) + up) / 12), i === 0));
  }
}

function note(audio: BaseAudioContext, out: AudioNode, r: Recipe, s: Sound, when: number, long: number, high: number, first: boolean): void {
  const hz = Math.min(3200, high), ends = when + long, release = r.release ?? 0.035;
  const attack = Math.min(long * 0.5, Math.max(r.attack ?? 0.012, s.start === 'hiss' ? 0.03 : 0.004));
  const stops = ends + release + 0.02;
  const level = audio.createGain();
  const peak = 0.6 * s.loud;
  level.gain.setValueAtTime(0, when);
  level.gain.linearRampToValueAtTime(peak, when + attack);
  level.gain.linearRampToValueAtTime(peak * (r.hold ?? 0.7), ends);
  level.gain.linearRampToValueAtTime(0, ends + release);
  let into: AudioNode = level;
  if (r.wah) {
    const lid = audio.createBiquadFilter();
    [lid.type, lid.Q.value] = ['lowpass', 5];
    lid.frequency.setValueAtTime(r.wah[0], when);
    lid.frequency.exponentialRampToValueAtTime(r.wah[1] * s.mouth, when + long * 0.45);
    lid.frequency.exponentialRampToValueAtTime(r.wah[0] * 1.4, ends);
    lid.connect(level);
    into = lid;
  }
  const gruff = audio.createGain();
  level.connect(gruff).connect(out);

  // the consonant: not a puff of noise, only a quicker and deeper start of the note
  const pop = first && s.start === 'pop';
  const from = pop ? (r.bloop?.from ?? 0) - 6 : (r.bloop?.from ?? 0), slide = pop ? Math.max(0.025, r.bloop?.time ?? 0) : (r.bloop?.time ?? 0.001);
  const bend = s.bend + (r.rise ?? 0);
  const wobble = r.vibrato ?? { rate: 7, depth: 0 };
  const depth = wobble.depth + 0.2 * s.shake; // whoever is scared or sad trembles
  const move = (o: OscillatorNode, times: number) => {
    o.frequency.setValueAtTime(hz * times * 2 ** (from / 12), when);
    o.frequency.exponentialRampToValueAtTime(hz * times * 2 ** (-bend / 24), when + Math.min(slide, long * 0.6));
    o.frequency.exponentialRampToValueAtTime(hz * times * 2 ** (bend / 24), ends);
  };
  const shaker = audio.createOscillator(), much = audio.createGain();
  shaker.frequency.value = wobble.rate;
  much.gain.value = depth * 100; // in cents
  shaker.connect(much);
  const play = (wave: PeriodicWave, times: number, loud: number, off = 0) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.setPeriodicWave(wave);
    move(o, times);
    o.detune.value = off;
    much.connect(o.detune);
    g.gain.value = loud;
    o.connect(g).connect(into);
    (o.start(when), o.stop(stops));
    return o;
  };
  const wave = waveOf(audio, r.vowels ? overtones(hz, s.vowel, { ...r.vowels, size: r.vowels.size * s.mouth }) : (r.wave ?? PURE));
  const main = play(wave, 1, r.chorus ? 0.6 : 1);
  if (r.chorus) play(wave, 1, 0.6, r.chorus);
  if (r.shimmer && hz * r.shimmer.times < 9000) play(waveOf(audio, PURE), r.shimmer.times, r.shimmer.loud);
  if (r.fm) {
    const other = audio.createOscillator(), deep = audio.createGain();
    move(other, r.fm.ratio);
    deep.gain.setValueAtTime(hz * r.fm.much, when);
    deep.gain.setTargetAtTime(hz * r.fm.much * 0.1, when, r.fm.fades);
    other.connect(deep).connect(main.frequency);
    (other.start(when), other.stop(stops));
  }
  if (s.rough) {
    // cross: a small growl, much gentler than today's
    const tremble = audio.createOscillator(), g = audio.createGain();
    tremble.frequency.value = 32;
    g.gain.value = 0.15 * s.rough;
    tremble.connect(g).connect(gruff.gain); // on a gain of its own, so that the fade still reaches silence
    (tremble.start(when), tremble.stop(stops));
  }
  (shaker.start(when), shaker.stop(stops));
}
