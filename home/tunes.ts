// The music of the home: four quiet tunes, one for each part of the day, and the two instruments that play them: a soft
// piano and a breathy pan flute. Nothing is recorded; the tunes are written here as notes.
//
// As in music.ts the sums come first (`tuneNotes`), so that they can be tested without sound. `Music` plays them: a tune
// twice, with small changes the second time, then a long rest, and again. All in a middle register (C3 to A5).

export const DAYTIMES = ['morning', 'afternoon', 'evening', 'night'] as const;
export type Daytime = (typeof DAYTIMES)[number];
/** Who plays: the piano, the flute, the flute over the piano, or the two in turns. */
export const TAKES = ['piano', 'flute', 'both', 'turns'] as const;
export type Take = (typeof TAKES)[number];
/** The take the game plays. The owner's pick goes here. */
export const CHOSEN_TAKE: Take = 'both';

export function daytime(hour: number): Daytime {
  return hour >= 5 && hour < 11 ? 'morning' : hour >= 11 && hour < 17 ? 'afternoon' : hour >= 17 && hour < 21 ? 'evening' : 'night';
}

/** A bar of four beats: the chord (its lowest key first), and the melody as [beat, key, beats]. 60 is the C in the middle. */
type Bar = { chord: readonly number[]; tune: readonly (readonly [number, number, number])[] };
type Tune = { beat: number; bars: readonly Bar[] };

export const TUNES: Record<Daytime, Tune> = {
  // C major, a little lighter, climbing.
  morning: {
    beat: 0.88,
    bars: [
      { chord: [48, 55, 64], tune: [[0, 67, 1], [1, 72, 1], [2, 76, 2]] },
      { chord: [53, 60, 64], tune: [[0.5, 74, 1], [2, 72, 2]] },
      { chord: [48, 55, 64], tune: [[0, 76, 1.5], [1.5, 79, 2]] },
      { chord: [55, 59, 62], tune: [[0, 74, 3]] },
      { chord: [57, 60, 64], tune: [[0, 72, 1], [1, 76, 1], [2, 81, 2]] },
      { chord: [53, 57, 60], tune: [[0, 79, 1.5], [2, 77, 1], [3, 74, 1]] },
      { chord: [55, 60, 62], tune: [[0, 76, 2], [2, 74, 2]] },
      { chord: [48, 55, 64], tune: [[0, 72, 4]] },
    ],
  },
  // F major: an easy sway, mostly the five notes in which nothing sounds wrong.
  afternoon: {
    beat: 0.95,
    bars: [
      { chord: [53, 57, 60], tune: [[0, 72, 1.5], [1.5, 74, 0.5], [2, 69, 2]] },
      { chord: [50, 57, 60], tune: [[1, 67, 1], [2, 69, 2]] },
      { chord: [46, 53, 62], tune: [[0, 74, 1.5], [1.5, 77, 2]] },
      { chord: [48, 55, 60], tune: [[0, 76, 1], [1, 72, 2.5]] },
      { chord: [53, 57, 60], tune: [[0, 72, 1], [1, 77, 1], [2, 81, 2]] },
      { chord: [50, 57, 62], tune: [[0, 79, 1.5], [1.5, 77, 0.5], [2, 74, 2]] },
      { chord: [46, 53, 62], tune: [[0, 72, 1], [1, 74, 1], [2.5, 67, 1.5]] },
      { chord: [53, 57, 60], tune: [[0, 69, 1], [1.5, 65, 3]] },
    ],
  },
  // D major, slower, falling towards rest.
  evening: {
    beat: 1.08,
    bars: [
      { chord: [50, 57, 62], tune: [[0, 78, 2], [2.5, 74, 1.5]] },
      { chord: [47, 54, 62], tune: [[0, 76, 1], [1, 74, 1], [2, 71, 2]] },
      { chord: [55, 59, 62], tune: [[0, 74, 3]] },
      { chord: [57, 61, 64], tune: [[1, 76, 1], [2, 73, 2]] },
      { chord: [50, 57, 62], tune: [[0, 74, 1.5], [2, 78, 2]] },
      { chord: [55, 59, 62], tune: [[0, 79, 1], [1, 78, 1], [2, 74, 2]] },
      { chord: [57, 62, 64], tune: [[0, 73, 2], [2, 69, 2]] },
      { chord: [50, 54, 57], tune: [[0.5, 66, 3.5]] },
    ],
  },
  // A minor, very sparse: whole bars in which only the chord breathes.
  night: {
    beat: 1.25,
    bars: [
      { chord: [57, 60, 64], tune: [[1, 76, 3]] },
      { chord: [53, 57, 64], tune: [] },
      { chord: [48, 55, 64], tune: [[0, 74, 1], [1, 72, 3]] },
      { chord: [55, 59, 62], tune: [] },
      { chord: [57, 60, 64], tune: [[0, 69, 2], [2, 72, 2]] },
      { chord: [50, 57, 65], tune: [[1, 74, 2.5]] },
      { chord: [52, 55, 59], tune: [[0, 71, 3]] },
      { chord: [57, 60, 64], tune: [[0.5, 69, 3.5]] },
    ],
  },
};

