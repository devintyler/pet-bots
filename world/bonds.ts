// How close everybody is to everybody, and to you, in points. The one table of what counts is here (POINTS_FROM_YOU, BETWEEN_THEM);
// `world/README.md` shows it in words.
//
//   with you    nine hearts are earned (the cost of each is in YOUR_COSTS) and a tenth, golden, is not: it is given, with a ceremony
//               that is not built yet, so for now only `setHearts` (a test home) can give it. A deed counts so many times a day, and a
//               day holds 10 points, and turns at four in the morning. They NEVER fall. They only come while you are there, and only
//               for something you do: being there earns nothing.
//   between     two creatures have one number of five hearts (PAIR_COSTS). It goes up by 4 points a day at most, and down by rough
//               things, but never by more than one heart in a day.
//   the rest    of the game reads closeness as a share of the top (`bondOf`: 0 to 1), as it always did.
//
// What is done is also counted for good, in `creature.past`. Growing up reads it (growth.ts).
import { knowsNow, openNow } from './questions.ts';
import { soon } from './pace.ts';
import { DREAM, EARNED_HEARTS, OWNER, MOST_NEW, PAIR_HEARTS, YOUR_HEARTS } from '../shared/together.ts';
import type { HeartsNow, Together } from '../shared/together.ts';
import type { Answer } from '../shared/messages.ts';
import type { Verb } from '../shared/verbs.ts';
import { full, isYours } from './baskets.ts';
import { wantShown } from './wants.ts';
import { asleep } from './life.ts';
import type { Life } from './life.ts';
import { between } from './luck.ts';
import { DAY, HOUR, MINUTE, dayOf, newFond } from './state.ts';
import type { Creature, World } from './state.ts';

/** From here on they are close, and up to here they are still new to each other: it changes how they greet, play and comfort. Shares of the top (3 and 0.8 of 5 hearts). */
export const CLOSE = 0.6, NEW = 0.16;
/** Above this it shows that it feels left alone. */
export const LONELY = 0.4;
/** One heart with you, as a share of the top. */
export const ONE_HEART = 1 / EARNED_HEARTS;

export type Deed =
  // yours:
  | 'touch' | 'tap' | 'pet' | 'lift' | 'brush' | 'bathe' | 'play' | 'lend' | 'toast' | 'gift' | 'bought' | 'feast' | 'snack' | 'wish' | 'want' | 'turned' | 'opened' | 'named' | 'answered' | 'spoke' | 'looked' | 'witness' | 'pester'
  // among them:
  | 'give' | 'hug' | 'comfort' | 'dance' | 'chase' | 'show' | 'wave' | 'say' | 'sorry' | 'meet' | 'sit' | 'rob' | 'shove' | 'scare';

// ---- the table ---------------------------------------------------------------------------------------------------------

/** What it costs to earn each heart with you, in points: 31 days of being there at the very least. */
export const YOUR_COSTS = [6, 10, 16, 24, 32, 40, 50, 60, 70] as const;
/** The same between two creatures. */
export const PAIR_COSTS = [8, 16, 28, 44, 60] as const;
/** A day holds this much for each creature, however busy it is. */
export const A_DAY = 10;
/** What a pair can win in a day, before the roll of how well they get on (`gettingOn`). */
const PAIR_A_DAY = 4;
/** And how often the same deed counts between the same two in a day (my own addition: the table has only the 6 points). */
const PAIR_TIMES = 2;
/**
 * What you do. `points` for each time it counts, `times` a day, and `same`: deeds that share one count. After that the creature
 * still enjoys it; it just is not worth more. A deed that is not here earns nothing: a tap, pestering, and being at its
 * hatching or transformation (those only happen while you are there). A heart never falls.
 */
