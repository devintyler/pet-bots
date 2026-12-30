// The owl at night (ambience.ts): two soft hoots at about the same pitch. The owner heard the first one as a pan pipe: three
// pure tones that each started at once and died away like a blown note. A hoot is rather a "whoo": it swells in, its pitch
// slides up a little at the start and sags at the end, it is hollow (a little of the octave above, filtered soft) and it
// flutters faintly in the throat. D is copied from a recording the owner gave (at the end). Several kinds, for the owner to compare by ear in a test home (Scenes, "Owl"); the
// night plays one of `OWLS_IN_GAME` each time, at random (`nightOwl`).
//
// Each kind is a list of hoots; a hoot is plain numbers, so the shapes can be read and changed in one place.

/** One hoot. `at`: seconds after the call begins. `hz`: its pitch at the top. */
type Hoot = {
  at: number;
  long: number;
  hz: number;
  /** Its pitch at the start and at the end, as shares of `hz`: a "whoo" starts lower and sags at the end. */
  from: number;
  to: number;
  /** The throat's flutter: so many times a second, and how deep (0: none). */
  flutter: [number, number];
  /** A slow waver of the pitch: so many times a second, and how far (share of `hz`). */
  waver?: [number, number];
  /** How much of the octave above (hollow, 0 to 0.3). */
  hollow: number;
};
const hoot = (at: number, long: number, hz: number, more: Partial<Hoot> = {}): Hoot => ({ at, long, hz, from: 0.9, to: 0.94, flutter: [14, 0.1], hollow: 0.12, ...more });

export const OWLS = {
  /** A: two soft hoots, the second a little longer. */
  two: [hoot(0, 0.42, 362), hoot(0.74, 0.56, 354)],
  /** B: hoo-hoo, close together and a little throatier. */
  close: [hoot(0, 0.26, 370, { from: 0.86, to: 0.95, flutter: [18, 0.16], hollow: 0.18 }), hoot(0.4, 0.34, 362, { from: 0.86, to: 0.93, flutter: [18, 0.16], hollow: 0.18 })],
  /** C: a short one, a pause, and a long one that wavers as it fades. */
  long: [hoot(0, 0.24, 366, { from: 0.92 }), hoot(0.8, 0.82, 356, { to: 0.9, waver: [6.5, 0.018] })],
  /** D: copied by measurement from a recording the owner gave (see `COPY` below). */
  copy: 'copy',
  /** The first owl, the "pan pipe": kept to compare. Three pure tones that start at once and die away. */
  pipe: 'pipe',
} as const;
export type Owl = keyof typeof OWLS;
export const OWL_KINDS = Object.keys(OWLS) as Owl[];
/** What the night plays: C or D, one or the other at random each call (I40, decided by the owner on 2026-12-30). */
export const OWLS_IN_GAME: readonly Owl[] = ['long', 'copy'];
/** The kind of the night's next call. `chance` is 0 to 1 (Math.random by default), so a test can pick. */
export const nightOwl = (chance = Math.random()): Owl => OWLS_IN_GAME[Math.min(OWLS_IN_GAME.length - 1, Math.floor(chance * OWLS_IN_GAME.length))];

/** One call of this kind, at `at` (seconds on the audio's clock), as loud as `loud` at its top, to one side (-1 to 1). */
export function owlCall(audio: BaseAudioContext, into: AudioNode, kind: Owl, at: number, loud: number, side: number): void {
  const pan = audio.createStereoPanner();
  pan.pan.value = side;
  pan.connect(into);
  const call = OWLS[kind];
  if (call === 'pipe') return pipe(audio, pan, at, loud);
  if (call === 'copy') return copied(audio, pan, at, loud);
  for (const h of call) hoo(audio, pan, at + h.at, h, loud);
}

/** The shape of a hoot's loudness, 0 to 1 over its length: a soft swell to a little before the middle, and a round fade. */
export const swell = (t: number): number => Math.sin(Math.PI * Math.min(1, Math.max(0, t)) ** 0.75) ** 1.6;

