// How the interface sounds: soft notes of a five-tone scale with a room around them, leaves in the glade, water in the cave, and small
// bells and knocks on wood in the Nook.
// It goes through the game's own sound (sounds.ts), so the mixer and "Mute all" hold for it too.
//
// Two groups. What one does (pressing, opening) sounds about equally loud: TRIM was measured by ear-weighted loudness, the loudest
// fifth of a second of each (of the knuckle, the sand and the one leaf the loudest twentieth, for they are over so soon). What only passes by (a hand over a button, leaves that are brushed) is SECONDARY: softer, all of it by one number.
import type { LookName } from './themes.ts';
import { versions } from '../vary.ts';

/** Where it goes, and its two sliders: what one does, and what passes by. */
export type Outlet = { audio: AudioContext; out: AudioNode; main: number; soft: number };
/** The one level for all secondary sounds together, in decibels. */
export const SECONDARY = -4;

const SCALE = [0, 2, 4, 7, 9]; // halftones
/** Step `i` of the scale, also below 0. */
export const pitch = (base: number, i: number): number => base * 2 ** ((SCALE[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12);
const between = (a: number, b: number) => a + Math.random() * (b - a);

type What = 'open' | 'press' | 'on' | 'off' | 'heart' | 'ask' | 'yes' | 'no' | 'close' | 'fold' | 'face' | 'hover' | 'leaves' | 'board' | 'thing' | 'view' | 'drawer' | 'turn' | 'off-turn' | 'unfold' | 'set' | 'tick' | 'good' | 'sorry' | 'sure' | 'hushed' | 'wakes' | 'grow' | 'gone';
const SOFT: readonly What[] = ['face', 'hover', 'leaves', 'tick'];
const NOOK: Partial<Record<What, number>> = { open: 4, press: 7.5, on: 1, off: 1, heart: 4, ask: 4, yes: 1, no: 5, close: 2.8, fold: 3.5, face: 4.4, hover: 9.4, leaves: 9.3, board: 5, thing: 6, view: 4, drawer: 3.4, turn: 3.4, 'off-turn': 5.7, unfold: 7.7, set: 6.6, tick: 12.4, good: -0.9, sorry: 11.8, sure: 5.8, hushed: 7.1, wakes: -3.5 };
const wooden = (look: LookName): boolean => look === 'nook' || look === 'nook-day';
/** In decibels: evens them out. */
const TRIM: Record<LookName, Partial<Record<What, number>>> = {
  night: { open: -0.9, press: 0.9, on: -4.8, off: -4.6, heart: -0.8, ask: 0.4, yes: -2.1, no: -2.9, close: -0.9, fold: -0.7, face: 4.4, hover: 0.5, leaves: 12.8, grow: 2, gone: -1.7 },
  day: { open: -0.2, press: 3.6, on: -3.2, off: -3.7, heart: -0.1, ask: 1.5, yes: 0.7, no: 0, close: 0, fold: 0.8, face: 2.7, hover: 0.5, leaves: 12.8, grow: 4, sure: 2.4, gone: 0.6 },
  nook: NOOK, 'nook-day': NOOK,
  cave: { open: -1.4, press: 3, on: -1.1, off: -1.3, heart: -0.6, ask: 0.2, yes: -1.5, no: 0.3, close: 1.3, fold: 1.5, face: 3.2, hover: 2.4, leaves: 2.4, grow: 3, sure: 4, gone: 1.2 },
};
/** The same for the shop and the basket, which sound of wood, and of a small music box, wherever they are opened. */
type Wood = 'open shop' | 'open basket' | 'shut' | 'pick' | 'bought' | 'refused' | 'stir' | 'over';
const WOOD: Record<Wood, number> = { 'open shop': 5.1, 'open basket': 5.8, shut: 2.8, pick: 6.1, bought: 5.6, refused: 7.5, stir: 7.7, over: 18 };
export const trimOf = (look: LookName, what: What): number => (TRIM[look][what] ?? 0) + (SOFT.includes(what) ? SECONDARY : 0);

/** A note as it is written here: when, how high, how long, how loud; `to` and `within`: it slides there; `rise`: how slowly it comes. */
type Tone = { type?: OscillatorType; to?: number; within?: number; rise?: number; room?: number };

/** The way out of one sound that passes by: `dry` straight, `wet` into the room. Both are shut when the next one begins. */
type Voice = { dry: GainNode; wet: GainNode; at: number; walls?: GainNode };
/** How far ahead a passing sound is set, and how long the one before takes to fall silent under it: too short to hear, too long to click. */
const AHEAD = 0.01, SHUT = 0.004;
/** Many in a row are no louder than one: what the ear still holds of those before is taken off the next. Measured; in seconds. */
const EAR = 0.25;
/** The echo of a small cave: how much later, how much of it, and nothing higher than. */
const CAVE = [[0.075, 0.34, 3600], [0.15, 0.16, 2600]] as const;

export class UiSounds {
  #outlet: () => Outlet | null;
  #room: { for: AudioContext; dry: GainNode; wet: GainNode } | null = null;
  #much = 1;
  #way = versions(); // of the leaves, never the same one twice running
  #lastRustle = 3300;
  #tickFrom = 0;
  #voice: Voice | null = null; // what passes by, while it is being made: all of it goes through this
  #last: Voice | null = null; // the one before, which the next one cuts off

  /** `outlet` gives nothing while the sound is off, or before the first touch. */
  constructor(outlet: () => Outlet | null) {
    this.#outlet = outlet;
  }

  /** Builds its room ahead, once: made at the first button it held up the picture just as something opened (I79). */
  prepare(): void {
    const o = this.#outlet();
    if (o) this.#roomIn(o);
  }

  // ---- what happens ----
  open(look: LookName): void {
    this.#as(look, 'open', () => {
      if (wooden(look)) {
        this.#hush(0, 0.34, 0.1, 260, 150, 4, 0.4);
        for (const [wait, hz, loud] of [[0.05, 120, 0.16], [0.62, 210, 0.06], [0.74, 260, 0.05]] as const) this.#knock(wait, hz, loud);
        return [0, 2, 4, 7, 5].forEach((step, i) => this.#note(look, 0.35 + i * 0.14, step, 0.05));
      }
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
      if (wooden(look)) this.#knock(0, 215 + (step + 7) * 9, 0.12);
      else if (look === 'cave') this.#tone(0, pitch(300, step), 0.2, 0.12, { to: pitch(300, step) * 2.3, within: 0.055, room: 1 }); // a drop
      else this.#rustle(0, 0.05);
      this.#note(look, 0.02, step, 0.09);
    });
  }
  follow(look: LookName, on: boolean): void {
    this.#as(look, on ? 'on' : 'off', () => {
      (on ? [-5, -3, -1, 0, 2] : [0, -3, -5]).forEach((step, i) => this.#note(look, i * 0.075, step, 0.1));
      if (look !== 'cave' && !wooden(look)) this.#rustle(0.05, 0.06);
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
      if (look !== 'cave' && !wooden(look)) this.#rustle(0.05, 0.04);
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
  /** It asks once more, because it cannot be taken back: two low notes. */
  sure(look: LookName): void {
    this.#as(look, 'sure', () => {
      if (wooden(look)) return this.#note(look, 0, -2, 0.09), this.#note(look, 0.16, -5, 0.09);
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
      if (wooden(look)) {
        if (small) return;
        this.#hush(0.05, 0.2, 0.08, 240, 140, 4, 0.3);
        return this.#knock(0.2, 130, 0.22);
      }
      if (look === 'cave') return this.#tone(0, 900, 0.2, small ? 0.05 : 0.09, { to: 330, within: 0.13, room: 1.1 });
      this.#hush(0, small ? 0.16 : 0.3, small ? 0.05 : 0.1, 2600, 600, 0.8, 0.35);
      if (!small) this.#rustle(0.07, 0.05);
    });
  }
  // ---- in the Nook only ----
  /** A board comes down on its ropes. */
  board(look: LookName, step: number): void {
    this.#as(look, 'board', () => {
      for (let k = 0; k < 4; k++) this.#hush(k * 0.05, 0.045, 0.05, 1500 + k * 300, 900, 3, 0.15);
      this.#knock(0.24, 170, 0.17);
      this.#note(look, 0.2, step, 0.06);
      this.#note(look, 0.32, step + 2, 0.045);
    });
  }
  /** A thing is taken from its shelf to be looked at. */
  thing(look: LookName, i: number): void {
    this.#as(look, 'thing', () => (this.#note(look, 0, [0, 3, 1, 5, 2, 6, 4, 7][i % 8], 0.09), this.#tone(0, 280, 0.12, 0.08, { to: 620, within: 0.09, room: 0.4 })));
  }
  /** Into its room, or back to the fire. */
  view(look: LookName, into: boolean): void {
    this.#as(look, 'view', () => {
      this.#hush(0, 0.5, 0.06, into ? 300 : 900, into ? 900 : 300, 0.8, 0.6);
      (into ? [-2, 1, 4] : [4, 1, -2]).forEach((step, i) => this.#note(look, 0.06 + i * 0.12, step, 0.06));
    });
  }
  // ---- the chest of drawers (settings.ts) ----
  drawer(look: LookName, step: number): void {
    this.#as(look, 'drawer', () => {
      this.#slides(0, 0.3, 0.13, true);
      this.#knock(0.3, 175 + (step % 5) * 14, 0.13);
      this.#note(look, 0.12, step, 0.06);
      this.#note(look, 0.24, step + 2, 0.045);
    });
  }
  /** A switch. */
  turn(look: LookName, on: boolean): void {
    this.#as(look, on ? 'turn' : 'off-turn', () => {
      this.#knock(0.05, on ? 260 : 200, 0.11);
      this.#note(look, 0, on ? 2 : 3, 0.05);
      this.#note(look, 0.09, on ? 5 : 0, on ? 0.06 : 0.05);
    });
  }
  unfold(look: LookName, open: boolean, step: number): void {
    this.#as(look, 'unfold', () => (this.#slides(0, 0.18, 0.06, open), this.#note(look, 0.05, step + (open ? 0 : -2), 0.055)));
  }
  /** A slider is let go, and while it moves: `part` of its way. */
  set(look: LookName, part: number): void {
    this.#as(look, 'set', () => (this.#note(look, 0, Math.round(part * 9) - 2, 0.07), this.#knock(0, 220, 0.06)));
  }
  tick(look: LookName, part: number): void {
    const now = performance.now();
    if (now < this.#tickFrom) return;
    this.#tickFrom = now + 48;
    this.#as(look, 'tick', () => this.#tone(0, pitch(587, Math.round(part * 10) - 1), 0.12, 0.03, { rise: 0.006, room: 0.6 }));
  }
  good(look: LookName): void {
    this.#as(look, 'good', () => [1, 3, 5, 8].forEach((step, i) => this.#note(look, i * 0.09, step, 0.07)));
  }
  /** It cannot be. */
  sorry(look: LookName): void {
    this.#as(look, 'sorry', () => {
      this.#tone(0, 360, 0.17, 0.06, { to: 270, within: 0.12, rise: 0.02, room: 0.7 });
      this.#tone(0.17, 300, 0.2, 0.06, { to: 220, within: 0.14, rise: 0.02, room: 0.7 });
    });
  }
  /** The last thing one hears before all is muted, and the first after it. */
  hushed(look: LookName): void {
    this.#as(look, 'hushed', () => (this.#note(look, 0, 1, 0.06), this.#note(look, 0.12, -2, 0.05), this.#hush(0, 0.3, 0.05, 1800, 300, 0.8, 0.3)));
  }
  wakes(look: LookName): void {
    this.#as(look, 'wakes', () => [0, 4, 2, 7].forEach((step, i) => this.#note(look, i * 0.11, step, 0.09)));
  }
  // ---- what passes by: each at once, and it cuts off the one before (I68) ----
  /** A hand comes over a button: wood, a leaf or sand, never a note. Only the little faces in the row (`face`) sing. */
  hover(look: LookName, step: number, face = false): void {
    if (face) return this.#passes(trimOf(look, 'face'), () => this.#tone(0, pitch({ cave: 660, day: 587, night: 494, nook: 494, 'nook-day': 494 }[look], step), 0.445, 0.075, { rise: 0.02, room: 1.3 }));
    this.#passes(trimOf(look, 'hover'), () => (wooden(look) ? this.#knuckle() : look === 'cave' ? this.#sand() : this.#leaf()));
  }
  /** A hand comes to another leaf, or crystal (`Passing` in paint.ts). */
  leaves(look: LookName): void {
    this.#passes(trimOf(look, 'leaves'), () => (look === 'cave' ? this.#sand() : this.#rustle(0, 0.045)));
  }
  /** One voice for all of them: a hand that runs over many things plays every one, and they never add up. */
  #passes(by: number, play: () => void): void {
    const o = this.#outlet();
    if (!o?.soft) return;
    const { audio } = o, room = this.#roomIn(o), at = audio.currentTime + AHEAD, last = this.#last, since = last ? at - last.at : Infinity;
    const dry = audio.createGain(), wet = audio.createGain();
    // As energies: what is left of those before, and this one, are together as much as a single one.
    dry.gain.value = wet.gain.value = Math.sqrt(1 - Math.exp(-since / EAR));
    dry.connect(room.dry);
    wet.connect(room.wet);
    if (last)
      for (const { gain } of [last.dry, last.wet]) {
        gain.setValueAtTime(gain.value, at);
        gain.linearRampToValueAtTime(0, at + SHUT);
      }
    this.#last = this.#voice = { dry, wet, at };
    this.#much = 10 ** (by / 20) * o.soft;
    play();
    this.#voice = null;
  }

  // ---- the shop and the basket ----
  woodOpen(is: 'shop' | 'basket'): void {
    this.#wood(`open ${is}`, () => {
      this.#hush(0, 0.34, 0.1, 260, 150, 4, 0.4);
      this.#knock(0.05, 120, 0.16);
      this.#tone(0.72, 1900, 0.05, 0.04, { type: 'triangle' });
      if (is === 'shop') {
        for (const [wait, hz, v] of [[0.3, 1568, 0.035], [0.42, 1976, 0.03]]) this.#tone(wait, hz, 1.35, v, { room: 1.2 }); // the bell on its door
        [0, 2, 4, 7, 5].forEach((n, i) => this.#box(0.8 + i * 0.17, n, 0.05));
        this.#chirp(1.9, true, 0.04);
      } else {
        this.#wicker(0.2, 9, 0.07);
        [2, 4, 3, 6].forEach((n, i) => this.#box(0.7 + i * 0.17, n, 0.05));
      }
      for (const i of [0, 1, 2]) this.#rustle(0.7 + i * 0.4, 0.025);
    });
  }
  woodClose(): void {
    this.#wood('shut', () => {
      this.#box(0, 4, 0.05);
      this.#box(0.085, -1, 0.06);
      this.#hush(0.05, 0.2, 0.08, 240, 140, 4, 0.3);
      this.#knock(0.2, 130, 0.22);
    });
  }
  /** A thing on a shelf is taken a look at; each place has its own step. */
  pick(step: number): void {
    this.#wood('pick', () => (this.#box(0, step, 0.09), this.#tone(0, 280, 0.12, 0.08, { to: 620, within: 0.09, room: 0.4 })));
  }
  /** Coins of light, and a glad snail. */
  bought(): void {
    this.#wood('bought', () => ([9, 11, 8, 12].forEach((n, i) => this.#tone(i * 0.07, pitch(1047, n - 5), 0.5, 0.045, { room: 1 })), this.#chirp(0.3, true, 0.055)));
  }
  refused(): void {
    this.#wood('refused', () => (this.#chirp(0, false, 0.06), this.#box(0, -3, 0.07)));
  }
  /** The basket is wound on, or back. */
  stir(on: boolean): void {
    this.#wood('stir', () => (this.#wicker(0, 4, 0.06), this.#box(0, on ? 3 : 1, 0.035)));
  }
  /** A hand passes over a thing for sale. */
  over(): void {
    this.#passes(WOOD.over + SECONDARY, () => this.#knuckle());
  }
  #wood(what: Wood, play: () => void): void {
    this.#sound(WOOD[what], false, play);
  }
  /** `by`: in decibels. What passes by (`soft`) has its own slider. */
  #sound(by: number, soft: boolean, play: () => void): void {
    const o = this.#outlet(), level = o && (soft ? o.soft : o.main);
    if (!level) return;
    this.#much = 10 ** (by / 20) * level;
    play();
  }
  /** One tooth of a music box. */
  #box(wait: number, step: number, loud: number): void {
    const hz = pitch(523, step);
    this.#tone(wait, hz, 1.1, loud);
    this.#tone(wait, hz * 4.02, 0.2, loud * 0.26, { room: 0.6 });
    this.#tone(wait, hz * 2, 0.55, loud * 0.22);
  }
  /** The snail: up when it is glad, down when it is sorry. */
  #chirp(wait: number, glad: boolean, loud: number): void {
    this.#tone(wait, glad ? 430 : 360, 0.17, loud, { to: glad ? 680 : 270, within: 0.12, rise: 0.02, room: 0.7 });
    this.#tone(wait + 0.17, glad ? 560 : 300, 0.2, loud, { to: glad ? 820 : 220, within: 0.14, rise: 0.02, room: 0.7 });
  }
  /** Wicker that creaks. */
  #wicker(wait: number, many: number, loud: number): void {
    for (let i = 0; i < many; i++) this.#hush(wait + i * 0.055 + Math.random() * 0.02, 0.04, loud * between(0.6, 1.2), between(1500, 3300), 900, 3, 0.15);
  }

  // ---- how it is made ----
  #as(look: LookName, what: What, play: () => void): void {
    this.#sound(trimOf(look, what), SOFT.includes(what), play);
  }
  /** A harp in the glade, with a small bell above it by day; in the cave glass. */
  #note(look: LookName, wait: number, step: number, loud: number): void {
    if (look === 'cave') {
      const hz = pitch(784, step);
      this.#tone(wait, hz, 2.4, loud * 0.75, { rise: 0.02, room: 1.2 });
      return this.#tone(wait, hz * 2.76, 1.1, loud * 0.165, { room: 1.2 });
    }
    if (wooden(look)) {
      const hz = pitch(523, step); // a small bell
      this.#tone(wait, hz, 1.1, loud);
      this.#tone(wait, hz * 4.02, 0.2, loud * 0.26, { room: 0.6 });
      return this.#tone(wait, hz * 2, 0.55, loud * 0.22);
    }
    const hz = pitch(look === 'day' ? 392 : 330, step), v = look === 'day' ? loud * 0.8 : loud;
    this.#tone(wait, hz, 1.5, v, { type: 'triangle', room: 1 });
    this.#tone(wait, hz * 2, 0.7, v * 0.3);
    this.#tone(wait, hz * 1.003, 1.9, v * 0.5, { room: 1 });
    if (look === 'day') this.#tone(wait, pitch(1568, step), 0.35, loud * 0.22, { room: 1 });
  }
  /** Knuckles on wood. */
  #knock(wait: number, hz: number, loud: number): void {
    this.#tone(wait, hz, 0.1, loud, { type: 'triangle', to: hz * 0.62, room: 0.3 });
    this.#hush(wait, 0.05, loud * 0.5, 900, 400, 1.2, 0.2);
  }
  /** A knuckle touches a board, dry and without a note, so that it cannot clash with the music (I59). */
  #knuckle(): void {
    const p = between(0.88, 1.14);
    this.#hush(0, 0.022, 0.5, 1500 * p, 950 * p, 3, 0.12, 0.08);
    this.#hush(0, 0.05, 0.3, 420 * p, 330 * p, 5, 0.15, 0.06);
  }
  /** One leaf is brushed, lightly and without a note: a hand over a button of the vine cards (I63). */
  #leaf(): void {
    const p = between(0.85, 1.2);
    this.#hush(0, between(0.09, 0.13), 0.2, 2600 * p, 3900 * p, 0.8, 0.25);
  }
  /** A pinch of sand falls on sand, in a small cave: a dull pat, and a few grains that roll off (I68). */
  #sand(): void {
    const p = between(0.88, 1.14);
    this.#echo();
    this.#hush(0, 0.035, 0.4, 1250 * p, 800 * p, 1.1, 0.1, 0.1);
    for (let k = 0; k < 6; k++) {
      const hz = between(2400, 4400);
      this.#hush(between(0.015, 0.09), 0.008, 0.22 * between(0.3, 1), hz, hz * 0.94, 2, 0.1, 0.12);
    }
  }
  /** The walls answer what passes by just now. It hangs behind the same voice, so it is cut off with it. */
  #echo(): void {
    const v = this.#voice;
    if (!v) return;
    const { audio } = this.#outlet()!, into = audio.createGain();
    for (const [wait, much, high] of CAVE) {
      const late = audio.createDelay(0.2), dull = audio.createBiquadFilter(), soft = audio.createGain();
      late.delayTime.value = wait;
      dull.type = 'lowpass';
      dull.frequency.value = high;
      soft.gain.value = much;
      into.connect(late).connect(dull).connect(soft).connect(v.dry);
    }
    v.walls = into;
  }
  /** Wood slides on wood. */
  #slides(wait: number, long: number, loud: number, out: boolean): void {
    this.#hush(wait, long, loud, out ? 210 : 330, out ? 390 : 200, 3.5, 0.35);
    this.#hush(wait, long * 0.9, loud * 0.35, 900, out ? 1500 : 700, 1.6, 0.2);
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
    const { audio } = o, start = audio.currentTime + (this.#voice ? AHEAD : 0.02) + wait, osc = audio.createOscillator(), gain = audio.createGain();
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
  /** A breath of noise from one pitch to another. `rise`: the part of its time in which it swells. */
  #hush(wait: number, long: number, loud: number, from: number, to: number, sharp: number, room: number, rise = 0.35): void {
    const o = this.#outlet();
    if (!o) return;
    const { audio } = o, start = audio.currentTime + (this.#voice ? AHEAD : 0.02) + wait, noise = audio.createBufferSource(), band = audio.createBiquadFilter(), gain = audio.createGain();
    noise.buffer = audio.createBuffer(1, Math.max(1, Math.floor(audio.sampleRate * long)), audio.sampleRate);
    const samples = noise.buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    band.type = 'bandpass';
    band.Q.value = sharp;
    band.frequency.setValueAtTime(from, start);
    band.frequency.exponentialRampToValueAtTime(to, start + long);
    gain.gain.setValueAtTime(0.0003, start);
    gain.gain.linearRampToValueAtTime(loud * this.#much, start + long * rise);
    gain.gain.exponentialRampToValueAtTime(0.0003, start + long);
    noise.connect(band).connect(gain);
    this.#send(o, gain, room);
    noise.start(start);
  }
  /** Straight out, and so much of it into the room. */
  #send(o: Outlet, from: AudioNode, much: number): void {
    const { dry, wet } = this.#voice ?? this.#roomIn(o), part = o.audio.createGain();
    part.gain.value = much;
    from.connect(dry);
    if (this.#voice?.walls) from.connect(this.#voice.walls);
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
