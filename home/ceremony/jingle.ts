// The short music when a room in the old tree is done: four takes for the owner to choose from by ear
// (docs/reviews/2027-01-01-room-jingle.html; in the test home `?jingle=a` to `d`). Written down as notes and played by the game's
// own instruments (tunes.ts, music.ts) and two small ones from here, a thumb piano and wood that is tapped. Nothing is recorded.
//
// Every take is made for the same moment. It begins as the colours start to spread from the creature's feet, climbs with them up the
// wall, and lands (LANDS) as the wall is painted and the party begins. Each is over after six to eight seconds. The pop itself keeps
// its own sound and the quiet after it: music there would cover the gasps, and have nothing left for the colours.
import { playAir } from '../music.ts';
import type { Air } from '../music.ts';
import { instruments, playNote } from '../tunes.ts';

export const JINGLES = ['a', 'b', 'c', 'd'] as const;
export type Jingle = (typeof JINGLES)[number];
/** The one that plays if nobody asks for another. */
export const RECOMMENDED: Jingle = 'b';
export const NAMES: Record<Jingle, { name: string; text: string }> = {
  a: { name: 'The flute comes home', text: 'Soft piano and pan flute, as in the music of the home. Warm and unhurried.' },
  b: { name: 'Thumb piano', text: 'Plucked little tongues of metal on a wooden box, with taps on wood. A skipping dance, at the pace the creatures sway.' },
  c: { name: 'The tree opens', text: 'A harp sweeps up, then strings and voices open wide. The grandest; kin to the music of two who whirl.' },
  d: { name: 'Little bells', text: 'The soft bells of a heart that fills, in the key of the third heart, and a small answer after them.' },
};
/** One step of a dancing creature, at the usual speed (draw/acts/alone.ts): the beat of all but the third. */
const BEAT = 0.486;
/** Seconds from the beginning to the landing: about as long as the colours take. */
export const LANDS = 4 * BEAT;

export type Tone = { at: number; key: number; long: number; loud: number; by: 'piano' | 'flute' | 'thumb' | 'tap' | 'bell' | Air['sound'] };
/** Notes as [beat, key, beats long]. */
const line = (by: Tone['by'], loud: number, notes: readonly (readonly [number, number, number])[]): Tone[] => notes.map(([at, key, long]) => ({ at: at * BEAT, key, long: long * BEAT, loud, by }));
const chord = (by: Tone['by'], loud: number, at: number, long: number, keys: readonly number[], spread = 0): Tone[] => keys.map((key, i) => ({ at: at * BEAT + i * spread, key, long: long * BEAT, loud, by }));

export function jingleNotes(which: Jingle): Tone[] {
  if (which === 'a') // G major
    return [
      ...line('piano', 0.42, [[0, 55, 2], [0.5, 62, 2], [1, 67, 2], [1.5, 71, 2], [2, 74, 2], [2.5, 79, 2], [3, 83, 1.5]]),
      ...chord('piano', 0.45, 4, 3, [43, 55, 62, 67, 71], 0.03), ...chord('piano', 0.38, 6, 3, [48, 55, 60, 64], 0.04), ...chord('piano', 0.38, 8, 3, [50, 57, 62, 66], 0.04), ...chord('piano', 0.45, 10, 6, [43, 55, 62, 67, 71, 79], 0.07),
      ...line('flute', 0.72, [[4, 86, 1.4], [5.5, 83, 0.45], [6, 84, 1], [7, 88, 1], [8, 86, 0.9], [9, 81, 0.9], [10, 83, 3.4]]),
    ];
  if (which === 'b') // D major, the five notes in which nothing sounds wrong
    return [
      ...line('thumb', 0.5, [[0, 62, 2], [0.5, 66, 2], [1, 69, 2], [1.5, 74, 2], [2, 71, 2], [2.5, 74, 2], [3, 78, 2], [3.5, 81, 2]]),
      ...line('thumb', 0.72, [[4, 86, 2.5], [4.75, 83, 1.5], [5, 81, 2], [6, 78, 2], [6.75, 81, 1.5], [7, 83, 2], [8, 86, 2.5], [8.5, 83, 1.5], [9, 81, 2], [9.5, 78, 1.5], [10, 76, 2], [10.5, 78, 1.5], [11, 81, 2], [12, 86, 5]]),
      ...line('thumb', 0.6, [[4, 50, 3], [5, 57, 2], [6, 55, 3], [7, 62, 2], [8, 50, 3], [9, 57, 2], [10, 45, 3], [11, 57, 2], [12, 50, 6], [12, 62, 5], [12, 74, 5]]),
      ...line('thumb', 0.3, [[4, 74, 2], [8, 74, 2], [12.5, 90, 4]]),
      ...line('tap', 0.5, [[5, 64, 0.2], [7, 64, 0.2], [7.5, 69, 0.2], [9, 64, 0.2], [11, 64, 0.2], [11.5, 69, 0.2]]),
    ];
  if (which === 'd') // E major: the third heart's own key (heart-notes.ts)
    return [
      ...line('bell', 0.15, [[0, 64, 2.5], [1, 68, 2.5], [2, 71, 2.5], [3, 76, 2.5]]),
      ...chord('bell', 0.15, 4, 6, [76, 80, 83, 88]), ...chord('bell', 0.12, 4, 6, [52, 64]),
      ...line('bell', 0.14, [[5.5, 83, 2], [6, 88, 2], [6.5, 87, 2], [7, 83, 2.5], [8, 80, 2], [8.5, 83, 2], [9, 85, 2.5]]),
      ...chord('bell', 0.09, 7, 5, [57, 64, 73]), ...chord('bell', 0.09, 9, 4, [59, 66, 75]), ...chord('bell', 0.14, 10.5, 9, [52, 64, 71, 76, 80, 83, 88], 0.045),
      ...line('bell', 0.06, [[11.5, 95, 2], [12, 92, 2], [12.5, 100, 2], [13, 97, 2], [13.75, 95, 2.5]]),
    ];
  // c: no beat. In seconds
  const five = [0, 2, 4, 7, 9], sweep = Array.from({ length: 20 }, (_, i): Tone => ({ at: LANDS - 1.75 + (1.7 * i) / 20, key: 50 + 12 * Math.floor(i / 5) + five[i % 5], long: 1.6, loud: 0.16 + 0.012 * i, by: 'harp' }));
  const held = (at: number, long: number, loud: number, by: Tone['by'], ...keys: number[]) => keys.map((key): Tone => ({ at, key, long, loud, by }));
  return [
    ...held(0, LANDS, 0.16, 'strings', 45, 57, 64), ...sweep,
    ...held(LANDS, 2.3, 0.3, 'strings', 38, 50, 57, 62, 66, 69), ...held(LANDS + 2.1, 3, 0.26, 'strings', 43, 55, 59, 62, 69), ...held(LANDS + 3.3, 2.4, 0.3, 'strings', 38, 50, 57, 62, 66),
    ...held(LANDS, 1.1, 0.4, 'choir', 81, 69), ...held(LANDS + 1.1, 0.9, 0.34, 'choir', 78, 66), ...held(LANDS + 2, 1.2, 0.4, 'choir', 83, 71), ...held(LANDS + 3.2, 2.6, 0.42, 'choir', 86, 74),
    ...[[0.1, 86], [0.6, 81], [1.2, 78], [1.9, 90], [2.5, 86], [3.2, 93], [3.9, 90], [4.7, 86], [5.5, 98]].map(([at, key], i): Tone => ({ at: LANDS + at, key, long: 2.4, loud: 0.26 - 0.012 * i, by: 'harp' })),
  ];
}
/** How long it is, in seconds, with the last tone dying away. */
export const jingleLength = (which: Jingle): number => Math.max(...jingleNotes(which).map((n) => n.at + n.long)) + 0.6;