function hoo(audio: BaseAudioContext, into: AudioNode, at: number, h: Hoot, loud: number): void {
  const { long, hz } = h, end = at + long;
  // A sine with a little of its octave and twelfth: hollow, not bright. Then softened further.
  const o = audio.createOscillator();
  o.setPeriodicWave(audio.createPeriodicWave(new Float32Array([0, 0, 0, 0]), new Float32Array([0, 1, h.hollow, h.hollow * 0.25])));
  o.frequency.setValueAtTime(hz * h.from, at);
  o.frequency.exponentialRampToValueAtTime(hz, at + long * 0.28);
  o.frequency.setValueAtTime(hz, at + long * 0.4);
  o.frequency.exponentialRampToValueAtTime(hz * h.to, end);
  if (h.waver) {
    const lfo = audio.createOscillator(), far = audio.createGain();
    lfo.frequency.value = h.waver[0];
    far.gain.value = hz * h.waver[1];
    lfo.connect(far).connect(o.frequency);
    lfo.start(at);
    lfo.stop(end + 0.05);
  }
  const soft = audio.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = hz * 2.4;
  soft.Q.value = 0.5;
  // The flutter: the loudness dips a little, quickly, all the way through.
  const throat = audio.createGain(), lfo = audio.createOscillator(), deep = audio.createGain();
  throat.gain.value = 1 - h.flutter[1];
  lfo.frequency.value = h.flutter[0];
  deep.gain.value = h.flutter[1];
  lfo.connect(deep).connect(throat.gain);
  // The swell, as a curve.
  const shape = audio.createGain(), curve = new Float32Array(64).map((_, i) => loud * swell(i / 63));
  shape.gain.setValueAtTime(0, at);
  shape.gain.setValueCurveAtTime(curve, at, long);
  o.connect(soft).connect(throat).connect(shape).connect(into);
  for (const x of [o, lfo]) (x.start(at), x.stop(end + 0.05));
}

/** The first owl, as it was. */
function pipe(audio: BaseAudioContext, into: AudioNode, at: number, loud: number): void {
  for (const [wait, long] of [[0, 0.4], [0.75, 0.22], [1.05, 0.55]]) {
    const when = at + wait, o = audio.createOscillator(), shape = audio.createGain(), attack = long * 0.3;
    o.frequency.setValueAtTime(370, when);
    o.frequency.exponentialRampToValueAtTime(345, when + long);
    shape.gain.setValueAtTime(0, when);
    shape.gain.linearRampToValueAtTime(loud, when + attack);
    shape.gain.exponentialRampToValueAtTime(loud * 0.01, when + long);
    shape.gain.linearRampToValueAtTime(0, when + long + 0.02);
    o.connect(shape).connect(into);
    o.start(when);
    o.stop(when + long + 0.03);
  }
}

// D: a call copied from a recording by measuring it (I40); nothing of the recording itself is used. What was measured:
// two pairs of "hoo - HOOO", the pairs 1.46 s apart and the second 4 dB softer. Each "hoo" is short (0.2 s) and arched:
// it glides up from about 0.8 of its pitch, and down a little at the end. Each "HOOO" (0.6 s) starts nearly at pitch,
// holds, then sags by a quarter as it fades. Pitch about 500 Hz; the tone is nearly pure (the 2nd and 3rd harmonics about
// 30 dB down). A soft low puff of breath just before each note, a faint 8 Hz tremble, and an echo every 0.16 s, each
// 10 dB softer than the one before (the first is 21 dB down).

/** One note of the copied call. `pitch` and `shape` are evenly spaced over its length: pitch as shares of `hz`, loudness
 * in dB below its top. `loud`: its top, in dB below the loudest note. */
type Hum = { at: number; long: number; hz: number; loud: number; pitch: readonly number[]; shape: readonly number[] };
const SHORT = {
  pitch: [0.78, 0.841, 0.905, 0.95, 0.977, 0.992, 0.997, 0.997, 0.989, 0.975, 0.951, 0.935, 0.93],
  shape: [-36.5, -22.4, -13, -6.5, -2.2, -0.4, -0.2, -0.9, -2.4, -4.8, -8.6, -14.2, -25.8],
};
const LONG = {
  pitch: [0.955, 0.958, 0.988, 1, 1.002, 1.003, 1.004, 1.002, 1.001, 1, 0.994, 0.985, 0.971, 0.967, 0.946, 0.93, 0.905, 0.87, 0.84, 0.8, 0.76],
  shape: [-27, -9, -2.5, -1.3, -0.6, -0.1, -0.1, -0.3, -0.5, -0.7, -1.9, -4.6, -7.6, -6.5, -8.5, -11.8, -15.1, -20.4, -23.7, -27.2, -35],
};
export const COPY = {
  notes: [
    { at: 0, long: 0.2, hz: 500, loud: -2.4, ...SHORT },
    { at: 0.395, long: 0.57, hz: 502, loud: 0, ...LONG },
    { at: 1.475, long: 0.195, hz: 500, loud: -6.7, ...SHORT },
    { at: 1.865, long: 0.55, hz: 502, loud: -4.1, ...LONG },
  ] as Hum[],
  /** The 2nd to 5th harmonics, as shares of the first. */
  harmonics: [0.034, 0.026, 0.003, 0.0025],
  /** The tremble of the loudness: so many times a second, and how deep. */
  tremble: [8, 0.05],
  /** Breath on the tone, as a share of it: near its pitch, and a fainter hiss over all, and a low rumble of
   * breath; and the puff before each note (dB
   * below the note's top). */
  breath: 0.05,
  hiss: 0.018,
  rumble: 0.03,
  puff: -26,
  /** The echo: how long until it comes back, how soft the first (dB), how much softer each next one (dB), how many. */
  echo: { after: 0.16, first: -21, each: -10, times: 4 },
};

