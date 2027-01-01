// What the opening of a room sounds like, made by code as the game's other sounds are, into its sound for the place. Wood on
// wood, small and close: a board set down, a nail driven in, a saw that whispers, everything rattling softly, a round pop.
// No melody: the knocks differ a little every time, by chance and by how long the board is, never along a scale.
import { panOf } from '../sounds.ts';
import { puff } from '../voices.ts';

type Out = { audio: AudioContext; out: AudioNode };
/** All of it: measured beside the creatures' own sounds, so that a nail is about as loud as a giggle and only the pop stands out. */
const LEVEL = 1.9;
const between = (a: number, b: number) => a + Math.random() * (b - a);

export class Noises {
  #o: Out | null = null;
  /** After the game's sound has woken (a touch). */
  wake(o: Out | null): void {
    this.#o = o;
  }

  /** Something in wood is struck: a short click, and the body of the wood after it. `hz` how large it is, `side` -1 to 1. */
  knock(side: number, loud: number, hz = 430): void {
    const o = this.#placed(side);
    if (!o) return;
    const body = hz * between(0.9, 1.12), now = o.now;
    puff(o.audio, o.out, now, { long: 0.085, hz: body, loud: 0.5 * loud, sharp: 5 });
    puff(o.audio, o.out, now, { long: 0.05, hz: body * 2.3, loud: 0.2 * loud, sharp: 4 });
    puff(o.audio, o.out, now, { long: 0.014, hz: between(2200, 3000), loud: 0.12 * loud, sharp: 1.2 });
  }
  /** A board is set against the frame: lower and softer than a nail. */
  set(side: number, loud: number): void {
    this.knock(side, loud * 0.5, 260);
  }
  /** A board comes off the heap: wood slides over wood. */
  lift(side: number, loud: number): void {
    const o = this.#placed(side);
    if (!o) return;
    this.#brush(o, 0.16, 700, 1100, 0.07 * loud);
  }
  /** A small light rises out of the fire: like an ember that jumps. */
  light(side: number): void {
    const o = this.#placed(side);
    if (!o) return;
    for (let i = 0; i < 3; i++) puff(o.audio, o.out, o.now + i * between(0.02, 0.05), { long: 0.006, hz: between(2600, 4600), loud: 0.1, sharp: 2 });
  }
  /** A tool wakes up: two quick taps with its handle on the floor. */
  wakes(side: number, loud: number): void {
    this.knock(side, 0.5 * loud, 620);
    setTimeout(() => this.knock(side, 0.35 * loud, 700), 110);
  }
  /** A board hangs by one nail, and swings: the nail complains, in grains, like a hinge. */
  creak(side: number): void {
    const o = this.#placed(side);
    if (!o) return;
    for (let i = 0, t = 0; i < 17; i++) {
      const swing = Math.sin((i / 17) * Math.PI * 2.4);
      puff(o.audio, o.out, o.now + t, { long: 0.022, hz: 720 + 240 * swing, loud: 0.42 * (0.5 + 0.5 * Math.abs(Math.cos((i / 17) * Math.PI * 2.4))), sharp: 9 });
      t += between(0.035, 0.05) + 0.03 * Math.abs(swing);
    }
  }
  /** And falls flat on the floor: it bounces to rest. */
  clatter(side: number): void {
    for (const [i, at] of [0, 0.13, 0.215, 0.27, 0.305].entries()) setTimeout(() => this.knock(side, 0.95 * 0.62 ** i, 300 + 50 * i), at * 1000);
  }
  /** One stroke of the saw: there, or back. */
  saw(side: number, loud: number, back: boolean): void {
    const o = this.#placed(side);
    if (!o) return;
    this.#brush(o, 0.14, back ? 1250 : 900, back ? 900 : 1350, 0.1 * loud);
  }
  /** The boards tremble in their places. */
  rattle(side: number, strong: number): void {
    this.knock(side, 0.1 + 0.3 * strong, between(480, 700));
  }
  /** It draws itself together: the wood is pressed, a low soft squeeze. */
  crouch(): void {
    const o = this.#placed(0);
    if (!o) return;
    this.#brush(o, 0.5, 520, 240, 0.12, 0.7);
  }
  /** There it is: a round pop, its walls falling into place around it, and a breath of leaves. */
  pop(): void {
    const o = this.#placed(0);
    if (!o) return;
    this.#bubble(o, 0.13, 150, 430, 0.115);
    puff(o.audio, o.out, o.now, { long: 0.06, hz: 700, loud: 0.3, sharp: 0.8 });
    for (const [i, at] of [0.06, 0.1, 0.16, 0.25].entries()) setTimeout(() => this.knock(i % 2 ? 0.3 : -0.3, 0.75 - i * 0.14, [250, 340, 300, 420][i]), at * 1000);
    for (let i = 0; i < 9; i++) puff(o.audio, o.out, o.now + 0.12 + i * between(0.05, 0.09), { long: 0.09, hz: between(2400, 4200), loud: 0.05 * (1 - i / 10), sharp: 0.7 });
  }
  /** Something of the room pops up in it. */
  thing(strong: number, n: number): void {
    const o = this.#placed([-0.25, 0.25, 0][n % 3]);
    if (!o) return;
    this.#bubble(o, 0.08, [230, 290, 190][n % 3] * between(0.95, 1.05), [520, 600, 400][n % 3], 0.075 * strong);
    if (n % 3 < 2) setTimeout(() => this.knock([-0.25, 0.25][n % 3], 0.4, [380, 520][n % 3]), 60);
  }
  /** Its colours spread: a hand over soft leaves. */
  bloom(): void {
    const o = this.#placed(0);
    if (!o) return;
    for (let i = 0; i < 26; i++) puff(o.audio, o.out, o.now + (i / 26) * 1.7 + between(0, 0.05), { long: between(0.06, 0.14), hz: between(1700, 3600), loud: 0.045 * Math.sin(((i + 1) / 27) * Math.PI), sharp: 0.8 });
  }

