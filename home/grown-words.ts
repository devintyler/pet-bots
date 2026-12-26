// What the sign says of somebody who has grown. Names come from a model: whoever shows these sets them as plain text.
import type { Change } from '../shared/grown.ts';

const WORN: Record<string, string> = { scarf: 'a scarf', leaves: 'a collar of leaves', sprout: 'a sprout on its head', flower: 'a flower on its head', tuft: 'a tuft on its head', mushroom: 'a mushroom cap', acorn: 'an acorn cap' };
/** For a number that went up, and for one that went down. */
const NATURE = {
  cheer: ['It is cheerier than it was.', 'It has become more thoughtful.'],
  bold: ['It has grown braver.', 'It has become a little shyer.'],
  curious: ['It wants to know more about everything.', 'It is more at ease with what it knows.'],
  bounce: ['There is more bounce in it.', 'It moves more calmly.'],
  tempo: ['It is quicker about things.', 'It takes its time more.'],
} as const;

export const grownTitle = (name: string): string => `${name} has grown a little!`;
/** Those that change how it looks. Only then are two pictures worth showing. */
export const SEEN: ReadonlySet<Change['what']> = new Set(['wears', 'colour', 'bigger', 'awake']);

export function grownLine(change: Change, friend: string | undefined): string {
  switch (change.what) {
    case 'wears': return `It wears ${WORN[change.kind] ?? 'something new'} now.`;
    case 'colour': return `Its hands and feet are taking on ${friend ? `${friend}’s` : 'a new'} colour.`;
    case 'bigger': return 'It is a little bigger.';
    case 'voice': return 'Its voice is a touch lower.';
    case 'awake': return 'Its eyes are wider open.';
    default: return NATURE[change.what][change.more ? 0 : 1];
  }
}
