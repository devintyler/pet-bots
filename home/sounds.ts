// Everything that can be heard: the voices, the small noises of steps, landings and things, and by way of ambience.ts,
// tunes.ts and move-sounds.ts the sound of the place, its music, and how somebody moves. Quiet ones.
import type { Weather } from '../shared/sky.ts';
import type { Heard } from '../shared/drawing.ts';
import type { ItemRecord } from '../shared/item.ts';
import type { Season } from '../shared/season.ts';
import type { Feel } from '../shared/verbs.ts';
import { jingleLength, playJingle } from './ceremony/jingle.ts';
import type { Jingle } from './ceremony/jingle.ts';
import { babble } from './babble.ts';
import { heartNotes } from './heart-notes.ts';
import type { Voice } from './babble.ts';
import { Ambience, SILENT, mixFor } from './ambience.ts';
/** Movements whose sound is a low thump (home/move-sounds.ts): inside the old tree a soft step instead. */
const THUMPS = new Set(['tap', 'stomp', 'thud', 'flop', 'bump']);
import type { Where } from './ambience.ts';
import type { Owl } from './owl.ts';
import { GAPS, isMovement, playMove } from './move-sounds.ts';
import type { Channel } from './mixer.ts';
import { outputOf } from './output.ts';
import { farewellNotes, playFarewell, playWhirl } from './music.ts';
import { Music } from './tunes.ts';
import { shift, versions } from './vary.ts';
import { puff, speak } from './voices.ts';

/** What the stone in the cave says again: after how many seconds, how loud, and how many halftones lower. The page shows a bubble for each. */
export const ECHOES = [{ wait: 1, loud: 0.62, lower: 4 }, { wait: 2.1, loud: 0.42, lower: 6 }, { wait: 3.1, loud: 0.25, lower: 8 }] as const;
/** The cave answers everybody softly: so much of their sound goes into its room, which dies away in so many seconds. */
export const CAVE = { much: 0.55, seconds: 1.5 } as const;
/** How loud the interface is beside everything else: a press about as loud as a soft bell of the shop. */
const UI = 0.35;
/** From where it sounds: -1 is the left edge of the screen, 1 the right one; `near` is 1 close by and 0 far away. */
export type From = { side: number; near: number };
/**
 * How far to the left or right it is heard, -1 to 1. More than the place on the screen: ears notice a small difference
 * between the two sides hardly at all, and half way to the edge should already be clearly on that side.
 */
export const panOf = (side: number): number => Math.sign(side) * Math.min(0.85, Math.abs(side) ** 0.7);
/** Across the screen, what is away from the middle is a little quieter too. */
export const loudOf = ({ side, near }: From): number => (0.15 + 0.85 * near) * (1 - 0.15 * Math.min(1, Math.abs(side)));

/** Anything that is not running wants waking: iOS also says "interrupted", after a call or another app. */
export const wantsWaking = (state: string): boolean => state !== 'running' && state !== 'closed';

export class Sounds {
  #audio: AudioContext | null = null;
  /** One gain for every slider of the mixer; `overall` is behind all the others. */
  #buses: Record<Exclude<Channel, 'ui' | 'hints'>, GainNode> | null = null;
  #levels: Record<Channel, number> = { overall: 1, music: 1, around: 1, voices: 1, things: 1, ui: 1, hints: 1 };
  #endMusic: (() => void) | null = null;
  #lately = new Map<string, number>();
  #version = versions();
  /** Whether a soft body is heard when it rolls about: the switch in the mixer. */
  bubbles = true;
  #sky: Weather = 'clear';
  #cave = false;
  #ui: GainNode | null = null; // the interface (ui/sound.ts), with a room of its own, not the cave's
  #room: GainNode | null = null; // what goes into the cave's reverb; silent outside
  #outdoors: { of: Weather; stop: () => void } | null = null;
  #music: Music | null = null;
  #ambience: Ambience | null = null;