const POINTS_FROM_YOU: Partial<Record<Deed, { points: number; times: number; same?: string }>> = {
  pet: { points: 2, times: 3 },
  lift: { points: 1, times: 2 }, // dragged about
  brush: { points: 2, times: 1, same: 'wash' },
  bathe: { points: 2, times: 1, same: 'wash' },
  play: { points: 2, times: 2 }, // a game it asked for: you throw, or tap its rhythm back
  lend: { points: 1, times: 2 }, // something of yours to hold for a while
  toast: { points: 2, times: 1 }, // you put out its burning marshmallow
  gift: { points: 2, times: 1 }, // and the same thing counts only once in its life
  bought: { points: 3, times: 1 }, // a thing you bought in the shop
  feast: { points: 3, times: 1, same: 'food' }, // food to its taste
  snack: { points: 2, times: 1, same: 'food' },
  wish: { points: 4, times: 1, same: 'asked' }, // what it asked for in the shop, or its wish granted
  want: { points: 4, times: 1, same: 'asked' },
  turned: { points: 2, times: 1 }, // you came when it was lonely
  opened: { points: 2, times: 1 }, // a present it made for you, or what it brought you
  answered: { points: 2, times: 1 }, // its question (questions.ts)
  named: { points: 1, times: 1 }, // you named a thing it made
  spoke: { points: 1, times: 1 }, // you said something to it
  looked: { points: 1, times: 2 }, // you zoomed in on it, or followed it, also sitting back
};
/** Between two of them. A taking and a shove lower it. (Trades, a thing given back and a quarrel that is not mended come with `what things mean`.) */
const BETWEEN_THEM: Partial<Record<Deed, number>> = { play: 2, chase: 2, dance: 2, give: 3, hug: 2, comfort: 2, sorry: 4, sit: 1, meet: 1, rob: -3, shove: -2 };
/** How often one of them counts between the same two in a day, if not twice: being near each other happens all day, so once. */
const PAIR_ONCE: Deed[] = ['sit', 'meet'];
/** What helps against feeling alone, and how much of it: a few strokes, or one present. */
const CHEERS: Partial<Record<Deed, number>> = { lend: 0.25, toast: 0.25, bought: 0.5, touch: 0.07, pet: 0.14, brush: 0.14, bathe: 0.14, gift: 0.5, opened: 0.25, feast: 0.5, snack: 0.5, play: 0.25, lift: 0.08, wish: 0.8, want: 0.8 };
export const DEED_OF: Partial<Record<Verb, Deed>> = { give: 'give', hug: 'hug', comfort: 'comfort', dance: 'dance', chase: 'chase', show: 'show', wave: 'wave', say: 'say', bow: 'sorry', scare: 'scare' };

// ---- hearts from points ------------------------------------------------------------------------------------------------

const sum = (costs: readonly number[]) => costs.reduce((a, b) => a + b, 0);
const MOST_POINTS = sum(YOUR_COSTS), MOST_PAIR_POINTS = sum(PAIR_COSTS);
/** Whole hearts, and the filled part of the next one. */
export function heartsFrom(points: number, costs: readonly number[]): number {
  let left = points;
  for (const [i, cost] of costs.entries()) {
    if (left < cost) return i + Math.max(0, left) / cost;
    left -= cost;
  }
  return costs.length;
}
/** The other way round: how many points make so many hearts (a part of a heart counts as that part of its cost). */
export function pointsFrom(hearts: number, costs: readonly number[]): number {
  const whole = Math.min(costs.length, Math.floor(hearts));
  return sum(costs.slice(0, whole)) + (whole < costs.length ? (hearts - whole) * costs[whole] : 0);
}
/** Its hearts with you: up to 9 earned, and 10 if it has the golden one. */
export const yourHearts = (c: Creature): number => (c.fond.golden ? YOUR_HEARTS : heartsFrom(c.fond.points, YOUR_COSTS));
const pairKey = (a: string, b: string) => [a, b].sort().join(' ');
const pairPoints = (w: World, a: string, b: string): number => w.pairs[pairKey(a, b)]?.points ?? 0;
/** How many hearts two have, or one has with you (when `b` is OWNER). */
export function heartsBetween(w: World, a: string, b: string): number {
  if (a === OWNER || b === OWNER) {
    const c = w.creatures.find((x) => x.id === (a === OWNER ? b : a));
    return c ? yourHearts(c) : 0;
  }
  return heartsFrom(pairPoints(w, a, b), PAIR_COSTS);
}

/** How close it is to somebody, as a share of the top (0 to 1): nine hearts with you, five between two. What reads closeness reads this. */
export const bondOf = (w: World, c: Creature, other: string): number =>
  other === OWNER ? Math.min(EARNED_HEARTS, heartsFrom(c.fond.points, YOUR_COSTS)) / EARNED_HEARTS : heartsFrom(pairPoints(w, c.id, other), PAIR_COSTS) / PAIR_HEARTS;
