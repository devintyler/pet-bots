// Transformations: a second egg for one, now and then, and matching looks for two best friends.
//
//   ordered    it is time for one (`due`), or the owner tries one. Opus draws it, which takes some minutes. NOTHING can be seen of
//              this yet: a story begins only when its form is finished and was looked at, so none ever waits for a model
//   turning    second egg: for some hours it feels that something is coming. Then it goes to the nest and wraps itself up
//   wrapped    for a day or so it lies beside the nest as an egg, and rests there until the owner taps it. It hatches as eggs do
//              (eggs.ts), and the owner is asked whether to keep the new form
//   matching   pair: the finished looks wait until both are up and the owner is there; then the two meet, whirl round, and change
//   pair       they match, until they quarrel, one of them has a new best friend, or some days are over
//
// HEART 6 brings the first transformation, always (docs/reviews/2026-12-28-hearts.md): its look is ordered when the sixth heart
// is half full (SIXTH_SOON), so that it is drawn and looked at in time, and waits (`sixth`, `waiting`). When the heart fills the
// moment goes on into the wrapping up (`startSixth`, from moment.ts); the egg can be tapped after a short wait, while the others
// gather, and they cheer and dance round it when it comes out. If the look is not there yet, the heart has its small moment and
// the wrapping up follows as soon as the look is ready. Chance second eggs come only after this one.
//
// Only the server hands in a tailor, and only if it was started with `--paid forms`. Without one nothing new begins in here; what
// has begun goes on to its end in any case. No dice are rolled for a home in which nothing of this has ever happened.
import { beginsAfter } from './after.ts';
import type { CreatureFile, CreatureRecord } from '../shared/creature.ts';
import type { Ceremony, FormsNow } from '../shared/forms.ts';
import type { Answer, EggNow } from '../shared/messages.ts';
import { areaAt, areasOf, canStand } from '../shared/place.ts';
import { TREE } from '../shared/tree.ts';
import type { Spot } from '../shared/place.ts';
import type { FormOrder, Made } from '../studio/tailor.ts';

import { begin } from './acts.ts';
import { bondOf, closeness, hearts, yourHearts } from './bonds.ts';
import { tellEgg } from './eggs.ts';
import { asleep, half, hatching, hourAt, isNight, staging, walking, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { lifeOf } from './lives.ts';
import { keepsItsOwn } from './own.ts';
import { between, chance } from './luck.ts';
import { endScene } from './scenes.ts';
import { DAY, HOUR, MINUTE, SECOND, nearThings } from './state.ts';
import type { Creature, Plan, World } from './state.ts';
import { shooOff } from './visitors.ts';
import { apart, freeSpot, together } from './walk.ts';
import { ceremonyOn } from './ceremony.ts';
import { aside, clearTheView } from './room.ts';
import { formOf, hang, originalOf, putOn, says, tellWardrobe, wornRecord } from './wardrobe.ts';
import { ORIGINAL } from '../shared/forms.ts';
import { OWNER } from '../shared/together.ts';

export type Forms = {
  asksAt: number; // not before this is it looked at again whether it is time for something
  turned: Record<string, number>; // when each of them last came out of a second egg
  lastTurn: number;
  lastWrap?: number; // when the last one, whoever it was, wrapped itself up
  lastPair: number; // when the last two stopped matching
  order: (FormOrder & { at: number; tried?: true; sixth?: true }) | null;
  last?: string; // what became of the last order, if nothing came of it
  turning: { who: string; file: CreatureFile; wrapsAt: number; tries: number; tried?: true; begins?: number; sixth?: true } | null; // begins: it sits in its place, and there is a sign
  wrapped: { creature: Creature; file: CreatureFile; egg: string; at: Spot; since: number; ready: number; sixth?: true } | null;
  matching: { who: [string, string]; files: CreatureFile[]; tries: number; spots?: [Spot, Spot]; since?: number; begins?: number; whirl?: NonNullable<Ceremony['whirl']>; swapped?: true } | null; // since: they set off to meet. begins: they stand face to face, and there is a sign
  pair: { who: [string, string]; looks: [string, string]; until: number; sore: number } | null; // sore: until when the last quarrel lasts
  sixth?: Record<string, 'ordered' | 'ready' | 'done'>; // heart 6: its first form is being drawn, waits (in `waiting`), or it has come out in it
  waiting?: Record<string, CreatureFile>;
  sixthTries?: Record<string, { n: number; at: number }>; // heart 6 looks that came to nothing: how many, and when the last
};
const formsOf = (w: World): Forms => (w.forms ??= { asksAt: 0, turned: {}, lastTurn: 0, lastPair: 0, order: null, turning: null, wrapped: null, matching: null, pair: null });

// How often it happens is up to the owner: settings.forms. Four times a day it is looked at whether it is time, and then one time in
// two nothing comes of it, so that it never comes on the very day.
const LOOKS = 6 * HOUR, PERHAPS = 0.5;
const WRAPS = 'wraps itself up', ALIKE = 'two alike';
/** So long after it was begun by hand, an egg can be tapped. Otherwise after a day or so. */
export const TRIED_READY = 10 * MINUTE;
/** Heart 6: its first look is ordered when the sixth heart is this full, and its egg can be tapped so soon after it wraps up. */
export const SIXTH_SOON = 5.5, SIXTH_READY = 20 * SECOND;
/** After the moment of heart 6 (its look, its dance) it sets off for the nest. */
const AFTER_THE_DANCE = 8 * SECOND;
/** A heart 6 look that came to nothing is ordered again so many days later, and so many times at most. */
const SIXTH_AGAIN = 3 * DAY, SIXTH_TRIES = 3;
const TRIES = 5; // then it happens where they are
/** So long before it begins there is a sign on the page: time to go there, for whoever wants to. */
export const AHEAD = 15 * SECOND;
/** Two that whirl, in seconds at speed 1: from the first spark to their new looks, and from there until they stand still. */
export const WHIRL = { swaps: 9, ends: 12.5 };
const GATHER = 45 * SECOND; // if they have not met by then, they try again
const QUARREL = 0.35; // so often a quarrel ends it

const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });
const name = (c: Creature) => c.record.name;