  /** Phones allow sound only after a first touch, so this has to be called from one. */
  wake(): Promise<void> {
    if (!this.#audio) {
      const audio = (this.#audio = new AudioContext()), gain = () => audio.createGain();
      const overall = gain();
      overall.connect(outputOf(audio));
      this.#buses = { overall, music: gain(), around: gain(), voices: gain(), things: gain() };
      for (const [channel, bus] of Object.entries(this.#buses)) if (channel !== 'overall') bus.connect(overall);
      this.#ui = gain();
      this.#ui.gain.value = UI;
      this.#ui.connect(overall);
      this.#room = gain();
      this.#room.gain.value = this.#cave ? CAVE.much : 0;
      this.#room.connect(roomOf(audio)).connect(overall);
      for (const channel of ['voices', 'things'] as const) this.#buses[channel].connect(this.#room);
      for (const [channel, level] of Object.entries(this.#levels)) this.level(channel as Channel, level);
      this.#music = new Music(audio, this.#buses.music);
      this.#ambience = new Ambience(audio, this.#buses.around);
    }
    // Refused where this was no touch that the browser counts: the next one asks again.
    const awake = wantsWaking(this.#audio.state) ? this.#audio.resume().catch(() => {}) : Promise.resolve();
    this.weather(this.#sky); // it may have begun before the first touch
    return awake;
  }
  /** One owl's call now, as loud as at the deepest night (owl.ts): for comparing the kinds in a test home. */
  owl(kind: Owl): void {
    this.#ambience?.owl(kind);
  }
  sleep(): void {
    this.#audio?.suspend();
  }
  /** What the browser says of the sound; nothing before the first touch. */
  get state(): string | undefined {
    return this.#audio?.state;
  }
  get awake(): boolean {
    return this.#audio?.state === 'running';
  }
  /** One slider of the mixer, 1 is 100 %. Ears hear steps of loudness, not of strength: squared, the slider feels even. */
  level(channel: Channel, level: number): void {
    this.#levels[channel] = level;
    if (channel !== 'ui' && channel !== 'hints') this.#buses?.[channel].gain.setTargetAtTime(level ** 2, this.#audio!.currentTime, 0.05); // those two: `forUi`
  }
  /**
   * Where the view is and what time it is there: for the sound of the place and for which tune is played. Inside the old
   * tree (`tree`) the outdoors is silent; the music and the creatures go on, and home/tree/ adds the fire.
   */
  around(where: Where & { season: Season; tree?: boolean }): void {
    this.#music?.hour(where.hour);
    this.#cave = where.cave;
    this.inTree = !!where.tree;
    this.#room?.gain.setTargetAtTime(where.cave ? CAVE.much : 0, this.#audio!.currentTime, 0.2);
    this.#ambience?.set(where.tree ? SILENT : mixFor(where), where.season === 'winter');
  }
  /** Inside the old tree: no rain on the leaves, and no low thumps of feet (they were the thump the owner heard there). */
  inTree = false;
  /** For the tree's own sounds: the same sound, into the slider for the place's sounds. After the first touch. */
  get forTree(): { audio: AudioContext; out: AudioNode } | null {
    return this.#audio && this.#buses ? { audio: this.#audio, out: this.#buses.around } : null;
  }
  /** For the sounds of the interface; nothing while it is muted or before the first touch. `main`, `soft`: its two sliders. */
  get forUi(): { audio: AudioContext; out: AudioNode; main: number; soft: number } | null {
    return this.awake && this.#ui ? { audio: this.#audio!, out: this.#ui, main: this.#levels.ui ** 2, soft: this.#levels.hints ** 2 } : null;
  }
  /** Rain patters and a storm howls, softly and for as long as it lasts. Snow that only falls is not heard. */
  weather(sky: Weather): void {
    this.#sky = sky;
    if (!this.#audio || this.#outdoors?.of === sky) return;
    this.#outdoors?.stop();
    this.#outdoors = null;
    if (sky !== 'rain' && sky !== 'storm') return;
    const audio = this.#audio, noise = audio.createBufferSource(), filter = audio.createBiquadFilter(), loud = audio.createGain(), swell = audio.createOscillator(), much = audio.createGain();
    noise.buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
    const samples = noise.buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noise.loop = true;
    const storm = sky === 'storm';
    [filter.type, filter.frequency.value, filter.Q.value] = storm ? ['bandpass', 420, 1.2] : ['highpass', 2600, 0.4];
    // It comes up slowly, and the wind rises and falls.
    loud.gain.setValueAtTime(0, audio.currentTime);
    loud.gain.linearRampToValueAtTime(storm ? 0.09 : 0.022, audio.currentTime + 2);
    [swell.frequency.value, much.gain.value] = storm ? [0.13, 180] : [0.4, 250];
    swell.connect(much).connect(filter.frequency);
    noise.connect(filter).connect(loud).connect(this.#buses!.around);
    noise.start();
    swell.start();
    this.#outdoors = { of: sky, stop: () => {
      loud.gain.cancelScheduledValues(audio.currentTime);
      loud.gain.setTargetAtTime(0, audio.currentTime, 0.5);
      noise.stop(audio.currentTime + 2.5);
      swell.stop(audio.currentTime + 2.5);
    } };
  }
  say(words: string, voice: Voice, feel: Feel, from: From, who = ''): void {
    if (!this.awake) return;
    speak(this.#audio!, this.#place(from, 0.5, 'voices'), voice, babble(words, voice, feel, who), this.#audio!.currentTime + 0.02);
  }
  /**
   * The stone in the cave says it again (ECHOES). It is the same voice with the same melody, so that one hears who has called, but
   * lower and hollow, as out of a big pot, and every syllable leaves a trail behind.
   */
  echo(words: string, voice: Voice, feel: Feel, from: From, who: string): void {
    if (!this.awake) return;
    const audio = this.#audio!, said = babble(words, voice, feel, who), long = Math.max(0.3, ...said.map((x) => x.at + x.long));
    for (const { wait, loud, lower } of ECHOES) {
      const out = this.#place(from, loud, 'voices'), pot = audio.createBiquadFilter(), dull = audio.createBiquadFilter();
      Object.assign(pot, { type: 'peaking' });
      [pot.frequency.value, pot.Q.value, pot.gain.value] = [430, 2.5, 13]; // the hum of the hollow
      Object.assign(dull, { type: 'lowpass' });
      dull.frequency.value = 2100 - lower * 110;
      pot.connect(dull).connect(out);
      // The trail: what comes out goes round again, a little later, softer and duller each time.
      const later = audio.createDelay(0.5), again = audio.createGain(), round = audio.createBiquadFilter();
      Object.assign(round, { type: 'lowpass' });
      [later.delayTime.value, again.gain.value, round.frequency.value] = [0.15, 0.56, 1300];
      dull.connect(later).connect(round).connect(again).connect(later);
      again.connect(out);
      const deep = said.map((x) => ({ ...x, at: x.at * 1.12, long: x.long * 1.2, high: x.high * 2 ** (-lower / 12), mouth: x.mouth * 0.82 }));
      speak(audio, pot, voice, deep, audio.currentTime + wait);
      setTimeout(() => out.disconnect(), (wait + long * 1.3 + 2.5) * 1000); // the round would otherwise never end
    }
  }
  /** Music for somebody who leaves for good. */
  farewell(): void {
    if (!this.awake) return;
    this.#endMusic?.();
    this.#music?.quiet(Math.max(...farewellNotes().map((t) => t.at + t.long)));
    this.#endMusic = playFarewell(this.#audio!, this.#buses!.music, this.#audio!.currentTime + 0.3);
  }
  /** Music for two who whirl round each other. In seconds from now; `starts` may be behind us. */
  whirl(starts: number, swaps: number): void {
    if (!this.awake) return;
    this.#endMusic?.();
    this.#music?.quiet(Math.max(0, swaps) + 12);
    this.#endMusic = playWhirl(this.#audio!, this.#buses!.music, this.#audio!.currentTime + starts, swaps - starts);
  }
  /** The short music when a room in the old tree is done (ceremony/jingle.ts), from `starts` seconds from now. */
  jingle(which: Jingle, starts = 0): void {
    if (!this.awake) return;
    this.#endMusic?.();
    this.#music?.quiet(starts + jingleLength(which));
    this.#endMusic = playJingle(this.#audio!, this.#buses!.music, this.#audio!.currentTime + Math.max(0.03, starts), which);
  }
  /** Three soft bells: something is happening somewhere. */
  call(): void {
    if (!this.awake) return;
    const audio = this.#audio!, out = this.#place({ side: 0, near: 1 }, 0.3);
    [784, 988, 1175].forEach((hz, i) => (tone(audio, out, audio.currentTime + i * 0.16, hz, hz, 0.9, 0.22), tone(audio, out, audio.currentTime + i * 0.16, hz * 2.01, hz * 2.01, 0.5, 0.06)));
  }
  /** When one comes back to the page later, or something else begins. */
  hush(): void {
    this.#endMusic?.();
    this.#endMusic = null;
    this.#music?.quiet(0);
  }
  /** Something big is going on, or is over: the tune fades out for it. */
  hold(held: boolean): void {
    this.#music?.hold(held);
  }
  /** The page has gone out of sight, or is back. Nothing is made before the first touch. */
  shown(may: boolean): void {
    void (may ? this.#audio?.resume() : this.#audio?.suspend())?.catch(() => {});
  }
  /** The small bell of the shop. */
  bell(): void {
    if (!this.awake) return;
    const audio = this.#audio!, out = this.#place({ side: 0, near: 1 }, 0.35);
    for (const [hz, wait] of [[1760, 0], [1397, 0.13]]) for (const [k, loud, long] of [[1, 0.24, 0.9], [2.76, 0.07, 0.4], [5.4, 0.03, 0.2]]) tone(audio, out, audio.currentTime + wait, hz * k, hz * k, long, loud);
  }
  /** The moment a heart fills, a step higher for each heart: the notes are in heart-notes.ts. Soft bells, like the shop's. */
  heart(hearts: number, from: From): void {
    if (!this.awake) return;
    const audio = this.#audio!, out = this.#place(from, 0.5), start = audio.currentTime + 0.02;
    for (const n of heartNotes(hearts)) for (const [times, loud, long] of [[1, 1, 1], [2.76, 0.3, 0.45], [5.4, 0.12, 0.22]]) tone(audio, out, start + n.at, n.hz * times, n.hz * times, n.long * long, n.loud * loud);
  }
  // ---- what your finger does to the scenery ----
  /** Two knocks on wood. */
  knock(from: From): void {
    if (!this.awake) return;
    const audio = this.#audio!, out = this.#place(from, 0.45), v = shift();
    for (const wait of [0, 0.24]) {
      const at = audio.currentTime + 0.01 + wait;
      puff(audio, out, at, { long: 0.04 * v.long, hz: 900 * v.pitch, loud: 0.5 * v.loud, sharp: 2 });
      tone(audio, out, at, 230 * v.pitch, 150 * v.pitch, 0.09 * v.long, 0.6 * v.loud);
    }
  }
  /** A lamp: a small click, falling when it goes out and rising when it is lit. */
  click(from: From, dark: boolean): void {
    if (!this.awake) return;
    const audio = this.#audio!, out = this.#place(from, 0.3), now = audio.currentTime + 0.01, v = shift();
    puff(audio, out, now, { long: 0.02 * v.long, hz: 3200 * v.pitch, loud: 0.45 * v.loud, sharp: 2 });
    tone(audio, out, now + 0.03, (dark ? 660 : 440) * v.pitch, (dark ? 390 : 880) * v.pitch, 0.22 * v.long, 0.14 * v.loud);
  }
  /** A breath of wind that rises and falls. */
  whoosh(from: From): void {
    if (!this.awake) return;
    const audio = this.#audio!, out = this.#place(from, 0.4), noise = audio.createBufferSource(), band = audio.createBiquadFilter(), loud = audio.createGain(), now = audio.currentTime;
    noise.buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const samples = noise.buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    band.type = 'bandpass';
    band.Q.value = 1.1;
    band.frequency.setValueAtTime(300, now);
    band.frequency.exponentialRampToValueAtTime(1300, now + 0.4);
    band.frequency.exponentialRampToValueAtTime(400, now + 0.9);
    loud.gain.setValueAtTime(0, now);
    loud.gain.linearRampToValueAtTime(0.5, now + 0.3);
    loud.gain.linearRampToValueAtTime(0, now + 0.95);
    noise.connect(band).connect(loud).connect(out);
    noise.start(now);
    noise.stop(now + 1);
  }
  noise({ what, id, strength }: Heard, from: From, item?: ItemRecord): void {
    if (!this.awake || (what === 'jiggle' && !this.bubbles)) return;
    if (this.inTree && THUMPS.has(what)) what = 'step'; // the soft pad of a step instead (home/tree/sound.ts)
    const audio = this.#audio!;
    const now = audio.currentTime;
    // The same noise of the same creature at most every 70 ms: a tumbling thing would rattle like a machine.
    const key = `${what} ${id}`;
    if (now - (this.#lately.get(key) ?? -9) < ((isMovement(what) && GAPS[what]) || 0.07)) return;
    this.#lately.set(key, now);
    const out = this.#place(from, 0.35 * (0.3 + 0.7 * strength));
    if (isMovement(what)) return playMove(audio, out, what, id);
    // All parts of one noise shift together (vary.ts). What is tuned to a scale keeps its pitch.
    const v = shift(), pitch = TUNED.includes(what) ? 1 : v.pitch;
    const soft = (hz: number, long: number, loud: number) => puff(audio, out, now, { long: long * v.long, hz: hz * pitch, loud: loud * v.loud });
    const note = (from: number, to: number, long: number, loud: number, wait = 0) => tone(audio, out, now + wait, from * pitch, to * pitch, long * v.long, loud * v.loud);
    switch (what) {
      case 'step': {
        const way = this.#version(what, 3);
        if (way === 0) return soft(420, 0.05, 0.22); // a soft pad
        if (way === 1) return (soft(560, 0.035, 0.2), note(150, 110, 0.04, 0.07)); // a pat
        return soft(320, 0.075, 0.2); // a shuffle
      }
      case 'hop': {
        const way = this.#version(what, 3);
        if (way === 0) return note(210, 420, 0.09, 0.16);
        if (way === 1) return (note(250, 380, 0.07, 0.14), note(330, 500, 0.06, 0.07, 0.045));
        return (soft(600, 0.05, 0.12), note(180, 360, 0.11, 0.15));
      }
      case 'land': {
        const way = this.#version(what, 3);
        if (way === 0) return (soft(260, 0.12, 0.7), note(150, 70, 0.12, 0.5));
        if (way === 1) return (soft(340, 0.09, 0.6), note(130, 65, 0.1, 0.45));
        return (soft(220, 0.15, 0.65), note(170, 80, 0.14, 0.4), soft(600, 0.04, 0.18));
      }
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
        for (let i = 0; i < 6; i++) puff(audio, out, now + i * 0.035 + Math.random() * 0.02, { long: 0.05 * v.long, hz: 2600 + Math.random() * 2600, loud: 0.3 * v.loud });
        return;
      case 'beat': {
        // A little wooden drum: its hops a low tok (the first of a rhythm a touch louder), your taps a tik a fifth higher.
        const hz = id === 'finger' ? 370 : 247;
        soft(420, 0.05, 0.4 * strength + 0.15);
        note(hz * 1.6, hz, 0.13, 0.4 + 0.25 * strength);
        return note(hz * 3, hz * 2.95, 0.05, 0.07);
      }
      case 'chime': {
        // five crystals in a row, tuned to a scale in which nothing sounds wrong; the strength says which
        const hz = [523, 587, 698, 784, 1047][Math.min(4, Math.floor(strength * 5))];
        return [[1, 0.3, 1.5], [2.01, 0.1, 1.1], [3.9, 0.05, 0.6], [1.5, 0.07, 1.8]].forEach(([k, loud, long]) => note(hz * k, hz * k, long, loud));
      }
      case 'portal':
        // a breath of air, and three notes that float upwards
        soft(900, 0.5, 0.25);
        return [659, 988, 1319].forEach((hz, i) => note(hz, hz * 1.01, 0.6, 0.12, i * 0.13));
      case 'croak':
        for (let i = 0; i < 2; i++) for (let k = 0; k < 4; k++) note(170 + 20 * i, 130, 0.035, 0.3, i * 0.24 + k * 0.036);
        return;
      case 'munch':
        for (let i = 0; i < 3; i++) puff(audio, out, now + i * 0.03, { long: 0.03 * v.long, hz: 1500 + Math.random() * 1400, loud: 0.5 * v.loud, sharp: 2 });
        return note(240, 190, 0.05, 0.16);
      case 'foam':
        for (let i = 0; i < 9; i++) note(420 + Math.random() * 700, 900 + Math.random() * 900, 0.04, 0.11, Math.random() * 0.4); // bubbles
        return soft(1500, 0.3, 0.45);
      case 'brush':
        return puff(audio, out, now, { long: 0.13 * v.long, hz: 2300 + Math.random() * 700, loud: 0.3 * v.loud });
      case 'clean':
        // bright and quick, up the scale, with a small ring at the end
        [784, 988, 1175, 1568, 1976].forEach((hz, i) => note(hz, hz * 1.005, 0.35, 0.13, i * 0.055));
        return [[2637, 0.32], [3136, 0.4]].forEach(([hz, wait]) => note(hz, hz, 0.8, 0.09, wait));
      case 'spark':
        return [[1047, 0], [1568, 0.07], [2093, 0.15]].forEach(([hz, wait]) => (note(hz, hz, 0.45, 0.16, wait), note(hz * 2.01, hz * 2.01, 0.2, 0.03, wait)));
      case 'egg-moves':
        return (soft(900, 0.04, 0.3), note(300, 260, 0.05, 0.15));
      case 'egg-cracks':
        for (let i = 0; i < 3; i++) puff(audio, out, now + i * 0.04, { long: 0.025 * v.long, hz: (2600 + i * 500) * v.pitch, loud: 0.6 * v.loud, sharp: 3 });
        return;
      case 'egg-opens':
        // small bells that run upwards, over a warm chord that swells and dies away
        [523, 659, 784, 1047, 1319, 1568].forEach((hz, i) => (note(hz, hz, 0.7, 0.2, i * 0.075), note(hz * 2.76, hz * 2.76, 0.25, 0.03, i * 0.075)));
        return chord(audio, out, now + 0.1, [131, 196, 262, 330, 392], 3.4, 0.13);
      case 'newcomer':
        // "there you are": a little tune in two voices, on a chord that comes home
        [[392, 0], [523, 0.2], [659, 0.4], [587, 0.68], [784, 0.92]].forEach(([hz, wait]) => (note(hz, hz, 0.55, 0.2, wait), note(hz / 2, hz / 2, 0.6, 0.12, wait)));
        chord(audio, out, now, [175, 262, 349, 440], 1.3, 0.09);
        return chord(audio, out, now + 0.9, [131, 262, 330, 392, 587], 3, 0.11);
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
  #place({ side, near }: From, loud: number, channel: Exclude<Channel, 'ui' | 'hints'> = 'things'): AudioNode {
    const level = this.#audio!.createGain();
    level.gain.value = loud * loudOf({ side, near });
    const pan = this.#audio!.createStereoPanner();
    pan.pan.value = panOf(side);
    level.connect(pan).connect(this.#buses![channel]);
    return level;
  }
}

/** Noises that are notes of a scale or a little piece: they are not moved up or down. */
const TUNED: readonly Heard['what'][] = ['chime', 'portal', 'clean', 'spark', 'egg-opens', 'newcomer', 'beat'];

/** A small stone room, made of noise that dies away and gets duller as it does. Nothing is recorded. */
function roomOf(audio: AudioContext): ConvolverNode {
  const room = audio.createConvolver(), long = Math.round(audio.sampleRate * CAVE.seconds), gap = Math.round(audio.sampleRate * 0.025);
  const back = audio.createBuffer(2, long, audio.sampleRate);
  for (let side = 0; side < 2; side++) {
    const samples = back.getChannelData(side);
    let soft = 0;
    for (let i = gap; i < long; i++) {
      const gone = i / long;
      soft += (Math.random() * 2 - 1 - soft) * (0.5 - 0.4 * gone);
      samples[i] = soft * Math.exp(-6.9 * gone); // 60 dB down at the end
    }
  }
  room.buffer = back;
  return room;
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
/** Several soft tones together that come slowly and go slowly: like a hum in the wood. */
function chord(audio: AudioContext, out: AudioNode, when: number, tones: number[], long: number, loud: number): void {
  const shape = audio.createGain(), soft = audio.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = 1100;
  shape.gain.setValueAtTime(0, when);
  shape.gain.linearRampToValueAtTime(loud, when + long * 0.22);
  shape.gain.setTargetAtTime(0, when + long * 0.4, long * 0.18);
  soft.connect(shape).connect(out);
  for (const hz of tones)
    for (const off of [-2.5, 2.5]) { // two of each, a hair apart, sound warmer than one
      const o = audio.createOscillator();
      o.type = 'triangle';
      o.frequency.value = hz;
      o.detune.value = off * 2;
      o.connect(soft);
      (o.start(when), o.stop(when + long * 1.4));
    }
}
