// Makes the listening page for the takes in notes.ts: every take as an mp3, and a page of plain files that also opens without a server.
//
//   node home/tools/takes/render.ts FOLDER          nothing is downloaded and no model is asked; every sound is worked out here
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { whirlNotes } from '../../music.ts';
import { TAKES } from './notes.ts';
import type { Note, Sound } from './notes.ts';

const RATE = 44_100, SWAPS = 9 / 0.7, ENDS = 12.5 / 0.7, LONG = 27; // the times of the whirl at speed 0.7 (world/forms.ts), in seconds
const TAU = 2 * Math.PI, hz = (key: number) => 440 * 2 ** ((key - 69) / 12);
let dice = 7;
const noise = () => ((dice = (dice * 48271) % 2147483647) / 2147483647) * 2 - 1;

type Voice = (n: Note, put: (i: number, v: number) => void) => void;
/** Tones that die away, each as [times the pitch, how loud, how long]. */
const struck = (parts: [number, number, number][], attack = 0.003): Voice => (n, put) => {
  const f = hz(n.key), count = Math.round(n.long * RATE);
  for (let i = 0; i < count; i++) {
    const t = i / RATE;
    let v = 0;
    for (const [times, much, share] of parts) v += much * Math.sin(TAU * f * times * t) * Math.exp((-5.5 * t) / (n.long * share));
    put(i, v * Math.min(1, t / attack));
  }
};
/** Held tones: they swell, and fade after `long`. `wave` gives one moment of the tone. */
const held = (rise: number, fade: number, wave: (t: number, f: number) => number): Voice => (n, put) => {
  const f = hz(n.key), up = Math.min(rise, n.long * 0.5), count = Math.round((n.long + fade) * RATE);
  for (let i = 0; i < count; i++) {
    const t = i / RATE, loud = t < up ? Math.sin((t / up) * Math.PI * 0.5) : t > n.long ? Math.cos(((t - n.long) / fade) * Math.PI * 0.5) : 1;
    put(i, wave(t, f) * loud);
  }
};
const soft = (f: number, t: number, many: number, falls: number) => { let v = 0; for (let h = 1; h <= many && f * h < 9000; h++) v += Math.sin(TAU * f * h * t + h) / h ** falls; return v; };
/** A burst of noise around one height. */
const puff = (f: number, wide: number, long: number): Voice => (n, put) => {
  let low = 0, band = 0;
  for (let i = 0; i < long * RATE; i++) {
    const high = noise() - low - wide * band;
    band += (TAU * f / RATE) * high;
    low += (TAU * f / RATE) * band;
    put(i, band * Math.exp((-6 * i) / (long * RATE)));
  }
};
const VOICES: Record<Sound, Voice> = {
  box: struck([[1, 0.7, 1], [2, 0.2, 0.6], [4.02, 0.1, 0.25], [6.8, 0.03, 0.1]]),
  harp: struck([[1, 0.7, 1], [2, 0.3, 0.6], [3, 0.14, 0.35], [4, 0.06, 0.2]], 0.006),
  marimba: struck([[1, 0.9, 0.8], [3.93, 0.22, 0.18], [9.2, 0.07, 0.06]]),
  drum: (n, put) => { for (let i = 0; i < n.long * RATE; i++) { const t = i / RATE, f = hz(n.key); put(i, (Math.sin(TAU * (f * t + 1.6 * (1 - Math.exp(-t * 34)))) + 0.12 * noise() * Math.exp(-t * 90)) * Math.exp((-6 * t) / n.long)); } },
  /** A string that is plucked: noise goes round in a loop, and loses its edges with every round. */
  pluck: (n, put) => {
    // A loop has a whole length, and with it only some pitches are possible: so it is played a hair faster or slower. The averaging
    // makes each round half a step shorter.
    const size = Math.max(2, Math.round(RATE / hz(n.key) + 0.5)), loop = Float32Array.from({ length: size }, noise), long = n.long + 0.25, pace = (hz(n.key) * (size - 0.5)) / RATE;
    for (let round = 0; round < 3; round++) for (let i = 0; i < size; i++) loop[i] = 0.5 * (loop[i] + loop[(i + 1) % size]);
    let before = 0, now = 0, done = -1;
    for (let i = 0; i < long * RATE; i++) {
      for (const want = Math.floor(i * pace); done < want; ) {
        const at = ++done % size;
        [before, now] = [now, loop[at]];
        loop[at] = 0.498 * (now + loop[(at + 1) % size]);
      }
      const part = i * pace - Math.floor(i * pace);
      put(i, 1.5 * (before + (now - before) * part) * Math.min(1, (long * RATE - i) / (0.12 * RATE)));
    }
  },
  flute: held(0.035, 0.07, (t, f) => 0.75 * Math.sin(TAU * f * t + 0.22 * Math.min(1, t * 4) * Math.sin(TAU * 5.4 * t)) + 0.16 * Math.sin(TAU * 2 * f * t) + 0.05 * Math.sin(TAU * 3 * f * t) + 0.025 * noise()),
  reed: held(0.02, 0.06, (t, f) => 0.3 * [1, 2, 3, 4, 5, 6, 7].reduce((v, h) => v + [0.7, 0.55, 0.8, 0.45, 0.25, 0.15, 0.1][h - 1] * Math.sin(TAU * f * h * t), 0)),
  strings: held(0.9, 1.6, (t, f) => 0.2 * (soft(f * 1.0016, t, 9, 1.35) + soft(f * 0.9983, t, 9, 1.35) + soft(f, t + 0.0007 * Math.sin(TAU * 4.7 * t), 9, 1.35))),
  /** "Ooh": the upper tones of a voice around two heights, and three singers who are never quite together. */
  choir: held(0.28, 0.7, (t, f) => {
    let v = 0;
    for (const [off, beat] of [[1, 5.1], [1.004, 4.6], [0.9965, 5.6]]) {
      const wobble = 0.35 * Math.min(1, t) * Math.sin(TAU * beat * t);
      for (let h = 1; h <= 6; h++) v += (Math.exp(-(((f * h - 420) / 420) ** 2)) + 0.35 * Math.exp(-(((f * h - 900) / 260) ** 2)) + 0.12 / h) * Math.sin(TAU * f * off * h * t + h * wobble) * 0.3;
    }
    return v;
  }),
  shaker: puff(6200, 1.2, 0.07),
  clap: puff(1500, 0.9, 0.12),
  pop: (n, put) => { for (let i = 0; i < 0.16 * RATE; i++) { const t = i / RATE; put(i, Math.sin(TAU * (260 * t + 2600 * t * t)) * Math.sin(Math.min(1, t / 0.16) * Math.PI)); } },
};

