// More life in the same voice: how far the pitch jumps, how a sentence rises and falls, and how uneven the beat is. It
// takes what babble.ts works out, one sentence at a time, and changes only pitch, timing and loudness. The same words
// from the same voice still always sound the same.
import { babble, hash } from '../babble.ts';
import type { Sound, Voice } from '../babble.ts';
import type { Feel } from '../../shared/verbs.ts';

export type Version = {
  id: string;
  name: string;
  about: string;
  jump?: number; // halftones: each syllable up or down by up to this, by luck
  tune?: number; // how strongly the sentence has a melody, and words are stressed: 1 is plain
  beat?: number; // 0 to 1: how uneven the syllables and the pauses are
  quick?: number; // below 1: faster and more clipped, like the talk in animal village games
};
export const VERSIONS: Version[] = [
  { id: 'clean', name: 'Clean', about: 'Today’s melody and beat, only the grit taken out.' },
  { id: 'A', name: 'Pitch', about: 'The pitch jumps about more.', jump: 4 },
  { id: 'B', name: 'Tune', about: 'Sentences sing: a stressed word, a rise for a question, a fall at the end.', tune: 1, jump: 1 },
  { id: 'C', name: 'Beat', about: 'Uneven beat: little runs, long ends, pauses.', beat: 1 },
  { id: 'D', name: 'All, gently', about: 'Pitch, tune and beat, a little of each.', jump: 2, tune: 0.6, beat: 0.5 },
  { id: 'E', name: 'All, strongly', about: 'Pitch, tune and beat, a lot of each.', jump: 4, tune: 1.3, beat: 1 },
  { id: 'F', name: 'Chatter', about: 'Quick clipped syllables that hop about.', jump: 3.5, tune: 0.5, beat: 0.35, quick: 0.72 },
];

/** The sentences of a text, each with the signs at its end. */
export const sentences = (words: string): string[] => words.match(/[^.!?…~]+[.!?…~]*/g)?.map((x) => x.trim()).filter(Boolean) ?? [];

export function varied(words: string, voice: Voice, feel: Feel, who: string, v: Version): Sound[] {
  const all: Sound[] = [];
  let start = 0;
  sentences(words).forEach((sentence, n) => {
    const said = babble(sentence, voice, feel, who);
    if (!said.length) return;
    const beat = v.beat ?? 0, tune = v.tune ?? 0, quick = v.quick ?? 1;
    const asks = sentence.includes('?'), calls = sentence.includes('!');
    const stressed = Math.floor(hash(`${who} ${sentence} stress`) * said.length);
    const register = tune * (hash(`${who} ${sentence} register`) - 0.5) * 5; // no two sentences start at the same height
    let shift = 0; // how much earlier or later everything has become
    let end = 0;
    said.forEach((s, i) => {
      const luck = (what: string) => hash(`${who} ${sentence} ${i} ${what}`);
      const t = said.length > 1 ? i / (said.length - 1) : 1;
      const near = Math.max(0, 1 - Math.abs(i - stressed) / 2); // the stressed syllable and, half, its neighbours
      const contour = register + tune * (asks ? 7 * t ** 3 - 1 : calls ? 4 * Math.sin(Math.PI * t) + 1 : 2.5 - 5 * t) + tune * 5 * near;
      const steps = (v.jump ?? 0) * (luck('jump') * 2 - 1) + contour;
      // short, short, long: and the last one is drawn out
      const stretch = 1 + beat * ([-0.35, -0.3, 0.55][(i + n) % 3] + (luck('long') - 0.5) * 0.4 + (i === said.length - 1 ? 0.5 : 0) + 0.3 * near);
      const long = s.long * stretch * quick;
      const at = s.at * quick + shift;
      all.push({
        ...s,
        at: start + at,
        long,
        high: Math.min(2600, Math.max(66, s.high * 2 ** (steps / 12))),
        bend: s.bend + tune * (i === said.length - 1 ? (asks ? 4 : -3) : 0),
        loud: Math.min(1, s.loud * (1 + 0.25 * near * tune)),
      });
      end = Math.max(end, at + long);
      shift += long - s.long * quick;
      if (luck('pause') < 0.18 * beat && i < said.length - 1) shift += s.long * (0.6 + luck('how long') * beat);
    });
    start += end + 0.2 * quick + beat * hash(`${who} ${sentence} breath`) * 0.3;
  });
  return all;
}
