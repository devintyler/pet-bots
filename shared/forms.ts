// The forms that a creature has earned: what hangs in its wardrobe, and what it wears. The original always hangs there, and
// nothing is ever taken out.
import { id, list, maybe, moment, object, oneOf, text, yesNo } from './check.ts';
import type { Typed } from './check.ts';
import { CreatureRecord } from './creature.ts';

/** The form it hatched with. Every other form has an id of its own. */
export const ORIGINAL = 'original';

export const Wardrobe = object({
  who: id(),
  wears: id(), // one of `forms`
  by: oneOf(['itself', 'owner'], 'itself'), // who chose that
  until: maybe(moment()), // chosen by the owner: about when it chooses for itself again
  before: maybe(id()), // what it wore before `asks`: that is where "go back" leads
  asks: maybe(id()), // this form has just come out of a second egg: the owner may keep it or go back
  forms: list(
    object({
      id: id(),
      kind: oneOf(['original', 'second-egg', 'pair']),
      record: CreatureRecord,
      since: maybe(moment()),
      friend: maybe(text(24)), // `pair`: the name of the one it matches, or matched
      ended: yesNo(false), // `pair`: the two do not match any more
      declined: yesNo(false), // the owner went back: it does not choose this one by itself
    }),
    { least: 1, most: 40 },
  ),
});
export type Wardrobe = Typed<typeof Wardrobe>;

/** For the admin panel: can a transformation be tried, and is one under way? */
export const FormsNow = object({
  on: yesNo(), // the server was started with `--paid forms`
  busy: maybe(text(200)), // what is going on; nothing else can be begun meanwhile
  last: maybe(text(200)), // what became of the last try, if nothing came of it
  who: list(object({ id: id(), name: text(24) }), { most: 12 }),
});
export type FormsNow = Typed<typeof FormsNow>;
