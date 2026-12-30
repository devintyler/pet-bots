// The words of the card's "On its mind" line, and when a thought may be seen at all (home/minds.ts draws it). No DOM here, so that
// it can be tested. What the thought is about comes from the world (world/mind.ts): here it is only said.
import type { OnMind } from '../shared/mind.ts';
import type { AIMS } from '../shared/verbs.ts';

/** Farther than this the view is "from afar": the owner sees the home, not one creature's thoughts (following comes to 9). */
export const NEAR_ENOUGH = 13;

/** A sign said in a few words: where it goes, or what it is doing. */
const SIGN_WORDS: Record<(typeof AIMS)[number], string> = {
  bed: 'bed', water: 'the water', view: 'the view', portal: 'the other side', nest: 'the nest', gifts: 'the presents', play: 'a game',
  hide: 'a hiding place', shelf: 'the shelf', shop: 'the shop', gate: 'the gate', stroll: 'a stroll', make: 'making something',
  dance: 'a dance', sit: 'a sit-down', love: 'a hug', give: 'giving something', bath: 'a bath', eat: 'something to eat',
};

/**
 * "On its mind: …", for the card. `nameOf` gives a creature's name, or a thing's name with "the" (as the card says it), or nothing
 * if it is not known on this page.
 */
export function mindWords(m: OnMind, nameOf: (id: string) => string | undefined): string {
  const name = (id: string | undefined) => (id && nameOf(id)) || 'somebody';
  const both = () => [m.of && nameOf(m.of), m.sign && SIGN_WORDS[m.sign]].filter(Boolean).join(', and ') || 'something';
  const main = ((): string => {
    switch (m.kind) {
      case 'you': return 'you.';
      case 'missed you': return m.mark === 'sad' ? 'you. It misses you.' : 'you. It is glad you are back.';
      case 'jealous': return `your hand on ${name(m.of)}.`;
      case 'cross': return `the quarrel with ${name(m.of)}.`;
      case 'throw': return `${name(m.of)}, for you to throw.`;
      case 'wish': return `${name(m.of)}, its wish.`;
      case 'wants': return `${name(m.of)} in the shop.`;
      case 'make': return m.of ? `making something for ${name(m.of)}.` : 'making something.';
      case 'go': return `on its way to ${both()}.`;
      case 'with': return `${both()}.`;
      case 'low': return m.of ? `something sad. ${name(m.of)} comes to sit with it.` : 'something sad.';
      case 'sleepy': return 'sleep.';
      case 'told': return `what you told it: ${both()}.`;
    }
  })();
  return `On its mind: ${main}${m.cross ? ` Cross with ${name(m.cross)}.` : ''}`;
}

/**
 * Whether its thought may show over its head now. Only while you look at that one (its card is open, or you follow it), and not from
 * afar; the very first one, at the end of its ninth heart's moment, shows wherever you look from. Never over another bubble.
 */
export function mindShows(m: OnMind, who: string, focus: readonly (string | null)[], far: number, busy: boolean): boolean {
  if (busy) return false;
  if (m.moment) return true;
  return focus.includes(who) && far <= NEAR_ENOUGH;
}
