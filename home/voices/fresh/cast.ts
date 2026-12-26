// Who speaks on the listening page and what they say. The four creatures of `shared/examples/creatures/` only span the
// middle sizes (0.92 to 1.12), so two invented ones stand at the ends: the smallest and the largest a body can be.
// The voices of the four are what their records give (a test checks this against the files).
import type { Feel } from '../../../shared/verbs.ts';
import type { Voice } from '../../babble.ts';
import type { Speaker } from './speak.ts';

export interface Member extends Speaker {
  voice: Voice; // the same four numbers, with the kind as the game spells it
  id: string; // the file in shared/examples/creatures/, or '' for an invented one
}

export const CAST: Member[] = [
  { id: '', name: 'Pip', size: 0.72, voice: { kind: 'squeak', pitch: 0.8, speed: 0.7, wobble: 0.4 } },
  { id: 'selvedge', name: 'Selvedge', size: 0.92, voice: { kind: 'chirp', pitch: 0.78, speed: 0.3, wobble: 0.29 } },
  { id: 'steepwell', name: 'Steepwell', size: 1.02, voice: { kind: 'coo', pitch: 0.39, speed: 0.35, wobble: 0.23 } },
  { id: 'thunderpuff', name: 'Thunderpuff', size: 1.05, voice: { kind: 'chirp', pitch: 0.59, speed: 0.85, wobble: 0.36 } },
  { id: 'beware', name: 'Beware', size: 1.12, voice: { kind: 'growl', pitch: 0.26, speed: 0.65, wobble: 0.26 } },
  { id: '', name: 'Boulder', size: 1.3, voice: { kind: 'coo', pitch: 0.2, speed: 0.35, wobble: 0.25 } },
];

export const LINES: { text: string; feel: Feel }[] = [
  { text: 'Good morning! I found a shiny thing.', feel: 'happy' },
  { text: 'Is that for me?', feel: 'curious' },
  { text: 'Oh... you were gone so long.', feel: 'sad' },
  { text: 'Look, look, look! It moves!', feel: 'joy' },
  { text: 'That one is mine. Give it back.', feel: 'cross' },
  { text: 'So sleepy... maybe one more story, then bed.', feel: 'sleepy' },
  { text: 'I like sitting here with you.', feel: 'love' },
  { text: 'What was that noise?!', feel: 'scared' },
];
