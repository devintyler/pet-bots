// What a creature at nine hearts is really about, as a small picture over its head and a line on its card (world/mind.ts makes
// it, home/minds.ts shows it). It is read from the game's own state (its plan, its wish, its quarrel, its feeling), never made
// up by a model. Only the owner's pages get it, and the page shows it only while the owner is looking at that one creature.
import { id, also, maybe, object, oneOf, yesNo } from './check.ts';
import type { Typed } from './check.ts';
import { EARNED_HEARTS } from './together.ts';
import { AIMS, MARK_NAMES } from './verbs.ts';

/** From this heart with you its thoughts can be seen. */
export const THOUGHTS_FROM = EARNED_HEARTS;

/**
 * What kind of thought it is: the page draws the picture and writes the card's words from it.
 *   you        you: it is fond of you, is in your hand, is stroked, or this is its very first thought (`moment`)
 *   missed you you, with a tear: you were away long, or it longs to be stroked
 *   jealous    `of` is the one your hand was on
 *   cross      `of` is the one it has fallen out with
 *   throw      `of` is the thing it has asked you to throw
 *   wish       `of` is the thing it wishes for (only a wish, until you say yes)
 *   wants      `of` is the thing out of the shop that it would love to have
 *   make       it is about to make something; `of` is whom for, if it is for somebody
 *   go         where it means to go, or whom or what it goes to: `of`, `sign` or both
 *   with       whom or what it is busy with right now: `of`, perhaps with `sign` for the deed
 *   low        it is sad; `of` is the friend who is coming to sit with it, if one is
 *   sleepy     it would like to sleep
 *   told       what you told it: your answer to one of its questions, as `of` (a thing, somebody, a place) or `sign` (a deed)
 */
export const ON_MIND = ['you', 'missed you', 'jealous', 'cross', 'throw', 'wish', 'wants', 'make', 'go', 'with', 'low', 'sleepy', 'told'] as const;
export type OnMindKind = (typeof ON_MIND)[number];
const NEEDS_OF: readonly OnMindKind[] = ['jealous', 'cross', 'throw', 'wish', 'wants'];

export const OnMind = also(
  object({
    kind: oneOf(ON_MIND),
    of: maybe(id()), // a creature, a thing or a point of the place: its picture
    sign: maybe(oneOf(AIMS)), // a drawn picture of a place or a deed, as on the way somewhere
    mark: maybe(oneOf(MARK_NAMES)), // a small sign in the corner: a heart, a tear, a cross
    cross: maybe(id()), // besides, it is cross with this one: the card says so after the thought
    moment: maybe(yesNo()), // the first thought, at the end of its ninth heart's moment: shown even if you are not looking at it closely
  }),
  (m, problem) => {
    if (NEEDS_OF.includes(m.kind) && !m.of) problem(`a thought of the kind "${m.kind}" needs \`of\``);
    if ((m.kind === 'go' || m.kind === 'told') && !m.of && !m.sign) problem(`a thought of the kind "${m.kind}" needs \`of\` or \`sign\``);
    if (m.cross && m.cross === m.of) problem('`cross` is besides the thought, not the same one');
  },
);
export type OnMind = Typed<typeof OnMind>;

/** One creature's thought, in the welcome. */
export const MindNow = object({ who: id(), mind: OnMind });
export type MindNow = Typed<typeof MindNow>;
