// Transformations: a second egg for one, now and then, and matching looks for two best friends.
//
//   ordered    it is time for one (`due`), or the owner tries one. Opus draws it, which takes some minutes. NOTHING can be seen of
//              this yet: a story begins only when its form is finished and was looked at, so none ever waits for a model
//   turning    second egg: for some hours it feels that something is coming. Then it goes to the nest and wraps itself up
//   wrapped    for a day or so it lies beside the nest as an egg, and rests there until the owner taps it. It hatches as eggs do
//              (eggs.ts), and the owner is asked whether to keep the new form
//   matching   pair: the finished looks wait until both are up and somebody watches; then the two meet and change
//   pair       they match, until they quarrel, one of them has a new best friend, or some days are over
//
// Only the server hands in a tailor, and only if it was started with `--paid forms`. Without one nothing new begins in here; what
// has begun goes on to its end in any case. No dice are rolled for a home in which nothing of this has ever happened.
import type { CreatureFile, CreatureRecord } from '../shared/creature.ts';
import type { FormsNow } from '../shared/forms.ts';
import type { Answer, EggNow } from '../shared/messages.ts';
import type { Spot } from '../shared/place.ts';
import type { FormOrder, Made } from '../studio/tailor.ts';

import { bondOf, closeness } from './bonds.ts';
import { tellEgg } from './eggs.ts';
import { asleep, half, hatching, hourAt, isNight, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { lifeOf } from './lives.ts';
import { between, chance } from './luck.ts';
import { endScene } from './scenes.ts';
import { DAY, HOUR, MINUTE, SECOND, nearThings } from './state.ts';
import type { Creature, Plan, World } from './state.ts';
import { shooOff } from './visitors.ts';
import { apart, freeSpot, together } from './walk.ts';
import { formOf, hang, originalOf, putOn, says, tellWardrobe, wornRecord } from './wardrobe.ts';
import { ORIGINAL } from '../shared/forms.ts';

export type Forms = {
  asksAt: number; // not before this is it looked at again whether it is time for something
  turned: Record<string, number>; // when each of them last came out of a second egg
  lastTurn: number;
  lastPair: number; // when the last two stopped matching
  order: (FormOrder & { at: number; tried?: true }) | null;
  last?: string; // what became of the last order, if nothing came of it
  turning: { who: string; file: CreatureFile; wrapsAt: number; tries: number; tried?: true } | null;
  wrapped: { creature: Creature; file: CreatureFile; egg: string; at: Spot; since: number; ready: number } | null;
  matching: { who: [string, string]; files: CreatureFile[]; tries: number } | null;
  pair: { who: [string, string]; looks: [string, string]; until: number; sore: number } | null; // sore: until when the last quarrel lasts
};
const formsOf = (w: World): Forms => (w.forms ??= { asksAt: 0, turned: {}, lastTurn: 0, lastPair: 0, order: null, turning: null, wrapped: null, matching: null, pair: null });

/** How rare it all is. */
export const RARE = {
  egg: { lived: 21 * DAY, bond: 0.6, again: 45 * DAY, anybody: 10 * DAY }, // since it came, how close to the owner, since its own last one, since anybody's
  pair: { close: 0.7, again: 14 * DAY, lasts: [4, 8] as const }, // days
  chance: 0.2, // once a day, for whoever could: so it never comes on the very day
};
const WRAPS = 'wraps itself up', ALIKE = 'two alike';
/** So long after it was begun by hand, an egg can be tapped. Otherwise after a day or so. */
export const TRIED_READY = 10 * MINUTE;
const TRIES = 5; // then it happens where they are
const QUARREL = 0.35; // so often a quarrel ends it

const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });
const name = (c: Creature) => c.record.name;

// ---- is it time for one? ------------------------------------------------------------------------------------------------

/** What makes the drawings: studio/tailor.ts, or something simple in a test. */
export type Drawer = { tend(order: FormOrder): Made };

