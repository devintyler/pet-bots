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
import { panOf, wantsWaking } from '../sounds.ts';
import type { From } from '../sounds.ts';
import { Music } from '../tunes.ts';
import { babble } from '../babble.ts';
import type { Voice } from '../babble.ts';
import { puff, speak } from '../voices.ts';
import { isMovement, playMove } from '../move-sounds.ts';
import type { Heard } from '../../shared/drawing.ts';
import type { FireKind } from './fires.ts';

const between = (from: number, to: number) => from + Math.random() * (to - from);
/** Movements whose sound is a low thump (home/move-sounds.ts): not played inside the tree. */
const THUMPS = new Set(['tap', 'stomp', 'thud', 'flop', 'bump']);
export type Place = 'outside' | 'inside';

export class TreeSound {
  /**
   * In the game the tree uses the game's sound (home/sounds.ts): only the fire, the door and the whoosh are made here, into
   * the game's slider for the place. The look page has a sound of its own, with the glade, music and creatures.
   */
  readonly game: (() => { audio: AudioContext; out: AudioNode } | null) | null;
  constructor(game: (() => { audio: AudioContext; out: AudioNode } | null) | null = null) {
    this.game = game;
  }
  #audio: AudioContext | null = null;
  #around: GainNode | null = null;
  #fire: GainNode | null = null;
  #ambience: Ambience | null = null;
  #noise: AudioBuffer | null = null;
  #bed: { low: BiquadFilterNode; level: GainNode; swell: GainNode; breath: GainNode; hiss: GainNode } | null = null;
  #room: GainNode | null = null; // into the small echo of a wooden hollow
  #crackle: GainNode | null = null; // the crackles, on their own: they must be heard over the rumble
  #voices: GainNode | null = null; // creatures: what they say
  #things: GainNode | null = null; // creatures: how they move
  #heard: GainNode | null = null; // how much of voices and moves goes into the hollow's echo: inside only
  #music: Music | null = null;
  #lately = new Map<string, number>();
  #kind: FireKind = 0;
  #place: Place = 'outside';
  #hour: Hour = 'day';
  #loud = 1; // how near the fire is to the view
  #muted = false;
  #quieter = 1; // the fire, lower on a phone (set when the sound is made)
  #shown = true;
  #inside = { building: 0, asleep: 0 };
  #next = { pop: 0, snore: 0 };
  #timer: ReturnType<typeof setInterval> | null = null;
  /** The bytes this holds, for the memory count. */
  bytes = 0;

