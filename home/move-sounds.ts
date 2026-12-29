// The sounds of how somebody moves: flapping, dancing, shaking off, stomping, sneaking, flopping down, rolling, a huff, and
// the rest. Quiet, and no two quite alike: every time the pitch and the timing are a little different, and each creature
// has its own height.
import { MOVEMENTS } from '../shared/drawing.ts';
import type { Movement } from '../shared/drawing.ts';
import { shift, vary, versions } from './vary.ts';

export { MOVEMENTS };
export const isMovement = (what: string): what is Movement => (MOVEMENTS as readonly string[]).includes(what);
/** The same one is not heard again sooner than this, in seconds: a dance or a long patting must not rattle. */
export const GAPS: Partial<Record<Movement, number>> = { flap: 0.18, flutter: 0.7, shake: 0.8, roll: 0.8, huff: 1.5, sigh: 1.5, yawn: 1.5, giggle: 0.9, purr: 1.4, squish: 0.2, squeeze: 1, drift: 1.6, slide: 0.3, heart: 2.5, sparkle: 2.5, ask: 2, bang: 2, jiggle: 5, wriggle: 0.5, sizzle: 1.2 };
/** How high this creature is: from its name, between 0.82 and 1.22. */
/** For those the owner asked to have changed: the ways there are, by name. The first is the game's. */
export const TAKES: Partial<Record<Movement, readonly string[]>> = {
  flutter: ['three wing beats', 'two slow whumps', 'feathery'],
  roll: ['soft turns', 'a low murmur', 'wub wub'],
  sniff: ['through a small nose', 'soft and short', 'with a catch'],
};
export function heightOf(id: string): number {
  let n = 0;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 997;
  return 0.82 + (n / 997) * 0.4;
}

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseOf(audio: BaseAudioContext): AudioBuffer {
  let buffer = noises.get(audio);
  if (!buffer) {
    buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noises.set(audio, buffer);
  }
  return buffer;
}

const which = versions();

