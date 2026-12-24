// Two pieces of music. The first is for somebody who walks out through the gate. Sad, because it is for good, and hopeful, because
// it ends higher than it began. Nothing is recorded: it is written down here as notes and played by WebAudio.
//
// The first sums make a list of notes, so that they can be tested without sound; `playFarewell` lets them be heard.
export type Tone = { at: number; hz: number; long: number; loud: number; kind: 'bell' | 'soft' };

const BEAT = 0.66; // seconds
const hz = (key: number) => 440 * 2 ** ((key - 69) / 12); // 69 is the A in the middle

/** Four beats each: the bass, what is played softly beneath, and the melody as [beat, key]. 60 is the C in the middle. */
const BARS: { bass: number; under: number[]; tune: [number, number][] }[] = [
  { bass: 45, under: [57, 60, 64], tune: [[0, 76], [2, 74], [3, 72]] },
  { bass: 41, under: [57, 60, 65], tune: [[0, 69], [2, 72]] },
  { bass: 48, under: [55, 60, 64], tune: [[0, 67], [1.5, 76], [3, 74]] },
  { bass: 43, under: [55, 59, 62], tune: [[0, 74], [2.5, 71]] },
  { bass: 45, under: [57, 60, 64], tune: [[0, 72], [1, 76], [2, 79]] },
  { bass: 41, under: [57, 60, 65], tune: [[0, 81], [2, 79], [3, 77]] },
  { bass: 50, under: [57, 62, 65], tune: [[0, 77], [1, 76], [2, 74]] },
  { bass: 43, under: [55, 60, 62], tune: [[0, 74], [2, 79]] },
  { bass: 41, under: [57, 60, 69], tune: [[0, 81], [2, 84]] },
  { bass: 48, under: [55, 62, 64], tune: [[0, 79], [1, 84], [2, 88]] }, // home, and the last note opens a window
];
export function farewellNotes(): Tone[] {
  return BARS.flatMap(({ bass, under, tune }, bar): Tone[] => {
    const start = bar * 4 * BEAT, last = bar === BARS.length - 1, slower = (beat: number) => start + beat * BEAT * (last ? 1.35 : 1); // it takes its time at the end
    return [
      { at: start, hz: hz(bass), long: last ? 6 : 3.4, loud: 0.3, kind: 'soft' },
      ...[0, 1, 2, 3].map((beat): Tone => ({ at: slower(beat + 0.5), hz: hz(under[[0, 1, 2, 1][beat]]), long: last ? 3.5 : 1.8, loud: 0.13, kind: 'soft' })),
      ...tune.map(([beat, key]): Tone => ({ at: slower(beat), hz: hz(key), long: last ? 4.5 : 2.4, loud: 0.3 - 0.05 * (beat % 2), kind: 'bell' })),
    ];
  });
}

/**
 * The second is for two who whirl round each other until they match. It has to fit what one sees, so it is written for its times: a low
 * hum and single bells while the first leaves stir, then runs that climb and come faster and faster, one held breath, and at `swaps`
 * a great bright chord, with a tune that dances home while they are set down. All in seconds from the beginning.
 */