/** Call it with every tick, after `advance`. The only door through which new forms come in. */
export function tendForms(life: Life, tailor: Drawer | undefined): void {
  const w = life.world, f = w.forms;
  if (!tailor) return;
  if (!f?.order) {
    if (w.owner.watching && w.now >= (f?.asksAt ?? 0)) maybeOrder(life);
    return;
  }
  const { order } = f, all = order.who.map((id) => life.creature(id));
  if (all.some((c) => !c)) return void (f.order = null); // somebody has said goodbye meanwhile
  const { at: _, tried, ...plain } = order;
  const made = tailor.tend(plain);
  if (made.state === 'making') return;
  f.order = null;
  if (made.state === 'given-up') return void (f.last = `Nothing came of the last one, for ${all.map((c) => name(c!)).join(' and ')}: ${made.why}.`.slice(0, 200));
  if (order.kind === 'pair') f.matching = { who: order.who as [string, string], files: made.forms, tries: 0 };
  else f.turning = { who: order.who[0], file: made.forms[0], wrapsAt: w.now + (tried ? 20 * SECOND : between(w.luck, 1.5, 3.5) * HOUR), tries: 0, ...(tried && { tried }) };
}
function maybeOrder(life: Life): void {
  const w = life.world, f = formsOf(w);
  f.asksAt = w.now + DAY;
  if (f.turning || f.wrapped || f.matching || f.pair) return; // one story at a time
  const free = w.creatures.filter((c) => !c.wardrobe?.until && !c.wardrobe?.asks && !hatching(c, w.now));
  const { egg, pair } = RARE;
  const eggs = free.filter((c) => w.now - (c.came ?? w.now) >= egg.lived && bondOf(c, 'owner') >= egg.bond && w.now - (f.turned[c.id] ?? -Infinity) >= egg.again);
  if (eggs.length && w.now - f.lastTurn >= egg.anybody && chance(w.luck, RARE.chance)) {
    // Whoever is closest to the owner, and has waited longest.
    const [c] = eggs.sort((a, b) => (f.turned[a.id] ?? 0) - (f.turned[b.id] ?? 0) || bondOf(b, 'owner') - bondOf(a, 'owner'));
    return order(life, [c]);
  }
  const best = (c: Creature) => bestFriend(w, c);
  const two = free.flatMap((a) => { const b = best(a); return b && a.id < b.id && best(b) === a && free.includes(b) && closeness(life, a.id, b.id) >= pair.close ? [[a, b] as const] : []; })[0];
  if (two && w.now - f.lastPair >= pair.again && chance(w.luck, RARE.chance)) order(life, two);
}
const bestFriend = (w: World, c: Creature) => w.creatures.filter((o) => o !== c).sort((a, b) => bondOf(c, b.id) - bondOf(c, a.id))[0] as Creature | undefined;

