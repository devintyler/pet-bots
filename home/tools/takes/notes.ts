// Four takes of the music for two who whirl round each other, for the owner to choose from. Each is a list of notes, written for the
// two moments that one sees: `swaps`, when they match, and `ends`, when they stand still again. They differ in kind, and most of all in
// how they end. render.ts makes files of them. The game goes on using `whirlNotes` in home/music.ts until one is chosen.
export type Sound = 'box' | 'pluck' | 'flute' | 'strings' | 'choir' | 'harp' | 'marimba' | 'reed' | 'drum' | 'shaker' | 'clap' | 'pop';
export type Note = { at: number; key: number; long: number; loud: number; sound: Sound; side?: number }; // key: 60 is the C in the middle. side: -1 left, 1 right
export type Take = { id: string; name: string; about: string; ending: string; notes: (swaps: number, ends: number) => Note[] };

/** `many` beats that come faster and faster and arrive exactly at `end`. With `k` 0.33 the last ones are twice as quick as the first, with 0.5 three times. */
const hurrying = (end: number, many: number, k: number) => (beat: number) => end * ((1 + k) * (beat / many) - k * (beat / many) ** 2);

/** The next note of this chord that is at least a third below: a second voice that always fits. */
export const below = (key: number, chord: readonly number[]): number => { let k = key - 3; while (!chord.some((c) => (c - k) % 12 === 0)) k--; return k; };

// ---- 1. a music box, a waltz -------------------------------------------------------------------------------------------------------
function waltz(swaps: number): Note[] {
  const out: Note[] = [], when = hurrying(swaps, 24, 0.33);
  const add = (at: number, key: number, long: number, loud: number, sound: Sound = 'box', side = 0) => out.push({ at, key, long, loud, sound, side });
  const chords = [[41, 57, 60], [41, 57, 60], [38, 57, 62], [46, 58, 62], [43, 58, 62], [48, 58, 64], [50, 57, 62], [48, 58, 64]];
  const tune: [number, number][][] = [
    [[0, 72], [2, 77]], [[0, 76], [1, 77], [2, 72]], [[0, 74], [2, 81]], [[0, 79], [1, 77], [2, 74]],
    [[0, 74], [1, 77], [2, 79]], [[0, 76], [1, 79], [2, 82]], [[0, 81], [0.5, 82], [1, 81], [1.5, 79], [2, 77], [2.5, 79]], [[0, 76], [0.5, 79], [1, 82], [1.5, 84], [2, 88], [2.5, 91]],
  ];
  tune.forEach((bar, i) => {
    const full = i / 7;
    for (const [beat, key] of bar) add(when(i * 3 + beat), key, 2, 0.34 + 0.2 * full);
    const [bass, ...upper] = chords[i];
    add(when(i * 3), bass, 1.6, 0.3 + 0.15 * full, 'pluck', -0.2);
    if (i > 0) for (const beat of [1, 2]) for (const key of upper) add(when(i * 3 + beat), key, 0.7, 0.12 + 0.1 * full, 'pluck', 0.25);
    if (i > 3) add(when(i * 3), chords[i][1] + 12, when(i * 3 + 3) - when(i * 3), 0.1 + 0.12 * full, 'strings');
  });
  // They match: the same waltz on two boxes and strings. Then nobody winds the box up again: every beat takes a little longer.
  let at = swaps, beat = 0.36;
  const bars: { chord: number[]; tune: [number, number][] }[] = [
    { chord: [41, 60, 65, 69], tune: [[0, 89], [1, 88], [2, 89]] }, { chord: [46, 58, 62, 65], tune: [[0, 86], [1, 89], [2, 86]] },
    { chord: [48, 58, 64, 67], tune: [[0, 84], [1, 86], [2, 82]] }, { chord: [41, 57, 60, 65], tune: [[0, 81]] },
  ];
  for (const k of [53, 60, 65, 69, 77, 84]) add(at, k, 3, 0.24, k < 66 ? 'strings' : 'box');
  for (const { chord, tune: line } of bars) {
    const beats = [0, 1, 2].map((n) => at + n * beat * (1 + 0.05 * n));
    for (const [n, key] of line) (add(beats[n], key, 2.2, 0.5, 'box', 0.15), add(beats[n], below(key, chord), 1.8, 0.25, 'box', -0.3));
    add(at, chord[0], 1.6, 0.36, 'pluck', -0.2);
    if (line.length > 1) for (const n of [1, 2]) for (const key of chord.slice(1)) add(beats[n], key, 0.6, 0.13, 'pluck', 0.25);
    add(at, chord[1] + 12, 3 * beat, 0.16, 'strings');
    at = beats[2] + beat * 1.15;
    beat *= 1.22;
  }
  // The last three teeth of the box.
  [[0, 77, 0.3], [0.75, 81, 0.26], [1.75, 89, 0.3]].forEach(([wait, key, loud]) => add(at + wait - 0.55, key, 3.5, loud));
  return out;
}