  // ---- small tools ----
  #placed(side: number): (Out & { now: number }) | null {
    if (!this.#o || this.#o.audio.state !== 'running') return null;
    const { audio, out } = this.#o, pan = audio.createStereoPanner(), level = audio.createGain();
    pan.pan.value = panOf(side);
    level.gain.value = LEVEL;
    pan.connect(level).connect(out);
    setTimeout(() => level.disconnect(), 4000);
    return { audio, out: pan, now: audio.currentTime + 0.005 };
  }
  /** Something round comes up: a tone that jumps, so short that it is a pop and not a note. */
  #bubble(o: Out & { now: number }, long: number, from: number, to: number, loud: number): void {
    const t = o.audio.createOscillator(), g = o.audio.createGain();
    t.frequency.setValueAtTime(from, o.now);
    t.frequency.exponentialRampToValueAtTime(to, o.now + long);
    g.gain.setValueAtTime(0, o.now);
    g.gain.linearRampToValueAtTime(loud, o.now + 0.006);
    g.gain.exponentialRampToValueAtTime(loud * 0.01, o.now + long);
    g.gain.linearRampToValueAtTime(0, o.now + long + 0.01);
    t.connect(g).connect(o.out);
    t.start(o.now);
    t.stop(o.now + long + 0.02);
  }
  /** One thing brushes along another: soft noise whose pitch slides, swelling for `attack` of its length. */
  #brush(o: Out & { now: number }, long: number, from: number, to: number, loud: number, attack = 0.35): void {
    const { audio } = o, source = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
    source.buffer = this.#air(audio);
    [f.type, f.Q.value] = ['bandpass', 1.1];
    f.frequency.setValueAtTime(from, o.now);
    f.frequency.exponentialRampToValueAtTime(to, o.now + long);
    g.gain.setValueAtTime(0, o.now);
    g.gain.linearRampToValueAtTime(loud, o.now + long * attack);
    g.gain.linearRampToValueAtTime(0, o.now + long);
    source.connect(f).connect(g).connect(o.out);
    source.start(o.now, Math.random() * 0.4);
    source.stop(o.now + long + 0.02);
  }
  #noise: AudioBuffer | null = null;
  #air(audio: AudioContext): AudioBuffer {
    if (this.#noise) return this.#noise;
    const b = (this.#noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
}