/** For the test: one note alone. */
export function alone(sound: Sound, key: number, long: number): Float32Array {
  const out = new Float32Array(Math.ceil((long + 2) * RATE));
  VOICES[sound]({ at: 0, key, long, loud: 1, sound }, (i, v) => i < out.length && (out[i] += v));
  return out;
}
/** All notes into two channels, with a room around them. */
function mix(notes: readonly Note[]): [Float32Array, Float32Array] {
  const size = LONG * RATE, dry = [new Float32Array(size), new Float32Array(size)] as [Float32Array, Float32Array];
  for (const n of notes) {
    const start = Math.round(n.at * RATE), side = ((n.side ?? 0) + 1) * Math.PI * 0.25, [left, right] = [Math.cos(side) * n.loud, Math.sin(side) * n.loud];
    VOICES[n.sound](n, (i, v) => {
      const at = start + i;
      if (at < 0 || at >= size) return;
      dry[0][at] += v * left;
      dry[1][at] += v * right;
    });
  }
  return dry.map((from, c) => {
    // Four echoes of different length, one inside the other, blur into a room.
    const wet = new Float32Array(size);
    for (const [ms, back] of [[29.7, 0.8], [37.1, 0.78], [41.1, 0.76], [43.7, 0.74]]) {
      const loop = new Float32Array(Math.round(((ms + c * 0.9) / 1000) * RATE));
      let low = 0;
      for (let i = 0; i < size; i++) {
        const at = i % loop.length, v = loop[at];
        low += (v - low) * 0.45;
        loop[at] = from[i] * 0.5 + low * back;
        wet[i] += v * 0.25;
      }
    }
    for (const ms of [5, 1.7]) {
      const loop = new Float32Array(Math.round((ms / 1000) * RATE));
      for (let i = 0; i < size; i++) {
        const at = i % loop.length, v = loop[at], x = wet[i];
        loop[at] = x + v * 0.7;
        wet[i] = v - 0.7 * loop[at];
      }
    }
    return from.map((v, i) => v + 0.42 * wet[i]);
  }) as [Float32Array, Float32Array];
}