// ---- 2. a dance in the village -----------------------------------------------------------------------------------------------------
function reel(swaps: number): Note[] {
  const out: Note[] = [], when = hurrying(swaps, 32, 0.42);
  const add = (at: number, key: number, long: number, loud: number, sound: Sound, side = 0) => out.push({ at, key, long, loud, sound, side });
  const bars: number[][] = [[], [74, 0, 0, 81, 0, 0, 76, 0], [74, 0, 78, 81, 0, 78, 76, 74], [76, 0, 79, 83, 0, 79, 78, 76], [74, 78, 81, 78, 83, 81, 78, 76], [79, 78, 76, 74, 76, 78, 81, 0], [83, 81, 78, 81, 83, 86, 83, 81], [74, 76, 78, 79, 81, 83, 85, 86]];
  bars.forEach((bar, i) => {
    const full = i / 7;
    bar.forEach((key, n) => key && add(when(i * 4 + n / 2), key, Math.max(0.16, when(i * 4 + n / 2 + 0.6) - when(i * 4 + n / 2)), 0.3 + 0.18 * full, i < 2 ? 'pluck' : 'flute', 0.2));
    for (let b = 0; b < 4; b++) {
      const at = when(i * 4 + b);
      add(at, b % 2 ? 57 : 50, 0.7, 0.24 + 0.12 * full, 'pluck', -0.3);
      if (b === 0 || (i > 1 && b === 2) || i > 4) add(at, b ? 45 : 40, 0.5, b ? 0.3 + 0.2 * full : 0.42 + 0.25 * full, 'drum');
      if (i > 2) add(when(i * 4 + b + 0.5), 0, 0.06, 0.1 + 0.12 * full, 'shaker', 0.4);
      if (i > 4) add(at, 0, 0.09, 0.1 + 0.2 * full, 'clap', -0.15);
    }
  });
  for (let n = 0; n < 8; n++) add(when(30 + n / 4), 45, 0.3, 0.2 + 0.05 * n, 'drum');
  // They match: everybody plays, quick and even, and it ends all at once.
  const beat = 0.27, after: number[][] = [[86, 0, 83, 81, 78, 81, 83, 81], [83, 81, 79, 78, 76, 0, 78, 79], [81, 78, 74, 78, 81, 83, 86, 83], [81, 79, 78, 76, 74, 76, 78, 81]], roots = [50, 55, 50, 57];
  after.forEach((bar, i) => {
    bar.forEach((key, n) => key && (add(swaps + (i * 4 + n / 2) * beat, key, 0.18, 0.44, 'flute', 0.25), add(swaps + (i * 4 + n / 2) * beat, key - 12, 0.4, 0.28, 'pluck', -0.25)));
    for (let b = 0; b < 4; b++) {
      const at = swaps + (i * 4 + b) * beat;
      add(at, b % 2 ? 45 : 40, 0.5, b % 2 ? 0.44 : 0.66, 'drum');
      add(at, roots[i] - (b % 2 ? 0 : 12), 0.5, 0.36, 'pluck');
      if (b % 2) add(at, 0, 0.09, 0.4, 'clap', -0.15);
      for (const half of [0, 0.5]) add(at + half * beat, 0, 0.06, 0.2, 'shaker', 0.4);
    }
  });
  const stop = swaps + 16 * beat;
  [0, 0.75, 1.5].forEach((b, i) => {
    for (const key of [38, 50, 57, 62, 66, 69]) add(stop + b * beat, key, i === 2 ? 0.55 : 0.2, 0.3, 'pluck');
    add(stop + b * beat, [81, 81, 86][i], i === 2 ? 0.34 : 0.13, 0.5, 'flute', 0.2);
    add(stop + b * beat, 38, 0.5, 0.6 + 0.1 * i, 'drum');
    add(stop + b * beat, 0, 0.1, 0.45, 'clap');
  });
  return out;
}