const fromDb = (db: number): number => 10 ** (db / 20);

function copied(audio: BaseAudioContext, into: AudioNode, at: number, loud: number): void {
  // The echo: a few delayed, softened copies of everything (fed forward, so nothing keeps running afterwards).
  const dry = audio.createGain(), { after, first, each, times } = COPY.echo;
  dry.connect(into);
  const dull = audio.createBiquadFilter();
  dull.type = 'lowpass';
  dull.frequency.value = 1400;
  dry.connect(dull);
  for (let n = 0; n < times; n++) {
    const wait = audio.createDelay(after * times + 0.1), soft = audio.createGain();
    wait.delayTime.value = after * (n + 1);
    soft.gain.value = fromDb(first + each * n);
    dull.connect(wait).connect(soft).connect(into);
  }
  const noise = whiteNoise(audio);
  for (const n of COPY.notes) hum(audio, dry, at + n.at, n, loud * fromDb(n.loud), noise);
}

function hum(audio: BaseAudioContext, into: AudioNode, at: number, n: Hum, loud: number, noise: AudioBuffer): void {
  const end = at + n.long;
  const o = audio.createOscillator();
  o.setPeriodicWave(audio.createPeriodicWave(new Float32Array(6), new Float32Array([0, 1, ...COPY.harmonics])));
  o.frequency.setValueCurveAtTime(new Float32Array(n.pitch.map((p) => p * n.hz)), at, n.long);
  // The loudness, with the tremble on top of it.
  const shape = audio.createGain(), throat = audio.createGain(), lfo = audio.createOscillator(), deep = audio.createGain();
  shape.gain.setValueAtTime(0, at);
  shape.gain.setValueCurveAtTime(new Float32Array(n.shape.map((db) => loud * fromDb(db))), at, n.long);
  shape.gain.setValueAtTime(0, end + 0.01);
  const [often, depth] = COPY.tremble;
  throat.gain.value = 1 - depth;
  lfo.frequency.value = often;
  deep.gain.value = depth;
  lfo.connect(deep).connect(throat.gain);
  // Breath: noise around the tone, following its loudness.
  const air = audio.createBufferSource(), band = audio.createBiquadFilter(), airy = audio.createGain();
  air.buffer = noise;
  band.type = 'bandpass';
  band.frequency.value = n.hz;
  band.Q.value = 1.2;
  airy.gain.value = COPY.breath;
  air.connect(band).connect(airy).connect(throat);
  const hiss = audio.createBiquadFilter(), hissy = audio.createGain();
  hiss.type = 'lowpass';
  hiss.frequency.value = 3500;
  hissy.gain.value = COPY.hiss;
  air.connect(hiss).connect(hissy).connect(throat);
  const rumble = audio.createBiquadFilter(), rumbly = audio.createGain();
  rumble.type = 'lowpass';
  rumble.frequency.value = 400;
  rumbly.gain.value = COPY.rumble;
  air.connect(rumble).connect(rumbly).connect(throat);
  o.connect(throat).connect(shape).connect(into);
  // The puff: a low, short breath just before the note.
  const puff = audio.createBufferSource(), low = audio.createBiquadFilter(), push = audio.createGain();
  puff.buffer = noise;
  low.type = 'lowpass';
  low.frequency.value = 180;
  push.gain.setValueAtTime(0, Math.max(0, at - 0.04));
  push.gain.linearRampToValueAtTime(loud * fromDb(COPY.puff), at - 0.015);
  push.gain.linearRampToValueAtTime(0, at + 0.02);
  puff.connect(low).connect(push).connect(into);
  puff.start(Math.max(0, at - 0.04));
  puff.stop(at + 0.03);
  for (const x of [o, lfo, air]) (x.start(at), x.stop(end + 0.02));
}

/** A second of white noise, for breath. */
function whiteNoise(audio: BaseAudioContext): AudioBuffer {
  const b = audio.createBuffer(1, audio.sampleRate, audio.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
