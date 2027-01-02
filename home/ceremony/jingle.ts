// The short music when a room in the old tree is done: a harp sweeps up, then strings and voices open wide (the owner's choice of
// four, 2027-01-01; they can be heard in docs/reviews/2027-01-01-room-jingle.html). Written down as notes and played by the voices of
// the music for two who whirl (music.ts). Nothing is recorded.
//
// It begins as the colours start to spread from the creature's feet, climbs with them up the wall, and lands (LANDS) as the wall is
// painted and the party begins. The pop itself keeps its own sound and the quiet after it: music there would cover the gasps, and
// have nothing left for the colours.
import { playAir } from '../music.ts';
import type { Air } from '../music.ts';

/** Seconds from the beginning to the landing: about as long as the colours take. */
export const LANDS = 1.944;
/** How loud it goes out: about as loud as the music for two who whirl (measured: the loudest half second is about -20 dB for both). */
const LOUD = 1.15;

type Tone = { at: number; key: number; long: number; loud: number; sound: Air['sound'] };
const held = (at: number, long: number, loud: number, sound: Air['sound'], ...keys: number[]) => keys.map((key): Tone => ({ at, key, long, loud, sound }));

/** The notes, in seconds from the beginning. */
export function jingleNotes(): Tone[] {
  const five = [0, 2, 4, 7, 9];
  const sweep = Array.from({ length: 20 }, (_, i): Tone => ({ at: LANDS - 1.75 + (1.7 * i) / 20, key: 50 + 12 * Math.floor(i / 5) + five[i % 5], long: 1.6, loud: 0.16 + 0.012 * i, sound: 'harp' }));
  return [
    ...held(0, LANDS, 0.16, 'strings', 45, 57, 64), ...sweep,
    ...held(LANDS, 2.3, 0.3, 'strings', 38, 50, 57, 62, 66, 69), ...held(LANDS + 2.1, 3, 0.26, 'strings', 43, 55, 59, 62, 69), ...held(LANDS + 3.3, 2.4, 0.3, 'strings', 38, 50, 57, 62, 66),
    ...held(LANDS, 1.1, 0.4, 'choir', 81, 69), ...held(LANDS + 1.1, 0.9, 0.34, 'choir', 78, 66), ...held(LANDS + 2, 1.2, 0.4, 'choir', 83, 71), ...held(LANDS + 3.2, 2.6, 0.42, 'choir', 86, 74),
    ...[[0.1, 86], [0.6, 81], [1.2, 78], [1.9, 90], [2.5, 86], [3.2, 93], [3.9, 90], [4.7, 86], [5.5, 98]].map(([at, key], i): Tone => ({ at: LANDS + at, key, long: 2.4, loud: 0.26 - 0.012 * i, sound: 'harp' })),
  ];
}
/** How long it is, in seconds, with the last tone dying away. */
export const jingleLength = (): number => Math.max(...jingleNotes().map((n) => n.at + n.long)) + 0.6;

/** Plays it once; gives back what ends it early. `when` may lie a little in the past, for whoever comes late. */
export function playJingle(audio: BaseAudioContext, out: AudioNode, when: number): () => void {
  const all = audio.createGain();
  all.gain.value = LOUD;
  all.connect(out);
  return playAir(audio, all, when, LANDS, jingleNotes().map((n, i) => ({ ...n, side: Math.sin(i * 1.7) * 0.5 })), false);
}