export function whirlNotes(swaps: number, ends: number): Tone[] {
  const notes: Tone[] = [], calm = swaps * 0.42, scale = [0, 2, 4, 7, 9]; // five notes in which nothing sounds wrong
  const key = (step: number) => 60 + 12 * Math.floor(step / 5) + scale[((step % 5) + 5) % 5];
  notes.push({ at: 0, hz: hz(36), long: swaps, loud: 0.24, kind: 'soft' }, { at: 0.2, hz: hz(43), long: swaps, loud: 0.16, kind: 'soft' });
  [0, 0.3, 0.55, 0.78].forEach((part, i) => notes.push({ at: calm * part, hz: hz(key(5 + i * 2)), long: 2.2, loud: 0.13 + 0.02 * i, kind: 'bell' }));
  // The runs: every note a little sooner than the one before, and each run of five begins higher.
  const last = swaps - 0.35, many = Math.max(24, Math.round((last - calm) * 4.4));
  for (let n = 0; n < many; n++) {
    const part = (n / many) ** 0.6, at = calm + (last - calm) * part;
    notes.push({ at, hz: hz(key((n % 5) + Math.floor(n / 5) + 1)), long: 0.7, loud: 0.08 + 0.14 * part, kind: 'bell' });
    if (n % 5 === 0) notes.push({ at, hz: hz(key(Math.floor(n / 5) - 5)), long: 1.1, loud: 0.12 + 0.1 * part, kind: 'soft' });
  }
  // They match.
  for (const k of [36, 48, 55, 60, 64, 67, 72, 76]) notes.push({ at: swaps, hz: hz(k), long: 4, loud: k < 60 ? 0.24 : 0.15, kind: k < 60 ? 'soft' : 'bell' });
  const beat = (ends - swaps) / 9, tune: [number, number][] = [[1, 79], [2, 84], [3, 81], [3.5, 79], [4, 76], [5, 79], [6, 74], [7, 76], [9, 72]];
  for (const [at, k] of tune) for (const voice of [0, -3]) notes.push({ at: swaps + at * beat, hz: hz(k + (voice && (k % 12 === 0 || k % 12 === 7 ? -5 : -3))), long: at === 9 ? 3 : 0.9, loud: voice ? 0.09 : 0.2, kind: 'bell' });
  for (const [at, k] of [[0, 41], [4, 43], [9, 36]]) for (const up of [0, 12, 19]) notes.push({ at: swaps + 0.02 + at * beat, hz: hz(k + up), long: at === 9 ? 3.5 : 2, loud: 0.13, kind: 'soft' });
  return notes;
}
/** `when` may lie in the past, for whoever comes late. */
export const playWhirl = (audio: BaseAudioContext, out: AudioNode, when: number, swaps: number, ends: number): (() => void) => play(audio, out, when, whirlNotes(swaps, ends));
/** Plays it once; gives back what ends it early. */
export const playFarewell = (audio: BaseAudioContext, out: AudioNode, when: number): (() => void) => play(audio, out, when, farewellNotes());

function play(audio: BaseAudioContext, out: AudioNode, when: number, notes: readonly Tone[]): () => void {
  const all = audio.createGain();
  all.gain.value = 0.55;
  // A little echo, as if it came from between the trees.
  const echo = audio.createDelay(1), back = audio.createGain(), wet = audio.createGain();
  echo.delayTime.value = 0.41;
  back.gain.value = 0.34;
  wet.gain.value = 0.3;
  all.connect(out);
  all.connect(echo).connect(wet).connect(out);
  echo.connect(back).connect(echo);
  for (const t of notes) {
    if (when + t.at < audio.currentTime) continue; // over already: somebody has come late
    // A music box has a high second tone that dies away quickly; the lower notes are round and warm.
    const parts: [number, number, number][] = t.kind === 'bell' ? [[1, 1, 1], [2, 0.32, 0.6], [4.02, 0.09, 0.25]] : [[1, 1, 1], [2, 0.2, 0.5]];
    for (const [times, much, share] of parts) {
      const o = audio.createOscillator(), shape = audio.createGain(), start = when + t.at, long = t.long * share;
      o.type = t.kind === 'soft' ? 'triangle' : 'sine';
      o.frequency.value = t.hz * times;
      shape.gain.setValueAtTime(0, start);
      shape.gain.linearRampToValueAtTime(t.loud * much, start + (t.kind === 'soft' ? 0.05 : 0.008));
      shape.gain.exponentialRampToValueAtTime(0.0004, start + long);
      o.connect(shape).connect(all);
      o.start(start);
      o.stop(start + long + 0.05);
    }
  }
  return () => all.gain.setTargetAtTime(0, audio.currentTime, 0.4);
}
