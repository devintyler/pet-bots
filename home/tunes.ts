// The music of the home: three quiet tunes for each part of the day, and the two instruments that play them: a soft piano
// and a breathy pan flute. Nothing is recorded; the tunes are written here as notes.
//
// As in music.ts the sums come first (`tuneNotes`), so that they can be tested without sound. `Music` plays them: a tune
// twice, with small changes, a short pause, and then the next one, with the flute over the piano and the flute answering
// the piano in turns. All in a middle register (C3 to A5). For a big event it fades out, and comes back.

export const DAYTIMES = ['morning', 'afternoon', 'evening', 'night'] as const;
export type Daytime = (typeof DAYTIMES)[number];
/** Who plays: the piano, the flute, the flute over the piano, or the two in turns. */
export const TAKES = ['piano', 'flute', 'both', 'turns'] as const;
export type Take = (typeof TAKES)[number];

export function daytime(hour: number): Daytime {
  return hour >= 5 && hour < 11 ? 'morning' : hour >= 11 && hour < 17 ? 'afternoon' : hour >= 17 && hour < 21 ? 'evening' : 'night';
}

/** A bar of four beats: the chord (its lowest key first), and the melody as [beat, key, beats]. 60 is the C in the middle. */
type Bar = { chord: readonly number[]; tune: readonly (readonly [number, number, number])[] };
type Tune = { beat: number; bars: readonly Bar[] };

