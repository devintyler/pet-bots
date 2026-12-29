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
  #bed: { low: BiquadFilterNode; level: GainNode; swell: GainNode; breath: GainNode; hiss: GainNode } | null = null;
  #room: GainNode | null = null; // into the small echo of a wooden hollow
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
    // a second layer: the breath of the flames, a band in the middle that swells unevenly (two slow waves that never meet)
    const breathSource = audio.createBufferSource(), band = audio.createBiquadFilter(), breath = audio.createGain(), wave = audio.createGain();
    breathSource.buffer = this.#noise;
    breathSource.loop = true;
    [band.type, band.frequency.value, band.Q.value] = ['bandpass', 420, 0.7];
    breath.gain.value = 0;
    wave.gain.value = 0.7;
    for (const [hz, much] of [[0.23, 0.22], [0.61, 0.12]] as const) {
      const o = audio.createOscillator(), d = audio.createGain();
      o.frequency.value = hz;
      d.gain.value = much;
      o.connect(d).connect(wave.gain);
      o.start();
    }
    breathSource.connect(band).connect(breath).connect(wave).connect(this.#fire);
    breathSource.start(0, Math.random() * 1.5);
    // and a third: the faint hiss of sap and gas, high and very soft
    const hissSource = audio.createBufferSource(), high = audio.createBiquadFilter(), hiss = audio.createGain();
    hissSource.buffer = this.#white();
    hissSource.loop = true;
    [high.type, high.frequency.value] = ['highpass', 4200];
    hiss.gain.value = 0;
    hissSource.connect(high).connect(hiss).connect(this.#fire);
    hissSource.start();
    // inside the tree, everything of the fire and the rooms gets a short warm echo, as in a small room of wood
    const echo = audio.createConvolver(), dry = audio.createGain();
    echo.buffer = this.#hollowEcho();
    this.bytes += echo.buffer.length * 2 * 4;
    this.#room = audio.createGain();
    this.#room.gain.value = 0.32;
    this.#fire.connect(this.#room).connect(echo).connect(dry).connect(this.#around);
    dry.gain.value = 1;
    this.#bed = { low, level: loud, swell, breath, hiss };
    this.#timer = setInterval(() => this.#step(), 90);
    this.#apply();
  }

  /** White noise for the hiss and the clicks of a crackle (the brown one is too soft for them). */
  #whiteBuffer: AudioBuffer | null = null;
  #white(): AudioBuffer {
    if (this.#whiteBuffer) return this.#whiteBuffer;
    const audio = this.#audio!, b = (this.#whiteBuffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.bytes += d.byteLength;
    return b;
  }
  /** The echo of the hollow: half a second of noise that dies away, duller as it goes, a little different in each ear. */
  #hollowEcho(): AudioBuffer {
    const audio = this.#audio!, long = Math.floor(audio.sampleRate * 0.55), b = audio.createBuffer(2, long, audio.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0, last = 0; i < long; i++) {
        const t = i / long, dull = 0.25 + 0.7 * t; // later reflections lose their highs: wood swallows them
        last = last * dull + (Math.random() * 2 - 1) * (1 - dull);
        d[i] = last * (1 - t) ** 2.4 * (i < 120 ? i / 120 : 1);
      }
    }
    return b;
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
    const [hz, level, breath, hiss] = [[900, 0.055, 0.05, 0.006], [260, 0.075, 0.07, 0.003], [1500, 0.012, 0.015, 0.004], [190, 0.08, 0.04, 0.002]][this.#kind];
    this.#bed.low.frequency.setTargetAtTime(hz, now, 0.1);
    this.#bed.level.gain.setTargetAtTime(level, now, 0.1);
    this.#bed.breath.gain.setTargetAtTime(breath, now, 0.1);
    this.#bed.hiss.gain.setTargetAtTime(hiss, now, 0.1);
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
      // wood crackles in little bursts: a few clicks of a few thousandths of a second, close together, each from its own side
      const clicks = 2 + Math.floor(Math.random() * 5), side = between(-0.6, 0.6);
      for (let i = 0, t = at; i < clicks; i++, t += between(0.008, 0.045)) this.#click(t, between(0.002, 0.006), between(2200, 6000), loud * between(0.6, 1.6), side + between(-0.15, 0.15));
      if (Math.random() < 0.12) this.#snap(at + 0.05, loud * 2.2, side); // now and then one sharp snap
    } else if (k === 1) {
      this.#rustle(at, between(0.03, 0.07), between(700, 1500), 'bandpass', loud * 0.8, 0);
    } else if (k === 2) {
      this.#tone(at, between(1800, 3200), between(1500, 2600), between(0.15, 0.35), loud * 0.5, 0.002); // the iron ticking as it cools
      if (Math.random() < 0.5) this.#rustle(at + 0.02, 0.012, 5000, 'highpass', loud * 0.6, 0);
    } else {
      this.#tone(at, between(300, 480), between(200, 300), 0.07, loud * 1.2, 0.003, 'triangle'); // a woody tock
      this.#rustle(at, 0.02, 900, 'bandpass', loud * 0.7, 0);
      if (Math.random() < 0.4) this.#click(at + 0.03, 0.004, 3500, loud * 0.8, between(-0.4, 0.4));
    }
  }
  /** One click of a crackle: a few thousandths of a second of noise, placed left or right. */
  #click(at: number, long: number, hz: number, loud: number, pan: number): void {
    const audio = this.#audio!, noise = audio.createBufferSource(), filter = audio.createBiquadFilter(), shape = audio.createGain(), side = audio.createStereoPanner();
    noise.buffer = this.#white();
    [filter.type, filter.frequency.value, filter.Q.value] = ['bandpass', hz, 1.4];
    shape.gain.setValueAtTime(loud, at);
    shape.gain.exponentialRampToValueAtTime(loud * 0.01, at + long);
    side.pan.value = Math.max(-1, Math.min(1, pan));
    noise.connect(filter).connect(shape).connect(side).connect(this.#out());
    noise.start(at, Math.random() * 0.9);
    noise.stop(at + long + 0.01);
  }
  /** A snap: a sharp click with a short ring of the wood after it. */
  #snap(at: number, loud: number, pan: number): void {
    this.#click(at, 0.008, 3000, loud, pan);
    this.#tone(at, 1250, 900, 0.05, loud * 0.25, 0.001, 'triangle');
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
    for (const wait of [0, 0.17]) {
      // knuckles on thick wood: a dull thump, the body of the door answering, and the rap itself
      this.#door(now + wait, 120, 0.18, 0.08);
      this.#wood(now + wait, 260, 0.09, 0.09, 6);
      this.#wood(now + wait, 880, 0.03, 0.05, 3);
    }
  }
  /** The door swings open: a creak that rises, then warm air. */
  creak(seconds: number): void {
    const audio = this.#audio;
    if (!audio || !this.awake) return;
    const now = audio.currentTime + 0.02;
    this.#door(now, 95, 0.3, 0.1);
    this.#wood(now, 600, 0.02, 0.05, 2); // the latch
    this.#bow(now + 0.05, 150, 260, seconds, 0.05);
    this.#bow(now + 0.15, 210, 330, seconds * 0.9, 0.03);
  }
  /** The door shuts behind you. */
  thud(): void {
    const audio = this.#audio;
    if (!audio || !this.awake) return;
    const at = audio.currentTime + 0.01;
    this.#door(at, 90, 0.35, 0.2);
    this.#wood(at, 180, 0.16, 0.14, 4);
    this.#wood(at + 0.06, 1400, 0.025, 0.05, 2); // the latch falls
  }
  /** Wood struck: noise through a ringing filter, short. `q` is how much it rings. */
  #wood(at: number, hz: number, long: number, loud: number, q: number): void {
    const audio = this.#audio!, noise = audio.createBufferSource(), f = audio.createBiquadFilter(), shape = audio.createGain();
    noise.buffer = this.#white();
    [f.type, f.frequency.value, f.Q.value] = ['bandpass', hz, q];
    shape.gain.setValueAtTime(loud * 3, at);
    shape.gain.exponentialRampToValueAtTime(0.001, at + long);
    noise.connect(f).connect(shape).connect(this.#around!);
    noise.start(at, Math.random() * 0.9);
    noise.stop(at + long + 0.02);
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
    // a hinge does not slide, it sticks and slips: the sound comes in grains, quicker as it turns faster
    const grain = audio.createGain(), wob = audio.createOscillator(), wobDepth = audio.createGain();
    grain.gain.value = 0.55;
    wob.type = 'square';
    wob.frequency.setValueAtTime(18, at);
    wob.frequency.linearRampToValueAtTime(34, at + long * 0.6);
    wob.frequency.linearRampToValueAtTime(12, at + long);
    wobDepth.gain.value = 0.45;
    wob.connect(wobDepth).connect(grain.gain);
    o.connect(f).connect(grain).connect(shape).connect(this.#around!);
    o.start(at);
    wob.start(at);
    o.stop(at + long + 0.05);
    wob.stop(at + long + 0.05);
  }
}
