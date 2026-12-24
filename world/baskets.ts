// What becomes of things that belong to somebody: made, wrapped, opened, put into a basket, taken out, thrown away, wished
// for. The owner's part answers a word from the page; the creatures' part is called by their habits and scenes.
//
// Nothing that you gave, and nothing that was here from the beginning, is ever thrown away by a creature.
import type { Answer } from '../shared/messages.ts';
import { DREAM, OWNER } from '../shared/together.ts';
import { addFound, grow } from './bonds.ts';
import { asleep } from './life.ts';
import type { Life } from './life.ts';
import { chance } from './luck.ts';
import { drawSomebody, drawThing, drawYou, dreamUp, makeSmall, modelOf, modelOfThing } from './making.ts';
import { giveThing } from './owner.ts';
import { SECOND } from './state.ts';
import type { Creature, Thing, World } from './state.ts';
import type { ItemRecord } from '../shared/item.ts';

/** So much goes into a creature's basket. Yours has no limit that you will notice. */
export const ROOM = 4;
const YOUR_ROOM = 100;
/** More things of their own making than this do not lie about at once: then they tidy up before they make more. */
export const LYING_ABOUT = 7;
/** More presents than this do not wait for you: they would hide the stone. */
export const PRESENTS = 5;

const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });

export const basketOf = (w: World, who: string): Thing[] => w.things.filter((t) => t.in === who);
export const full = (w: World, who: string): boolean => basketOf(w, who).length >= (who === OWNER ? YOUR_ROOM : ROOM);
/** Something it may throw away: made here, and not a present from you. */
export const isScrap = (t: Thing) => !!t.by && t.from !== OWNER;
/** Things of their own making that anybody can see. */
export const lyingAbout = (w: World) => w.things.filter((t) => t.at && t.made && !t.wrapped);

function add(life: Life, record: ItemRecord, more: Partial<Thing>): Thing {
  const { world: w } = life, t: Thing = { id: `made-${++w.count.thing}`, record, ...more };
  w.things.push(t);
  return t;
}
/** It is not in the world any more. The log can still name it. */
export function takeAway(life: Life, t: Thing): void {
  const w = life.world;
  w.things = w.things.filter((x) => x !== t);
  w.names = Object.fromEntries([...Object.entries(w.names), [t.id, t.record.name]].slice(-150));
  for (const c of w.creatures) {
    if (c.noticed === t.id) c.noticed = null;
    if (c.dear.thing === t.id) delete c.dear.thing;
  }
  life.tell({ kind: 'gone', what: 'thing', id: t.id });
}

// ---- creatures -------------------------------------------------------------------------------------------------------

/** It has finished, and holds what it has made. `about`: a drawing of that, or of you (OWNER). Otherwise some small thing. */
export function hasMade(life: Life, c: Creature, about?: string, meant?: string): void {
  if (life.held(c) || c.carried || asleep(c)) return;
  const { luck, now, playing } = life.world, me = modelOf(c.record), o = life.creature(about), thing = life.thing(about);
  const record = !about ? makeSmall(luck, me) : about === OWNER ? drawYou(luck, me) : o ? drawSomebody(luck, modelOf(o.record)) : drawThing(luck, about, thing && !thing.wrapped ? modelOfThing(thing.record) : undefined);
  const t = add(life, record, { heldBy: c.id, by: c.id, made: now, ...(meant && { for: meant }) });
  life.note({ kind: 'thing-made', from: playing ? 'scene' : 'habit', who: c.id, thing: t.id });
  life.tellThing(t);
}
/** Into its own basket. */
export function keep(life: Life, c: Creature, t: Thing): void {
  delete t.heldBy;
  t.in = c.id;
  life.note({ kind: 'thing-kept', from: 'habit', who: c.id, thing: t.id });
  life.tellThing(t);
}
export function throwAway(life: Life, c: Creature, t: Thing): void {
  if (t.heldBy !== c.id || !isScrap(t)) return;
  life.note({ kind: 'thing-gone', from: 'habit', who: c.id, thing: t.id });
  takeAway(life, t);
}
/** Laid down at the stone for presents: it is for you, and nobody else touches it. */
export function wrap(life: Life, c: Creature, t: Thing): void {
  const { world: w } = life;
  if (w.things.filter((x) => x.wrapped).length >= PRESENTS) return;
  Object.assign(t, { wrapped: true, from: c.id, for: OWNER });
  if (w.owner.watching) addFound(w, { kind: 'present', thing: t.id, who: [c.id] });
}
/** It has thought of something it would love to have. */
export function startWish(life: Life, c: Creature): Thing {
  const { world: w } = life;
  if (c.wish) dropWish(life, c);
  const t = add(life, c.dream ?? dreamUp(w.luck, w.things.map((x) => x.record.name)), { id: `wish-${++w.count.thing}`, in: DREAM });
  delete c.dream;
  c.wish = { thing: t.id, since: w.now };
  life.note({ kind: 'wished', from: 'habit', who: c.id, thing: t.id });
  life.tellThing(t);
  return t;
}
export function dropWish(life: Life, c: Creature): void {
  const t = life.thing(c.wish?.thing);
  c.wish = null;
  if (t?.in === DREAM) takeAway(life, t);
}

// ---- you -------------------------------------------------------------------------------------------------------------

export function openPresent(life: Life, id: string): Answer {
  const t = life.thing(id), c = life.creature(t?.from);
  if (!t?.wrapped) return no('there is nothing to open');
  life.note({ kind: 'owner-opened', from: 'owner', who: t.from, thing: id });
  delete t.wrapped;
  life.tellThing(t);
  if (!c) return yes;
  grow(life, c, OWNER, 'play');
  if (asleep(c) || c.carried || life.world.playing?.cast.includes(c.id)) return yes;
  life.feels(c, 'proud', 'owner');
  c.owed = { to: 'opened', until: life.world.now + 30 * SECOND };
  return yes;
}
export function keepThing(life: Life, id: string): Answer {
  const w = life.world, t = life.thing(id), holder = life.creature(t?.heldBy);
  if (!t || t.in === DREAM) return no('there is no such thing here');
  if (t.in) return t.in === OWNER ? yes : no('that is in somebody else’s basket');
  if (holder) return no(`${holder.record.name} is holding it`);
  if (full(w, OWNER)) return no('your basket is full');
  if (t.wrapped) openPresent(life, id);
  delete t.at;
  t.in = OWNER;
  life.note({ kind: 'owner-kept', from: 'owner', thing: id });
  life.tellThing(t);
  return yes;
}
/** Only out of your own basket, so that it cannot happen by a slip of the finger. */
export function tossThing(life: Life, id: string): Answer {
  const t = life.thing(id);
  if (t?.in !== OWNER) return no('that is not in your basket');
  life.note({ kind: 'owner-tossed', from: 'owner', thing: id });
  takeAway(life, t);
  return yes;
}
export function answerWish(life: Life, who: string, granted: boolean): Answer {
  const c = life.creature(who), t = life.thing(c?.wish?.thing);
  if (!c || t?.in !== DREAM) return no('it does not wish for anything at the moment');
  if (granted) {
    if (c.carried) return no('it has to stand on its feet for that');
    c.wish = null;
    t.made = life.world.now;
    grow(life, c, OWNER, 'wish');
    return giveThing(life, t.id, who, { wished: true });
  }
  dropWish(life, c);
  if (asleep(c) || c.carried || life.world.playing?.cast.includes(who)) return yes;
  // A little sad about it, and soon over it.
  c.owed = { to: chance(life.world.luck, 0.5) ? 'no wish' : 'no matter', until: life.world.now + 10 * SECOND };
  return yes;
}
