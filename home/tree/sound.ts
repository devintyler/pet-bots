// What the tree home sounds like, made by code as the rest of the game's sound is (home/ambience.ts, home/sounds.ts).
// Outside it is the glade, as the game has it; the door shuts that out, and inside there is only the fire, a creak now and then,
// the knocking of a room being built and somebody asleep. Four crackles, one for each fire.
//
// The usual rules for a phone: the AudioContext is made in a touch, and any touch that ends wakes it if it is not running
// (an iPhone says "interrupted" after a call); the page's mixer levels are used; a page out of sight is silent.
import { Ambience, SILENT, mixFor } from '../ambience.ts';
import type { Hour } from './paint.ts';
import { DEFAULTS, kindOf, readLevels } from '../mixer.ts';
import { outputOf } from '../output.ts';
import { wantsWaking } from '../sounds.ts';
import type { FireKind } from './fires.ts';

const between = (from: number, to: number) => from + Math.random() * (to - from);
export type Place = 'outside' | 'inside';

export class TreeSound {
  #audio: AudioContext | null = null;
  #around: GainNode | null = null;
  #fire: GainNode | null = null;
  #ambience: Ambience | null = null;
  #noise: AudioBuffer | null = null;
  #bed: { low: BiquadFilterNode; level: GainNode; swell: GainNode } | null = null;
  #kind: FireKind = 0;
  #place: Place = 'outside';
  #hour: Hour = 'day';
  #loud = 1; // how near the fire is to the view
  #muted = false;
  #shown = true;
  #inside = { building: 0, asleep: 0 };
  #next = { pop: 0, deep: 0, tap: 0, snore: 0, creak: 0 };
  #timer: ReturnType<typeof setInterval> | null = null;
  /** The bytes this holds, for the memory count. */
  bytes = 0;

