// The one piece of music so far: for somebody who walks out through the gate. Sad, because it is for good, and hopeful, because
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

/** Plays it once; gives back what ends it early. */
export function playFarewell(audio: BaseAudioContext, out: AudioNode, when: number): () => void {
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
  for (const t of farewellNotes()) {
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
