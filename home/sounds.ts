// Everything that can be heard: the voices, and the small noises of steps, landings and things. Quiet ones.
import type { Heard } from '../shared/drawing.ts';
import type { ItemRecord } from '../shared/item.ts';
import type { Feel } from '../shared/verbs.ts';
import { babble } from './babble.ts';
import type { Voice } from './babble.ts';
import { puff, speak } from './voices.ts';

/** From where it sounds: -1 is the left edge of the screen, 1 the right one; `near` is 1 close by and 0 far away. */
export type From = { side: number; near: number };

export class Sounds {
  #audio: AudioContext | null = null;
  #out: GainNode | null = null;
  #volume = 1;
  #lately = new Map<string, number>();

  /** Phones allow sound only after a first touch, so this has to be called from one. */
  wake(): void {
    if (!this.#audio) {
      this.#audio = new AudioContext();
      this.#out = this.#audio.createGain();
      // Many at once must not crackle.
      this.#out.connect(this.#audio.createDynamicsCompressor()).connect(this.#audio.destination);
      this.volume(this.#volume);
    }
    if (this.#audio.state === 'suspended') this.#audio.resume();
  }
  sleep(): void {
    this.#audio?.suspend();
  }
  get awake(): boolean {
    return this.#audio?.state === 'running';
  }
  volume(volume: number): void {
    this.#volume = volume;
    // Ears hear steps of loudness, not of strength: squared, the slider feels even.
    this.#out?.gain.setTargetAtTime(volume ** 2, this.#audio!.currentTime, 0.05);
  }
  say(words: string, voice: Voice, feel: Feel, from: From, who = ''): void {
    if (!this.awake) return;
    speak(this.#audio!, this.#place(from, 0.5), voice, babble(words, voice, feel, who), this.#audio!.currentTime + 0.02);
  }
  noise({ what, id, strength }: Heard, from: From, item?: ItemRecord): void {
    if (!this.awake) return;
    const audio = this.#audio!;
    const now = audio.currentTime;
    // The same noise of the same creature at most every 70 ms: a tumbling thing would rattle like a machine.
    const key = `${what} ${id}`;
    if (now - (this.#lately.get(key) ?? -1) < 0.07) return;
    this.#lately.set(key, now);
    const out = this.#place(from, 0.35 * (0.3 + 0.7 * strength));
    const soft = (hz: number, long: number, loud: number) => puff(audio, out, now, { long, hz: hz * (0.9 + Math.random() * 0.2), loud });
    const note = (from: number, to: number, long: number, loud: number, wait = 0) => tone(audio, out, now + wait, from, to, long, loud);
    switch (what) {
      case 'step':
        return soft(420, 0.05, 0.22);
      case 'hop':
        return note(210, 420, 0.09, 0.16);
      case 'land':
        return (soft(260, 0.12, 0.7), note(150, 70, 0.12, 0.5));
      case 'turn':
        return soft(1700, 0.12, 0.08); // a sheet of paper
      case 'thing-taken':
        return note(420, 640, 0.07, 0.25);
      case 'thing-hits':
        soft(700, 0.05, 0.35);
        return this.#thing(item, note, soft);
      case 'splash':
        for (let i = 0; i < 5; i++) note(500 + Math.random() * 900, 900 + Math.random() * 900, 0.05, 0.12, 0.03 + i * 0.045); // drops
        return soft(1100, 0.22, 0.75);
      case 'leaves':
        for (let i = 0; i < 6; i++) puff(audio, out, now + i * 0.035 + Math.random() * 0.02, { long: 0.05, hz: 2600 + Math.random() * 2600, loud: 0.3 });
        return;
      case 'croak':
        for (let i = 0; i < 2; i++) for (let k = 0; k < 4; k++) note(170 + 20 * i, 130, 0.035, 0.3, i * 0.24 + k * 0.036);
        return;
      case 'egg-moves':
        return (soft(900, 0.04, 0.3), note(300, 260, 0.05, 0.15));
      case 'egg-cracks':
        for (let i = 0; i < 3; i++) puff(audio, out, now + i * 0.04, { long: 0.025, hz: 2600 + i * 500, loud: 0.6, sharp: 3 });
        return;
      case 'egg-opens':
        [523, 659, 784, 1047].forEach((hz, i) => note(hz, hz, 0.5, 0.25, i * 0.09));
    }
  }
  #thing(item: ItemRecord | undefined, note: (from: number, to: number, long: number, loud: number, wait?: number) => void, soft: (hz: number, long: number, loud: number) => void): void {
    const small = item ? 1.6 - item.size * 4 : 1; // small things sound higher
    switch (item?.sound) {
      case 'ring':
        return (note(1300 * small, 1300 * small, 0.6, 0.2), note(3580 * small, 3580 * small, 0.3, 0.06));
      case 'squeak':
        return note(700 * small, 1150 * small, 0.1, 0.25);
      case 'rattle':
        return [0, 1, 2].forEach((i) => note(2100 + i * 300, 1900, 0.02, 0.2, i * 0.045));
      case 'hum':
        return note(190 * small, 180 * small, 0.5, 0.25);
      case 'plop':
        return note(260 * small, 620 * small, 0.08, 0.35);
      default:
        soft(330, 0.07, 0.3);
    }
  }
  /** A place on the left or right, and quieter further away. */
  #place({ side, near }: From, loud: number): AudioNode {
    const level = this.#audio!.createGain();
    level.gain.value = loud * (0.15 + 0.85 * near);
    const pan = this.#audio!.createStereoPanner();
    pan.pan.value = Math.max(-0.7, Math.min(0.7, side * 0.6));
    level.connect(pan).connect(this.#out!);
    return level;
  }
}

function tone(audio: AudioContext, out: AudioNode, when: number, from: number, to: number, long: number, loud: number): void {
  const o = audio.createOscillator();
  const shape = audio.createGain();
  o.frequency.setValueAtTime(from, when);
  o.frequency.exponentialRampToValueAtTime(to, when + long);
  shape.gain.setValueAtTime(0, when);
  shape.gain.linearRampToValueAtTime(loud, when + 0.005);
  shape.gain.exponentialRampToValueAtTime(0.0005, when + long);
  o.connect(shape).connect(out);
  (o.start(when), o.stop(when + long + 0.02));
}