export const isClose = (w: World, c: Creature, o: Creature) => bondOf(w, c, o.id) >= CLOSE;
export const isNew = (w: World, c: Creature, o: Creature) => bondOf(w, c, o.id) < NEW;
export const isLonely = (c: Creature) => c.longing > LONELY;

// ---- earning ---------------------------------------------------------------------------------------------------------------

/**
 * Something was done to `c` by `by` (or by you). With you it earns points as the table says, only while you are there; among them
 * it moves the one number of the pair. `what` is the thing that was given, if one was: it counts once in its life.
 */
export function grow(life: Life, c: Creature, by: string, deed: Deed, what?: string): void {
  const key = `${by} ${deed}`;
  c.past[key] = (c.past[key] ?? 0) + 1;
  if (by === OWNER) {
    earn(life, c, deed, what);
    cheer(life, c, CHEERS[deed] ?? 0);
  } else {
    const o = life.creature(by);
    if (o) change(life, c, o, BETWEEN_THEM[deed] ?? 0, deed);
  }
  newHeart(life, c, by);
}
/** The points of a day that has not turned yet. */
function today(life: Life, c: Creature): Creature['fond'] {
  const f = c.fond, day = dayOf(life.world.now, life.world.offset);
  if (f.day !== day) Object.assign(f, { day, today: 0, done: {} });
  return f;
}
function earn(life: Life, c: Creature, deed: Deed, what?: string): void {
  const rule = POINTS_FROM_YOU[deed];
  if (!rule || !life.world.owner.watching) return; // it only fills while you are there to see it
  const f = today(life, c), group = rule.same ?? deed, once = deed === 'gift' || deed === 'bought' || deed === 'want' || deed === 'wish';
  if ((f.done[group] ?? 0) >= rule.times || f.today >= A_DAY || (once && what !== undefined && f.given.includes(what))) return;
  f.done[group] = (f.done[group] ?? 0) + 1;
  if (once && what !== undefined) f.given = [...f.given, what].slice(-200);
  const more = Math.min(rule.points, A_DAY - f.today, MOST_POINTS - f.points);
  f.today += more;
  f.points += more; // and never less
}
/** Some pairs simply get on a little better than others: rolled once, and kept by the one with the first name. */
function gettingOn(life: Life, a: Creature, b: Creature): number {
  const [x, y] = a.id < b.id ? [a, b] : [b, a];
  return 0.85 + 0.35 * ((x.bent[`with ${y.id}`] ??= between(life.world.luck, 0.5, 1.5)) - 0.5);
}
/** Up by a few points a day, or down by a rough thing, but never by more than one heart in a day. */
function change(life: Life, c: Creature, o: Creature, points: number, deed: Deed): void {
  if (!points) return;
  const w = life.world, key = pairKey(c.id, o.id), day = dayOf(w.now, w.offset), p = (w.pairs[key] ??= { points: 0, day, gained: 0, floor: 0, done: {} });
  if (p.day !== day) Object.assign(p, { day, gained: 0, done: {}, floor: pointsFrom(Math.max(0, Math.floor(heartsFrom(p.points, PAIR_COSTS)) - 1), PAIR_COSTS) });
  // The same thing again and again is not worth more. Falling counts once a day for now: until a gift, a trade and a taking are told
  // apart at the end of the exchange (B8), a friendly swap is a "taking" too, and they happen several times a day.
  if ((p.done[deed] ?? 0) >= (points < 0 || PAIR_ONCE.includes(deed) ? 1 : PAIR_TIMES)) return;
  p.done[deed] = (p.done[deed] ?? 0) + 1;
  if (points < 0) return void (p.points = Math.max(p.floor, p.points + points));
  const most = Math.round(PAIR_A_DAY * gettingOn(life, c, o)), more = Math.max(0, Math.min(points, most - p.gained, MOST_PAIR_POINTS - p.points));
  p.gained += more;
  p.points += more;
}

/**
 * You were there, and it was awake. That earns nothing by itself; it is kept in mind (growing up reads it), and a heart that
 * waited for you fills now.
 */