/** How loud each take goes out, so that all four are about as loud as the music for two who whirl (measured: the loudest half second is about -20 dB for each). */
const LOUD: Record<Jingle, number> = { a: 0.26, b: 0.19, c: 1.15, d: 0.55 };

/** Plays it once; gives back what ends it early. `when` may lie a little in the past, for whoever comes late. */
export function playJingle(audio: BaseAudioContext, out: AudioNode, when: number, which: Jingle): () => void {
  const all = audio.createGain(), notes = jingleNotes(which);
  all.gain.value = LOUD[which];
  all.connect(out);
  if (which === 'c') {
    const end = playAir(audio, all, when, LANDS, notes.map((n, i) => ({ at: n.at, key: n.key, long: n.long, loud: n.loud, sound: n.by as Air['sound'], side: Math.sin(i * 1.7) * 0.5 })), false);
    return end;
  }
  const room = instruments(audio, all);
  for (const n of notes) {
    const start = when + n.at;
    if (start < audio.currentTime) continue;
    if (n.by === 'piano' || n.by === 'flute') playNote(audio, room, when, { at: n.at, key: n.key, long: n.long, loud: n.loud, by: n.by });
    else if (n.by === 'tap') tap(audio, room, start, n);
    // a thumb piano: a round low tone, and two thin ones of the metal that are gone at once; a bell rings longer, its upper tones as the hearts' do
    else struck(audio, room, start, n, n.by === 'bell' ? [[1, 1, 1], [2.76, 0.3, 0.45], [5.4, 0.12, 0.22]] : [[1, 1, 1], [2, 0.16, 0.5], [5.42, 0.1, 0.09], [8.9, 0.05, 0.05]], n.by === 'bell' ? 0.004 : 0.003);
  }
  return () => all.gain.setTargetAtTime(0, audio.currentTime, 0.3);
}
function struck(audio: BaseAudioContext, out: AudioNode, start: number, n: Tone, parts: [number, number, number][], attack: number): void {
  for (const [times, much, share] of parts) {
    const f = 440 * 2 ** ((n.key - 69) / 12) * times, o = audio.createOscillator(), shape = audio.createGain(), long = Math.max(0.05, (n.long + 0.3) * share);
    if (f > 9000) continue;
    o.frequency.value = f;
    shape.gain.setValueAtTime(0, start);
    shape.gain.linearRampToValueAtTime(n.loud * much, start + attack);
    shape.gain.setTargetAtTime(0, start + attack, long / 4.5);
    o.connect(shape).connect(out);
    o.start(start);
    o.stop(start + long + 0.1);
  }
}
/** A knuckle on the box: short, dull, without a note of its own. */
function tap(audio: BaseAudioContext, out: AudioNode, start: number, n: Tone): void {
  const o = audio.createOscillator(), shape = audio.createGain(), f = 440 * 2 ** ((n.key - 69) / 12);
  o.type = 'triangle';
  o.frequency.setValueAtTime(f * 1.5, start);
  o.frequency.exponentialRampToValueAtTime(f * 0.7, start + 0.05);
  shape.gain.setValueAtTime(0, start);
  shape.gain.linearRampToValueAtTime(n.loud * 0.8, start + 0.002);
  shape.gain.setTargetAtTime(0, start + 0.003, 0.016);
  o.connect(shape).connect(out);
  o.start(start);
  o.stop(start + 0.15);
}
