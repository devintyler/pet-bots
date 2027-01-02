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
 * The second is for two who whirl round each other until they match: "the night sky", the take that the owner picked (of four, see
 * tools/takes). No beat at all. Strings and voices swell and a harp drips, then sweeps upwards, and at `swaps`, when they match,
 * everything opens wide and stays open. All in seconds from the beginning; it follows `swaps`, and the ending takes its own time.
 */
export type Air = { at: number; key: number; long: number; loud: number; sound: 'strings' | 'choir' | 'harp'; side: number }; // side: -1 left, 1 right
export function whirlNotes(swaps: number): Air[] {
  const out: Air[] = [], part = swaps / 4;
  const add = (at: number, key: number, long: number, loud: number, sound: Air['sound'], side = 0) => out.push({ at, key, long, loud, sound, side });
  const chords = [[40, 52, 59, 66], [37, 52, 56, 63], [45, 52, 59, 64], [47, 54, 59, 64]], scale = [0, 2, 4, 7, 9]; // five notes in which nothing sounds wrong
  chords.forEach((chord, i) => chord.forEach((key, n) => add(i * part, key, part * 1.25, 0.12 + 0.07 * i, 'strings', (n - 1.5) * 0.35)));
  [[1, 71], [1.55, 73], [2, 76], [2.6, 75], [3, 78], [3.5, 80]].forEach(([at, key], i) => add(at * part, key, part * 0.62, 0.12 + 0.035 * i, 'choir'));
  // Single drops from a harp, closer and closer, and at the end one long sweep upwards.
  for (let n = 0; n < 34; n++) add((swaps - 1.5) * (n / 34) ** 0.62, 64 + 12 * Math.floor(((n * 3) % 10) / 5) + scale[(n * 3) % 5], 1.8, 0.1 + 0.005 * n, 'harp', Math.sin(n * 1.7) * 0.6);
  for (let n = 0; n < 24; n++) add(swaps - 1.35 + (1.25 * n) / 24, 52 + 12 * Math.floor(n / 5) + scale[n % 5], 1.4, 0.14 + 0.011 * n, 'harp', -0.6 + n / 20);
  // They match: everything opens. It does not close again: the last chord hangs in the air, and drops go on falling out of it.
  for (const [n, key] of [28, 40, 47, 52, 56, 59, 66, 71, 76].entries()) add(swaps, key, 7.5, 0.3, 'strings', ((n % 3) - 1) * 0.5);
  [[0, 83, 1.5], [1.25, 80, 1.2], [2.25, 85, 1.5], [3.5, 83, 1.4], [4.7, 90, 4]].forEach(([at, key, long]) => (add(swaps + at, key, long, 0.36, 'choir', 0.1), add(swaps + at, key - 12, long, 0.2, 'choir', -0.3)));
  for (const key of [45, 57, 61, 64, 71]) add(swaps + 2.25, key, 5.5, 0.16, 'strings', 0.2);
  [[0.1, 88], [0.5, 83], [0.95, 80], [1.6, 76], [2.4, 92], [3, 88], [3.7, 85], [4.8, 95], [5.7, 90], [6.8, 88], [8.1, 95]].forEach(([at, key], i) => add(swaps + at, key, 2.6, 0.24 - 0.012 * i, 'harp', Math.sin(i * 2.1) * 0.6));
  return out;
}
/** `when` may lie in the past, for whoever comes late. */
export const playWhirl = (audio: BaseAudioContext, out: AudioNode, when: number, swaps: number): (() => void) => playAir(audio, out, when, swaps, whirlNotes(swaps));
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

// ---- the night sky, played ----
// The same voices that made the take the owner heard (tools/takes/render.ts worked them out sample by sample), built from what the
// browser can do by itself, so that it costs a phone little.
const LEVEL = 0.3; // about as loud as the other piece
/**
 * The file of the take was made level afterwards, and that lifted its quiet beginning about four times. The owner heard it so.
 * [part of the way to `swaps`, how many times as loud]
 */
const LIFT = [[0, 4], [0.25, 3.1], [0.5, 2.2], [0.75, 1.5], [1, 1]] as const;
/** How a swell rises and dies: along the first quarter of a circle, as [part of the time, how loud]. */
const CURVE = [[1 / 3, 0.5], [2 / 3, 0.866], [1, 1]] as const;