  /** Called from a touch: phones allow sound only after one. Also wakes a context that the phone has stopped. */
  wake(): Promise<void> {
    if (!this.#audio) this.#make();
    return wantsWaking(this.#audio!.state) && !this.#muted && this.#shown ? this.#audio!.resume().catch(() => {}) : Promise.resolve();
  }
  get state(): string | undefined {
    return this.#audio?.state;
  }
  get awake(): boolean {
    return this.#audio?.state === 'running';
  }
  /** How loud it is just now (0 to 1), for a check that something is being played; nobody else asks. */
  peek(): number {
    const audio = this.#audio;
    if (!audio || !this.#around) return -1;
    if (!this.#probe) (this.#probe = audio.createAnalyser(), this.#around.connect(this.#probe));
    const data = new Float32Array(this.#probe.fftSize);
    this.#probe.getFloatTimeDomainData(data);
    return Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length);
  }
  #probe: AnalyserNode | null = null;
  get muted(): boolean {
    return this.#muted;
  }
  mute(on: boolean): void {
    this.#muted = on;
    if (on) this.#audio?.suspend();
    else void this.wake();
  }
  /** Out of sight, all is quiet. */
  shown(yes: boolean): void {
    this.#shown = yes;
    if (!yes) this.#audio?.suspend();
    else if (!this.#muted) void this.wake();
  }

  #make(): void {
    const audio = (this.#audio = new AudioContext());
    const kind = kindOf(navigator.userAgent, navigator.maxTouchPoints), kept = readLevels(localStorage.getItem('mixer'));
    const level = (c: 'overall' | 'around') => (kept[c] ?? DEFAULTS[kind][c] / 100) ** 2; // as home/sounds.ts: steps of loudness, squared
    const overall = audio.createGain();
    overall.gain.value = level('overall');
    overall.connect(outputOf(audio));
    this.#around = audio.createGain();
    this.#around.gain.value = level('around');
    this.#around.connect(overall);
    this.#noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const samples = this.#noise.getChannelData(0);
    for (let i = 0, last = 0; i < samples.length; i++) samples[i] = (last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02) * 7; // brown noise: soft, for a fire
    this.bytes += samples.byteLength;
    this.#ambience = new Ambience(audio, this.#around);
    this.bytes += audio.sampleRate * 4 * 4; // its own four seconds of noise
    // the fire: one bed of noise that never stops, and the pops come on top of it
    this.#fire = audio.createGain();
    this.#fire.gain.value = 0;
    this.#fire.connect(this.#around);
    const source = audio.createBufferSource(), low = audio.createBiquadFilter(), loud = audio.createGain(), swell = audio.createGain();
    source.buffer = this.#noise;
    source.loop = true;
    low.type = 'lowpass';
    loud.gain.value = 0.3;
    source.connect(low).connect(loud).connect(swell).connect(this.#fire);
    const lfo = audio.createOscillator(), depth = audio.createGain();
    lfo.frequency.value = 0.37;
    depth.gain.value = 0.15;
    lfo.connect(depth).connect(swell.gain);
    swell.gain.value = 0.85;
    source.start(0, Math.random());
    lfo.start();
    this.#bed = { low, level: loud, swell };
    this.#timer = setInterval(() => this.#step(), 90);
    this.#apply();
  }

  /** Which of the four crackles, and how near the fire is to the view (0 to 1). */
  fire(kind: FireKind, near = 1): void {
    this.#kind = kind;
    this.#loud = near;
    this.#apply();
  }
  /** Outside it is the glade, inside the fire. Gradual: a door shuts sound out, but not with a cut. */
  place(place: Place, hour: Hour): void {
    this.#place = place;
    this.#hour = hour;
    this.#apply();
  }
  /** What is going on in the rooms, for the sounds that belong to them. */
  rooms(building: number, asleep: number): void {
    this.#inside = { building, asleep };
  }
  #apply(): void {
    const audio = this.#audio;
    if (!audio || !this.#bed) return;
    const now = audio.currentTime, inside = this.#place === 'inside';
    this.#ambience!.set(inside ? SILENT : mixFor({ hour: this.#hour === 'day' ? 12 : this.#hour === 'dusk' ? 19.5 : 23, season: 'summer', weather: 'clear', cave: false, x: 0 }));
    this.#fire!.gain.setTargetAtTime(inside ? 0.25 + 0.75 * this.#loud : 0, now, 0.25);
    // what each one is: a roar low and wide, a chimney's hollow draw, a bowl of embers hardly breathing, the hum of a wood
    const [hz, level] = [[900, 0.055], [260, 0.075], [1500, 0.012], [190, 0.08]][this.#kind];
    this.#bed.low.frequency.setTargetAtTime(hz, now, 0.1);
    this.#bed.level.gain.setTargetAtTime(level, now, 0.1);
  }

  #step(): void {
    const audio = this.#audio!, now = audio.currentTime;
    if (audio.state !== 'running' || this.#place !== 'inside') return;
    const n = this.#next;
    if (now > n.pop) {
      this.#pop(now + 0.02);
      n.pop = now + [between(0.08, 0.5), between(0.25, 1.1), between(0.5, 1.4), between(0.3, 1.0)][this.#kind];
    }
    if (now > n.deep) {
      this.#deep(now + 0.02);
      n.deep = now + [between(4, 11), between(5, 10), between(6, 14), between(3.5, 9)][this.#kind];
    }
    if (this.#inside.building > 0 && now > n.tap) {
      for (const [wait, hz] of [[0, 520], [0.19, 470], [0.52, 520]]) this.#tone(now + 0.03 + wait, hz, hz * 0.8, 0.07, 0.05, 0.002);
      n.tap = now + between(5, 11);
    }
    if (this.#inside.asleep > 0 && now > n.snore) {
      this.#rustle(now + 0.05, 0.9, 260, 'lowpass', 0.045 * this.#loud, 0.3);
      this.#rustle(now + 1.7, 0.7, 240, 'lowpass', 0.03 * this.#loud, 0.3);
      n.snore = now + between(5, 9);
    }
    if (now > n.creak) {
      this.#tone(now + 0.05, between(80, 110), between(120, 170), between(0.4, 0.8), 0.018, 0.2, 'sawtooth', 380);
      n.creak = now + between(12, 30);
    }
  }
  /** A small crackle, as this fire makes it. */
  #pop(at: number): void {
    const k = this.#kind, loud = between(0.04, 0.14) * (0.5 + this.#loud * 0.5);
    if (k === 0) {
      this.#rustle(at, between(0.01, 0.03), between(1800, 4200), 'bandpass', loud * 1.4, 0);
      if (Math.random() < 0.35) this.#rustle(at + 0.03, 0.012, 3000, 'highpass', loud, 0); // a pop breaks into small ones
    } else if (k === 1) {
      this.#rustle(at, between(0.03, 0.07), between(700, 1500), 'bandpass', loud * 0.8, 0);
    } else if (k === 2) {
      this.#tone(at, between(1800, 3200), between(1500, 2600), between(0.15, 0.35), loud * 0.5, 0.002); // the iron ticking as it cools
      if (Math.random() < 0.5) this.#rustle(at + 0.02, 0.012, 5000, 'highpass', loud * 0.6, 0);
    } else {
      this.#tone(at, between(300, 480), between(200, 300), 0.07, loud * 1.2, 0.003, 'triangle'); // a woody tock
      this.#rustle(at, 0.02, 900, 'bandpass', loud * 0.7, 0);
    }
  }
  /** Now and then something bigger: a log that settles, a gust up the chimney, a wooden knock in the tree. */
  #deep(at: number): void {
    const k = this.#kind;
    if (k === 0) {
      this.#tone(at, 150, 70, 0.16, 0.11, 0.004, 'sine');
      this.#rustle(at, 0.25, 1200, 'bandpass', 0.07, 0);
    } else if (k === 1) {
      this.#rustle(at, 1.6, 400, 'bandpass', 0.09, 0.5);
    } else if (k === 2) {
      this.#rustle(at, 0.9, 6000, 'highpass', 0.04, 0.3); // a breath of ash
    } else {
      this.#tone(at, 110, 80, 0.22, 0.1, 0.005, 'sine');
    }
  }
  // two small tools of sound, as in ambience.ts
  #out(): AudioNode {
    return this.#fire!;
  }
  #tone(at: number, from: number, to: number, long: number, loud: number, attack: number, type: OscillatorType = 'sine', through = 0): void {
    const audio = this.#audio!, o = audio.createOscillator(), shape = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + long);
    shape.gain.setValueAtTime(0, at);
    shape.gain.linearRampToValueAtTime(loud, at + attack);
    shape.gain.exponentialRampToValueAtTime(loud * 0.01, at + long);
    shape.gain.linearRampToValueAtTime(0, at + long + 0.02);
    let chain: AudioNode = o;
    if (through) {
      const f = audio.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = through;
      f.Q.value = 6;
      o.connect(f);
      chain = f;
    }
    chain.connect(shape).connect(this.#out());
    o.start(at);
    o.stop(at + long + 0.03);
  }
  #rustle(at: number, long: number, hz: number, type: BiquadFilterType, loud: number, attack = 0): void {
    const audio = this.#audio!, noise = audio.createBufferSource(), filter = audio.createBiquadFilter(), shape = audio.createGain();
    noise.buffer = this.#noise;
    [filter.type, filter.frequency.value, filter.Q.value] = [type, hz, 0.9];
    shape.gain.setValueAtTime(0, at);
    shape.gain.linearRampToValueAtTime(loud, at + Math.max(0.002, long * (attack || 0.1)));
    shape.gain.linearRampToValueAtTime(0, at + long);
    noise.connect(filter).connect(shape).connect(this.#out());
    noise.start(at, Math.random() * 1.5);
    noise.stop(at + long + 0.02);
  }

  // ---- the door, heard from where you stand: knocking, the creak of opening, the thud of shutting
  /** A short touch on the door only knocks. */
  knock(): void {
    const audio = this.#audio;
    if (!audio || !this.awake) return;
    const now = audio.currentTime + 0.01;
    for (const wait of [0, 0.16]) {
      this.#door(now + wait, 130, 0.2, 0.09);
      this.#door(now + wait + 0.005, 420, 0.06, 0.04);
    }
  }
  /** The door swings open: a creak that rises, then warm air. */
  creak(seconds: number): void {
    const audio = this.#audio;
    if (!audio || !this.awake) return;
    const now = audio.currentTime + 0.02;
    this.#door(now, 95, 0.3, 0.1);
    this.#bow(now, 150, 260, seconds, 0.05);
    this.#bow(now + 0.1, 210, 330, seconds * 0.9, 0.03);
  }
  /** The door shuts behind you. */
  thud(): void {
    const audio = this.#audio;
    if (!audio || !this.awake) return;
    this.#door(audio.currentTime + 0.01, 90, 0.35, 0.22);
  }
  #door(at: number, hz: number, long: number, loud: number): void {
    const audio = this.#audio!, o = audio.createOscillator(), shape = audio.createGain();
    o.frequency.setValueAtTime(hz * 1.6, at);
    o.frequency.exponentialRampToValueAtTime(hz, at + 0.05);
    shape.gain.setValueAtTime(loud, at);
    shape.gain.exponentialRampToValueAtTime(0.001, at + long);
    o.connect(shape).connect(this.#around!);
    o.start(at);
    o.stop(at + long + 0.02);
  }
  #bow(at: number, from: number, to: number, long: number, loud: number): void {
    const audio = this.#audio!, o = audio.createOscillator(), f = audio.createBiquadFilter(), shape = audio.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(from, at);
    o.frequency.linearRampToValueAtTime(to, at + long * 0.6);
    o.frequency.linearRampToValueAtTime(from * 1.1, at + long);
    f.type = 'bandpass';
    f.frequency.value = 520;
    f.Q.value = 9;
    shape.gain.setValueAtTime(0, at);
    shape.gain.linearRampToValueAtTime(loud, at + long * 0.2);
    shape.gain.linearRampToValueAtTime(0, at + long);
    o.connect(f).connect(shape).connect(this.#around!);
    o.start(at);
    o.stop(at + long + 0.05);
  }
}