export const TUNES: Record<Daytime, readonly [Tune, Tune, Tune]> = {
  morning: [
    // C major, a little lighter, climbing.
    {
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
    // G major, skipping a little.
    {
      beat: 0.82,
      bars: [
        { chord: [55, 59, 62], tune: [[0, 74, 1], [1, 79, 1], [2.5, 78, 1.5]] },
        { chord: [48, 55, 64], tune: [[0, 76, 2], [2, 72, 2]] },
        { chord: [55, 59, 62], tune: [[0.5, 71, 1], [1.5, 74, 2.5]] },
        { chord: [50, 57, 62], tune: [[0, 69, 3]] },
        { chord: [52, 55, 59], tune: [[0, 67, 1], [1, 71, 1], [2, 76, 2]] },
        { chord: [48, 55, 64], tune: [[0, 79, 1], [1.5, 76, 1], [3, 74, 1]] },
        { chord: [50, 57, 62], tune: [[0, 78, 2], [2, 69, 2]] },
        { chord: [55, 59, 62], tune: [[0, 67, 4]] },
      ],
    },
    // F major, long notes that open slowly.
    {
      beat: 0.95,
      bars: [
        { chord: [53, 57, 60], tune: [[1, 69, 1], [2, 72, 2]] },
        { chord: [55, 58, 62], tune: [[0, 70, 1.5], [1.5, 74, 2.5]] },
        { chord: [53, 57, 60], tune: [[0, 81, 3]] },
        { chord: [48, 55, 60], tune: [[0, 79, 1], [1, 76, 3]] },
        { chord: [46, 53, 62], tune: [[0, 77, 2], [2, 74, 2]] },
        { chord: [53, 57, 60], tune: [[0, 72, 1], [1, 69, 1], [2, 65, 2]] },
        { chord: [48, 55, 60], tune: [[0.5, 67, 1.5], [2, 72, 2]] },
        { chord: [53, 57, 60], tune: [[0, 65, 4]] },
      ],
    },
  ],
  afternoon: [
    // F major: an easy sway, mostly the five notes in which nothing sounds wrong.
    {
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
    // G major, ambling.
    {
      beat: 0.92,
      bars: [
        { chord: [55, 59, 62], tune: [[0, 71, 1.5], [1.5, 69, 0.5], [2, 67, 2]] },
        { chord: [52, 55, 59], tune: [[0, 76, 1], [1, 79, 3]] },
        { chord: [48, 55, 64], tune: [[0.5, 76, 1], [2, 72, 2]] },
        { chord: [50, 57, 62], tune: [[0, 74, 2], [2, 78, 2]] },
        { chord: [55, 59, 62], tune: [[0, 79, 3]] },
        { chord: [48, 55, 64], tune: [[0, 76, 1], [1, 74, 1], [2, 72, 2]] },
        { chord: [50, 57, 62], tune: [[0, 69, 1], [1.5, 66, 2]] },
        { chord: [55, 59, 62], tune: [[0, 67, 4]] },
      ],
    },
    // D minor turning to F: a shade passing over.
    {
      beat: 1.0,
      bars: [
        { chord: [50, 57, 65], tune: [[0, 69, 2], [2, 74, 2]] },
        { chord: [46, 53, 62], tune: [[0, 77, 1.5], [1.5, 74, 2.5]] },
        { chord: [53, 57, 60], tune: [[1, 72, 1], [2, 69, 2]] },
        { chord: [48, 55, 60], tune: [[0, 67, 3]] },
        { chord: [50, 57, 65], tune: [[0, 74, 1], [1, 77, 1], [2, 81, 2]] },
        { chord: [55, 58, 62], tune: [[0, 79, 2], [2, 74, 2]] },
        { chord: [48, 55, 60], tune: [[0, 76, 1.5], [2, 72, 2]] },
        { chord: [53, 57, 60], tune: [[0, 69, 1], [1, 65, 3]] },
      ],
    },
  ],
  evening: [
    // D major, slower, falling towards rest.
    {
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
    // G major, like a slow walk home.
    {
      beat: 1.05,
      bars: [
        { chord: [55, 59, 62], tune: [[0, 74, 3]] },
        { chord: [52, 55, 59], tune: [[0, 71, 1], [1, 76, 3]] },
        { chord: [48, 55, 64], tune: [[0, 79, 1.5], [2, 76, 2]] },
        { chord: [50, 57, 62], tune: [[0, 74, 2], [2, 69, 2]] },
        { chord: [52, 55, 59], tune: [[1, 71, 1], [2, 74, 2]] },
        { chord: [48, 55, 64], tune: [[0, 72, 2], [2, 67, 2]] },
        { chord: [50, 57, 62], tune: [[0, 66, 1], [1, 69, 3]] },
        { chord: [55, 59, 62], tune: [[0.5, 67, 3.5]] },
      ],
    },
    // B minor, wistful, and into D at the end.
    {
      beat: 1.12,
      bars: [
        { chord: [47, 54, 62], tune: [[0, 78, 2], [2, 74, 2]] },
        { chord: [55, 59, 62], tune: [[1, 71, 3]] },
        { chord: [50, 57, 62], tune: [[0, 69, 1], [1, 74, 1], [2, 78, 2]] },
        { chord: [57, 61, 64], tune: [[0, 76, 4]] },
        { chord: [47, 54, 62], tune: [[0, 74, 1.5], [2, 71, 2]] },
        { chord: [55, 59, 62], tune: [[0, 79, 2], [2, 74, 2]] },
        { chord: [57, 61, 64], tune: [[0, 73, 1], [1, 76, 3]] },
        { chord: [50, 57, 62], tune: [[0, 74, 4]] },
      ],
    },
  ],
  night: [
    // A minor, very sparse: whole bars in which only the chord breathes.
    {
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
    // F major, a lullaby with room in it.
    {
      beat: 1.25,
      bars: [
        { chord: [53, 57, 60], tune: [[0, 69, 2], [2, 72, 2]] },
        { chord: [50, 57, 65], tune: [] },
        { chord: [46, 53, 62], tune: [[1, 74, 3]] },
        { chord: [48, 55, 60], tune: [[0, 72, 3]] },
        { chord: [53, 57, 60], tune: [] },
        { chord: [55, 58, 62], tune: [[0, 70, 1], [1, 74, 3]] },
        { chord: [48, 55, 60], tune: [[1, 67, 3]] },
        { chord: [53, 57, 60], tune: [[0.5, 65, 3.5]] },
      ],
    },
    // E minor, single notes like stars.
    {
      beat: 1.32,
      bars: [
        { chord: [52, 55, 59], tune: [[2, 71, 2]] },
        { chord: [48, 55, 64], tune: [[0, 76, 3]] },
        { chord: [57, 60, 64], tune: [] },
        { chord: [52, 55, 59], tune: [[1, 79, 3]] },
        { chord: [48, 55, 64], tune: [[0, 76, 1], [1, 72, 3]] },
        { chord: [57, 60, 64], tune: [] },
        { chord: [47, 54, 62], tune: [[0, 74, 2], [2, 71, 2]] },
        { chord: [52, 55, 59], tune: [[0, 71, 4]] },
      ],
    },
  ],
};

export type Note = { at: number; key: number; long: number; loud: number; by: 'piano' | 'flute' };

/** How long one playing of a tune lasts, in seconds. */
export const roundSeconds = (time: Daytime, melody = 0): number => TUNES[time][melody].bars.length * 4 * TUNES[time][melody].beat;
/** The `n`th time of playing: which of the three tunes, and who plays it. All six ways come round before one comes again. */
export const programme = (n: number): { melody: 0 | 1 | 2; take: Take } => ({ melody: (n % 3) as 0 | 1 | 2, take: n % 2 ? 'turns' : 'both' });
/** A number from 0 to 1 that is always the same for the same three. */
const dice = (a: number, b: number, c: number): number => {
  const x = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return x - Math.floor(x);
};

/** The notes of one playing. `round` 0 is the tune as written; every other one is changed a little, each in its own way. */
export function tuneNotes(time: Daytime, take: Take, round = 0, melody = 0): Note[] {
  const { beat, bars } = TUNES[time][melody], out: Note[] = [];
  const add = (at: number, key: number, long: number, loud: number, by: Note['by']) => out.push({ at, key, long, loud, by });
  bars.forEach(({ chord, tune }, bar) => {
    const start = bar * 4 * beat;
    // In turns, the piano says the first half and the flute answers with the second.
    const lead: Note['by'] = take === 'piano' || (take === 'turns' && bar < bars.length / 2) ? 'piano' : 'flute';
    // Underneath: the piano spreads the chord, sometimes faster, sometimes slower; the flute alone holds a low note.
    const spread = round ? 0.5 + 0.6 * dice(round, bar, 0) : 0.6;
    if (take === 'flute') {
      if (bar % 2 === 0) add(start, chord[1], 7.2 * beat, 0.3, 'flute');
    } else chord.forEach((key, i) => add(start + i * beat * spread, key, 3.8 * beat, i ? 0.3 : 0.42, 'piano'));
    tune.forEach(([when, key, long], i) => {
      // After the first time: now and then a note is left out, reached from below, or said a little late.
      const change = round ? dice(round, bar, i + 1) : 1, at = start + when * beat, loud = 0.62 - 0.08 * (when % 2 ? 1 : 0);
      const length = long * beat * (lead === 'flute' ? 0.95 : 1.4);
      if (change < 0.1 && i > 0 && bar < bars.length - 1) return;
      if (change >= 0.1 && change < 0.2 && long >= 1) {
        add(at, key - 2, 0.3 * beat, loud * 0.6, lead);
        add(at + 0.3 * beat, key, (long - 0.3) * beat, loud, lead);
      } else add(change >= 0.2 && change < 0.3 && when < 3.5 ? at + 0.25 * beat : at, key, length, loud, lead);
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

/** An undercurrent: beneath the voices and the sounds of the place. */
export const MUSIC_LEVEL = 0.075;
const AHEAD = 1.5; // seconds: only so far are notes handed to the sound, so that it can fall silent quickly
const FIRST = 1; // after the sound begins: soon, for a home that stays silent seems broken (B34)
const PAUSE = [15, 30]; // between two tunes

/** What the page knows of things that should not have music under them. Times in milliseconds of the server's clock. */
export type Happening = { now: number; watching: boolean; called: boolean; openedAt: number | null; ceremony: { begins: number; until: number } | null; goodbye: boolean };
/** A hatching, a transformation, a goodbye, or a kept moment that is being watched. */
export function bigEvent({ now, watching, called, openedAt, ceremony, goodbye }: Happening): boolean {
  return watching || goodbye || called || (openedAt !== null && now - openedAt < 25_000) || (!!ceremony && now >= ceremony.begins - 3000 && now < ceremony.until);
}

/** Plays for as long as the page is open: a tune twice, a short pause, and the next. */
export class Music {
  readonly #audio: AudioContext;
  readonly #out: GainNode;
  /** In front of it: down for a big event. The tune goes on underneath, and is there again when it comes up. */
  readonly #fade: GainNode;
  #hour = 12;
  #due: { note: Note; when: number }[] = [];
  #now: GainNode | null = null; // the playing that sounds
  #into: AudioNode | null = null;
  #next: number;
  /** It begins with another tune every time the page is opened. */
  #played = Math.floor(Math.random() * 6);
  #held = false;
  #quietUntil = 0;
  #down = false;

  constructor(audio: AudioContext, out: AudioNode) {
    this.#audio = audio;
    this.#out = audio.createGain();
    this.#out.gain.value = MUSIC_LEVEL;
    this.#fade = audio.createGain();
    this.#out.connect(this.#fade).connect(out);
    this.#next = audio.currentTime + FIRST;
    setInterval(() => this.#step(), 400);
  }
  hour(hour: number): void {
    this.#hour = hour;
  }
  /** Something big is going on, or is over. */
  hold(held: boolean): void {
    this.#held = held;
    this.#duck();
  }
  /** A ceremony has its own music, for so long: this one is down meanwhile. 0: that music was ended. */
  quiet(seconds: number): void {
    this.#quietUntil = seconds && this.#audio.currentTime + seconds;
    this.#duck();
  }
  #duck(): void {
    const down = this.#held || this.#audio.currentTime < this.#quietUntil;
    if (down === this.#down) return;
    this.#down = down;
    this.#fade.gain.setTargetAtTime(down ? 0 : 1, this.#audio.currentTime, down ? 0.6 : 1.5);
  }
  #step(): void {
    const audio = this.#audio, now = audio.currentTime;
    if (audio.state !== 'running') return;
    this.#duck();
    if (!this.#due.length && now >= this.#next) {
      if (this.#down) return; // a new tune waits
      const time = daytime(this.#hour), n = this.#played++, { melody, take } = programme(n), long = roundSeconds(time, melody);
      this.#now?.disconnect();
      this.#now = audio.createGain();
      this.#now.connect(this.#out);
      this.#into = instruments(audio, this.#now);
      for (const round of [0, 1]) for (const note of tuneNotes(time, take, 2 * n + round, melody)) this.#due.push({ note, when: now + 0.2 + round * long });
      this.#next = now + 2 * long + PAUSE[0] + Math.random() * (PAUSE[1] - PAUSE[0]);
    }
    while (this.#due.length && this.#due[0].when + this.#due[0].note.at < now + AHEAD) {
      const { note, when } = this.#due.shift()!;
      if (when + note.at >= now) playNote(audio, this.#into!, when, note);
    }
  }
}
