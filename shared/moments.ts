// See it again: moments that the home has kept, to be watched once more (world/album.ts). Only the owner gets any of this.
//
//   GET  /moments            MomentsNow: the cards, newest first
//   GET  /moment?id=…        Playback: one moment, played by the page as if the server were sending it
//   POST /moments            MomentWord: keep one, let it go, or "I have looked"
import { id, kinds, list, maybe, moment, number, object, oneOf, text, whole, yesNo } from './check.ts';
import type { Typed } from './check.ts';
import { CreatureRecord } from './creature.ts';
import { News } from './messages.ts';

/**
 * Why it was kept. `hatching`, `form` (out of the second egg), `matching`, `farewell`, `room` (its room in the old tree is
 * opened) and `first` are the big moments;
 * `made-up` is a quarrel made up; `scene` is a scene that was played; `together` is two doing something, for quiet days;
 * `small` is the little thing that is held from while you were away, so that there is always something to see.
 */
export const MOMENT_KINDS = ['hatching', 'form', 'matching', 'farewell', 'room', 'first', 'made-up', 'scene', 'together', 'small'] as const;
export type MomentKind = (typeof MOMENT_KINDS)[number];

export const MomentCard = object({
  id: id(),
  day: whole(0, 10_000_000), // the home's own day, counted from 1970; it turns at four in the morning
  at: moment(),
  kind: oneOf(MOMENT_KINDS),
  line: text(90),
  faces: list(object({ id: id(), record: CreatureRecord }), { most: 6 }), // who is in it, as they looked then: the picture
  hour: number(0, 24), // the time of day, and whether it was under the ground: the colour behind the picture
  cave: yesNo(false),
  kept: yesNo(false), // it stays for good
  fresh: yesNo(false), // it came since you last looked here
  away: yesNo(false), // nobody was watching when it happened
  stays: yesNo(false), // for one that is kept: it would still be here if it were let go
});
export type MomentCard = Typed<typeof MomentCard>;

export const MomentsNow = object({
  today: whole(0, 10_000_000), // the same count as `day`
  moments: list(MomentCard, { most: 400 }),
  trouble: maybe(text(200)), // nothing is being kept, and why
});
export type MomentsNow = Typed<typeof MomentsNow>;

/** The first news is a welcome, as in a `Recording`. `why` instead, if it cannot be played any more. */
export const Playback = object({ news: list(News, { most: 5000 }), why: maybe(text(200)) });
export type Playback = Typed<typeof Playback>;

export const MomentWord = kinds({
  keep: { id: id(), on: yesNo() }, // on: it stays for good. Off: let go again; an older one is then gone at once
  looked: {},
});
export type MomentWord = Typed<typeof MomentWord>;
