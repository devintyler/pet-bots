// The marshmallow's own sounds, made by code as the game's are (home/sounds.ts, home/tree/sound.ts), into the game's sound
// (its slider for the place). Two versions to choose from (choices.ts): A soft and close, B bouncy. The fire, the creatures'
// voices, munching and moving are the game's own and are not here.
import { puff } from '../voices.ts';

type Out = { audio: AudioContext; out: AudioNode };
const between = (a: number, b: number) => a + Math.random() * (b - a);

export class Noises {
  #o: Out | null = null;
  #noise: AudioBuffer | null = null;
  #sizzle: { gain: GainNode; band: BiquadFilterNode; whistle: OscillatorNode; whistleGain: GainNode } | null = null;
  #flame: { gain: GainNode } | null = null;
  #crackle = 0;
  kind: 'A' | 'B' = 'A';

  /** After the game's sound has woken (a touch). */
  wake(o: Out | null): void {
    if (!o || this.#o) return;
    this.#o = o;
    const { audio } = o, n = (this.#noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate)), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // the sizzle: hiss through a band that moves, never stopping; its loudness follows how hot the marshmallow is
    const src = this.#loop(), band = audio.createBiquadFilter(), gain = audio.createGain();
    [band.type, band.frequency.value, band.Q.value] = ['bandpass', 4200, 0.9];
    gain.gain.value = 0;
    src.connect(band).connect(gain).connect(o.out);
    // B: a little whistle that rises as it browns, like a kettle far away
    const whistle = audio.createOscillator(), whistleGain = audio.createGain(), wobble = audio.createOscillator(), depth = audio.createGain();
    whistle.type = 'sine';
    whistle.frequency.value = 700;
    [wobble.frequency.value, depth.gain.value] = [5.5, 9];
    wobble.connect(depth).connect(whistle.frequency);
    whistleGain.gain.value = 0;
    whistle.connect(whistleGain).connect(o.out);
    whistle.start();
    wobble.start();
    this.#sizzle = { gain, band, whistle, whistleGain };
    // its flame: a soft breathing roar
    const fsrc = this.#loop(), fband = audio.createBiquadFilter(), fgain = audio.createGain();
    [fband.type, fband.frequency.value, fband.Q.value] = ['bandpass', 900, 0.5];
    fgain.gain.value = 0;
    fsrc.connect(fband).connect(fgain).connect(o.out);
    this.#flame = { gain: fgain };
  }
  #loop(): AudioBufferSourceNode {
    const s = this.#o!.audio.createBufferSource();
    s.buffer = this.#noise;
    s.loop = true;
    s.start(0, Math.random() * 1.5);
    return s;
  }
  get #now(): number {
    return this.#o!.audio.currentTime;
  }