// ---- is it time for one? ------------------------------------------------------------------------------------------------

/** What makes the drawings: studio/tailor.ts, or something simple in a test. */
export type Drawer = { tend(order: FormOrder): Made };

/** Call it with every tick, after `advance`. The only door through which new forms come in. */
export function tendForms(life: Life, tailor: Drawer | undefined): void {
  if (staging(life)) return; // a scene in a test home goes first: nothing new begins meanwhile (I45)
  const w = life.world, f = w.forms;
  sixthGoesOn(life); // a look that was drawn earlier goes on to its end, also without a tailor now
  if (!tailor) return;
  if (!f?.order) {
    if (orderSixth(life)) return;
    if (w.owner.watching && w.now >= (f?.asksAt ?? 0)) maybeOrder(life);
    return;
  }
  const { order } = f, all = order.who.map((id) => life.creature(id));
  if (all.some((c) => !c)) return void (f.order = null); // somebody has said goodbye meanwhile
  const { at: _, tried, ...plain } = order;
  const made = tailor.tend(plain);
  if (made.state === 'making') return;
  f.order = null;
  if (made.state === 'given-up' && order.sixth) {
    // Ordered again only some days later, and three times at most: a fault that stays must not cost money again and again.
    const who = order.who[0], tries = (f.sixthTries ??= {});
    tries[who] = { n: (tries[who]?.n ?? 0) + 1, at: w.now };
    delete f.sixth?.[who];
  }
  if (made.state === 'given-up') return void (f.last = `Nothing came of the last one, for ${all.map((c) => name(c!)).join(' and ')}: ${made.why}.`.slice(0, 200));
  made.forms.forEach((file, i) => keepsItsOwn(all[i]!, file.record)); // renamed or tuned while it was being drawn
  if (order.sixth) {
    // Heart 6: it waits until the heart fills (or goes on now, if it has filled meanwhile).
    (f.sixth ??= {})[order.who[0]] = 'ready';
    (f.waiting ??= {})[order.who[0]] = made.forms[0];
    return sixthGoesOn(life);
  }
  if (order.kind === 'pair') f.matching = { who: order.who as [string, string], files: made.forms, tries: 0 };
  else f.turning = { who: order.who[0], file: made.forms[0], wrapsAt: w.now + (tried ? 20 * SECOND : between(w.luck, 1.5, 3.5) * HOUR), tries: 0, ...(tried && { tried }) };
}
function maybeOrder(life: Life): void {
  const w = life.world, f = formsOf(w);
  f.asksAt = w.now + LOOKS;
  if (f.turning || f.wrapped || f.matching) return; // one story at a time
  const free = w.creatures.filter((c) => !c.wardrobe?.until && !c.wardrobe?.asks && !hatching(c, w.now));
  const { afterDays, hearts: least, apartDays, againDays, pairHearts, pairApartDays } = w.settings.forms, ago = (at: number | undefined) => (w.now - (at ?? -Infinity)) / DAY;
  // Only after the first one, which heart 6 brings.
  const eggs = free.filter((c) => f.sixth?.[c.id] === 'done' && ago(c.came ?? w.now) >= afterDays && hearts(bondOf(life.world, c, OWNER)) >= least && ago(f.turned[c.id]) >= againDays);
  if (eggs.length && ago(f.lastWrap ?? f.lastTurn) >= apartDays && chance(w.luck, PERHAPS)) {
    // Whoever is closest to the owner, and has waited longest.
    const [c] = eggs.sort((a, b) => (f.turned[a.id] ?? 0) - (f.turned[b.id] ?? 0) || bondOf(life.world, b, OWNER) - bondOf(life.world, a, OWNER));
    return order(life, [c]);
  }
  if (f.pair) return;
  const best = (c: Creature) => bestFriend(w, c);
  const two = free.flatMap((a) => { const b = best(a); return b && a.id < b.id && best(b) === a && free.includes(b) && hearts(closeness(life, a.id, b.id)) >= pairHearts ? [[a, b] as const] : []; })[0];
  if (two && ago(f.lastPair) >= pairApartDays && chance(w.luck, PERHAPS)) order(life, two);
}
const bestFriend = (w: World, c: Creature) => w.creatures.filter((o) => o !== c).sort((a, b) => bondOf(w, c, b.id) - bondOf(w, c, a.id))[0] as Creature | undefined;

