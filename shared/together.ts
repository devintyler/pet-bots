// How everybody stands with each other, and what the owner should notice: hearts, a wish, somebody who feels left alone, and
// what is new since the last visit. It is kept short on purpose: things and signs to look at, not a report to read.
import { also, id, list, maybe, number, object, oneOf, text, whole, yesNo } from './check.ts';
import type { Typed } from './check.ts';
import { CreatureRecord } from './creature.ts';

/** The owner, wherever a creature could stand too: one half of a pair, the holder of a basket, the giver of a thing. */
export const OWNER = 'owner';
/** A thing that is only wished for. It is `in` this until the owner says yes. */
export const DREAM = 'dream';
export const MOST_HEARTS = 5;

/** How many new things are remembered and told at most. The page shows as many as fit, and the rest behind a button. */
export const MOST_NEW = 24;
export const Together = object({
  /** Everybody with everybody, and with the owner (then `b` is OWNER). `hearts` in halves. */
  pairs: list(object({ a: id(), b: id(), hearts: number(0, MOST_HEARTS), text: text(80), cross: yesNo(false) }), { most: 100 }),
  each: list(
    object({
      who: id(),
      lonely: yesNo(false), // nobody has stroked it or played with it for too long. A few strokes help
      wish: maybe(id()), // a thing `in` DREAM
      wants: maybe(id()), // a thing that it has seen in the shop and would love to be given
      full: yesNo(false), // its basket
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
