// What is heard of the place itself: birds by day, crickets by night, the water of the pond, wind in the branches, and in
// the cave drips that echo. All synthesized, quiet, and with room in between. Rain and storm are in sounds.ts.
//
// `mixFor` says how much of each there is (plain sums, tested without sound); `Ambience` makes it heard.
import type { Season } from '../shared/season.ts';
import type { Weather } from '../shared/sky.ts';
import { shift, versions } from './vary.ts';
import { OWL_IN_GAME, owlCall } from './owl.ts';
import type { Owl } from './owl.ts';

export const LAYERS = ['birds', 'crickets', 'owl', 'water', 'wind', 'drips'] as const;
export type Layer = (typeof LAYERS)[number];
/** 0 is not at all, 1 as much as there ever is. */
export type Mix = Record<Layer, number>;
export type Where = { hour: number; season: Season; weather: Weather; cave: boolean; x: number };

export const SILENT: Mix = { birds: 0, crickets: 0, owl: 0, water: 0, wind: 0, drips: 0 };
/** 0 before `from`, 1 after `to`, evenly between. */
const rise = (v: number, from: number, to: number) => Math.max(0, Math.min(1, (v - from) / (to - from)));
/** The pond with the jetty, and the small pool in front (places/glade-deep.json): heard by how near the view is. */
const nearWater = (x: number) => Math.max(1 - Math.abs(x + 7) / 8, 0.6 * (1 - Math.abs(x - 2.7) / 5), 0);

export function mixFor({ hour, season, weather, cave, x }: Where): Mix {
  if (cave) return { ...SILENT, drips: 1 };
  const wet = weather === 'rain' || weather === 'storm';
  const day = rise(hour, 5, 6) * (1 - rise(hour, 18.5, 20.5)), dawn = rise(hour, 5, 6) * (1 - rise(hour, 8, 10));
  const night = Math.max(rise(hour, 19, 21), 1 - rise(hour, 4, 6));
  return {
    birds: wet ? 0 : day * (0.6 + 0.4 * dawn) * { spring: 1, summer: 0.85, autumn: 0.55, winter: 0.3 }[season],
    crickets: wet ? 0 : night * { spring: 0.4, summer: 1, autumn: 0.65, winter: 0 }[season],
    owl: wet || season === 'summer' ? 0 : night * (season === 'winter' ? 1 : 0.5),
    water: nearWater(x) * (season === 'winter' ? 0.5 : 1),
    wind: weather === 'storm' ? 0 : { spring: 0.6, summer: 0.4, autumn: 0.85, winter: 0.9 }[season],
    drips: 0,
  };
}

/** Seconds until the next time, about: the less there is of it, the longer. */
const wait = (from: number, to: number, much: number) => (from + Math.random() * (to - from)) / Math.max(0.25, much);
const between = (from: number, to: number) => from + Math.random() * (to - from);

export class Ambience {
  readonly #audio: AudioContext;
  readonly #out: GainNode;
  #mix: Mix = { ...SILENT };
  #winter = false;
  readonly #next = new Map<Layer, number>();
  readonly #beds: { water: GainNode; wind: GainNode; air: GainNode };
  readonly #noise: AudioBuffer;
  #version = versions();
  #timer: ReturnType<typeof setInterval>;

