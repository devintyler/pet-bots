// What becomes of things that belong to somebody: made, wrapped, opened, put into a basket, taken out, thrown away, wished
// for. The owner's part answers a word from the page; the creatures' part is called by their habits and scenes.
//
// Nothing that you gave, nothing that was here from the beginning, and nothing that has stood on the shelf is ever thrown
// away by a creature. You may throw away anything that is yours or lies about (`tossThing`).
//
// A creature with a room in the old tree (three hearts) keeps what you gave it there, not in its basket: on its shelf, and
// in its chest when the shelf is full (`room` of a thing). It is still `in` that creature, so it can take one out wherever
// it is, as from its basket, and nobody else can take it out at all. What it made, found or got from a friend stays in its
// basket of four. Only you can take a thing out of its room besides: back into your basket (`keepThing`).
import { knowsYouLike } from './questions.ts';
import { noteForName } from './names.ts';
import type { Answer } from '../shared/messages.ts';
import { SHOP } from '../shared/shop.ts';
import { SHELF, SHELF_SLOTS, onShelf } from '../shared/furniture.ts';
import { DREAM, OWNER } from '../shared/together.ts';
import { inTree } from '../shared/tree.ts';
import { addFound, grow } from './bonds.ts';
import { begin, makeWay } from './acts.ts';
import { beginsAfter } from './after.ts';
import { soon } from './pace.ts';
import { asleep, half, hatching, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { chance } from './luck.ts';
import { rejoices } from './wants.ts';
import { holdsName } from './called.ts';
import { drawSomebody, drawThing, drawYou, dreamUp, makeNamed, makeSmall, tidyName, modelOf, modelOfThing } from './making.ts';
import { SECOND, nearThings, DAY, MINUTE } from './state.ts';
import { endScene } from './scenes.ts';
import { apart, dry, findPath, freeSpot, pathLength, inSight } from './walk.ts';
import { seasonNow } from '../shared/season.ts';
import { tookIt } from './you.ts';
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

export const basketOf = (w: World, who: string): Thing[] => w.things.filter((t) => t.in === who && !t.room);
/** What it keeps in its room, in the order it stands on the shelf (the first ROOM_SHELF) and then in the chest. */
export const roomThings = (w: World, who: string): Thing[] => w.things.filter((t) => t.in === who && t.room);
/** Everything it can take out wherever it is: its basket and its room. */
export const ownThings = (w: World, who: string): Thing[] => w.things.filter((t) => t.in === who);
/** Does this thing belong in its room? What you gave it (not food), once it has one: also while the one it had waits to be opened (`was`, tree.ts), so that nothing has to leave it. */
export const belongsInRoom = (w: World, c: Creature, t: Thing): boolean =>
  !t.record.food && !t.wrapped && t.from === OWNER && t.for === c.id && !!w.tree?.rooms.some((r) => r.who === c.id && (r.built || r.was));
export const full = (w: World, who: string): boolean => basketOf(w, who).length >= (who === OWNER ? YOUR_ROOM : ROOM);
/** A present that waits for you. The others are wrapped wishes, and belong to whoever wished for them. */
export const isYours = (t: Thing) => !!t.wrapped && t.for === OWNER;
/** Something it may throw away: made here, not a present from you, and never shown off on the shelf. */
export const isScrap = (t: Thing) => !!t.by && t.from !== OWNER && !t.theirs;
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

/** So that the next one is something else. Long enough for a few days, and shorter than there are kinds of things. */
function remember(w: World, name: string): void {
  w.madeLately = [...w.madeLately.filter((n) => n !== name), name].slice(-40);
}
// ---- not too much ----------------------------------------------------------------------------------------------------

/** So many things a creature makes in a day at most: one day one, another two. Wherever the idea came from: a habit, a scene, a story, or a wish of its own. */
export const MADE_A_DAY = 2;
/** A drawing only after so many things that were not one: they are sweet, and soon too many. */
export const BETWEEN_DRAWINGS = 6;

const dayOf = (w: World) => Math.floor((w.now + w.offset * MINUTE) / DAY);
export const madeToday = (w: World, c: Creature): number => (c.made?.day === dayOf(w) ? c.made.count : 0);
/** How many it has in it today. From its name and the day, so that it is the same after a restart and takes no dice. */
export const mayMakeToday = (w: World, c: Creature): number => 1 + ([...c.id].reduce((sum, x) => sum + x.charCodeAt(0), dayOf(w)) % MADE_A_DAY);
export const hasMadeEnough = (w: World, c: Creature): boolean => madeToday(w, c) >= mayMakeToday(w, c);
export const drawingIsDue = (w: World): boolean => (w.sinceDrawing ?? BETWEEN_DRAWINGS) >= BETWEEN_DRAWINGS;
function counted(w: World, c: Creature): void {
  c.made = { day: dayOf(w), count: madeToday(w, c) + 1, at: w.now };
}

/** It has finished, and holds what it has made. `about`: a drawing of that, or of you (OWNER). Otherwise some small thing. */
export function hasMade(life: Life, c: Creature, about?: string, meant?: string, words?: string): void {
  if (life.held(c) || c.carried || asleep(c) || hasMadeEnough(life.world, c)) return;
  const w = life.world, { luck, now, playing, madeLately: lately } = w, me = modelOf(c.record);
  // A small thing instead, whoever proposed it; but a drawing of what it knows you like may always be for you (questions.ts).
  if (!drawingIsDue(w) && !(meant === OWNER && about && knowsYouLike(life, c, about))) about = undefined;
  const o = life.creature(about), thing = life.thing(about);
  // What a scene has called it. Everybody sees a thing, so it never holds what you are called, whoever wrote it.
  const tidied = words ? tidyName(words) : '', name = holdsName(tidied, w.called) ? '' : tidied;
  const record = !about ? (name ? makeNamed(luck, name, me) : makeSmall(luck, me, lately, seasonNow(w.settings.feel.season, now)))
    : about === OWNER ? drawYou(luck, me, lately)
    : o ? drawSomebody(luck, modelOf(o.record), me, lately)
    : drawThing(luck, about, thing && !thing.wrapped ? modelOfThing(thing.record) : undefined, lately);
  remember(w, record.name);
  w.sinceDrawing = about ? 0 : (w.sinceDrawing ?? BETWEEN_DRAWINGS) + 1;
  counted(w, c);
  const t = add(life, name ? { ...record, name } : record, { heldBy: c.id, by: c.id, made: now, ...(meant && { for: meant }) });
  life.note({ kind: 'thing-made', from: playing ? 'scene' : 'habit', who: c.id, thing: t.id });
  life.tellThing(t);
  if (!name) noteForName(life, c.id, t.id); // what a scene has named has its name
}
/** Something small it has made, in its hands, for `meant` (heart 8: what it brings you when you come, you.ts). Not counted as one of its things of the day. */
export function madeFor(life: Life, c: Creature, meant: string): Thing {
  const w = life.world, record = makeSmall(w.luck, modelOf(c.record), w.madeLately, seasonNow(w.settings.feel.season, w.now));
  remember(w, record.name);
  const t = add(life, record, { heldBy: c.id, by: c.id, made: w.now, for: meant });
  life.note({ kind: 'thing-made', from: 'habit', who: c.id, thing: t.id });
  life.tellThing(t);
  return t;
}
/** Into its own basket, or into its room if you gave it. */
export function keep(life: Life, c: Creature, t: Thing): void {
  delete t.heldBy;
  t.in = c.id;
  if (belongsInRoom(life.world, c, t)) t.room = true;
  else delete t.room;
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
  if (w.things.filter(isYours).length >= PRESENTS) return;
  Object.assign(t, { wrapped: true, from: c.id, for: OWNER });
  if (w.owner.watching) addFound(w, { kind: 'present', thing: t.id, who: [c.id] });
}
/** It has thought of something it would love to have. */
export function startWish(life: Life, c: Creature): Thing {
  const { world: w } = life;
  if (c.wish) dropWish(life, c);
  const t = add(life, c.dream ?? dreamUp(w.luck, [...w.things.map((x) => x.record.name), ...w.madeLately]), { id: `wish-${++w.count.thing}`, in: DREAM });
  delete c.dream;
  remember(w, t.record.name);
  counted(w, c); // what it wishes for is one of its things of the day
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

// ---- the shelf -------------------------------------------------------------------------------------------------------

/** The first free spot on the shelf, or null: the place has none, or it is full. */
export function freeOnShelf(w: World): number | null {
  if (!onShelf(w.place, 0)) return null;
  const taken = new Set(w.things.filter((t) => t.in === SHELF).map((t) => t.slot));
  return [...Array(SHELF_SLOTS).keys()].find((i) => !taken.has(i)) ?? null;
}
/** It stands there to be looked at, until you or one of them takes it down. */
export function toShelf(life: Life, t: Thing, slot: number): void {
  delete t.heldBy;
  delete t.at;
  delete t.room;
  Object.assign(t, { in: SHELF, slot, theirs: true });
  life.tellThing(t);
}
export function shelveThing(life: Life, id: string): Answer {
  const w = life.world, t = life.thing(id);
  if (!t || t.in === DREAM) return no('there is no such thing here');
  if (t.in === SHELF) return yes;
  if (t.in === SHOP) return no('that has to be bought first');
  if (t.wrapped) return no('open it first');
  const slot = freeOnShelf(w);
  if (slot === null) return no('the shelf is full');
  takeFrom(life, t);
  delete t.in;
  life.note({ kind: 'owner-moved', from: 'owner', thing: id });
  toShelf(life, t, slot);
  return yes;
}

// ---- you -------------------------------------------------------------------------------------------------------------

export function openPresent(life: Life, id: string): Answer {
  const t = life.thing(id), c = life.creature(t?.from);
  if (!t?.wrapped) return no('there is nothing to open');
  if (!isYours(t)) return no(`that one is for ${life.nameOf(t.for)}`);
  life.note({ kind: 'owner-opened', from: 'owner', who: t.from, thing: id });
  delete t.wrapped;
  life.tellThing(t);
  if (!c) return yes;
  grow(life, c, OWNER, 'opened');
  if (asleep(c) || c.carried || life.world.playing?.cast.includes(c.id)) return yes;
  if (!t.at || !inSight(life.world.place, whereNow(c, life.world.now).at, t.at)) return yes; // it does not see you open it
  life.feels(c, 'proud', 'owner');
  beginsAfter(life, 'present', c.id, whereNow(c, life.world.now).at);
  c.owed = { to: 'opened', until: life.world.now + 30 * SECOND };
  soon(life, c);
  return yes;
}
export function keepThing(life: Life, id: string): Answer {
  const w = life.world, t = life.thing(id);
  if (!t || t.in === DREAM) return no('there is no such thing here');
  if (t.in === OWNER) return yes;
  if (t.in === SHOP) return no('that has to be bought first');
  if (full(w, OWNER)) return no('your basket is full');
  if (t.wrapped && !isYours(t)) return no(`that one is for ${life.nameOf(t.for)}`);
  if (t.wrapped) openPresent(life, id);
  if (t.at) tookIt(life, t); // what one brought you at heart 8 (you.ts)
  takeFrom(life, t);
  delete t.at;
  delete t.slot;
  delete t.room;
  t.in = OWNER;
  life.note({ kind: 'owner-kept', from: 'owner', thing: id });
  life.tellThing(t);
  return yes;
}
/**
 * You take it away from whoever holds it or has put it away. That one is surprised, and may pout for a moment; it costs nothing that
 * lasts. Call it before the thing goes anywhere else. Without anybody to take it from, nothing happens.
 * Out of its room (a present taken back, for a mistake): only a small "oh" if it is in the tree to see it go, and no pout.
 */
export function takeFrom(life: Life, t: Thing): void {
  const w = life.world, c = life.creature(t.heldBy ?? t.in);
  if (!c) return;
  const because = life.note({ kind: 'owner-took', from: 'owner', who: c.id, thing: t.id }), fromRoom = !!t.room && t.in === c.id;
  delete t.heldBy;
  delete t.in;
  delete t.hand;
  delete t.room;
  if (asleep(c) || c.carried || hatching(c, w.now)) return; // it will never know
  if (fromRoom) {
    if (!inTree(whereNow(c, w.now).at.x) || w.playing?.cast.includes(c.id)) return; // it is out, and finds the place empty some day
    c.owed = { to: 'taken back', because, until: w.now + 10 * SECOND };
    return soon(life, c);
  }
  c.mood.joy = Math.max(0, c.mood.joy - 0.05);
  c.noticed = null;
  if (w.playing?.cast.includes(c.id)) return life.feels(c, 'surprised', 'owner', because);
  begin(life, c, { do: 'startled', takes: 1.1, feel: 'surprised' });
  makeWay(life, c);
  c.plan = null;
  c.owed = { to: 'taken away', because, until: w.now + 10 * SECOND };
  soon(life, c);
}
/**
 * You throw a thing away, from wherever it is, and it is gone for good. The page has asked you twice. Not everything can go:
 * a wish is no thing yet, what is in the shop is not yours, and a wrapped thing is a present that somebody waits for (or that
 * waits for you, and what is in it is not known yet). An egg is no thing at all: nothing can throw away whoever is in it.
 */
export function tossThing(life: Life, id: string): Answer {
  const w = life.world, t = life.thing(id);
  if (w.eggs.some((e) => e.id === id)) return no('somebody is in there');
  if (!t || t.in === DREAM) return no('there is no such thing here');
  if (t.in === SHOP) return no('that is not yours: it is in the shop');
  if (t.wrapped) return no(isYours(t) ? 'open it first' : `that one is for ${life.nameOf(t.for)}`);
  const had = t.heldBy ?? t.in, because = life.note({ kind: 'owner-tossed', from: 'owner', thing: id });
  // A story that still needs it is over. One that does not goes on.
  if (w.playing?.scene.beats.slice(w.playing.last ?? w.playing.next).some((b) => about(b, id))) endScene(life, false, because);
  takeFrom(life, t); // whoever has it is surprised, and may pout for a moment
  delete t.at; // from here on nobody finds it
  for (const c of w.creatures) letsGoOf(life, c, id, c.id === had);
  forget(life, id);
  takeAway(life, t);
  return yes;
}
/** Is this step, beat or act about that thing? */
const about = (x: { to?: string; about?: string; swap?: string }, id: string): boolean => x.to === id || x.about === id || x.swap === id;
/** It was on its way to that thing, playing with it or thinking of it: it stops, blinks, and does something else. */
function letsGoOf(life: Life, c: Creature, id: string, had: boolean): void {
  const w = life.world, { plan } = c;
  const busy = !!c.act && c.act.ends > w.now && about(c.act, id);
  if (plan) {
    // Only what has to do with it is left out of its plan; nothing is left of one that is all about it.
    plan.steps = plan.steps.filter((s) => !about(s, id));
    if (plan.about === id || !plan.steps.length) c.plan = null;
  }
  if (c.invites?.thing === id) {
    delete c.invites; // it does not wait any more for you to throw it
    life.tellCreature(c);
  }
  if (!busy || had || asleep(c) || c.carried || hatching(c, w.now) || w.playing?.cast.includes(c.id)) return;
  begin(life, c, { do: 'startled', takes: 1.1, feel: 'surprised' });
  makeWay(life, c);
  soon(life, c);
}
/** Nothing in the world points to it any more. (A kept moment of the album is a recording with its own copy: it shows what was.) */
function forget(life: Life, id: string): void {
  const w = life.world;
  w.later = w.later.filter((l) => !('thing' in l && l.thing === id) && !('swap' in l && l.swap === id));
  w.found = w.found.filter((f) => f.thing !== id);
  for (const s of w.stories) s.left = s.left.filter((x) => x.thing !== id);
  if (w.toName?.thing === id) delete w.toName;
  if (w.wanted?.what === id) {
    delete w.wanted;
    life.tell({ kind: 'name-wanted', what: id });
  }
  if (w.given?.[id]) {
    delete w.given[id]; // the name itself is still kept from whoever only looks (`everGiven`, names.ts)
    life.tell({ kind: 'named', what: id, name: '' });
  }
  for (const c of w.creatures) {
    if (c.project?.thing === id) c.project = null;
    if (c.fancies === id) delete c.fancies;
    if (c.want?.thing === id) delete c.want;
    if (c.got === id) delete c.got;
    if (c.today) delete c.today[id];
    if (c.asking?.options.some((o) => o.id === id)) delete c.asking;
    // That you like it is no use to anybody now. And it is no picture to guess at either: a memory needs two at least.
    if (c.answers) c.answers = c.answers.filter((a) => a.pick.id !== id).map((a) => ({ ...a, of: a.of.filter((o) => o.id !== id) })).filter((a) => a.of.length > 1);
    c.fond.given = c.fond.given.filter((x) => x !== id);
  }
}
/**
 * You have said yes: it falls from above, wrapped, a few steps from whoever wished for it. That one runs there and opens it
 * (`itsPresent` in ideas.ts). If something comes in between, the present waits, and nobody else touches it.
 */
function arrive(life: Life, c: Creature, t: Thing): void {
  const w = life.world, { now } = w, here = whereNow(c, now).at;
  const crowd = [...nearThings(w), ...w.creatures.map((o) => ({ ...whereNow(o, now).at, r: half(o) + 0.25, flat: 2 }))];
  // Rather to a side where there is room; on a branch or in the hollow right beside it has to do.
  const spots = [1.3, -1.3, 0.9, -0.9, 0.5, -0.5].map((dx) => freeSpot(w.place, dry(w.place, { ...here, x: here.x + dx }), crowd));
  // Near on foot, not only as the crow flies: behind the bush would be a long way round.
  const far = spots.map((s) => pathLength(findPath(w.place, here, s, crowd.filter((o) => apart(o, s) > 0.4 && apart(o, here) > 0.4)) ?? [here, { ...s, x: s.x + 99 }]));
  const at = spots.find((s, i) => apart(s, here) > 0.8 && far[i] < 2.2) ?? spots[far.indexOf(Math.min(...far))];
  c.wish = null;
  delete t.in;
  Object.assign(t, { at, wrapped: true, from: OWNER, for: c.id, made: now });
  const because = life.note({ kind: 'owner-gave', from: 'owner', whom: c.id, thing: t.id });
  life.tellThing(t);
  grow(life, c, OWNER, 'wish');
  c.mood.affection = Math.min(1, c.mood.affection + 0.1);
  if (asleep(c)) return; // it finds it when it wakes up
  if (w.playing?.cast.includes(c.id)) endScene(life, false, because); // this is more important than any story
  Object.assign(c, { plan: null, owed: null }); // from here on `itsPresent` in ideas.ts
  // It stops where it is, also in the middle of a walk, and looks.
  begin(life, c, { do: 'attend', to: t.id, takes: 1.5, feel: 'surprised', faces: at.x < here.x ? 'left' : 'right' });
  makeWay(life, c);
}
/** It is busy with the present it has wished for. Nobody disturbs it at that. */
export const UNPACKS = 'open its present';
export const unpacks = (c: Creature) => c.plan?.idea === UNPACKS;
/** A wish has just come true, or is being unpacked. No scene begins then: it would take the happy one away from it. */
export const wishComesTrue = (w: World) => w.creatures.some((c) => unpacks(c) || rejoices(c) || (!asleep(c) && w.things.some((t) => t.wrapped && t.for === c.id && w.now - (t.made ?? 0) < 60 * SECOND)));
/** It has torn off the paper. */
export function unwrap(life: Life, c: Creature, t: Thing): void {
  if (!t.wrapped || t.for !== c.id || !t.at) return;
  delete t.wrapped;
  life.tellThing(t);
  life.feels(c, 'joy', 'owner');
  beginsAfter(life, 'present', c.id, whereNow(c, life.world.now).at);
}
export function answerWish(life: Life, who: string, granted: boolean): Answer {
  const c = life.creature(who), t = life.thing(c?.wish?.thing);
  if (!c || t?.in !== DREAM) return no('it does not wish for anything at the moment');
  if (granted) {
    if (c.carried) return no('it has to stand on its feet for that');
    arrive(life, c, t);
    return yes;
  }
  dropWish(life, c);
  if (asleep(c) || c.carried || life.world.playing?.cast.includes(who)) return yes;
  // A little sad about it, and soon over it.
  c.owed = { to: chance(life.world.luck, 0.5) ? 'no wish' : 'no matter', until: life.world.now + 10 * SECOND };
  soon(life, c);
  return yes;
}