/** `lifts`: with the quiet beginning of the whirl made louder (LIFT). The voices alone serve the jingle of a room too (ceremony/jingle.ts). */
export function playAir(audio: BaseAudioContext, out: AudioNode, when: number, swaps: number, notes: readonly Air[], lifts = true): () => void {
  const lift = audio.createGain(), all = audio.createGain(), room = audio.createConvolver(), wet = audio.createGain();
  all.gain.value = LEVEL;
  lift.gain.setValueAtTime(lifts ? LIFT[0][1] : 1, Math.max(0, when));
  if (lifts) for (const [part, times] of LIFT.slice(1)) lift.gain.linearRampToValueAtTime(times, Math.max(0, when + part * swaps));
  lift.connect(all);
  room.normalize = false;
  room.buffer = roomOf(audio);
  wet.gain.value = 0.42;
  all.connect(out);
  all.connect(room).connect(wet).connect(out);
  const places = new Map<number, AudioNode>(); // one for all notes that come from about the same side
  const place = (side: number) => {
    const to = Math.round(side * 10) / 10;
    let pan = places.get(to);
    if (!pan) {
      const made = audio.createStereoPanner();
      made.pan.value = to;
      made.connect(lift);
      places.set(to, (pan = made));
    }
    return pan;
  };
  /** One tone, with an upper tone for every entry: how loud its cosine and its sine are. */
  const wave = (parts: [number, number][]) => audio.createPeriodicWave(Float32Array.from([0, ...parts.map((p) => p[0])]), Float32Array.from([0, ...parts.map((p) => p[1])]), { disableNormalization: true });
  /** A tone that wavers: `by` is how far in Hz, reached after `grows` seconds. */
  const singer = (shape: PeriodicWave, f: number, to: AudioNode, start: number, stop: number, beat: number, by: number, grows: number) => {
    const o = audio.createOscillator(), waver = audio.createOscillator(), depth = audio.createGain();
    o.setPeriodicWave(shape);
    o.frequency.value = f;
    waver.frequency.value = beat;
    depth.gain.setValueAtTime(grows ? 0 : by, start);
    if (grows) depth.gain.linearRampToValueAtTime(by, start + grows);
    waver.connect(depth).connect(o.frequency);
    o.connect(to);
    for (const x of [o, waver]) (x.start(start), x.stop(stop));
  };

  for (const n of notes) {
    const f = 440 * 2 ** ((n.key - 69) / 12), now = audio.currentTime;
    let start = when + n.at, long = n.long;
    if (n.sound === 'harp') {
      if (start < now - 0.05) continue; // plucked already: somebody has come late
      start = Math.max(start, now);
      for (const [times, much, share] of [[1, 0.7, 1], [2, 0.3, 0.6], [3, 0.14, 0.35], [4, 0.06, 0.2]]) {
        const o = audio.createOscillator(), shape = audio.createGain();
        o.frequency.value = f * times;
        shape.gain.setValueAtTime(0, start);
        shape.gain.linearRampToValueAtTime(n.loud * much, start + 0.006);
        shape.gain.setTargetAtTime(0, start + 0.006, (long * share) / 5.5);
        o.connect(shape).connect(place(n.side));
        (o.start(start), o.stop(start + long));
      }
      continue;
    }
    // A held tone that still sounds is joined where it is.
    if (start < now) ((long -= now - start), (start = now));
    if (long < 0.5) continue;
    const strings = n.sound === 'strings', rise = Math.min(strings ? 0.9 : 0.28, long / 2), fade = strings ? 1.6 : 0.7, stop = start + long + fade;
    const shape = audio.createGain(), loud = n.loud * (strings ? 0.2 : 1);
    shape.gain.setValueAtTime(0, start);
    for (const [t, v] of CURVE) shape.gain.linearRampToValueAtTime(loud * v, start + rise * t);
    shape.gain.setValueAtTime(loud, start + long);
    for (const [t] of CURVE) shape.gain.linearRampToValueAtTime(loud * (t === 1 ? 0 : CURVE[t < 0.5 ? 1 : 0][1]), start + long + fade * t);
    shape.connect(place(n.side));
    if (strings) {
      // Three players: one a hair high, one a hair low, and one who lets the bow tremble.
      const bow = wave(Array.from({ length: 9 }, (_, i): [number, number] => (f * (i + 1) < 9000 ? [Math.sin(i + 1) / (i + 1) ** 1.35, Math.cos(i + 1) / (i + 1) ** 1.35] : [0, 0])));
      for (const off of [1.0016, 0.9983]) {
        const o = audio.createOscillator();
        o.setPeriodicWave(bow);
        o.frequency.value = f * off;
        o.connect(shape);
        (o.start(start), o.stop(stop));
      }
      singer(bow, f, shape, start, stop, 4.7, f * 0.0207, 0);
    } else {
      // "Ooh": the upper tones of a voice around two heights, and three singers who are never quite together.
      const ooh = wave(Array.from({ length: 6 }, (_, i): [number, number] => {
        const at = f * (i + 1);
        return [0, 0.3 * (Math.exp(-(((at - 420) / 420) ** 2)) + 0.35 * Math.exp(-(((at - 900) / 260) ** 2)) + 0.12 / (i + 1))];
      }));
      for (const [off, beat] of [[1, 5.1], [1.004, 4.6], [0.9965, 5.6]]) singer(ooh, f * off, shape, start, stop, beat, 0.35 * beat, 1);
    }
  }
  return () => all.gain.setTargetAtTime(0, audio.currentTime, 0.4);
}

/** The room round the night sky: what comes back of one click. Four echoes of different length, one inside the other, blur into it. */
const rooms = new WeakMap<BaseAudioContext, AudioBuffer>();
function roomOf(audio: BaseAudioContext): AudioBuffer {
  let room = rooms.get(audio);
  if (room) return room;
  const rate = audio.sampleRate, size = Math.round(rate * 1.4); // after that nothing is left to hear
  room = audio.createBuffer(2, size, rate);
  for (const c of [0, 1]) {
    const wet = room.getChannelData(c);
    for (const [ms, back] of [[29.7, 0.8], [37.1, 0.78], [41.1, 0.76], [43.7, 0.74]]) {
      const loop = new Float32Array(Math.round(((ms + c * 0.9) / 1000) * rate));
      for (let i = 0, low = 0; i < size; i++) {
        const at = i % loop.length, v = loop[at];
        low = Math.abs(v - low) < 1e-12 ? v : low + (v - low) * 0.45; // tiny numbers are slow to work with
        loop[at] = (i ? 0 : 0.5) + low * back;
        wet[i] += v * 0.25;
      }
    }
    for (const ms of [5, 1.7]) {
      const loop = new Float32Array(Math.round((ms / 1000) * rate));
      for (let i = 0; i < size; i++) {
        const at = i % loop.length, v = loop[at];
        loop[at] = wet[i] + v * 0.7;
        wet[i] = v - 0.7 * loop[at];
      }
    }
  }
  rooms.set(audio, room);
  return room;
}