  constructor(audio: AudioContext, out: AudioNode) {
    this.#audio = audio;
    this.#out = audio.createGain();
    this.#out.connect(out);
    this.#noise = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate);
    const samples = this.#noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    // Three sounds that never stop, silent until there is something of them: water, wind, and the air of the cave.
    this.#beds = { water: this.#bed('lowpass', 520, 0.6, 0.23, 160), wind: this.#bed('bandpass', 380, 0.8, 0.07, 150), air: this.#bed('lowpass', 170, 0.5, 0.05, 40) };
    this.#timer = setInterval(() => this.#step(), 400);
  }
  /** One owl's call now, of the kind asked for: for comparing them by ear (a test home's Scenes). */
  owl(kind: Owl): void {
    owlCall(this.#audio, this.#out, kind, this.#audio.currentTime + 0.05, 0.035, 0);
  }
  stop(): void {
    clearInterval(this.#timer);
    this.#out.disconnect();
  }
  /** How much of each there is from now on. It changes slowly. */
  set(mix: Mix, winter = false): void {
    this.#mix = mix;
    this.#winter = winter;
    const now = this.#audio.currentTime;
    this.#beds.water.gain.setTargetAtTime(0.006 * mix.water, now, 1); // hardly there: a pond lies still
    this.#beds.wind.gain.setTargetAtTime(0.03 * mix.wind, now, 2);
    this.#beds.air.gain.setTargetAtTime(0.025 * mix.drips, now, 1);
  }
  /** Noise through a filter that drifts up and down. */
  #bed(type: BiquadFilterType, hz: number, q: number, pace: number, far: number): GainNode {
    const audio = this.#audio, noise = audio.createBufferSource(), filter = audio.createBiquadFilter(), loud = audio.createGain(), swell = audio.createOscillator(), much = audio.createGain();
    noise.buffer = this.#noise;
    noise.loop = true;
    [filter.type, filter.frequency.value, filter.Q.value] = [type, hz, q];
    [swell.frequency.value, much.gain.value] = [pace, far];
    loud.gain.value = 0;
    swell.connect(much).connect(filter.frequency);
    noise.connect(filter).connect(loud).connect(this.#out);
    noise.start(0, Math.random() * 3);
    swell.start();
    return loud;
  }
  #step(): void {
    const audio = this.#audio, now = audio.currentTime;
    if (audio.state !== 'running') return;
    for (const layer of LAYERS) {
      const much = this.#mix[layer];
      if (much < 0.05) {
        this.#next.delete(layer);
        continue;
      }
      // a drop does not greet whoever comes into the cave
      let at = this.#next.get(layer) ?? now + (layer === 'drips' ? between(8, 25) : between(0.3, 2.5));
      if (at < now + 0.6) {
        at = Math.max(at, now + 0.05);
        at += this.#event(layer, at, much);
      }
      this.#next.set(layer, at);
    }
  }
  /** One small thing of this layer. Gives the seconds until the next. */
  #event(layer: Layer, at: number, much: number): number {
    switch (layer) {
      case 'birds':
        this.#bird(at, much);
        return wait(3.5, 9, much);
      case 'crickets': {
        // a chirp is a few very short pulses; one cricket answers another from the other side
        const side = Math.random() < 0.5 ? -0.5 : 0.55, hz = side < 0 ? 4100 : 4550;
        for (let k = 0; k < 3; k++) this.#tone(at + k * 0.055, hz, hz, 0.035, 0.012 * much, side, 0.008);
        return between(0.55, 1.3) + (Math.random() < 0.08 ? between(3, 7) : 0);
      }
      case 'owl':
        owlCall(this.#audio, this.#out, OWL_IN_GAME, at, 0.035 * much, between(-0.6, 0.6)); // owl.ts
        return between(30, 80);
      case 'water':
        if (Math.random() < 0.55) {
          const hz = between(520, 900);
          this.#tone(at, hz, hz * 1.8, 0.07, 0.014 * much, between(-0.4, 0.4), 0.008); // a drop, or a fish
        } else this.#rustle(at, between(0.25, 0.45), 600, 'lowpass', 0.016 * much); // a small lap against the bank
        return wait(2.5, 8, much);
      case 'wind':
        // in winter the bare branches whistle a little
        if (this.#winter) this.#tone(at, between(650, 800), between(760, 920), between(2.5, 4), 0.004 * much, between(-0.5, 0.5), 1.4);
        else this.#rustle(at, between(3, 5), 450, 'bandpass', 0.028 * much);
        return between(8, 18);
      case 'drips':
        this.#drop(at);
        return between(30, 70);
    }
  }
  /**
   * A drop: it strikes, and the bubble it makes sings for a twentieth of a second, rising. The stone answers once, much
   * quieter and duller, and that is all. Three kinds of drop, never the same twice running.
   */
  #drop(at: number): void {
    const side = between(-0.6, 0.6), v = shift(), pitch = v.pitch * between(0.82, 1.2), loud = between(0.022, 0.038) * v.loud, far = this.#audio.createBiquadFilter();
    far.type = 'lowpass';
    far.frequency.value = 1400;
    far.connect(this.#out);
    const kind = this.#version('drip', 3), echo = between(0.22, 0.34);
    for (const [wait, much, into] of [[0, 1, this.#out], [echo, 0.16, far]] as const) {
      const when = at + wait, l = loud * much;
      if (kind === 0) {
        this.#rustle(when, 0.008, 3700 * pitch, 'highpass', l * 0.8, side, into);
        this.#tone(when + 0.022, 640 * pitch, 1700 * pitch, 0.055 * v.long, l, side, 0.004, into);
      } else if (kind === 1) {
        this.#tone(when, 1000 * pitch, 2300 * pitch, 0.045 * v.long, l, side, 0.003, into); // plink
      } else {
        this.#rustle(when, 0.012, 2500 * pitch, 'bandpass', l * 0.7, side, into);
        this.#tone(when + 0.015, 340 * pitch, 920 * pitch, 0.08 * v.long, l * 1.2, side, 0.006, into); // a deep plop
      }
    }
  }
  #bird(at: number, much: number): void {
    const side = between(-0.7, 0.7), loud = 0.06 * much * between(0.7, 1), base = between(2000, 2900), kind = Math.floor(Math.random() * (this.#winter ? 1 : 4));
    if (kind === 0) {
      for (let k = 0, n = 2 + Math.floor(Math.random() * 2); k < n; k++) this.#tone(at + k * 0.22, base * 1.12, base, 0.12, loud, side, 0.02); // tee, tee
    } else if (kind === 1) {
      for (let k = 0; k < 7; k++) this.#tone(at + k * 0.065, base * (k % 2 ? 1.18 : 1.05), base, 0.045, loud * 0.8, side, 0.01); // a trill
    } else if (kind === 2) {
      this.#tone(at, base, base * 1.25, 0.16, loud, side, 0.03); // twee-oo
      this.#tone(at + 0.26, base * 1.15, base * 0.85, 0.3, loud, side, 0.05);
    } else {
      // a slower, lower one with three notes
      [0.62, 0.7, 0.56].forEach((k, i) => this.#tone(at + i * 0.3, base * k, base * k * 1.02, 0.2, loud * 1.3, side, 0.04));
    }
  }
  #pan(side: number, into: AudioNode): AudioNode {
    const pan = this.#audio.createStereoPanner();
    pan.pan.value = side;
    pan.connect(into);
    return pan;
  }
  #tone(at: number, from: number, to: number, long: number, loud: number, side: number, attack: number, into: AudioNode = this.#out): void {
    const o = this.#audio.createOscillator(), shape = this.#audio.createGain();
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + long);
    shape.gain.setValueAtTime(0, at);
    shape.gain.linearRampToValueAtTime(loud, at + attack);
    shape.gain.exponentialRampToValueAtTime(loud * 0.01, at + long);
    shape.gain.linearRampToValueAtTime(0, at + long + 0.02);
    o.connect(shape).connect(this.#pan(side, into));
    o.start(at);
    o.stop(at + long + 0.03);
  }
  #rustle(at: number, long: number, hz: number, type: BiquadFilterType, loud: number, side = 0, into: AudioNode = this.#out): void {
    const noise = this.#audio.createBufferSource(), filter = this.#audio.createBiquadFilter(), shape = this.#audio.createGain();
    noise.buffer = this.#noise;
    [filter.type, filter.frequency.value, filter.Q.value] = [type, hz, 0.9];
    shape.gain.setValueAtTime(0, at);
    shape.gain.linearRampToValueAtTime(loud, at + long * 0.4);
    shape.gain.linearRampToValueAtTime(0, at + long);
    noise.connect(filter).connect(shape).connect(this.#pan(side, into));
    noise.start(at, Math.random() * (4 - Math.min(long, 3.5)));
    noise.stop(at + long + 0.02);
  }
}