// ---- heart 6 ---------------------------------------------------------------------------------------------------------------

/** Somebody's sixth heart is half full and its first look has not been ordered: it is ordered now. True if it was. */
export function orderSixth(life: Life): boolean {
  const w = life.world, f = formsOf(w);
  if (f.order || f.turning || f.wrapped || f.matching) return false;
  const tried = (c: Creature) => { const t = f.sixthTries?.[c.id]; return !!t && (t.n >= SIXTH_TRIES || w.now - t.at < SIXTH_AGAIN); };
  const due = w.creatures.find((c) => yourHearts(c) >= SIXTH_SOON && !f.sixth?.[c.id] && !tried(c) && !hatching(c, w.now) && !c.wardrobe?.asks);
  if (!due) return false;
  (f.sixth ??= {})[due.id] = 'ordered';
  order(life, [due], false, true);
  return true;
}
/** Its look is ready and its sixth heart full: it wraps itself up, as soon as nothing else is going on. */
function sixthGoesOn(life: Life): void {
  const w = life.world, f = w.forms;
  if (!f?.waiting || f.turning || f.wrapped || f.matching) return;
  const c = w.creatures.find((x) => f.waiting![x.id] && f.sixth?.[x.id] === 'ready' && Math.floor(yourHearts(x)) >= 6);
  if (c) startSixth(life, c, w.now + 2 * SECOND);
}
/** The moment of heart 6 (moment.ts): if its look is ready, the moment goes on into the wrapping up. False if it is not ready. */
export function sixthHeart(life: Life, c: Creature): boolean {
  const f = life.world.forms;
  if (!f?.waiting?.[c.id] || f.turning || f.wrapped || f.matching) return false;
  startSixth(life, c, life.world.now + AFTER_THE_DANCE);
  return true;
}
function startSixth(life: Life, c: Creature, at: number): void {
  const f = formsOf(life.world), file = f.waiting![c.id];
  delete f.waiting![c.id];
  f.turning = { who: c.id, file, wrapsAt: at, tries: 0, sixth: true };
  life.later({ when: at, kind: 'forms' });
}
export const sixthIsReady = (w: World, who: string): boolean => !!w.forms?.waiting?.[who];
export const sixthIsDrawn = (w: World, who: string): boolean => w.forms?.sixth?.[who] === 'ordered';

function order(life: Life, who: readonly Creature[], tried = false, sixth = false): void {
  const w = life.world, f = formsOf(w), kind = who.length > 1 ? ('pair' as const) : ('second-egg' as const);
  // A second egg begins with the original, so that somebody is still itself after many of them. A pair, with what each wears now.
  const records = who.map((c) => (kind === 'pair' ? toDrawOn(life, c, formOf(c)?.kind === 'pair' ? c.wardrobe!.before : (c.wardrobe?.wears ?? ORIGINAL)) : toDrawOn(life, c, ORIGINAL)));
  f.order = { id: `form-${Math.round(w.now).toString(36)}`, kind, who: who.map((c) => c.id), records, lives: who.map((c) => lifeOf(life, c)), at: w.now, ...(tried && { tried: true }), ...(sixth && { sixth: true }) };
  delete f.last;
}
/** As it looks, but with the numbers it hatched with: growing up is added again when it is worn. */
function toDrawOn(life: Life, c: Creature, form: string): CreatureRecord {
  const { mind, moves, eyes, body, voice } = formOf(c, form)?.record ?? originalOf(c);
  return structuredClone({ ...wornRecord(life, c, form), mind, moves, eyes, body, voice });
}

