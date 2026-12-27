// An event: something that happened, written down by code. Events are only ever added, never changed, and everything a
// creature remembers points back to them.
//
// An event holds numbers, ids and fixed words, and no free text. That keeps the log countable, and it means that the
// handheld can later send events home without anybody having to trust words from outside. A test guards this.
import { also, id, maybe, moment, object, oneOf, whole, yesNo } from './check.ts';
import type { Typed } from './check.ts';
import { Spot } from './place.ts';
import { FEELS, HOWS, VERB_NAMES } from './verbs.ts';

type Field = 'who' | 'whom' | 'thing' | 'point' | 'verb' | 'feel' | 'works';

/** Every kind of event, what it needs to say, and what it means. */
export const EVENTS = {
  // eggs, coming and going
  'egg-found': { needs: ['thing'], text: 'an egg was found; `thing` is the egg, `who` found it, if anybody did' },
  hatched: { needs: ['who', 'thing'], text: '`who` came out of the egg `thing`' },
  left: { needs: ['who'], text: '`who` was said goodbye to' },
  // what creatures do
  did: { needs: ['who', 'verb', 'works'], text: 'a beat was played; `works` says whether it turned out as meant' },
  closer: { needs: ['who'], text: 'one more heart between `who` and `whom`, or the owner if `whom` is missing' },
  grew: { needs: ['who'], text: 'has changed a little by growing up; with `whom`, it has taken something over from this friend' },
  // forms: which one it is, is in its wardrobe
  wrapped: { needs: ['who'], text: 'has wrapped itself up, like in a second egg' },
  turned: { needs: ['who'], text: 'came out of its second egg in a new form' },
  dressed: { needs: ['who'], text: 'wears another one of its own forms' },
  matched: { needs: ['who', 'whom'], text: 'the two have changed a little, and match now' },
  unmatched: { needs: ['who', 'whom'], text: 'the two do not match any more' },
  met: { needs: ['who', 'whom'], text: 'the two came near each other and noticed' },
  felt: { needs: ['who', 'feel'], text: 'a feeling began' },
  slept: { needs: ['who'], text: 'fell asleep' },
  woke: { needs: ['who'], text: 'woke up' },
  // things
  'thing-made': { needs: ['thing'], text: '`who` made it, or nobody did and it turned up' },
  'thing-taken': { needs: ['who', 'thing'], text: 'now holds it; `whom` had it before, if anybody did' },
  'thing-given': { needs: ['who', 'whom', 'thing'], text: '`who` gave it to `whom`' },
  'thing-put': { needs: ['who', 'thing'], text: 'set it down' },
  'thing-gone': { needs: ['thing'], text: 'it is not here any more; `who` threw it away, if anybody did' },
  'thing-kept': { needs: ['who', 'thing'], text: 'put it into its basket' },
  'thing-eaten': { needs: ['who', 'thing'], text: '`who` ate it, and it is gone' },
  wished: { needs: ['who', 'thing'], text: 'wishes it had this' },
  // the owner
  'owner-came': { needs: [], text: 'the page is open and visible: this counts as attention' },
  'owner-went': { needs: [], text: 'nobody is watching any more' },
  'owner-picked-up': { needs: ['who'], text: 'lifted `who`' },
  'owner-put-down': { needs: ['who'], text: 'set `who` down, at `at`; right beside `whom`, if that was meant' },
  'owner-petted': { needs: ['who'], text: 'stroked `who`' },
  'owner-poked': { needs: ['who'], text: 'poked `who`' },
  'owner-gave': { needs: ['whom', 'thing'], text: 'gave the thing to `whom`' },
  'owner-lent': { needs: ['whom', 'thing'], text: 'let `whom` have the thing for a while' },
  'owner-opened': { needs: ['thing'], text: 'unwrapped a present from `who`' },
  'owner-kept': { needs: ['thing'], text: 'put it into their basket' },
  'owner-took': { needs: ['who', 'thing'], text: 'took it away from `who`, out of its hands or its basket' },
  'owner-tossed': { needs: ['thing'], text: 'threw it away' },
  'owner-moved': { needs: ['thing'], text: 'put the thing somewhere else, at `at`' },
  'owner-touched': { needs: [], text: 'touched the scenery at `point`; without one, made a gust with a swipe over open ground' },
  'owner-said': { needs: [], text: 'said a line, to `whom` if it was meant for one. The words are not in the log' },
  'owner-bought': { needs: ['thing'], text: 'took it from the counter of the shop' },
  washed: { needs: ['who'], text: '`who` is clean again; from `owner` if that was your doing' },
  // the story
  'scene-began': { needs: ['who'], text: 'a scene began; `scene` says which' },
  'scene-ended': { needs: ['works'], text: 'it was played to the end, or (`works` false) broken off' },
} as const satisfies Record<string, { needs: readonly Field[]; text: string }>;
export type EventKind = keyof typeof EVENTS;
const KINDS = Object.keys(EVENTS) as EventKind[];

const form = object({
  number: whole(1, Number.MAX_SAFE_INTEGER), // counts up; the order in which things were written down
  when: moment(),
  kind: oneOf(KINDS),
  from: oneOf(['habit', 'scene', 'owner', 'world', 'pocket']), // who or what made it happen
  who: maybe(id()),
  whom: maybe(id()),
  thing: maybe(id()),
  point: maybe(id()),
  at: maybe(Spot),
  verb: maybe(oneOf(VERB_NAMES)),
  how: maybe(oneOf(HOWS)),
  feel: maybe(oneOf(FEELS)),
  works: maybe(yesNo()),
  scene: maybe(whole(1, Number.MAX_SAFE_INTEGER)),
  because: maybe(whole(1, Number.MAX_SAFE_INTEGER)), // the number of the event that caused this one
});

export const WorldEvent = also(form, (e, problem) => {
  for (const field of EVENTS[e.kind].needs as readonly Field[]) if (e[field] === undefined) problem(`${e.kind} needs ${field}`);
  if (e.because !== undefined && e.because >= e.number) problem('something cannot be caused by what came after it');
});
export type WorldEvent = Typed<typeof WorldEvent>;