export function beingWatched(life: Life, c: Creature, hours: number): void {
  c.past.watched = (c.past.watched ?? 0) + hours;
  newHeart(life, c, OWNER);
}
/** How often you have played with it, one way or another: growing up and its life story go by this. */
export const gamesWith = (c: Creature) => (['play', 'lend', 'tap'] as const).reduce((n, deed) => n + (c.past[`${OWNER} ${deed}`] ?? 0), 0);

// ---- feeling alone ---------------------------------------------------------------------------------------------------

/**
 * It grows while nobody strokes it or plays with it: a day and a half until it shows, or some hours of watching without a touch. While you watch it grows no
 * further than that, because watching is attention too. Asleep it does not grow. Nothing is ever lost by it.
 */
export function longs(c: Creature, hours: number, watched: boolean): void {
  if (asleep(c)) return;
  const most = watched ? 0.5 : 1;
  c.longing = c.longing > most ? most + (c.longing - most) * 0.5 ** hours : Math.min(most, c.longing + hours / (watched ? 12 : 48));
}
function cheer(life: Life, c: Creature, much: number): void {
  const was = isLonely(c);
  c.longing = Math.max(0, c.longing - much);
  if (!was || isLonely(c)) return;
  c.longing = Math.min(c.longing, 0.15); // it is all right again, and stays so for a while
  earn(life, c, 'turned');
  c.mood.joy = Math.min(1, c.mood.joy + 0.25);
  if (!asleep(c)) {
    c.owed = { to: 'cheered', until: life.world.now + 20_000 };
    soon(life, c);
  }
}

// ---- hearts ----------------------------------------------------------------------------------------------------------

/** Between two it is the one number of the pair; with you it is its share of the top. */
export function closeness(life: Life, a: string, b: string): number {
  const c = life.creature(a === OWNER ? b : a);
  return a === OWNER || b === OWNER ? (c ? bondOf(life.world, c, OWNER) : 0) : heartsBetween(life.world, a, b) / PAIR_HEARTS;
}
/**
 * A share of the top read as hearts out of five, as it was before hearts were points. Only what has not yet been told in the new
 * way (settings of "hearts before a second egg", a saved world from before) still counts like this.
 */
export const hearts = (close: number) => Math.min(5, Math.round(close * 5 * 2.1) / 2); // 2.1: the fifth heart can be reached

/** A whole heart more than they ever had: that is an event, and worth showing. */
function newHeart(life: Life, c: Creature, other: string): void {
  const w = life.world, pair = pairKey(c.id, other), has = Math.floor(heartsBetween(w, c.id, other));
  if (has <= (w.reached[pair] ?? 0)) return;
  // With you a heart fills only while you are there to see it: otherwise it waits (it is not counted as reached) for your next touch.
  if (other === OWNER && !w.owner.watching) return;
  w.reached[pair] = has;
  const o = life.creature(other);
  life.note({ kind: 'closer', from: 'world', who: c.id, whom: o?.id });
  if (other === OWNER) life.later({ when: w.now, kind: 'heart', who: c.id, hearts: has }); // its moment (moment.ts)
  // At the first heart there is nothing to celebrate yet: they have only just met.
  if (has > 1 && w.owner.watching) addFound(w, { kind: 'closer', who: o ? [c.id, o.id] : [c.id] });
}
/** Once, for a world in which bonds went up within days: everybody begins again at about one heart. The old numbers are kept. */
export function beginAgain(w: World): void {
  w.bondsBefore = Object.fromEntries(w.creatures.map((c) => [c.id, c.bonds ?? {}]));
  for (const c of w.creatures) c.bonds = Object.fromEntries([...w.creatures.filter((o) => o !== c).map((o) => o.id), OWNER].map((id) => [id, OLD_ONE_HEART]));
  Object.assign(w, { slowBonds: true, reached: {}, before: {}, found: w.found.filter((f) => f.kind !== 'closer') });
}
const OLD_ONE_HEART = 0.2;
/**
 * A world from before hearts were points: everybody keeps the hearts that they showed (out of five, in halves; a half is a
 * part-filled heart now), and the two numbers of a pair become one. It is not doubled.
 */