/** The owner does not want to wait for weeks: one now, to see how it is. COSTS MONEY. */
export function tryForm(life: Life, who: string, mate: string | undefined, on: boolean): Answer {
  const w = life.world, a = life.creature(who), b = life.creature(mate);
  if (!on) return no('this home was started without --paid forms');
  const busy = whatGoesOn(life);
  if (busy) return no(busy);
  if (!a || (mate !== undefined && (!b || a === b))) return no('nobody here is called that');
  if (w.settings.money.paused) return no('all model calls are paused in the settings');
  order(life, b ? [a, b] : [a], true);
  return yes;
}
/** What has to be over before the owner can begin another one. Two that match are no hindrance. */
function whatGoesOn(life: Life): string | null {
  const f = life.world.forms, called = (ids: readonly string[]) => ids.map((id) => life.nameOf(id)).join(' and ');
  if (f?.order) return `A new look for ${called(f.order.who)} is being drawn. That takes some minutes`;
  if (f?.turning) return `${called([f.turning.who])} is about to wrap itself up, by day and while you watch`;
  if (f?.wrapped) return `${name(f.wrapped.creature)} is in its second egg`;
  if (f?.matching) return `${called(f.matching.who)} are about to match, by day and while you watch`;
  return null;
}
export const formsNow = (life: Life, on: boolean, trouble?: string): FormsNow => {
  const f = life.world.forms, busy = whatGoesOn(life);
  return { on, ...(busy && { busy: `${busy}.${f?.order && trouble ? ` It has to rest for a while: ${trouble}` : ''}`.slice(0, 200) }), ...(f?.last && { last: f.last }), who: life.world.creatures.slice(0, 12).map((c) => ({ id: c.id, name: name(c) })) };
};

// ---- how it goes on ----------------------------------------------------------------------------------------------------

export const formsGoOnBy = (w: World): boolean => !!w.forms && !!(w.forms.turning || w.forms.wrapped || w.forms.matching || w.forms.pair);

/** Called again and again while something is under way (run.ts). It looks only at the world, so it can go on after a restart. */
export function formsGoOn(life: Life): void {
  const w = life.world, f = w.forms;
  if (!f) return;
  let wait = MINUTE;
  if (f.turning && !life.creature(f.turning.who)) f.turning = null;
  if (f.matching?.who.some((id) => !life.creature(id))) f.matching = null;
  if (f.pair) pairGoesOn(life);
  if (f.wrapped) {
    if (w.now < f.wrapped.ready) wait = Math.min(wait, f.wrapped.ready - w.now);
    else tellEgg(life); // it can be tapped now
  }
  if (f.turning && w.now >= f.turning.wrapsAt) {
    const c = life.creature(f.turning.who)!;
    if (canBegin(life, c)) {
      const place = spotBesideNest(w), here = whereNow(c, w.now).at;
      if (f.turning.begins && c.plan?.idea !== WRAPS && here.patch === place.patch && apart(here, place) < 0.8 && !walking(c, w.now)) {
        // You have poked it, and it answers. It stays where it is, and the sign holds.
        if (!c.plan?.steps.length) setOff(life, c, { idea: WRAPS, steps: [{ do: 'sit', feel: 'sleepy', stay: AHEAD / SECOND }] });
      } else if (c.plan?.idea !== WRAPS) {
        f.turning.tries++;
        callOff(life, f.turning);
        setOff(life, c, { idea: WRAPS, steps: [{ do: 'go', at: spotBesideNest(w), how: 'heavy', feel: 'sleepy' }] });
      }
      // The sign has said when: then it happens, whatever it is just doing there.
      const { begins } = f.turning;
      if (begins && w.now >= begins) wrapUp(life, c);
      wait = begins && w.now < begins ? Math.min(500, begins - w.now) : 3 * SECOND;
    } else if (f.turning.begins) {
      callOff(life, f.turning);
      wait = 3 * SECOND;
    } else wait = Math.min(wait, w.owner.watching ? 5 * SECOND : MINUTE);
  } else if (f.turning) wait = Math.min(wait, f.turning.wrapsAt - w.now);
  if (f.matching) wait = Math.min(wait, matchingGoesOn(life));
  life.later({ when: w.now + Math.max(200, wait), kind: 'forms' });
}
/** By day, in nobody's way, and only while the owner is really there: the page is open, and they have touched something lately. */
function canBegin(life: Life, c: Creature): boolean {
  const w = life.world;
  return w.owner.watching && w.owner.active !== false && !life.night && !w.playing && !w.opening && !w.farewell && !ceremonyOn(w) && !c.carried && !asleep(c) && !hatching(c, w.now);
}
function setOff(life: Life, c: Creature, plan: Plan): void {
  c.plan = plan;
  Object.assign(c, { owed: null, noticed: null, freeAt: Math.max(life.world.now + 50, Math.min(c.freeAt, life.world.now + 1500)) });
}
/** What it does in the hours before: it feels that something is coming. habits.ts asks when it has nothing else to do. */
export function comingOn(life: Life, c: Creature): Plan | null {
  const w = life.world, t = w.forms?.turning;
  if (t?.who !== c.id || life.night || !chance(w.luck, 0.3)) return null;
  return { idea: 'something is coming', steps: [{ do: 'look', stay: 1, feel: 'surprised' }, says(life, 'changing'), chance(w.luck, 0.5) ? { do: 'dance' } : { do: 'sit', stay: between(w.luck, 5, 12), feel: 'sleepy' }] };
}
/** habits.ts asks this when a plan is through. True: that was the moment, and it is taken care of. */
export function planIsThrough(life: Life, c: Creature): boolean {
  const f = life.world.forms;
  if (c.plan?.idea === WRAPS && f?.turning?.who === c.id) wrapUp(life, c);
  else if (c.plan?.idea === ALIKE && f?.matching?.who.includes(c.id)) staysThere(life, c);
  else return false;
  return true;
}
/** In its place, or on its way there: what the others say or do to it can wait. You it still answers (habits.ts). */
export const waitsForIt = (c: Creature): boolean => c.plan?.idea === WRAPS || c.plan?.idea === ALIKE;
/** It has nothing more to do until the wind rises, and does not think of anything else either. */
function staysThere(life: Life, c: Creature): void {
  const other = life.world.forms!.matching!.who.find((id) => id !== c.id)!;
  c.plan = { idea: ALIKE, steps: [{ do: 'look', to: other, feel: 'love', stay: 3 }] };
  c.freeAt = life.world.now + 50;
}
/** Not yet where it should be, for instance because somebody stood in the way: once more, but not for ever. */
function onceMore(life: Life, c: Creature): void {
  c.plan = null;
  c.freeAt = life.world.now + 2 * SECOND;
}

