// The owl at night (ambience.ts): two soft hoots at about the same pitch. The owner heard the first one as a pan pipe: three
// pure tones that each started at once and died away like a blown note. A hoot is rather a "whoo": it swells in, its pitch
// slides up a little at the start and sags at the end, it is hollow (a little of the octave above, filtered soft) and it
// flutters faintly in the throat. Several kinds, for the owner to compare by ear in a test home (Scenes, "Owl"); the
// night plays `OWL_IN_GAME`.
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
  /** The first owl, the "pan pipe": kept to compare. Three pure tones that start at once and die away. */
  pipe: 'pipe',
} as const;
export type Owl = keyof typeof OWLS;
export const OWL_KINDS = Object.keys(OWLS) as Owl[];
/** What the night plays until the owner has chosen: still the first one (I40). */
export const OWL_IN_GAME: Owl = 'pipe';

/** One call of this kind, at `at` (seconds on the audio's clock), as loud as `loud` at its top, to one side (-1 to 1). */
export function owlCall(audio: BaseAudioContext, into: AudioNode, kind: Owl, at: number, loud: number, side: number): void {
  const pan = audio.createStereoPanner();
  pan.pan.value = side;
  pan.connect(into);
  const call = OWLS[kind];
  if (call === 'pipe') return pipe(audio, pan, at, loud);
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
