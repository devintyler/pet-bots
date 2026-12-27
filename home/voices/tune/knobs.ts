// The sliders of the tuning page. The game now knows them too, as `voice.tuned` (shared/creature.ts). Nothing here is
// used by the game.
import { babble, mannerOf } from '../../babble.ts';
import type { Sound, Voice } from '../../babble.ts';
import type { Tuned } from '../../../shared/creature.ts';
import type { Feel } from '../../../shared/verbs.ts';

/** `at` is where a slider rests: today's voice. */
export const SLIDERS = {
  pitch: { name: 'Pitch', low: 'lower', high: 'higher', min: -14, max: 14, step: 0.5, at: 0 }, // halftones
  speed: { name: 'Speed', low: 'slower', high: 'faster', min: 0.6, max: 1.6, step: 0.05, at: 1 },
  gaps: { name: 'Gaps between words', low: 'joined up', high: 'spaced out', min: 0, max: 2, step: 0.1, at: 1 },
  tune: { name: 'How much the tune moves', low: 'flat', high: 'sing-song', min: 0, max: 2.5, step: 0.1, at: 1 },
  variety: { name: 'Variety from line to line', low: 'same way', high: 'always new', min: 0, max: 1, step: 0.05, at: 0 },
  bright: { name: 'Brightness', low: 'softer', high: 'brighter', min: -12, max: 12, step: 1, at: 0 }, // dB above 2 kHz
  punch: { name: 'Punch', low: 'gentle', high: 'snappy', min: -1, max: 1, step: 0.1, at: 0 },
} as const;
export type Knob = keyof typeof SLIDERS;
export type Knobs = Record<Knob, number>;
export const KNOBS = Object.keys(SLIDERS) as Knob[];
export const rest = (): Knobs => Object.fromEntries(KNOBS.map((k) => [k, SLIDERS[k].at])) as Knobs;

/** The page calls the tune `tune`; a creature record calls it `melody`. */
export const asTuned = ({ tune, ...same }: Knobs): Tuned => ({ ...same, melody: tune });

const RANGE: Record<Voice['kind'], [number, number]> = {
  chirp: [430, 1150], coo: [215, 560], squeak: [520, 1300], hum: [130, 400], growl: [85, 230], chime: [430, 1100],
};
/** Where the middle of this creature's voice lies, in Hz, before any feeling. */
export function middleOf(voice: Voice, who: string, knobs: Knobs): number {
  const [low, high] = RANGE[voice.kind];
  return low * (high / low) ** voice.pitch * 2 ** ((mannerOf(who || voice.kind).shift + knobs.pitch) / 12);
}

/** The game's babble with the sliders in place of whatever the voice has of its own. */
export function babbleWith(knobs: Knobs, words: string, voice: Voice, feel: Feel = 'calm', who = ''): Sound[] {
  return babble(words, { ...voice, tuned: asTuned(knobs) }, feel, who);
}
