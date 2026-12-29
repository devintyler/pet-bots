// How everybody stands with each other, and what the owner should notice: hearts, a wish, somebody who feels left alone, and
// what is new since the last visit. It is kept short on purpose: things and signs to look at, not a report to read.
import { also, id, list, maybe, number, object, oneOf, text, whole, yesNo } from './check.ts';
import type { Typed } from './check.ts';
import { CreatureRecord } from './creature.ts';
import { Known, Open } from './questions.ts';

/** The owner, wherever a creature could stand too: one half of a pair, the holder of a basket, the giver of a thing. */
export const OWNER = 'owner';
/** A thing that is only wished for. It is `in` this until the owner says yes. */
export const DREAM = 'dream';
/** With you: nine hearts that are earned, and a golden tenth that is not (it comes from the shop, with a ceremony). */
export const EARNED_HEARTS = 9, YOUR_HEARTS = 10;
/** The hearts that have a bigger moment when they fill, and a longer sound. */
export const BIG_HEARTS: readonly number[] = [3, 6, 9, 10];
/** From this many hearts with you a creature is not shy of you any more (world/shy.ts says what shy means). */
export const NO_LONGER_SHY = 3;
/** Between two creatures: one number for the pair, five hearts, going up and down. */
export const PAIR_HEARTS = 5;
/** The old name of `PAIR_HEARTS`, until the code that still says it has been changed. */
export const MOST_HEARTS = PAIR_HEARTS;

/** How many new things are remembered and told at most. The page shows as many as fit, and the rest behind a button. */
export const MOST_NEW = 24;
export const Together = object({
  /**
   * Everybody with everybody, and with the owner (then `b` is OWNER). `hearts`: whole hearts and the part of the next that is
   * filled (2.4 is two hearts and a bit less than half of the third). With the owner it goes to 9; 10 is the golden tenth,
   * and nothing between 9 and 10 exists. Between two creatures it goes to 5.
   */
  pairs: list(
    also(object({ a: id(), b: id(), hearts: number(0, YOUR_HEARTS), text: text(80), cross: yesNo(false) }), (p, problem) => {
      if (p.b !== OWNER && p.hearts > PAIR_HEARTS) problem(`a pair has at most ${PAIR_HEARTS} hearts`);
      if (p.hearts > EARNED_HEARTS && p.hearts < YOUR_HEARTS) problem(`hearts with the owner are earned up to ${EARNED_HEARTS}; ${YOUR_HEARTS} is the golden one, whole`);
    }),
    { most: 100 },
  ),
  each: list(
    object({
      who: id(),
      lonely: yesNo(false), // nobody has stroked it or played with it for too long. A few strokes help
      wish: maybe(id()), // a thing `in` DREAM
      wants: maybe(id()), // a thing that it has seen in the shop and would love to be given
      full: yesNo(false), // its basket
      knows: list(Known, { most: 8 }), // what it knows about you, from heart 7 (questions.ts); empty before
      asks: maybe(Open), // a question it asked you lately, still waiting for your answer
    }),
    { most: 12 },
  ),
  /**
   * New since the owner was last here, until it has been looked at. `closer`: the two in `who` have one more heart. `grew`:
   * somebody has grown up a little; `grown` holds how it was when this was last told and how it is now (grown.ts), and the
   * friend it has been taking after.
   */
  found: list(
    also(
      object({ number: whole(1, Number.MAX_SAFE_INTEGER), kind: oneOf(['present', 'made', 'closer', 'grew']), thing: maybe(id()), who: list(id(), { most: 2 }), grown: maybe(object({ was: CreatureRecord, now: CreatureRecord, friend: maybe(id()) })) }),
      (f, problem) => {
        if ((f.kind === 'grew') !== !!f.grown) problem('`grown` goes with `grew`, and only with that');
      },
    ),
    { most: MOST_NEW },
  ),
});
export type Together = Typed<typeof Together>;

/** What the admin panel of a test home shows for "Set hearts" (`on`: only a test home started with `--test-hearts` has it). */
export const HeartsNow = object({
  on: yesNo(),
  who: list(object({ id: id(), name: text(60), hearts: number(0, YOUR_HEARTS) }), { most: 12 }),
});
export type HeartsNow = Typed<typeof HeartsNow>;