// ---- a second egg ------------------------------------------------------------------------------------------------------

/** Beside the nest and in front of it: an ordinary egg may be resting there, and nothing should hide this one. */
function spotBesideNest(w: World): Spot {
  const nest = (w.place.points.find((p) => p.kind === 'nest') ?? w.place.points[0]).at;
  return freeSpot(w.place, { ...nest, x: nest.x - 0.95, z: nest.z + 0.85 }, nearThings(w));
}
function wrapUp(life: Life, c: Creature): void {
  const w = life.world, f = w.forms!, t = f.turning!, here = whereNow(c, w.now).at, spot = spotBesideNest(w);
  if (t.tries < TRIES && !(here.patch === spot.patch && apart(here, spot) < 0.8)) return onceMore(life, c);
  if (!t.begins) {
    // It is in its place. Now there is a sign, and it says goodbye for a while.
    t.begins = w.now + AHEAD;
    announce(life, { what: 'wrapping', who: [c.id], at: here, begins: t.begins, until: t.begins + 20 * SECOND });
    c.plan = { idea: WRAPS, steps: [{ do: 'look', stay: 1, feel: 'love' }, says(life, 'wrapping'), { do: 'wave', feel: 'happy' }] };
    c.freeAt = w.now + 50;
    clearTheView(life);
    return;
  }
  if (w.now < t.begins) {
    c.plan = { idea: WRAPS, steps: [{ do: 'sit', feel: 'sleepy', stay: AHEAD / SECOND }] };
    c.freeAt = w.now + 50;
    return;
  }
  if (w.playing?.cast.includes(c.id)) endScene(life, false);
  putDown(life, c);
  if (f.pair?.who.includes(c.id)) endPair(life, 'time');
  shooOff(life, c);
  const at = apart(here, spot) < 0.8 ? { ...here } : spot, hours = between(w.luck, 18, 28);
  // While it is in there it is not one of `creatures`: nobody can talk to it, carry it or write it into a scene.
  w.creatures = w.creatures.filter((o) => o !== c);
  w.later = w.later.filter((l) => !(l.by?.who === c.id || ('who' in l && l.who === c.id) || ('to' in l && l.to === c.id) || ('from' in l && l.from === c.id)));
  Object.assign(c, { at, act: null, plan: null, owed: null });
  let ready = w.now + (t.sixth ? SIXTH_READY : t.tried ? TRIED_READY : hours * HOUR);
  const hour = hourAt(ready, w.offset);
  if (!t.tried && !t.sixth && isNight(hour, w.settings.world)) ready += ((w.settings.world.nightTo - hour + 24) % 24) * HOUR + HOUR; // an hour into the morning
  const because = life.note({ kind: 'wrapped', from: 'world', who: c.id });
  f.wrapped = { creature: c, file: t.file, egg: `second-egg-${because}`, at, since: w.now, ready, ...(t.sixth && { sixth: true }) };
  f.turning = null;
  f.lastWrap = w.now;
  announce(life, { what: 'wrapping', who: [c.id], at, begins: t.begins, until: w.now + 4 * SECOND });
  const egg = secondEgg(w)!;
  w.eggs = [...w.eggs, egg];
  life.tell({ kind: 'wrap', who: c.id, egg });
  w.creatures.forEach((o, i) => {
    if (o.owed?.by === c.id) o.owed = null;
    if (o.carried || asleep(o) || !together(w.place, whereNow(o, w.now).at, at)) return;
    // Heart 6: a small celebration. They gather round the egg and wait for it, until you tap it.
    if (t.sixth) o.plan = { idea: 'where is it', because, steps: [{ do: 'look', to: egg.id, feel: 'surprised', stay: 0.8 }, { do: 'go', at: aside(life, o, at), how: 'bouncy' }, { do: 'look', to: egg.id, stay: 1.5, feel: 'curious', main: true }, ...(i % 2 ? [] : [says(life, 'waitFor')]), { do: 'look', to: egg.id, stay: SIXTH_READY / SECOND, feel: 'happy' }] };
    else o.plan = { idea: 'where is it', because, steps: [{ do: 'look', to: egg.id, feel: 'surprised', stay: 2.5, main: true }, ...(i ? [] : [says(life, 'egg')])] };
    o.freeAt = Math.min(Math.max(o.freeAt, w.now + 700 * (i + 1)), w.now + 5 * SECOND);
  });
  clearTheView(life); // whoever stands before the egg (of those who only look) steps to the side first (B25)
}
/** What the page may know of it: everybody has seen who went in, and nobody knows what comes out. */
export function secondEgg(w: World): EggNow | null {
  const e = w.forms?.wrapped;
  if (!e) return null;
  const { main, accent } = originalOf(e.creature).colors;
  return { id: e.egg, at: e.at, main, accent, ready: w.now >= e.ready, since: Math.round(e.since), about: Math.round(e.ready), of: { who: e.creature.id, name: name(e.creature), since: Math.round(e.since), about: Math.round(e.ready) } };
}
/** It comes out (eggs.ts): the same creature with everything it knows, in its new form. The page asks about it when it stands there. */
export function comesOut(life: Life): Creature {
  const w = life.world, f = w.forms!, { creature: c, file, sixth } = f.wrapped!;
  f.wrapped = null;
  if (sixth) (f.sixth ??= {})[c.id] = 'done';
  f.turned[c.id] = f.lastTurn = w.now;
  w.creatures.push(c);
  hang(life, c, file, 'second-egg');
  const wardrobe = c.wardrobe!;
  Object.assign(wardrobe, { before: wardrobe.wears, wears: file.id, asks: file.id });
  delete wardrobe.until;
  Object.assign(c, { facing: 'right', stance: 'stand', carried: false, waited: 0, missed: null, noticed: null, sore: null, longing: 0, moodAt: w.now, feel: { is: 'calm', until: 0 }, mood: { joy: 0.95, energy: 1, curiosity: 0.9, affection: Math.max(0.7, c.mood.affection) } });
  c.record = wornRecord(life, c);
  return c;
}

