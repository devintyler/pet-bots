// The forms that a creature has earned: what hangs in its wardrobe, and what it wears. The original always hangs there, and
// nothing is ever taken out.
import { also, id, list, maybe, moment, object, oneOf, text, yesNo } from './check.ts';
import type { Typed } from './check.ts';
import { CreatureRecord } from './creature.ts';
import { Spot } from './place.ts';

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

/**
 * Something that nobody should miss is about to happen, here, to these: at `begins`, some 15 seconds after this is told. The page says so
 * wherever one is looking, and leads there if one wants. Nobody is made to look.
 * `wrapping`: somebody goes to wrap itself up. `matching`: two friends come together to change, and `whirl` says when: from `starts` on
 * they draw together and spin, at `swaps` they have their new looks (told as `creature`), and at `ends` they stand still again.
 * `whirl` is told when it begins. `until`: it is over by then. If something came in between, it is told again with an `until` that is past.
 */
export const Ceremony = also(
  object({
    what: oneOf(['wrapping', 'matching']),
    who: list(id(), { least: 1, most: 2 }),
    at: Spot,
    begins: moment(),
    until: moment(),
    whirl: maybe(object({ starts: moment(), swaps: moment(), ends: moment() })),
  }),
  (c, problem) => {
    if (c.whirl && !(c.whirl.starts < c.whirl.swaps && c.whirl.swaps < c.whirl.ends)) problem('starts, swaps and ends are not in that order');
    if (c.whirl && c.who.length !== 2) problem('it takes two to whirl');
  },
);
export type Ceremony = Typed<typeof Ceremony>;

/** For the admin panel: can a transformation be tried, and is one under way? */
export const FormsNow = object({
  on: yesNo(), // the server was started with `--paid forms`
  busy: maybe(text(200)), // what is going on; nothing else can be begun meanwhile
  last: maybe(text(200)), // what became of the last try, if nothing came of it
  who: list(object({ id: id(), name: text(24) }), { most: 12 }),
});
export type FormsNow = Typed<typeof FormsNow>;