export function carryHearts(w: World): void {
  const old = (c: Creature, to: string) => c.bonds?.[to] ?? 0.1; // 0.1: how much a stranger was liked
  for (const c of w.creatures) {
    if (c.fond) continue;
    c.fond = newFond();
    c.fond.points = pointsFrom(hearts(old(c, OWNER)), YOUR_COSTS);
  }
  w.pairs ??= {};
  for (const [i, a] of w.creatures.entries())
    for (const b of w.creatures.slice(i + 1)) {
      if (!a.bonds && !b.bonds) continue; // not from before: it has its number already
      const shown = hearts((old(a, b.id) + old(b, a.id)) / 2);
      if (shown > 0) w.pairs[pairKey(a.id, b.id)] = { points: pointsFrom(shown, PAIR_COSTS), day: -1, gained: 0, floor: 0, done: {} };
    }
  for (const c of w.creatures) {
    delete c.bonds;
    delete (c as { grown?: unknown }).grown;
    delete (c as { lately?: unknown }).lately;
  }
}
/** Whoever is in the world already, or comes in, does not begin with a celebration. */
export function countHearts(life: Life): void {
  const w = life.world, ids = [...w.creatures.map((c) => c.id), OWNER];
  ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => (w.reached[pairKey(a, b)] ??= Math.floor(heartsBetween(w, a, b)))));
}

/** The admin panel's answer to "Set hearts": `on` only in a test home. */
export const heartsNow = (life: Life, on: boolean): HeartsNow => ({ on, who: life.world.creatures.slice(0, 12).map((c) => ({ id: c.id, name: c.record.name.slice(0, 60), hearts: Math.round(yourHearts(c) * 100) / 100 })) });
export function setHeartsOf(life: Life, who: string, hearts: number): Answer {
  const c = life.creature(who);
  if (!c) return { ok: false, why: 'nobody here is called that', lines: [] };
  setHearts(life, c, hearts);
  return { ok: true, lines: [] };
}
/** For tests and tools: put its closeness to somebody at this share of the top (nine hearts with you, five between two). */
export function setBond(w: World, c: Creature, to: string, share: number): void {
  if (to === OWNER) c.fond.points = pointsFrom(share * EARNED_HEARTS, YOUR_COSTS);
  else w.pairs[pairKey(c.id, to)] = { points: pointsFrom(share * PAIR_HEARTS, PAIR_COSTS), day: -1, gained: 0, floor: 0, done: {} };
}
/** For a test home only: it has so many hearts with you (0 to 10, and a part of a heart). 10 is the golden one, which nothing else gives yet. */
export function setHearts(life: Life, c: Creature, hearts: number): void {
  const n = Math.max(0, Math.min(YOUR_HEARTS, hearts));
  Object.assign(c.fond, { points: pointsFrom(Math.min(EARNED_HEARTS, n), YOUR_COSTS), golden: n >= YOUR_HEARTS });
  const w = life.world, key = pairKey(c.id, OWNER);
  w.reached[key] = Math.floor(n); // it is not news that somebody changed it by hand
  w.before[key] = Math.min(w.before[key] ?? w.reached[key], w.reached[key]);
  // So that it shows at once: what it had in mind was for the heart it had before (shyness, ideas).
  if (!c.carried && !asleep(c)) {
    c.plan = null;
    soon(life, c);
  }
}

// ---- what is new since you were here ----------------------------------------------------------------------------------