// ---- two that match ----------------------------------------------------------------------------------------------------

// They meet, and nothing is said of it. When they stand face to face there is a sign, and AHEAD later the air begins to move: `whirl`. The page draws it,
// with music (draw/stage.ts, home/music.ts); here are only its times. In the middle of it they have their new looks.

/** Gives how long to wait before looking again. */
function matchingGoesOn(life: Life): number {
  const w = life.world, f = w.forms!, m = f.matching!, [a, b] = m.who.map((id) => life.creature(id)!);
  if (m.whirl) {
    if (w.now >= m.whirl.swaps && !m.swapped) match(life, a, b);
    if (w.now < m.whirl.ends) return (m.swapped ? m.whirl.ends : m.whirl.swaps) - w.now;
    f.matching = null;
    rejoice(life, a, b);
    return MINUTE;
  }
  if (!canBegin(life, a) || !canBegin(life, b)) {
    callOff(life, m);
    return w.owner.watching ? 3 * SECOND : MINUTE;
  }
  if (m.tries >= TRIES) {
    // There is no way for them to meet: then it happens where they are, without the show.
    match(life, a, b);
    f.matching = null;
    rejoice(life, a, b);
    return MINUTE;
  }
  if (!m.spots || (!m.begins && w.now > m.since! + GATHER && ![a, b].some((c) => walking(c, w.now)))) {
    for (const c of [a, b]) if (c.plan?.idea === ALIKE) c.plan = null;
    m.tries++;
    m.spots = meetingSpots(life, a, b);
    m.since = w.now;
    callOff(life, m);
  }
  let there = true;
  [a, b].forEach((c, i) => {
    const o = i ? a : b, spot = m.spots![i], at = whereNow(c, w.now).at;
    if (at.patch === spot.patch && apart(at, spot) < 0.35 && !walking(c, w.now)) return;
    there = false;
    if (c.plan?.idea !== ALIKE) setOff(life, c, { idea: ALIKE, steps: [{ do: 'look', to: o.id, feel: 'love' }, { do: 'go', at: spot, how: 'bouncy' }, { do: 'look', to: o.id, feel: 'love', stay: 60 }] });
  });
  if (!there) {
    callOff(life, m);
    return 500;
  }
  // You have poked one of them, and it has answered: back to the other one, before it thinks of something else.
  if (m.begins) for (const c of [a, b]) if (c.plan?.idea !== ALIKE && !c.plan?.steps.length) staysThere(life, c);
  if (!m.begins) {
    m.begins = w.now + AHEAD;
    announce(life, { what: 'matching', who: m.who, at: middle(m.spots), begins: m.begins, until: m.begins + 30 * SECOND });
    // They cannot stand still any more: the one laughs, the other one waves and says something.
    [a, b].forEach((c, i) => {
      const to = (i ? a : b).id;
      c.plan = { idea: ALIKE, steps: [...(i ? [{ do: 'wave', to, feel: 'joy' } as const, says(life, 'soonAlike', to), { do: 'laugh' } as const] : [{ do: 'look', to, stay: 2 } as const, { do: 'laugh', feel: 'joy' } as const, says(life, 'soonAlike', to)]), { do: 'look', to, stay: 30, feel: 'love' }] };
      c.freeAt = w.now + 100;
    });
    clearTheView(life);
  }
  return w.now < m.begins ? Math.min(500, m.begins - w.now) : beginWhirl(life, a, b);
}
function beginWhirl(life: Life, a: Creature, b: Creature): number {
  const w = life.world, m = w.forms!.matching!, long = (seconds: number) => Math.round((seconds / w.settings.feel.speed) * SECOND), starts = Math.round(w.now) + 300;
  const whirl = { starts, swaps: starts + long(WHIRL.swaps), ends: starts + long(WHIRL.ends) };
  m.whirl = whirl;
  [a, b].forEach((c, i) => {
    const o = i ? a : b;
    putDown(life, c);
    begin(life, c, { do: 'attend', to: o.id, takes: (whirl.ends - w.now) / SECOND, feel: 'love', faces: m.spots![i].x < m.spots![1 - i].x ? 'right' : 'left' });
    Object.assign(c, { plan: null, owed: null, whirls: whirl.ends, freeAt: whirl.ends + 100 });
  });
  const at = middle(m.spots!);
  announce(life, { what: 'matching', who: m.who, at, begins: starts, until: whirl.ends, whirl });
  // Whoever is near stops, and cannot look away.
  for (const o of w.creatures) {
    if (o === a || o === b || o.carried || asleep(o) || !together(w.place, whereNow(o, w.now).at, at) || apart(whereNow(o, w.now).at, at) > 7) continue;
    o.plan = { idea: 'what is that', steps: [{ do: 'look', to: a.id, feel: 'surprised', stay: (whirl.ends - w.now) / SECOND - 3, main: true }, { do: 'laugh', feel: 'joy' }] };
    o.freeAt = Math.min(Math.max(o.freeAt, w.now + 500), w.now + 3 * SECOND);
  }
  clearTheView(life);
  return whirl.swaps - w.now;
}
/** Now they have their new looks. */
function match(life: Life, a: Creature, b: Creature): void {
  const w = life.world, f = w.forms!, m = f.matching!;
  if (f.pair) endPair(life, 'time');
  m.swapped = true;
  const looks = [a, b].map((c, i) => hang(life, c, m.files[i], 'pair', m.who[1 - i]).id) as [string, string];
  f.pair = { who: m.who, looks, until: w.now + w.settings.forms.pairLasts * between(w.luck, 0.7, 1.3) * DAY, sore: 0 };
  life.note({ kind: 'matched', from: 'world', who: a.id, whom: b.id });
  [a, b].forEach((c, i) => {
    delete c.wardrobe!.until;
    putOn(life, c, looks[i], 'quietly');
    tellWardrobe(life, c);
  });
}
function rejoice(life: Life, a: Creature, b: Creature): void {
  const w = life.world;
  if (!a.carried) beginsAfter(life, 'form', a.id, whereNow(a, w.now).at);
  [a, b].forEach((c, i) => {
    const o = i ? a : b;
    if (c.carried || asleep(c)) return;
    c.plan = { idea: 'we match', steps: [{ do: 'look', to: o.id, feel: 'surprised', stay: 1 }, ...(i ? [{ do: 'laugh', feel: 'joy' } as const] : [says(life, 'alike', o.id)]), { do: 'dance', to: o.id, feel: 'joy', main: true }, ...(i ? [says(life, 'alike', a.id)] : [])] };
    c.freeAt = w.now + 200 + 900 * i;
  });
}
/** An open spot with room for two and for the wind round them; rather where you look, and not far. */
function meetingSpots(life: Life, a: Creature, b: Creature): [Spot, Spot] {
  const w = life.world, here = [a, b].map((c) => whereNow(c, w.now).at), GAP = 0.62;
  // Never in the tree homes: there is no room for it there. Then where you look, or the first part of the place.
  const outside = (id: string | undefined) => (id === TREE.area ? undefined : id);
  const area = here.map((at) => outside(areaAt(w.place, at.x)?.id)).find((id) => id !== undefined && id === w.owner.area) ?? outside(areaAt(w.place, here[0].x)?.id) ?? outside(w.owner.area) ?? areasOf(w.place)[0]?.id;
  const ground = w.place.points.filter((p) => ['open', 'view', 'play'].includes(p.kind) && areaAt(w.place, p.at.x)?.id === area);
  const near = here.filter((at) => areaAt(w.place, at.x)?.id === area), from = near[0] ?? ground[0]?.at ?? here[0], far = (at: Spot) => Math.max(0, ...near.map((x) => apart(x, at)));
  const two = (at: Spot): [Spot, Spot] => [{ ...at, x: at.x - GAP }, { ...at, x: at.x + GAP }];
  const crowd = w.creatures.filter((c) => c !== a && c !== b && !c.carried).map((c) => whereNow(c, w.now).at);
  // Half way between them, and rather on open ground in front than up on a branch or far back.
  const able = ground.map((p) => ({ s: two(p.at), much: far(p.at) + (p.kind === 'open' ? 0 : 3) + 2 * Math.max(0, -p.at.z) })).filter(({ s }) => s.every((x) => canStand(w.place, x)) && crowd.every((o) => apart(o, s[0]) > 1.2 && apart(o, s[1]) > 1.2)).sort((x, y) => x.much - y.much).map(({ s }) => s);
  const spots = able[w.forms!.matching!.tries - 1] ?? able[0] ?? two(freeSpot(w.place, from, nearThings(w)));
  // Whoever stands on the left stays on the left.
  return here[0].x <= here[1].x ? spots : [spots[1], spots[0]];
}
/** Two are in the middle of it: nothing else that everybody is wanted at may begin. */
export const whirling = (w: World): boolean => !!w.forms?.matching?.whirl && w.now < w.forms.matching.whirl.ends;