export function playMove(audio: BaseAudioContext, out: AudioNode, what: Movement, id: string, at = audio.currentTime + 0.01, take = 0): void {
  const v = shift(), high = heightOf(id) * v.pitch;
  /** Air: noise through a filter that sweeps from one height to another. */
  const air = (wait: number, long: number, from: number, to: number, loud: number, q = 1, type: BiquadFilterType = 'bandpass', peak = 0.35) => {
    const noise = audio.createBufferSource(), filter = audio.createBiquadFilter(), shape = audio.createGain(), when = at + wait;
    noise.buffer = noiseOf(audio);
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(vary(from) * v.pitch, when);
    filter.frequency.exponentialRampToValueAtTime(vary(to) * v.pitch, when + long);
    shape.gain.setValueAtTime(0, when);
    shape.gain.linearRampToValueAtTime(loud * v.loud, when + long * peak);
    shape.gain.linearRampToValueAtTime(0, when + long);
    noise.connect(filter).connect(shape).connect(out);
    noise.start(when, Math.random() * 1.2);
    noise.stop(when + long + 0.02);
  };
  /** A soft tone that slides from one pitch to another. */
  const tone = (wait: number, long: number, from: number, to: number, loud: number, attack = 0.01, type: OscillatorType = 'sine') => {
    const o = audio.createOscillator(), shape = audio.createGain(), when = at + wait, bend = vary(1, 0.07);
    o.type = type;
    o.frequency.setValueAtTime(from * bend, when);
    o.frequency.exponentialRampToValueAtTime(to * bend, when + long);
    shape.gain.setValueAtTime(0, when);
    shape.gain.linearRampToValueAtTime(loud * v.loud, when + attack);
    shape.gain.exponentialRampToValueAtTime(0.0005, when + long);
    o.connect(shape).connect(out);
    o.start(when);
    o.stop(when + long + 0.02);
  };
  switch (what) {
    case 'flap': // cloth in the air: fwup
      return air(0, vary(0.13), 350, 900, 0.5, 0.9);
    case 'flutter':
      if (take === 1) return [0, 0.26].forEach((wait) => air(vary(wait, 0.06), 0.2, 250, 700, 0.6, 0.8, 'lowpass', 0.45));
      if (take === 2) return [0, 0.17, 0.34].forEach((wait, i) => (air(wait, 0.08, 1400, 2400, 0.22 - i * 0.04, 1.2), air(wait + 0.06, 0.09, 900, 500, 0.18, 1)));
      // down, down, down: each beat by itself, with room between
      return [0, 0.19, 0.39].forEach((wait, i) => air(vary(wait, 0.06), 0.13, 320, 850, 0.55 - i * 0.1, 0.9, 'bandpass', 0.45));
    case 'dance': // a little shaker and a soft tap, on the beat
      air(0, 0.07, 3800, 3000, 0.14, 1.5, 'bandpass', 0.15);
      return tone(0, 0.07, 260 * high, 200 * high, 0.16);
    case 'shake': // brrrr, dying away
      for (let i = 0; i < 9; i++) air(i * vary(0.062, 0.08), 0.055, 700 + (i % 2) * 500, 900, 0.5 * (1 - i / 11), 1.4);
      return;
    case 'stomp':
      tone(0, vary(0.16), 120 * high, 55, 0.75);
      return air(0, 0.1, 420, 200, 0.55, 0.7, 'lowpass', 0.1);
    case 'tap': // a foot on the floor: the stomp's little brother, a different one every time
      tone(0, vary(0.09, 0.3), vary(170, 0.2) * high, 75, 0.45);
      return air(0, 0.055, vary(650, 0.3), 300, 0.4, 0.7, 'lowpass', 0.1);
    case 'tiptoe': // high and tiny, like a plucked string held short
      return tone(0, vary(0.07), 620 * high, 560 * high, 0.2, 0.004, 'triangle');
    case 'thud':
      tone(0, 0.12, 95 * high, 60, 0.4);
      return air(0, 0.09, 300, 160, 0.35, 0.7, 'lowpass', 0.15);
    case 'slide':
      return air(0, vary(0.3), 500, 900, 0.3, 2);
    case 'drift':
      return air(0, vary(0.6), 600, 1000, 0.16, 3, 'bandpass', 0.5);
    case 'sit': // a small cushion: all soft and low, nothing that rings
      tone(0, 0.14, 100 * high, 75, 0.16, 0.045);
      return air(0, vary(0.2), 320, 160, 0.34, 0.5, 'lowpass', 0.35);
    case 'flop': // the whole body down, and the air out of it
      tone(0, vary(0.2), 150 * high, 60, 0.3, 0.015);
      air(0, 0.18, 800, 230, 0.3, 0.6, 'lowpass', 0.15);
      return air(0.12, 0.35, 900, 500, 0.07, 0.8);
    case 'roll':
      if (take === 1) { // one long murmur of the floor, swelling with every turn
        for (let i = 0; i < 5; i++) air(i * 0.13, 0.2, 260, 210, 0.5 * (1 - i / 7), 0.6, 'lowpass', 0.5);
        return;
      }
      if (take === 2) {
        for (let i = 0; i < 4; i++) {
          tone(i * 0.19, 0.11, 200 * high, 290 * high, 0.14 * (1 - i / 6), 0.05);
          tone(i * 0.19 + 0.09, 0.1, 290 * high, 200 * high, 0.12 * (1 - i / 6), 0.02);
        }
        return;
      }
      // turning over and over, more slowly each time: round swishes, no knocks
      return [0, 0.17, 0.37, 0.61].forEach((wait, i) => {
        air(wait, 0.16 + i * 0.02, 300, 750 - i * 80, 0.38 * (1 - i / 6), 2.2, 'bandpass', 0.6);
        tone(wait + 0.04, 0.12, (150 - i * 8) * high, (190 - i * 8) * high, 0.07, 0.05);
      });
    case 'huff': // hmf!
      tone(0, 0.14, 210 * high, 150 * high, 0.16, 0.02, 'triangle');
      return air(0.03, vary(0.3), 1500, 500, 0.55, 0.8, 'bandpass', 0.12);
    case 'sigh': // "haah", a voice that sinks; hardly any air, and nothing like the huff
      tone(0, vary(0.75), 390 * high, 230 * high, 0.13, 0.22, 'triangle');
      tone(0, vary(0.6), 392 * high, 232 * high, 0.07, 0.22);
      return air(0.05, 0.6, 700, 400, 0.05, 0.6, 'lowpass', 0.3);
    case 'yawn': // up, open, and slowly down
      tone(0, 0.45, 230 * high, 390 * high, 0.11, 0.2, 'triangle');
      tone(0.42, vary(0.6), 390 * high, 190 * high, 0.11, 0.05, 'triangle');
      return air(0, 0.9, 500, 800, 0.025, 0.6, 'lowpass', 0.5);
    case 'sneeze': // ah, ah... tchoo
      tone(0, 0.12, 420 * high, 480 * high, 0.09, 0.05);
      tone(0.2, 0.14, 470 * high, 580 * high, 0.11, 0.06);
      air(0.44, vary(0.16), 4200, 1500, 0.55, 0.9, 'bandpass', 0.08);
      return tone(0.45, 0.16, 760 * high, 300 * high, 0.17);
    case 'sniff': // one breath in: it grows, and stops short
      if (take === 1) return air(0, 0.16, 1100, 1300, 0.34, 1.4, 'bandpass', 0.8);
      if (take === 2) {
        air(0, 0.06, 1200, 1300, 0.18, 3, 'bandpass', 0.7);
        return air(0.07, vary(0.2), 1300, 1650, 0.36, 2.5, 'bandpass', 0.85);
      }
      air(0, vary(0.26), 1150, 1450, 0.34, 4, 'bandpass', 0.85);
      return air(0, 0.26, 2500, 2900, 0.12, 5, 'bandpass', 0.85);
    case 'giggle': // little bubbles going up and down
      for (let i = 0, n = 5 + Math.floor(Math.random() * 3); i < n; i++) {
        const hz = (i % 2 ? 620 : 520) * high * (1 - i * 0.02);
        tone(i * vary(0.12, 0.08), 0.085, hz, hz * 1.22, 0.15, 0.012);
      }
      return;
    case 'clap': // soft paws
      return air(0, 0.05, 1500, 1100, 0.45, 1.2, 'bandpass', 0.1);
    case 'purr':
      for (let i = 0; i < 14; i++) tone(i * 0.048, 0.04, 105 * high, 95 * high, 0.22 * Math.sin((Math.PI * (i + 1)) / 15), 0.012, 'triangle');
      return tone(0.62, 0.3, 390 * high, 520 * high, 0.08, 0.1);
    case 'squish':
      tone(0, 0.07, 480 * high, 230 * high, 0.2);
      return tone(0.07, vary(0.12), 250 * high, 520 * high, 0.14, 0.02);
    case 'bump':
      tone(0, 0.11, 200 * high, 90 * high, 0.45);
      return tone(0.09, 0.14, 280 * high, 420 * high, 0.1, 0.02, 'triangle'); // boing
    case 'heart': // two small bright notes, a moment after what made it
      tone(0.12, 0.35, 740 * high, 750 * high, 0.09, 0.02);
      return tone(0.26, 0.5, 988 * high, 1000 * high, 0.075, 0.02);
    // The other signs over a head, soft too: heard with the sign, which pops up at once.
    case 'sparkle': // three tiny glass notes, very high, one over the other
      return [0, 0.07, 0.15].forEach((wait, i) => tone(wait, 0.22, [1568, 2093, 2637][i] * high, [1575, 2100, 2650][i] * high, 0.045 - i * 0.008, 0.006));
    case 'ask': // "hm?": a small note, and then one that slides up
      tone(0.05, 0.09, 420 * high, 410 * high, 0.1, 0.02, 'triangle');
      return tone(0.18, 0.2, 440 * high, 700 * high, 0.11, 0.04, 'triangle');
    case 'wriggle': // squirming in a hand: little squeaks up and down, quicker and quicker, and a scuffle under them
      [0, 0.11, 0.21, 0.29, 0.36, 0.43].forEach((wait, i) => tone(wait, 0.06, (i % 2 ? 900 : 700) * high, (i % 2 ? 760 : 980) * high, 0.06 + i * 0.008, 0.008, 'triangle'));
      return [0.05, 0.2, 0.33].forEach((wait) => air(wait, 0.07, 2400, 1500, 0.12, 1.4, 'bandpass', 0.2));
    case 'pop': // free! a cork's pop: a quick low "p" that jumps up, and a tiny bright ring after
      air(0, 0.03, 900, 300, 0.4, 0.9, 'lowpass', 0.08);
      tone(0, 0.09, 180 * high, 820 * high, 0.32, 0.004);
      return tone(0.05, 0.22, 1320 * high, 1340 * high, 0.05, 0.006);
    case 'sizzle': // too near the fire: a soft fizz, and an "eep" that jumps up
      air(0, 0.42, 5200, 3800, 0.09, 0.8, 'highpass', 0.15);
      return tone(0.04, 0.16, 640 * high, 1250 * high, 0.12, 0.01, 'triangle');
    case 'bang': // "!": a pop, and one bright short note
      air(0, 0.035, 1800, 900, 0.3, 1, 'bandpass', 0.1);
      return tone(0.02, 0.16, 660 * high, 990 * high, 0.14, 0.008, 'triangle');
    case 'jiggle': {
      const way = which(what, 3);
      if (way === 0) { // two or three little bubbles
        for (let i = 0, n = 2 + Math.floor(Math.random() * 2); i < n; i++) tone(i * vary(0.09, 0.4), 0.06, vary(330, 0.2) * high, vary(520, 0.2) * high, 0.07, 0.012);
        return;
      }
      if (way === 1) { // a wobble, down and up
        tone(0, 0.1, 260 * high, 200 * high, 0.08, 0.03);
        return tone(0.09, 0.14, 200 * high, 270 * high, 0.06, 0.03);
      }
      tone(0, 0.12, 180 * high, 310 * high, 0.075, 0.03); // one soft blub
      return;
    }
    case 'squeeze': // mmm, rising
      tone(0, vary(0.5), 260 * high, 350 * high, 0.12, 0.18, 'triangle');
      return air(0, 0.3, 500, 300, 0.12, 0.7, 'lowpass', 0.5);
  }
}