export type Note = { at: number; key: number; long: number; loud: number; by: 'piano' | 'flute' };

/** How long one playing of the tune lasts, in seconds. */
export const roundSeconds = (time: Daytime): number => TUNES[time].bars.length * 4 * TUNES[time].beat;
/** The notes of one playing. `round` 0 is the tune as written; odd ones are a little changed. */
export function tuneNotes(time: Daytime, take: Take, round = 0): Note[] {
  const { beat, bars } = TUNES[time], out: Note[] = [];
  const add = (at: number, key: number, long: number, loud: number, by: Note['by']) => out.push({ at, key, long, loud, by });
  bars.forEach(({ chord, tune }, bar) => {
    const start = bar * 4 * beat;
    // In turns, the piano says the first half and the flute answers with the second.
    const lead: Note['by'] = take === 'piano' || (take === 'turns' && bar < bars.length / 2) ? 'piano' : 'flute';
    // Underneath: the piano spreads the chord, the flute alone holds one low note for two bars.
    if (take === 'flute') {
      if (bar % 2 === 0) add(start, chord[1], 7.2 * beat, 0.3, 'flute');
    } else chord.forEach((key, i) => add(start + i * beat * (round % 2 ? 1 : 0.6), key, 3.8 * beat, i ? 0.3 : 0.42, 'piano'));
    tune.forEach(([when, key, long], i) => {
      // The second time round: a note is left out here and there, and another is reached from below.
      if (round % 2 && i === 1 && bar % 3 === 1) return;
      const at = start + when * beat, loud = 0.62 - 0.08 * (when % 2 ? 1 : 0);
      if (round % 2 && i === 0 && bar % 4 === 2) {
        add(at, key - 2, 0.3 * beat, loud * 0.6, lead);
        add(at + 0.3 * beat, key, (long - 0.3) * beat, loud, lead);
      } else add(at, key, long * beat * (lead === 'flute' ? 0.95 : 1.4), loud, lead);
    });
  });
  return out.sort((a, b) => a.at - b.at);
}

// ---- played -------------------------------------------------------------------------------------------------------------

const hz = (key: number) => 440 * 2 ** ((key - 69) / 12);

/** One note on the soft piano: a felt hammer, so no click; the upper tones die first. */
function piano(audio: BaseAudioContext, out: AudioNode, start: number, n: Note): void {
  const f = hz(n.key), ring = n.long + 0.9, soft = audio.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = Math.min(3200, f * 5);
  soft.connect(out);
  for (const [times, much, share] of [[1, 1, 1], [2.002, 0.36, 0.6], [3.006, 0.13, 0.4], [4.012, 0.06, 0.25]]) {
    const o = audio.createOscillator(), shape = audio.createGain();
    o.frequency.value = f * times;
    shape.gain.setValueAtTime(0, start);
    shape.gain.linearRampToValueAtTime(n.loud * much * 0.5, start + 0.018);
    shape.gain.setTargetAtTime(0, start + 0.02, (ring * share) / 3.6);
    o.connect(shape).connect(soft);
    o.start(start);
    o.stop(start + ring + 0.2);
  }
}

const breaths = new WeakMap<BaseAudioContext, AudioBuffer>();
function breathOf(audio: BaseAudioContext): AudioBuffer {
  let buffer = breaths.get(audio);
  if (!buffer) {
    buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    breaths.set(audio, buffer);
  }
  return buffer;
}
/** One note on the pan flute: it comes on a breath, wavers a little once it is there, and lets go slowly. */
function flute(audio: BaseAudioContext, out: AudioNode, start: number, n: Note): void {
  const f = hz(n.key), end = start + Math.max(0.3, n.long), stop = end + 0.6;
  const shape = audio.createGain(), loud = n.loud * 0.34;
  shape.gain.setValueAtTime(0, start);
  shape.gain.linearRampToValueAtTime(loud, start + 0.14);
  shape.gain.linearRampToValueAtTime(loud * 0.8, end);
  shape.gain.setTargetAtTime(0, end, 0.12);
  shape.connect(out);
  const waver = audio.createOscillator(), depth = audio.createGain();
  waver.frequency.value = 4.6;
  depth.gain.setValueAtTime(0, start);
  depth.gain.linearRampToValueAtTime(f * 0.006, start + 0.7);
  waver.connect(depth);
  waver.start(start);
  waver.stop(stop);
  // A pipe closed at one end: hardly any even upper tones.
  for (const [times, much] of [[1, 1], [2, 0.04], [3, 0.1]]) {
    const o = audio.createOscillator(), level = audio.createGain();
    o.frequency.setValueAtTime(f * times * 0.985, start); // the pitch settles as the breath arrives
    o.frequency.linearRampToValueAtTime(f * times, start + 0.09);
    level.gain.value = much;
    depth.connect(o.frequency);
    o.connect(level).connect(shape);
    o.start(start);
    o.stop(stop);
  }
  // The breeze: air round the note, more at the start.
  const air = audio.createBufferSource(), band = audio.createBiquadFilter(), much = audio.createGain();
  air.buffer = breathOf(audio);
  air.loop = true;
  band.type = 'bandpass';
  band.frequency.value = f * 2;
  band.Q.value = 6;
  much.gain.setValueAtTime(0, start);
  much.gain.linearRampToValueAtTime(loud * 0.5, start + 0.05);
  much.gain.setTargetAtTime(loud * 0.14, start + 0.06, 0.1);
  much.gain.setTargetAtTime(0, end, 0.1);
  air.connect(band).connect(much).connect(out);
  air.start(start, Math.random());
  air.stop(stop);
}