/** Gives how loud it is in every half second, to look at what one cannot hear here. */
function save(file: string, [left, right]: [Float32Array, Float32Array]): number[] {
  let most = 0;
  for (const c of [left, right]) for (const v of c) most = Math.max(most, Math.abs(v));
  // Silence at the end is cut away.
  let end = left.length;
  while (end > RATE && Math.abs(left[end - 1]) + Math.abs(right[end - 1]) < most * 0.002) end--;
  end = Math.min(left.length, end + Math.round(RATE * 0.3));
  const wav = Buffer.alloc(44 + end * 4);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + end * 4, 4); wav.write('WAVEfmt ', 8);
  [[16, 4], [1, 2], [2, 2], [RATE, 4], [RATE * 4, 4], [4, 2], [16, 2]].reduce((at, [v, bytes]) => wav.writeUIntLE(v, at, bytes), 16);
  wav.write('data', 36); wav.writeUInt32LE(end * 4, 40);
  const fade = RATE * 0.25;
  for (let i = 0; i < end; i++) [left, right].forEach((c, k) => wav.writeInt16LE(Math.round((c[i] / most) * 0.89 * Math.min(1, (end - i) / fade) * 32767), 44 + i * 4 + k * 2));
  // All equally loud, or the loudest would win.
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'wav', '-i', 'pipe:0', '-af', 'loudnorm=I=-17:TP=-1.5:LRA=14', '-ar', '44100', '-c:a', 'libmp3lame', '-q:a', '3', file], { input: wav });
  return Array.from({ length: Math.ceil(end / (RATE / 2)) }, (_, i) => { let sum = 0; for (let k = i * RATE / 2; k < Math.min(end, (i + 1) * RATE / 2); k++) sum += (left[k] / most) ** 2; return Math.sqrt(sum / (RATE / 2)); });
}

function page(folder: string): void {
  fs.mkdirSync(folder, { recursive: true });
  const today: Note[] = whirlNotes(SWAPS, ENDS).map((t) => ({ at: t.at, key: 69 + 12 * Math.log2(t.hz / 440), long: t.long, loud: t.loud, sound: t.kind === 'bell' ? 'box' : 'harp' }));
  for (const { id, notes } of [...TAKES.map((t) => ({ id: t.id, notes: t.notes(SWAPS, ENDS) })), { id: 'today', notes: today }]) {
    const loud = save(path.join(folder, `${id}.mp3`), mix(notes));
    console.log(id.padEnd(14), `${(loud.length / 2).toFixed(1)} s`, loud.map((v) => ' ▁▂▃▄▅▆▇█'[Math.min(8, Math.round(v * 26))]).join(''));
  }
  const text = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  // The sound is inside the page: our plain file server hands out whole files only, and then some phones do not play them.
  const card = (id: string, title: string, about: string, ending: string) => `<section data-swaps="${SWAPS.toFixed(2)}" data-ends="${ENDS.toFixed(2)}">
  <h2>${text(title)}</h2>
  <p>${text(about)}</p>
  <p><b>The ending:</b> ${text(ending)}</p>
  <div class="line" aria-hidden="true"><i></i><span class="swaps"></span><span class="ends"></span></div>
  <audio controls></audio>
  <script type="text/plain">${fs.readFileSync(path.join(folder, `${id}.mp3`)).toString('base64')}</script>
  <button type="button">Only the ending</button>
</section>`;
  fs.writeFileSync(path.join(folder, 'index.html'), fs.readFileSync(new URL('./page.html', import.meta.url), 'utf8')
    .replace('<!-- takes -->', () => TAKES.map((t, i) => card(t.id, `${i + 1}. ${t.name}`, t.about, t.ending)).join('\n'))
    .replace('<!-- today -->', () => card('today', 'As it is in the game now', 'To compare with. On your phone it sounds a little different, because the game makes it by itself.', 'A small tune while they are set down.')));
  console.log(`The page is in ${folder}`);
}
if (import.meta.main) {
  if (!process.argv[2]) throw new Error('usage: node home/tools/takes/render.ts FOLDER');
  page(path.resolve(process.argv[2]));
}