type Found = World['found'][number];
export function addFound(w: World, f: Pick<Found, 'kind' | 'who' | 'thing' | 'grown'>): void {
  const same = (x: Found) => x.kind === f.kind && x.thing === f.thing && x.who.join() === f.who.join();
  w.found = [...w.found.filter((x) => !same(x)), { ...f, number: ++w.count.found, when: w.now }].slice(-MOST_NEW);
}
export function ownerLeaves(life: Life): void {
  countHearts(life);
  life.world.before = { ...life.world.reached };
}
/** You are back: what they made or laid out for you meanwhile, and who has become better friends. */
export function ownerReturns(life: Life, since: number): void {
  const w = life.world;
  for (const [pair, has] of Object.entries(w.reached)) {
    const who = pair.split(' ');
    if (has > (w.before[pair] ?? has) && who.every((x) => x !== OWNER && livesHere(life, x))) addFound(w, { kind: 'closer', who });
  }
  for (const t of w.things.filter((x) => x.at && !x.wrapped && x.made && x.by && x.made > since).slice(-16)) addFound(w, { kind: 'made', thing: t.id, who: t.by ? [t.by] : [] });
}
/** Every present that waits for you, also an old thing that somebody has wrapped, and for as long as it waits. */
function listPresents(w: World): void {
  for (const t of w.things) if (t.at && isYours(t) && !w.found.some((f) => f.kind === 'present' && f.thing === t.id)) addFound(w, { kind: 'present', thing: t.id, who: t.from ? [t.from] : [] });
}
/** In its second egg it is not one of `creatures`, but it has not left either: it changes in there (forms.ts). */
const livesHere = (life: Life, id: string): boolean => !!life.creature(id) || life.world.forms?.wrapped?.creature.id === id;
/** What is gone, opened or old is not news any more. What is new about one that changes stays: it went away and came back with it (B63). */
function stillNew(life: Life, f: Found): boolean {
  const { now, owner, settings } = life.world, t = life.thing(f.thing);
  // Until it has been looked at, however long that takes. With growing switched off everybody is as they hatched.
  if (f.kind === 'grew') return settings.world.growing && f.who.every((id) => livesHere(life, id));
  if (f.kind !== 'closer') return f.kind === 'present' ? !!t?.at && isYours(t) : !!t?.at && now - f.when < 2 * DAY;
  return f.who.every((id) => livesHere(life, id)) && now - Math.max(f.when, owner.watching ? owner.since : 0) < 15 * MINUTE;
}
export function seen(w: World, number: number): void {
  w.found = w.found.filter((f) => f.number !== number);
}

// ---- for the page ----------------------------------------------------------------------------------------------------

const FIRST = ['grew', 'present', 'closer', 'made']; // the page shows a few, so what matters most comes first
const YOU = ['does not know you yet', 'is getting used to you', 'likes you', 'trusts you', 'loves you', 'would follow you anywhere'];
const THEY = ['have hardly met', 'are getting to know each other', 'like each other', 'are friends', 'are good friends', 'belong together'];

function betweenThem(life: Life, c: Creature, o: Creature): string {
  const name = (x: Creature) => x.record.name, cross = c.sore?.who === o.id ? c : o.sore?.who === c.id ? o : null;
  if (cross) return `${name(cross)} is cross at the moment`;
  return THEY[Math.floor(heartsBetween(life.world, c.id, o.id))];
}
/** What the card says of its hearts with you: five words for nine hearts, the last for the top. */
const sayYou = (hearts: number) => YOU[Math.min(YOU.length - 1, Math.floor((hearts * (YOU.length - 1)) / EARNED_HEARTS))];
const round = (x: number) => Math.round(x * 100) / 100;
export function togetherNow(life: Life): Together {
  const w = life.world, out = (c: Creature) => (c.hatches ?? 0) <= w.now, here = w.creatures.filter(out).slice(0, 12);
  // One that changes keeps its place among the others, in its egg and while that opens: everybody knows who is in there. Who comes out
  // of a first egg is a surprise, and is not listed before.
  const changes = w.forms?.wrapped?.creature ?? (w.opening?.second ? w.creatures.find((c) => c.id === w.opening!.hatched && !out(c)) : undefined);
  const all = (changes ? [...here, changes] : here).slice(0, 12);
  listPresents(w);
  return {
    pairs: all.flatMap((c, i) => [
      { a: c.id, b: OWNER, hearts: round(yourHearts(c)), text: c === changes ? 'is changing in its egg' : isLonely(c) ? 'would like to be stroked' : sayYou(yourHearts(c)), cross: false },
      ...all.slice(i + 1).map((o) => ({ a: c.id, b: o.id, hearts: round(heartsBetween(w, c.id, o.id)), text: betweenThem(life, c, o).slice(0, 80), cross: c.sore?.who === o.id || o.sore?.who === c.id })),
    ]),
    each: here.map((c) => ({ who: c.id, lonely: isLonely(c), ...(c.wish && life.thing(c.wish.thing)?.in === DREAM && { wish: c.wish.thing }), ...(wantShown(w, c) && { wants: wantShown(w, c) }), full: full(w, c.id), knows: knowsNow(life, c), ...(openNow(life, c) && { asks: openNow(life, c) }) })),
    found: w.found.filter((f) => stillNew(life, f)).sort((a, b) => FIRST.indexOf(a.kind) - FIRST.indexOf(b.kind) || b.number - a.number).map(({ number, kind, thing, who, grown }) => ({ number, kind, who, ...(thing && { thing }), ...(grown && { grown }) })),
  };
}