function order(life: Life, who: readonly Creature[], tried = false): void {
  const w = life.world, f = formsOf(w), kind = who.length > 1 ? ('pair' as const) : ('second-egg' as const);
  // A second egg begins with the original, so that somebody is still itself after many of them. A pair, with what each wears now.
  const records = who.map((c) => (kind === 'pair' ? toDrawOn(life, c, formOf(c)?.kind === 'pair' ? c.wardrobe!.before : (c.wardrobe?.wears ?? ORIGINAL)) : toDrawOn(life, c, ORIGINAL)));
  f.order = { id: `form-${Math.round(w.now).toString(36)}`, kind, who: who.map((c) => c.id), records, lives: who.map((c) => lifeOf(life, c)), at: w.now, ...(tried && { tried: true }) };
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
      if (c.plan?.idea !== WRAPS) {
        f.turning.tries++;
        setOff(life, c, { idea: WRAPS, steps: [{ do: 'go', at: spotBesideNest(w), how: 'heavy', feel: 'sleepy' }, { do: 'look', stay: 1.5, feel: 'love' }, says(life, 'wrapping'), { do: 'wave', feel: 'happy' }, { do: 'sit', stay: 1.5, feel: 'sleepy' }] });
      }
      wait = 3 * SECOND;
    } else wait = 5 * SECOND;
  } else if (f.turning) wait = Math.min(wait, f.turning.wrapsAt - w.now);
  if (f.matching) {
    const [a, b] = f.matching.who.map((id) => life.creature(id)!);
    if (canBegin(life, a) && canBegin(life, b) && a.plan?.idea !== ALIKE) {
      f.matching.tries++;
      setOff(life, a, { idea: ALIKE, steps: [{ do: 'look', to: b.id, feel: 'love' }, { do: 'go', to: b.id, how: 'bouncy' }, { do: 'hug', to: b.id, feel: 'love', main: true }] });
    }
    wait = 3 * SECOND;
  }
  life.later({ when: w.now + Math.max(200, wait), kind: 'forms' });
}
/** By day, seen, and in nobody's way. */
function canBegin(life: Life, c: Creature): boolean {
  const w = life.world;
  return w.owner.watching && !life.night && !w.playing && !w.opening && !w.farewell && !c.carried && !asleep(c) && !hatching(c, w.now);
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
  else if (c.plan?.idea === ALIKE && f?.matching?.who[0] === c.id) match(life, c);
  else return false;
  return true;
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
  if (w.playing?.cast.includes(c.id)) endScene(life, false);
  const held = life.held(c);
  if (held) {
    delete held.heldBy;
    held.at = freeSpot(w.place, { ...here, x: here.x + half(c) + 0.3 }, nearThings(w));
    life.tellThing(held);
  }
  if (f.pair?.who.includes(c.id)) endPair(life, 'time');
  shooOff(life, c);
  const at = apart(here, spot) < 0.8 ? { ...here } : spot, hours = between(w.luck, 18, 28);
  // While it is in there it is not one of `creatures`: nobody can talk to it, carry it or write it into a scene.
  w.creatures = w.creatures.filter((o) => o !== c);
  w.later = w.later.filter((l) => !(l.by?.who === c.id || ('who' in l && l.who === c.id) || ('to' in l && l.to === c.id) || ('from' in l && l.from === c.id)));
  Object.assign(c, { at, act: null, plan: null, owed: null });
  let ready = w.now + (t.tried ? TRIED_READY : hours * HOUR);
  const hour = hourAt(ready, w.offset);
  if (!t.tried && isNight(hour, w.settings.world)) ready += ((w.settings.world.nightTo - hour + 24) % 24) * HOUR + HOUR; // an hour into the morning
  const because = life.note({ kind: 'wrapped', from: 'world', who: c.id });
  f.wrapped = { creature: c, file: t.file, egg: `second-egg-${because}`, at, since: w.now, ready };
  f.turning = null;
  const egg = secondEgg(w)!;
  w.eggs = [...w.eggs, egg];
  life.tell({ kind: 'wrap', who: c.id, egg });
  w.creatures.forEach((o, i) => {
    if (o.owed?.by === c.id) o.owed = null;
    if (o.carried || asleep(o) || !together(w.place, whereNow(o, w.now).at, at)) return;
    o.plan = { idea: 'where is it', because, steps: [{ do: 'look', to: egg.id, feel: 'surprised', stay: 2.5, main: true }, ...(i ? [] : [says(life, 'egg')])] };
    o.freeAt = Math.min(Math.max(o.freeAt, w.now + 700 * (i + 1)), w.now + 5 * SECOND);
  });
}
/** What the page may know of it: everybody has seen who went in, and nobody knows what comes out. */
export function secondEgg(w: World): EggNow | null {
  const e = w.forms?.wrapped;
  if (!e) return null;
  const { main, accent } = originalOf(e.creature).colors;
  return { id: e.egg, at: e.at, main, accent, ready: w.now >= e.ready, of: { who: e.creature.id, name: name(e.creature), since: Math.round(e.since), about: Math.round(e.ready) } };
}
/** It comes out (eggs.ts): the same creature with everything it knows, in its new form. The page asks about it when it stands there. */
export function comesOut(life: Life): Creature {
  const w = life.world, f = w.forms!, { creature: c, file } = f.wrapped!;
  f.wrapped = null;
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

function match(life: Life, a: Creature): void {
  const w = life.world, f = w.forms!, m = f.matching!, b = life.creature(m.who[1])!;
  const [p, q] = [a, b].map((c) => whereNow(c, w.now).at);
  if (m.tries < TRIES && !(p.patch === q.patch && apart(p, q) < 2)) return onceMore(life, a);
  if (f.pair) endPair(life, 'time');
  f.matching = null;
  const looks = [a, b].map((c, i) => hang(life, c, m.files[i], 'pair', m.who[1 - i]).id) as [string, string];
  f.pair = { who: m.who, looks, until: w.now + between(w.luck, ...RARE.pair.lasts) * DAY, sore: 0 };
  const because = life.note({ kind: 'matched', from: 'world', who: a.id, whom: b.id });
  [a, b].forEach((c, i) => {
    const o = i ? a : b;
    delete c.wardrobe!.until;
    putOn(life, c, looks[i], 'quietly');
    tellWardrobe(life, c);
    if (c.carried || asleep(c)) return;
    c.plan = { idea: 'we match', because, steps: [{ do: 'look', to: o.id, feel: 'surprised', stay: 1 }, ...(i ? [{ do: 'laugh', feel: 'joy' } as const] : [says(life, 'alike', o.id)]), { do: 'dance', to: o.id, feel: 'joy', main: true }, ...(i ? [says(life, 'alike', a.id)] : [])] };
    c.freeAt = w.now + 400 + 900 * i;
  });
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
  const elsewhere = (c: Creature, o: Creature) => { const best = bestFriend(w, c); return !!best && best !== o && bondOf(c, best.id) > bondOf(c, o.id) + 0.03; };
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
