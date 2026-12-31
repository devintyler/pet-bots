// How the interface sounds: soft notes of a five-tone scale with a room around them, leaves in the glade and water in the cave.
// It goes through the game's own sound (sounds.ts), so the mixer and "Mute all" hold for it too.
//
// Two groups. What one does (pressing, opening) sounds about equally loud: TRIM was measured by ear-weighted loudness, the loudest
// fifth of a second of each. What only passes by (a hand over a button, leaves that are brushed) is SECONDARY: softer, all of it by one number.
import type { LookName } from './themes.ts';
import { versions } from '../vary.ts';

export type Outlet = { audio: AudioContext; out: AudioNode };
/** The one level for all secondary sounds together, in decibels. */
export const SECONDARY = -4;

const SCALE = [0, 2, 4, 7, 9]; // halftones
/** Step `i` of the scale, also below 0. */
export const pitch = (base: number, i: number): number => base * 2 ** ((SCALE[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12);
const between = (a: number, b: number) => a + Math.random() * (b - a);

type What = 'open' | 'press' | 'on' | 'off' | 'heart' | 'ask' | 'yes' | 'no' | 'close' | 'fold' | 'face' | 'hover' | 'leaves' | 'grow' | 'sure' | 'gone';
const SOFT: readonly What[] = ['face', 'hover', 'leaves'];
/** In decibels: evens them out. */
const TRIM: Record<LookName, Partial<Record<What, number>>> = {
  night: { open: -0.9, press: 0.9, on: -4.8, off: -4.6, heart: -0.8, ask: 0.4, yes: -2.1, no: -2.9, close: -0.9, fold: -0.7, face: 4.4, hover: 15.8, leaves: 12.8, grow: 2, gone: -1.7 },
  day: { open: -0.2, press: 3.6, on: -3.2, off: -3.7, heart: -0.1, ask: 1.5, yes: 0.7, no: 0, close: 0, fold: 0.8, face: 2.7, hover: 15, leaves: 12.8, grow: 4, sure: 2.4, gone: 0.6 },
  cave: { open: -1.4, press: 3, on: -1.1, off: -1.3, heart: -0.6, ask: 0.2, yes: -1.5, no: 0.3, close: 1.3, fold: 1.5, face: 3.2, hover: 15.7, leaves: 18.6, grow: 3, sure: 4, gone: 1.2 },
};
export const trimOf = (look: LookName, what: What): number => (TRIM[look][what] ?? 0) + (SOFT.includes(what) ? SECONDARY : 0);

/** A note as it is written here: when, how high, how long, how loud; `to` and `within`: it slides there; `rise`: how slowly it comes. */
type Tone = { type?: OscillatorType; to?: number; within?: number; rise?: number; room?: number };

export class UiSounds {
  #outlet: () => Outlet | null;
  #room: { for: AudioContext; dry: GainNode; wet: GainNode } | null = null;
  #much = 1;
  #way = versions(); // of the leaves, never the same one twice running
  #lastRustle = 3300;
  #quietTill = 0;

  /** `outlet` gives nothing while the sound is off, or before the first touch. */
  constructor(outlet: () => Outlet | null) {
    this.#outlet = outlet;
  }

  // ---- what happens ----
  open(look: LookName): void {
    this.#as(look, 'open', () => {
      if (look === 'cave') {
        this.#tone(0.1, 520, 0.3, 0.18, { to: 1250, within: 0.06, room: 1.2 });
        this.#pad(0.3, [0, 2, 4, 5], 196, 0.022);
      } else {
        this.#hush(0, 2, 0.045, 500, 2400, 0.7, 0.8);
        this.#pad(0.1, [0, 2, 4], look === 'day' ? 196 : 165, 0.028);
        for (const i of [0, 1, 2]) this.#rustle(0.3 + i * 0.42, 0.04);
        if (look === 'day') for (const [wait, hz] of [[0, 2300], [0.14, 2750], [0.29, 2500]]) this.#tone(1.3 + wait, hz, 0.13, 0.016, { to: hz * 1.18, within: 0.06, rise: 0.02, room: 1.4 }); // a bird
      }
      [0, 2, 3, 5, 7, 9].forEach((step, i) => this.#note(look, 0.5 + i * 0.19, step, 0.065));
    });
  }
  /** A button; every one has its own step of the scale. */
  press(look: LookName, step: number): void {
    this.#as(look, 'press', () => {
      if (look === 'cave') this.#tone(0, pitch(300, step), 0.2, 0.12, { to: pitch(300, step) * 2.3, within: 0.055, room: 1 }); // a drop
      else this.#rustle(0, 0.05);
      this.#note(look, 0.02, step, 0.09);
    });
  }
  follow(look: LookName, on: boolean): void {
    this.#as(look, on ? 'on' : 'off', () => {
      (on ? [-5, -3, -1, 0, 2] : [0, -3, -5]).forEach((step, i) => this.#note(look, i * 0.075, step, 0.1));
      if (look !== 'cave') this.#rustle(0.05, 0.06);
    });
  }
  /** The i-th of its ten hearts: each its own two notes. */
  heart(look: LookName, i: number): void {
    const step = [-4, -1, 1, 0, 3, 2, 6, 4, 8, 10][i] ?? 0, more = [3, 2, -2, 4, 2, 5, -1, 3, -3, 2][i] ?? 2;
    this.#as(look, 'heart', () => (this.#note(look, 0, step, 0.12), this.#note(look, 0.1, step + more, 0.055)));
  }
  /** The bud opens. */
  ask(look: LookName): void {
    this.#as(look, 'ask', () => {
      [2, 4, 7].forEach((step, i) => this.#note(look, i * 0.16, step, 0.075));
      if (look !== 'cave') this.#rustle(0.05, 0.04);
    });
  }
  answer(look: LookName, yes: boolean): void {
    this.#as(look, yes ? 'yes' : 'no', () => (yes ? [1, 3, 5, 8] : [1, -1]).forEach((step, i) => this.#note(look, i * 0.1, step, 0.09)));
  }
  /** A small vine grows out of a thing: a soft breath, three or four notes that climb, leaves. `far`: it has some way to go. */
  grow(look: LookName, far: boolean): void {
    const more = far ? 0.25 : 0, tune = [[0, 2, 4, 7], [1, 3, 5, 8], [0, 3, 4, 7], [2, 4, 5, 9]][this.#way('tune', 4)];
    this.#as(look, 'grow', () => {
      if (look === 'cave') {
        this.#tone(0.03, 480, 0.26, 0.13, { to: 1050, within: 0.07, room: 1.2 });
        this.#pad(0.15, [0, 2, 4], 196, 0.013);
      } else {
        this.#hush(0, 0.9 + more, 0.04, 600, 2200, 0.7, 0.7);
        for (const wait of [0.12, ...(far ? [0.3] : []), 0.5 + more]) this.#rustle(wait, 0.045);
      }
      tune.forEach((step, i) => this.#note(look, 0.16 + more * 0.6 + i * 0.15, step, i === 3 ? 0.075 : 0.06));
    });
  }
  /** "Throw it away?": two low notes. */
  sure(look: LookName): void {
    this.#as(look, 'sure', () => {
      [-1, -4].forEach((step, i) => this.#note(look, i * 0.15, step, 0.07));
      if (look !== 'cave') this.#rustle(0.02, 0.05);
    });
  }
  /** And gone: four notes down, and a long breath that carries it off. */
  gone(look: LookName): void {
    this.#as(look, 'gone', () => {
      [4, 1, -1, -4].forEach((step, i) => this.#note(look, i * 0.09, step, 0.07));
      this.#hush(0.08, 0.6, 0.08, 2600, 300, 0.7, 0.7);
    });
  }
  /** Two quick notes down, and the leaves (or the water) falling shut. `small`: only a part of it closes. */
  close(look: LookName, small = false): void {
    this.#as(look, small ? 'fold' : 'close', () => {
      this.#note(look, 0, small ? 2 : 4, small ? 0.05 : 0.075);
      this.#note(look, 0.085, small ? 0 : -1, small ? 0.055 : 0.085);
      if (look === 'cave') return this.#tone(0, 900, 0.2, small ? 0.05 : 0.09, { to: 330, within: 0.13, room: 1.1 });
      this.#hush(0, small ? 0.16 : 0.3, small ? 0.05 : 0.1, 2600, 600, 0.8, 0.35);
      if (!small) this.#rustle(0.07, 0.05);
    });
  }
  // ---- what passes by: never more than one in a short while ----
  /** A hand comes over a button. `face`: over one of the little faces, which sing a little longer. */
  hover(look: LookName, step: number, face = false): void {
    if (!this.#now(140)) return;
    const loud = face ? 0.075 : 0.013;
    this.#as(look, face ? 'face' : 'hover', () => this.#tone(0, pitch({ cave: 660, day: 587, night: 494 }[look], step), 0.22 + loud * 3, loud, { rise: 0.02, room: 1.3 }));
  }
  /** A hand brushes through the leaves, or the crystals. */
  leaves(look: LookName): void {
    if (!this.#now(420)) return;
    this.#as(look, 'leaves', () => (look === 'cave' ? this.#tone(0, between(900, 1300), 0.1, 0.018, { to: 1600, within: 0.05, room: 1 }) : this.#rustle(0, 0.045)));
  }
  #now(ms: number): boolean {
    const now = performance.now();
    if (now < this.#quietTill) return false;
    this.#quietTill = now + ms;
    return true;
  }

  // ---- how it is made ----
  #as(look: LookName, what: What, play: () => void): void {
    if (!this.#outlet()) return;
    this.#much = 10 ** (trimOf(look, what) / 20);
    play();
  }
  /** A harp in the glade, with a small bell above it by day; in the cave glass. */
  #note(look: LookName, wait: number, step: number, loud: number): void {
    if (look === 'cave') {
      const hz = pitch(784, step);
      this.#tone(wait, hz, 2.4, loud * 0.75, { rise: 0.02, room: 1.2 });
      return this.#tone(wait, hz * 2.76, 1.1, loud * 0.165, { room: 1.2 });
    }
    const hz = pitch(look === 'day' ? 392 : 330, step), v = look === 'day' ? loud * 0.8 : loud;
    this.#tone(wait, hz, 1.5, v, { type: 'triangle', room: 1 });
    this.#tone(wait, hz * 2, 0.7, v * 0.3);
    this.#tone(wait, hz * 1.003, 1.9, v * 0.5, { room: 1 });
    if (look === 'day') this.#tone(wait, pitch(1568, step), 0.35, loud * 0.22, { room: 1 });
  }
  /** Long soft tones under everything while it opens. */
  #pad(wait: number, steps: readonly number[], base: number, loud: number): void {
    for (const i of steps) {
      this.#tone(wait, pitch(base, i), 3.6, loud, { rise: 1.1, room: 1.2 });
      this.#tone(wait, pitch(base, i) * 1.004, 3.6, loud * 0.8, { rise: 1.3, room: 1.2 });
    }
  }
  /** Leaves: five ways in which they move, new every time in pitch, grain and length. */
  #rustle(wait: number, loud: number): void {
    let p: number;
    do p = between(1900, 5000);
    while (Math.abs(p / this.#lastRustle - 1) < 0.16);
    this.#lastRustle = p;
    const v = loud * 1.05, R = between;
    let at = wait;
    switch (this.#way('leaves', 5)) {
      case 0: // a few dry crumbs
        for (let i = 0, n = 3 + Math.floor(Math.random() * 4); i < n; i++, at += R(0.022, 0.06)) this.#hush(at, R(0.025, 0.06), v * R(0.5, 1.1), p * R(1.1, 1.9), p * R(0.8, 1.5), R(1.8, 3.6), 0.2);
        return;
      case 1: // one long brush
        return this.#hush(at, R(0.22, 0.38), v * R(0.75, 1), p * R(0.55, 0.8), p * R(1.1, 1.5), R(0.6, 1), 0.35);
      case 2: // there and back
        this.#hush(at, R(0.06, 0.11), v, p * R(1, 1.3), p * R(1.3, 1.8), R(1, 1.8), 0.3);
        return this.#hush(at + R(0.08, 0.16), R(0.09, 0.18), v * R(0.5, 0.85), p * R(1.1, 1.6), p * R(0.6, 0.9), R(0.9, 1.6), 0.3);
      case 3: // a flutter that slows down
        for (let i = 0; i < 6; i++, at += 0.03 + i * R(0.004, 0.012)) this.#hush(at, R(0.03, 0.05), v * (1 - i * 0.13) * R(0.6, 0.95), p * (1.5 - i * 0.1) * R(0.9, 1.1), p * R(0.8, 1.1), R(1.4, 2.4), 0.25);
        return;
      default: // it falls, with a small crack in it
        this.#hush(at, R(0.14, 0.24), v * 0.8, p * R(1.2, 1.6), p * R(0.5, 0.7), R(0.8, 1.3), 0.35);
        this.#hush(at + R(0.04, 0.09), R(0.04, 0.08), v * R(0.5, 0.8), p * R(1.6, 2.1), p * R(1.3, 1.7), R(2, 3.4), 0.2);
    }
  }
  #tone(wait: number, hz: number, long: number, loud: number, { type = 'sine', to, within = 0.1, rise = 0.008, room = 0.8 }: Tone = {}): void {
    const o = this.#outlet();
    if (!o) return;
    const { audio } = o, start = audio.currentTime + 0.02 + wait, osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, start);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, start + within);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(loud * this.#much, start + rise);
    gain.gain.exponentialRampToValueAtTime(0.0003, start + Math.max(long, rise + 0.05));
    osc.connect(gain);
    this.#send(o, gain, room);
    osc.start(start);
    osc.stop(start + Math.max(long, rise + 0.05) + 0.1);
  }
  /** A breath of noise from one pitch to another. */
  #hush(wait: number, long: number, loud: number, from: number, to: number, sharp: number, room: number): void {
    const o = this.#outlet();
    if (!o) return;
    const { audio } = o, start = audio.currentTime + 0.02 + wait, noise = audio.createBufferSource(), band = audio.createBiquadFilter(), gain = audio.createGain();
    noise.buffer = audio.createBuffer(1, Math.max(1, Math.floor(audio.sampleRate * long)), audio.sampleRate);
    const samples = noise.buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    band.type = 'bandpass';
    band.Q.value = sharp;
    band.frequency.setValueAtTime(from, start);
    band.frequency.exponentialRampToValueAtTime(to, start + long);
    gain.gain.setValueAtTime(0.0003, start);
    gain.gain.linearRampToValueAtTime(loud * this.#much, start + long * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0003, start + long);
    noise.connect(band).connect(gain);
    this.#send(o, gain, room);
    noise.start(start);
  }
  /** Straight out, and so much of it into the room. */
  #send(o: Outlet, from: AudioNode, much: number): void {
    const { dry, wet } = this.#roomIn(o), part = o.audio.createGain();
    part.gain.value = much;
    from.connect(dry);
    from.connect(part).connect(wet);
  }
  #roomIn({ audio, out }: Outlet): { dry: GainNode; wet: GainNode } {
    if (this.#room?.for === audio) return this.#room;
    const dry = audio.createGain(), wet = audio.createGain(), echo = audio.createConvolver(), n = Math.floor(audio.sampleRate * 2.6);
    echo.buffer = audio.createBuffer(2, n, audio.sampleRate);
    for (const side of [0, 1]) {
      const samples = echo.buffer.getChannelData(side);
      let last = 0;
      for (let i = 0; i < n; i++) samples[i] = (last += (Math.random() * 2 - 1 - last) * 0.32) * (1 - i / n) ** 3.2;
    }
    wet.gain.value = 0.5;
    dry.connect(out);
    wet.connect(echo).connect(out);
    this.#room = { for: audio, dry, wet };
    return this.#room;
  }
}