// ---- so that nobody misses it ------------------------------------------------------------------------------------------

function announce(life: Life, ceremony: Ceremony): void {
  const whole = { ...ceremony, begins: Math.round(ceremony.begins), until: Math.round(ceremony.until) };
  life.world.ceremony = whole;
  life.tell({ kind: 'ceremony', ceremony: whole });
}
/** Something came in between: the sign goes away, and there will be a new one when they are ready again. */
function callOff(life: Life, story: { begins?: number }): void {
  const { ceremony, now } = life.world;
  if (!story.begins) return;
  delete story.begins;
  if (ceremony) announce(life, { ...ceremony, until: Math.min(ceremony.until, now - 1) });
}
const middle = ([a, b]: [Spot, Spot]): Spot => ({ ...a, x: (a.x + b.x) / 2 });
/** It needs its hands for something else now. */
function putDown(life: Life, c: Creature): void {
  const w = life.world, held = life.held(c), { at } = whereNow(c, w.now);
  if (!held) return;
  delete held.heldBy;
  delete held.hand;
  held.at = freeSpot(w.place, { ...at, x: at.x + half(c) + 0.3 }, nearThings(w));
  life.tellThing(held);
}

function pairGoesOn(life: Life): void {
  const w = life.world, f = w.forms!, p = f.pair!, [a, b] = p.who.map((id) => life.creature(id));
  // In its second egg, or gone for good: then the other one is left with it.
  if (!a || !b) return endPair(life, 'time');
  const cross = [a.sore?.who === b.id ? a.sore.until : 0, b.sore?.who === a.id ? b.sore.until : 0].reduce((x, y) => Math.max(x, y));
  if (cross > p.sore) {
    p.sore = cross; // the same quarrel counts once
    if (chance(w.luck, QUARREL)) return endPair(life, 'fight');
  }
  const elsewhere = (c: Creature, o: Creature) => { const best = bestFriend(w, c); return !!best && best !== o && bondOf(w, c, best.id) > bondOf(w, c, o.id) + 0.03; };
  if (elsewhere(a, b) || elsewhere(b, a)) return endPair(life, 'friend');
  if (w.now >= p.until && !life.night) endPair(life, 'time');
}
/** The looks stay in both wardrobes. */
export function endPair(life: Life, why: 'fight' | 'friend' | 'time'): void {
  const w = life.world, f = w.forms!, p = f.pair!;
  f.pair = null;
  f.lastPair = w.now;
  const because = life.note({ kind: 'unmatched', from: 'world', who: p.who[0], whom: p.who[1] });
  p.who.forEach((id, i) => {
    const c = life.creature(id), look = c && formOf(c, p.looks[i]);
    if (!c || !look) return;
    look.ended = true;
    const wardrobe = c.wardrobe!;
    // The owner may have put it on for some days: then it keeps it on for so long.
    if (wardrobe.wears === look.id && !wardrobe.until) putOn(life, c, wardrobe.before, 'quietly');
    tellWardrobe(life, c);
    if (asleep(c) || c.carried || w.playing?.cast.includes(id) || w.opening || w.farewell || c.plan?.steps.length) return;
    c.plan = { idea: 'not alike any more', because, steps: [{ do: 'look', stay: 1.5, feel: why === 'fight' ? 'cross' : 'calm' }, why === 'fight' ? { do: 'stomp', feel: 'cross' } : says(life, 'unlike')] };
  });
}
/** For a rebuilt place, and for `begin.ts`. */
export function moveEgg(w: World, stay: (at: Spot) => Spot): void {
  const e = w.forms?.wrapped;
  if (!e) return;
  e.at = stay(e.at);
  e.creature.at = e.at;
}