  /** Every frame: how hot it is over the fire (0 to 1, by how toasted, while it is over the fire), how big its flame is. */
  update(o: { heat: number; toasted: number; flame: number }): void {
    if (!this.#o || !this.#sizzle || !this.#flame) return;
    const now = this.#now, s = this.#sizzle, B = this.kind === 'B';
    s.gain.gain.setTargetAtTime(o.heat * (B ? 0.05 : 0.035) * (0.6 + 0.4 * Math.sin(now * 7.3) * Math.sin(now * 3.1)), now, 0.08);
    s.band.frequency.setTargetAtTime(3600 + 2200 * o.toasted, now, 0.2);
    s.whistle.frequency.setTargetAtTime(620 + 900 * Math.min(1, o.toasted / 0.6), now, 0.15);
    s.whistleGain.gain.setTargetAtTime(B ? o.heat * 0.018 * Math.min(1, o.toasted / 0.3) : 0, now, 0.15);
    this.#flame.gain.gain.setTargetAtTime(o.flame * (B ? 0.11 : 0.07), now, 0.1);
    // sugar spits now and then as it gets hot, more when it burns
    if ((o.heat > 0.3 || o.flame > 0.1) && now > this.#crackle) {
      this.#crackle = now + between(0.05, 0.35) / (0.4 + o.heat + 2 * o.flame);
      this.#tick(now, between(2500, 6000), 0.004, (B ? 0.07 : 0.05) * (0.4 + o.heat * 0.6 + o.flame));
    }
  }
  /** It appears on the stick. */
  appear(): void {
    if (!this.#o) return;
    const now = this.#now;
    this.#tone(now, 520, 990, 0.09, 0.12, 'sine');
    if (this.kind === 'B') this.#tone(now + 0.06, 990, 1480, 0.08, 0.07, 'triangle');
  }
  /** Just right. */
  golden(): void {
    if (!this.#o) return;
    const now = this.#now;
    if (this.kind === 'B') for (const [i, hz] of [1318.5, 1760, 2637].entries()) this.#bell(now + i * 0.09, hz, 0.06);
    else this.#bell(now, 1046.5, 0.035);
  }
  /** It bursts into flame: A a soft "fff", B a "poof". */
  catch(): void {
    if (!this.#o) return;
    const now = this.#now;
    if (this.kind === 'B') {
      this.#rush(now, 0.25, 1200, 300, 0.32);
      this.#tone(now, 380, 110, 0.22, 0.16, 'sine');
    } else this.#rush(now, 0.45, 700, 1400, 0.16, 0.6);
  }
  /** Breath at the marshmallow: A breathy, B with a little squeak. */
  blow(strength: number, pitch = 1): void {
    if (!this.#o) return;
    const now = this.#now;
    this.#rush(now, 0.32 + 0.1 * strength, 1700 * pitch, 1300 * pitch, 0.09 + 0.1 * strength, 0.25);
    if (this.kind === 'B') this.#tone(now + 0.02, 1100 * pitch, 760 * pitch, 0.16, 0.05, 'sine');
  }
  bigBlow(): void {
    if (!this.#o) return;
    const now = this.#now;
    this.#rush(now, 0.75, 1300, 800, 0.28, 0.15);
    if (this.kind === 'B') this.#tone(now + 0.05, 900, 420, 0.4, 0.07, 'triangle');
  }
  fan(): void {
    if (!this.#o) return;
    this.#rush(this.#now, 0.12, 900, 500, 0.08, 0.3);
  }
  /** The flame is out. */
  out(): void {
    if (!this.#o) return;
    const now = this.#now;
    this.#rush(now, 0.35, 5000, 3000, 0.07, 0.1);
    if (this.kind === 'B') this.#tone(now, 700, 350, 0.12, 0.06, 'sine');
  }
  /** It lands in the fire: a hiss and a flare. */
  splash(): void {
    if (!this.#o) return;
    const now = this.#now;
    this.#rush(now, 0.9, 5200, 2600, 0.18, 0.05);
    this.#rush(now, 0.4, 500, 250, 0.2, 0.1);
    for (let i = 0; i < 6; i++) this.#tick(now + 0.05 + i * between(0.03, 0.08), between(2500, 6000), 0.005, 0.12);
  }
  gulp(): void {
    if (!this.#o) return;
    this.#tone(this.#now, 330, 190, 0.09, 0.12, 'sine');
  }
  /** The owner's finger blows it out. */
  finger(): void {
    if (!this.#o) return;
    const now = this.#now;
    this.#rush(now, 0.5, 900, 2200, 0.2, 0.4);
  }

  // ---- small tools ----
  #tone(at: number, from: number, to: number, long: number, loud: number, type: OscillatorType): void {
    const a = this.#o!.audio, o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + long);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud, at + 0.008);
    g.gain.exponentialRampToValueAtTime(loud * 0.01, at + long);
    g.gain.linearRampToValueAtTime(0, at + long + 0.02);
    o.connect(g).connect(this.#o!.out);
    o.start(at);
    o.stop(at + long + 0.05);
  }
  #bell(at: number, hz: number, loud: number): void {
    this.#tone(at, hz, hz * 0.998, 0.9, loud, 'sine');
    this.#tone(at, hz * 2.76, hz * 2.75, 0.35, loud * 0.25, 'sine');
  }
  /** Air: noise through a band that slides from one pitch to another, swelling for `attack` of its length. */
  #rush(at: number, long: number, from: number, to: number, loud: number, attack = 0.2): void {
    const a = this.#o!.audio, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = this.#noise;
    [f.type, f.Q.value] = ['bandpass', 0.8];
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud, at + long * attack);
    g.gain.linearRampToValueAtTime(0, at + long);
    s.connect(f).connect(g).connect(this.#o!.out);
    s.start(at, Math.random());
    s.stop(at + long + 0.02);
  }
  #tick(at: number, hz: number, long: number, loud: number): void {
    puff(this.#o!.audio, this.#o!.out, at, { long, hz, loud, sharp: 2 });
  }
}