/** A soft room round the instruments, made of noise that dies away. */
function room(audio: BaseAudioContext): ConvolverNode {
  const node = audio.createConvolver(), size = Math.round(audio.sampleRate * 1.8), buffer = audio.createBuffer(2, size, audio.sampleRate);
  for (const c of [0, 1]) {
    const data = buffer.getChannelData(c);
    for (let i = 0, low = 0; i < size; i++) {
      low += (Math.random() * 2 - 1 - low) * 0.35;
      data[i] = low * (1 - i / size) ** 3;
    }
  }
  node.buffer = buffer;
  return node;
}

/** Into `out`, dry and with its room. */
export function instruments(audio: BaseAudioContext, out: AudioNode): AudioNode {
  const into = audio.createGain(), wet = audio.createGain();
  wet.gain.value = 0.22;
  into.connect(out);
  into.connect(room(audio)).connect(wet).connect(out);
  return into;
}
export function playNote(audio: BaseAudioContext, into: AudioNode, when: number, note: Note): void {
  (note.by === 'piano' ? piano : flute)(audio, into, when + note.at, note);
}

const AHEAD = 1.5; // seconds: only so far are notes handed to the sound, so that it can fall silent quickly
const FIRST = 4; // after the first touch
const REST = [100, 160]; // between two times of playing
const AFTER_CEREMONY = 25;

/** Plays for as long as the page is open: a tune twice, a long rest, and again. */
export class Music {
  readonly #audio: AudioContext;
  readonly #volume: GainNode;
  #take: Take = CHOSEN_TAKE;
  #hour = 12;
  #due: { note: Note; when: number }[] = [];
  #now: GainNode | null = null; // the playing that sounds, so that it can be faded as one
  #into: AudioNode | null = null;
  #next: number;

  constructor(audio: AudioContext, out: AudioNode) {
    this.#audio = audio;
    this.#volume = audio.createGain();
    this.#volume.connect(out);
    this.#next = audio.currentTime + FIRST;
    setInterval(() => this.#step(), 400);
  }
  /** 0 to 1, as the setting. Squared, so that the slider feels even. */
  volume(volume: number): void {
    this.#volume.gain.setTargetAtTime(volume ** 2 * 1.6, this.#audio.currentTime, 0.1);
  }
  hour(hour: number): void {
    this.#hour = hour;
  }
  /** A ceremony has its own music: this one fades and comes back a while after. */
  silence(seconds: number): void {
    this.#stop();
    this.#next = this.#audio.currentTime + seconds + AFTER_CEREMONY;
  }
  /** The ceremony's music was ended early. */
  soon(): void {
    if (!this.#now) this.#next = Math.min(this.#next, this.#audio.currentTime + AFTER_CEREMONY);
  }
  #stop(): void {
    const fading = this.#now;
    fading?.gain.setTargetAtTime(0, this.#audio.currentTime, 0.4);
    if (fading) setTimeout(() => fading.disconnect(), 3000);
    this.#now = this.#into = null;
    this.#due = [];
  }
  #step(): void {
    const audio = this.#audio, now = audio.currentTime;
    if (audio.state !== 'running') return;
    if (!this.#due.length && now >= this.#next) {
      const time = daytime(this.#hour), long = roundSeconds(time);
      this.#now?.disconnect();
      this.#now = audio.createGain();
      this.#now.connect(this.#volume);
      this.#into = instruments(audio, this.#now);
      for (const round of [0, 1]) for (const note of tuneNotes(time, this.#take, round)) this.#due.push({ note, when: now + 0.2 + round * long });
      this.#next = now + 2 * long + REST[0] + Math.random() * (REST[1] - REST[0]);
    }
    while (this.#due.length && this.#due[0].when + this.#due[0].note.at < now + AHEAD) {
      const { note, when } = this.#due.shift()!;
      if (when + note.at >= now) playNote(audio, this.#into!, when, note);
    }
  }
}