// ---- 3. the night sky --------------------------------------------------------------------------------------------------------------
function sky(swaps: number): Note[] {
  const out: Note[] = [], part = swaps / 4;
  const add = (at: number, key: number, long: number, loud: number, sound: Sound, side = 0) => out.push({ at, key, long, loud, sound, side });
  const chords = [[40, 52, 59, 66], [37, 52, 56, 63], [45, 52, 59, 64], [47, 54, 59, 64]], scale = [0, 2, 4, 7, 9];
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

// ---- 4. two who talk ---------------------------------------------------------------------------------------------------------------
function talk(swaps: number): Note[] {
  const out: Note[] = [], when = hurrying(swaps, 32, 0.42);
  const add = (at: number, key: number, long: number, loud: number, sound: Sound, side = 0) => out.push({ at, key, long, loud, sound, side });
  const small = [[0, 72], [0.5, 75], [1, 74], [1.5, 71], [2, 72]] as const; // what they say to each other
  /** The high one is a marimba on the right, the low one a reed on the left. */
  const high = (beat: number, up: number, cut = 5, loud = 0.44) => small.slice(0, cut).forEach(([b, key]) => add(when(beat + b), key + up, 0.5, loud, 'marimba', 0.45));
  const low = (beat: number, up: number, cut = 5, loud = 0.34) => small.slice(0, cut).forEach(([b, key]) => add(when(beat + b), key - 12 + up, Math.max(0.12, when(beat + b + 0.4) - when(beat + b)), loud, 'reed', -0.45));
  (high(0, 0), low(4, 0), high(8, 5), low(12, 5));
  (high(16, 7, 3), low(18, 7, 3), high(20, 8, 3), low(22, 8, 3)); // they interrupt each other
  for (let b = 0; b < 4; b++) (b % 2 ? low : high)(24 + b, 7 + b, 2);
  for (let n = 0; n < 16; n++) (add(when(28 + n / 4), 67 + n, 0.3, 0.2 + 0.018 * n, 'marimba', 0.45), add(when(28 + n / 4), 67 - 12 + n, 0.12, 0.14 + 0.014 * n, 'reed', -0.45)); // and now both at once
  for (let b = 0; b < 28; b++) add(when(b), [36, 43, 36, 42][b % 4] + (b >= 8 && b < 16 ? 5 : 0), 0.35, b % 2 ? 0.2 : 0.32, 'pluck'); // on tiptoe
  for (let b = 8; b < 32; b += 2) add(when(b + 1), 0, 0.05, 0.08 + 0.005 * b, 'shaker');
  // They match: what they said, in a major key, and for the first time together.
  const beat = 0.3, glad = [[0, 72], [0.5, 76], [1, 74], [1.5, 71], [2, 72]] as const;
  const say = (at: number, up: number, who: 'high' | 'low' | 'both', cut = 5) => glad.slice(0, cut).forEach(([b, key]) => {
    if (who !== 'low') add(at + b * beat, key + 12 + up, 0.6, 0.5, 'marimba', who === 'both' ? 0.15 : 0.45);
    if (who !== 'high') add(at + b * beat, key + up, 0.2, 0.36, 'reed', who === 'both' ? -0.15 : -0.45);
  });
  const stab = (at: number, keys: number[]) => (keys.forEach((key) => add(at, key, 0.45, 0.24, 'pluck')), add(at, keys[0] - 12, 0.4, 0.4, 'drum'));
  (say(swaps, 0, 'both'), say(swaps + 4 * beat, 5, 'both'), say(swaps + 8 * beat, 7, 'high', 3), say(swaps + 10 * beat, 7, 'low', 3));
  [[0, [48, 55, 64]], [2, [43, 55, 62]], [4, [53, 60, 69]], [6, [48, 57, 65]], [8, [43, 59, 67]], [10, [43, 59, 65]]].forEach(([b, keys]) => stab(swaps + (b as number) * beat, keys as number[]));
  // The ending is a joke between the two: a question, the same back, a giggle, a breath, and a small pop.
  const end = swaps + 12.5 * beat;
  [[0, 84, 'marimba'], [0.16, 88, 'marimba'], [0.52, 72, 'reed'], [0.68, 76, 'reed']].forEach(([at, key, sound]) => add(end + (at as number), key as number, 0.3, 0.46, sound as Sound, sound === 'reed' ? -0.45 : 0.45));
  for (let n = 0; n < 9; n++) (add(end + 1.05 + n * 0.062, 96 - n + (n % 2 ? 2 : 0), 0.2, 0.34 - 0.02 * n, 'marimba', 0.4), n % 2 || add(end + 1.08 + n * 0.062, 84 - n, 0.07, 0.24, 'reed', -0.4));
  (add(end + 2.1, 60, 0.2, 0.7, 'pop'), add(end + 2.1, 84, 0.7, 0.2, 'marimba'));
  return out;
}

export const TAKES: Take[] = [
  { id: 'music-box', name: 'The music box', about: 'A small waltz that turns faster and faster, on a music box with plucked strings.', ending: 'Nobody winds the box up again: it gets slower and slower, and three single notes are left.', notes: waltz },
  { id: 'village-dance', name: 'The village dance', about: 'Flute, plucked strings, hand drum and clapping. More people join in with every round.', ending: 'At full speed, and then all at once: three strokes, and stop.', notes: reel },
  { id: 'night-sky', name: 'The night sky', about: 'No beat at all. Strings and voices swell, and a harp drips and then sweeps upwards.', ending: 'Everything opens wide and stays open: a last high note hangs in the air while drops fall out of it. The longest one.', notes: sky },
  { id: 'two-who-talk', name: 'Two who talk', about: 'A high one and a low one on tiptoe. They say the same small thing in turns, interrupt each other, and finally say it together.', ending: 'A joke between the two: a question, the same back, a giggle, a breath, and a small pop.', notes: talk },
];