  /** Called from a touch: phones allow sound only after one. Also wakes a context that the phone has stopped. */
  wake(): Promise<void> {
    if (this.game) {
      if (!this.#audio && this.game()) this.#make();
      return Promise.resolve(); // the game wakes its own sound
    }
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
  /** The loudest sample just now, 0 to 1: for checking that a crackle stands out of the rumble. */
  peak(): number {
    if (!this.#probe) this.peek();
    if (!this.#probe) return -1;
    const data = new Float32Array(this.#probe.fftSize);
    this.#probe.getFloatTimeDomainData(data);
    return data.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  }
  #probe: AnalyserNode | null = null;
  /** Records the fire and the door (not music or creatures) for some seconds, for comparing with a recording; nobody else asks. */
  record(seconds: number): Promise<Float32Array> {
    const audio = this.#audio!, taker = audio.createScriptProcessor(4096, 1, 1), parts: Float32Array[] = [], want = seconds * audio.sampleRate;
    let got = 0;
    return new Promise((done) => {
      taker.onaudioprocess = (e) => {
        if (got >= want) return;
        parts.push(e.inputBuffer.getChannelData(0).slice());
        got += 4096;
        if (got < want) return;
        (this.#around!.disconnect(taker), taker.disconnect());
        const all = new Float32Array(got);
        parts.reduce((at, p) => (all.set(p, at), at + p.length), 0);
        done(all);
      };
      this.#around!.connect(taker);
      taker.connect(audio.destination); // it runs only when it leads somewhere; its own output is silence
    });
  }
  get muted(): boolean {
    return this.#muted;
  }
  mute(on: boolean): void {
    this.#muted = on;
    if (this.game) return;
    if (on) this.#audio?.suspend();
    else void this.wake();
  }
  /** Out of sight, all is quiet. */
  shown(yes: boolean): void {
    this.#shown = yes;
    if (this.game) return;
    if (!yes) this.#audio?.suspend();
    else if (!this.#muted) void this.wake();
  }

  #make(): void {
    const game = this.game?.() ?? null, audio = (this.#audio = game?.audio ?? new AudioContext());
    const kind = kindOf(navigator.userAgent, navigator.maxTouchPoints), kept = readLevels(localStorage.getItem('mixer'));
    // the fire was still too loud on the owner's phone (round 5): about 8 dB lower there, 3 dB on a computer
    this.#quieter = kind === 'iPhone' || matchMedia('(pointer: coarse)').matches ? 0.4 : 0.7;
    // as home/sounds.ts: steps of loudness, squared. In the game its sliders are already on the way out.
    const level = (c: 'overall' | 'around' | 'music' | 'voices' | 'things') => (game ? 1 : (kept[c] ?? DEFAULTS[kind][c] / 100) ** 2);
    const overall = audio.createGain();
    overall.gain.value = level('overall');
    overall.connect(game?.out ?? outputOf(audio));
    this.#around = audio.createGain();
    this.#around.gain.value = level('around');
    this.#around.connect(overall);
    this.#noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const samples = this.#noise.getChannelData(0);
    for (let i = 0, last = 0; i < samples.length; i++) samples[i] = (last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02) * 7; // brown noise: soft, for a fire
    this.bytes += samples.byteLength;
    if (!game) {
      this.#ambience = new Ambience(audio, this.#around);
      this.bytes += audio.sampleRate * 4 * 4; // its own four seconds of noise
    }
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
    // a second layer: the breath of the flames, a wide band of air in the middle. It flutters at random, as the owner's
    // recording of a fire does: its loudness is moved by a noise slowed down to a few changes a second (round 4).
    const breathSource = audio.createBufferSource(), band = audio.createBiquadFilter(), breath = audio.createGain(), wave = audio.createGain();
    breathSource.buffer = this.#white();
    breathSource.loop = true;
    [band.type, band.frequency.value, band.Q.value] = ['bandpass', 850, 0.4];
    breath.gain.value = 0;
    wave.gain.value = 0.75;
    const flutter = audio.createBufferSource(), slow = audio.createBiquadFilter(), much = audio.createGain();
    flutter.buffer = this.#noise;
    flutter.loop = true;
    [slow.type, slow.frequency.value] = ['lowpass', 7];
    much.gain.value = 0.9;
    flutter.connect(slow).connect(much).connect(wave.gain);
    flutter.start(0, Math.random());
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
    this.#room.gain.value = 0.22;
    this.#fire.connect(this.#room).connect(echo).connect(dry).connect(this.#around);
    dry.gain.value = 1;
    this.#bed = { low, level: loud, swell, breath, hiss };
    this.#crackle = audio.createGain();
    this.#crackle.gain.value = 0;
    this.#crackle.connect(this.#around);
    this.#crackle.connect(this.#room);
    this.#timer = setInterval(() => this.#step(), 90);
    if (game) return this.#apply();
    // the game's own music, inside and out (home/tunes.ts): the tree is a part of the world like any other
    const music = audio.createGain();
    music.gain.value = level('music');
    music.connect(overall);
    this.#music = new Music(audio, music);
    // what the creatures say and how they move, as home/sounds.ts plays it; inside, with the echo of the small wooden room
    this.#voices = audio.createGain();
    this.#voices.gain.value = level('voices');
    this.#things = audio.createGain();
    this.#things.gain.value = level('things');
    this.#heard = audio.createGain();
    this.#heard.gain.value = 0;
    for (const bus of [this.#voices, this.#things]) (bus.connect(overall), bus.connect(this.#heard));
    this.#heard.connect(echo);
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
    this.#ambience?.set(inside ? SILENT : mixFor({ hour: this.#hour === 'day' ? 12 : this.#hour === 'dusk' ? 19.5 : 23, season: 'summer', weather: 'clear', cave: false, x: 0 }));
    this.#fire!.gain.setTargetAtTime(inside ? (0.18 + 0.3 * this.#loud) * this.#quieter : 0, now, 0.25);
    this.#crackle!.gain.setTargetAtTime(inside ? (0.6 + 0.4 * this.#loud) * this.#quieter : 0, now, 0.25);
    this.#heard?.gain.setTargetAtTime(inside ? 0.45 : 0, now, 0.3);
    this.#music?.hour(this.#hour === 'day' ? 13 : this.#hour === 'dusk' ? 19.5 : 23);
    // what each one is: a roar low and wide, a chimney's hollow draw, a bowl of embers hardly breathing, the hum of a wood
    // (the owner found the fire far too loud: now a quiet, low rumble, with a crackle only now and then). The first is made
    // after the owner's recording (round 4): its air and crackles kept, its deep roar left nearly out, so that it covers
    // nothing else.
    const [hz, level, breath, hiss] = [[200, 0.009, 0.011, 0.0009], [220, 0.01, 0.003, 0], [600, 0.004, 0.002, 0.0005], [190, 0.009, 0.0025, 0]][this.#kind];
    this.#bed.low.frequency.setTargetAtTime(hz, now, 0.1);
    this.#bed.level.gain.setTargetAtTime(level, now, 0.1);
    this.#bed.breath.gain.setTargetAtTime(breath, now, 0.1);
    this.#bed.hiss.gain.setTargetAtTime(hiss, now, 0.1);
  }

  #step(): void {
    const audio = this.#audio!, now = audio.currentTime;
    if (audio.state !== 'running' || this.#place !== 'inside') return;
    const n = this.#next;
    if (this.#kind === 0) {
      // the fire of the recording crackles all the time: about eight small clicks a second, now and then a few close
      // together, and their loudness spread widely, most of them tiny. Planned a little ahead of the next step.
      n.pop = Math.max(n.pop, now + 0.02);
      while (n.pop < now + 0.12) {
        this.#crackle0(n.pop);
        n.pop += Math.random() < 0.25 ? between(0.008, 0.04) : -Math.log(1 - Math.random()) / 13;
      }
    } else if (now > n.pop) {
      this.#pop(now + 0.02);
      n.pop = now + [0, between(2, 6), between(2, 6), between(1.5, 5)][this.#kind]; // a crackle now and then, not a stream
    }
    // (no log that settles with a low thump: the owner heard it as a thump now and then)
    if (this.#inside.asleep > 0 && now > n.snore) {
      this.#rustle(now + 0.05, 0.9, 520, 'bandpass', 0.02 * this.#loud, 0.3);
      this.#rustle(now + 1.7, 0.7, 480, 'bandpass', 0.014 * this.#loud, 0.3);
      n.snore = now + between(5, 9);
    }
    // (no low creak of the wood either: it was a second, softer thump)
  }
  /**
   * One crackle of the first fire: a click of one to six thousandths of a second, bright and wide, from anywhere between the
   * ears. Its loudness is spread over about 30 dB, as in the recording: four in ten barely there, one in twenty sharp.
   */
  #crackle0(at: number): void {
    const loud = 0.45 * 10 ** -(Math.random() ** 0.8 * 1.6);
    this.#click(at, between(0.001, 0.006), between(1500, 7000), loud, between(-0.7, 0.7), 0.6);
    if (loud > 0.3 && Math.random() < 0.15) this.#snap(at + 0.01, loud * 0.8, between(-0.5, 0.5));
  }
  /** A small crackle, as this fire makes it. */
  #pop(at: number): void {
    const k = this.#kind, loud = between(0.2, 0.42); // well above the rumble, and bright enough for a phone's small speaker
    if (k === 0) {
      // wood crackles in little bursts: a few clicks of a few thousandths of a second, close together, each from its own side
      const clicks = 2 + Math.floor(Math.random() * 5), side = between(-0.6, 0.6);
      for (let i = 0, t = at; i < clicks; i++, t += between(0.008, 0.045)) this.#click(t, between(0.003, 0.008), between(2500, 6500), loud * between(0.6, 1.4), side + between(-0.15, 0.15));
      if (Math.random() < 0.06) this.#snap(at + 0.05, loud * 1.6, side); // seldom, one sharp snap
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
  #click(at: number, long: number, hz: number, loud: number, pan: number, q = 1.4): void {
    const audio = this.#audio!, noise = audio.createBufferSource(), filter = audio.createBiquadFilter(), shape = audio.createGain(), side = audio.createStereoPanner();
    noise.buffer = this.#white();
    [filter.type, filter.frequency.value, filter.Q.value] = ['bandpass', hz, q];
    shape.gain.setValueAtTime(loud, at);
    shape.gain.exponentialRampToValueAtTime(loud * 0.01, at + long);
    side.pan.value = Math.max(-1, Math.min(1, pan));
    noise.connect(filter).connect(shape).connect(side).connect(this.#crackle!);
    noise.start(at, Math.random() * 0.9);
    noise.stop(at + long + 0.01);
  }
  /** A snap: a sharp click with a short ring of the wood after it. */
  #snap(at: number, loud: number, pan: number): void {
    this.#click(at, 0.008, 3000, loud, pan);
    this.#tone(at, 1250, 900, 0.05, loud * 0.25, 0.001, 'triangle');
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

  // ---- the creatures, as the game plays them (home/sounds.ts), inside with the hollow's echo
  #placed(bus: GainNode, from: From, loud: number): AudioNode {
    const audio = this.#audio!, gain = audio.createGain(), pan = audio.createStereoPanner();
    gain.gain.value = loud * (0.25 + 0.75 * from.near);
    pan.pan.value = panOf(from.side);
    gain.connect(pan).connect(bus);
    setTimeout(() => gain.disconnect(), 6000);
    return gain;
  }
  /** A creature says something, from where it is on the screen. */
  say(words: string, voice: Voice, from: From, who: string): void {
    if (!this.awake) return;
    speak(this.#audio!, this.#placed(this.#voices!, from, 0.5), voice, babble(words, voice, 'happy', who), this.#audio!.currentTime + 0.02);
  }
  /** What the stage hears a creature do: steps, a turn, a landing, and how it moves (home/move-sounds.ts). */
  noise({ what, id, strength }: Heard, from: From): void {
    if (!this.awake) return;
    const audio = this.#audio!, now = audio.currentTime, key = `${what} ${id}`;
    if (now - (this.#lately.get(key) ?? -9) < 0.07) return;
    this.#lately.set(key, now);
    const out = this.#placed(this.#things!, from, 0.35 * (0.3 + 0.7 * strength));
    const soft = (hz: number, long: number, loud: number) => puff(audio, out, now, { long, hz: hz * between(0.92, 1.08), loud });
    // The thump the owner kept hearing inside (round 4, found by logging every sound with its level): an idle creature's
    // `tap`, a foot on the floor, a sine falling from 170 to 75 Hz and the loudest low sound in the tree by far. Its kin
    // fall as low. In the tree they are the soft pad of a step instead; the glade keeps them (home/move-sounds.ts).
    if (THUMPS.has(what)) return soft(420, 0.05, 0.22);
    if (isMovement(what)) return playMove(audio, out, what, id);
    if (what === 'step') soft(420, 0.05, 0.22); // a soft pad, as the game's
    else if (what === 'turn') soft(1700, 0.12, 0.08);
    else if (what === 'land' || what === 'hop') soft(300, 0.1, 0.4);
  }

  // ---- a room opening and closing (round 5)
  /**
   * A soft whoosh as a room comes close or goes back: air through a filter that rises as it opens (falls as it closes) and
   * passes from one ear to the other, as if the room turned round to face you. Half a second, as long as the view takes.
   */
  turn(opening: boolean): void {
    const audio = this.#audio;
    if (!audio || !this.awake) return;
    const at = audio.currentTime + 0.01, long = 0.55, air = audio.createBufferSource(), band = audio.createBiquadFilter(), shape = audio.createGain(), side = audio.createStereoPanner();
    air.buffer = this.#white();
    [band.type, band.Q.value] = ['bandpass', 1.2];
    const [from, to] = opening ? [380, 1500] : [1500, 380];
    band.frequency.setValueAtTime(from, at);
    band.frequency.exponentialRampToValueAtTime(to, at + long);
    shape.gain.setValueAtTime(0, at);
    shape.gain.linearRampToValueAtTime(0.08, at + long * 0.4); // swells, and dies away: a little above the fire's crackles
    shape.gain.linearRampToValueAtTime(0, at + long);
    side.pan.setValueAtTime(opening ? -0.5 : 0.5, at);
    side.pan.linearRampToValueAtTime(opening ? 0.5 : -0.5, at + long);
    air.connect(band).connect(shape).connect(side).connect(this.#around!);
    air.start(at, Math.random() * 0.4);
    air.stop(at + long + 0.02);
  }

  // ---- the door, heard from where you stand: knocking, the creak of opening, the thud of shutting
  /** A short touch on the door only knocks. */
  knock(): void {
    const audio = this.#audio;
    if (!audio || !this.awake) return;
    const now = audio.currentTime + 0.01;
    for (const wait of [0, 0.17]) {
      // knuckles on wood: the rap, and a little of the door's body; no booming
      this.#wood(now + wait, 520, 0.06, 0.035, 5);
      this.#wood(now + wait, 1300, 0.025, 0.03, 3);
    }
  }
  /** The door swings open: a creak that rises, then warm air. */
  creak(seconds: number): void {
    const audio = this.#audio;
    if (!audio || !this.awake) return;
    const now = audio.currentTime + 0.02;
    this.#wood(now, 1400, 0.02, 0.025, 2); // the latch
    this.#bow(now + 0.05, 150, 260, seconds, 0.05);
    this.#bow(now + 0.15, 210, 330, seconds * 0.9, 0.03);
  }
  /** The door shuts behind you. */
  thud(): void {
    const audio = this.#audio;
    if (!audio || !this.awake) return;
    const at = audio.currentTime + 0.01;
    this.#wood(at, 340, 0.1, 0.035, 4); // the door meets its frame, lightly
    this.#wood(at + 0.05, 1500, 0.02, 0.025, 2); // the latch falls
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
    shape.gain.linearRampToValueAtTime(loud * 0.6, at + long * 0.2);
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
