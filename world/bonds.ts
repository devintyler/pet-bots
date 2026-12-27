// How close everybody is to everybody, and to you. One number from 0 to 1 for each side, kept in `creature.bonds`; you are
// in there too, as OWNER. The page sees hearts and a few words (`togetherNow`).
//
//   it grows     by what is done: stroking, playing, gifts, hugs, and simply being together (DEEDS)
//   less each    time the same thing is done again soon after: ten strokes in a row are nice, and not ten times as nice
//   slowly       a day has room for only so much (A_DAY), so five hearts take three to four weeks of care, however busy a day is
//   it falls     a little, by rough things. Never because you were away: that makes it lonely, and lonely passes
//   and each     pair gets on differently well: that is rolled once (`gettingOn`) and kept
//
// What is done is also counted for good, in `creature.past`. Growing up reads it (growth.ts).
import { soon } from './pace.ts';
import { DREAM, MOST_HEARTS, OWNER, MOST_NEW } from '../shared/together.ts';
import type { Together } from '../shared/together.ts';
import type { Verb } from '../shared/verbs.ts';
import { full, isYours } from './baskets.ts';
import { wantShown } from './wants.ts';
import { asleep } from './life.ts';
import type { Life } from './life.ts';
import { between } from './luck.ts';
import { DAY, HOUR, MINUTE } from './state.ts';
import type { Creature, World } from './state.ts';

/** How much somebody likes a complete stranger. */
export const STRANGERS = 0.1;
/** From here on they are close, and up to here they are still new to each other: it changes how they greet, play and comfort. */
export const CLOSE = 0.6, NEW = 0.16;
/** Above this it shows that it feels left alone. */
export const LONELY = 0.4;

export type Deed = 'touch' | 'pet' | 'gift' | 'play' | 'lift' | 'wish' | 'want' | 'pester' | 'give' | 'hug' | 'comfort' | 'dance' | 'chase' | 'show' | 'wave' | 'say' | 'sorry' | 'meet' | 'sit' | 'rob' | 'shove' | 'scare';
/** How much closer it brings the one to whom it is done. The first ones are yours, the others are among creatures. */
const DEEDS: Record<Deed, number> = {
  touch: 0.003, pet: 0.006, gift: 0.014, play: 0.008, lift: 0.003, wish: 0.018, want: 0.03, pester: -0.002,
  give: 0.008, hug: 0.005, comfort: 0.007, dance: 0.004, chase: 0.004, show: 0.002, wave: 0.001, say: 0.001, sorry: 0.006, meet: 0.002, sit: 0.003,
  rob: -0.002, shove: -0.002, scare: -0.0005,
};
/** The most that a bond can grow in a day. The nearer it is to that, the less the next thing counts. */
const A_DAY = 0.034;
/** Where a saved world begins again when bonds became slow, and where one heart is. */
export const ONE_HEART = 0.2;
export const DEED_OF: Partial<Record<Verb, Deed>> = { give: 'give', hug: 'hug', comfort: 'comfort', dance: 'dance', chase: 'chase', show: 'show', wave: 'wave', say: 'say', bow: 'sorry', scare: 'scare' };
/** What helps against feeling alone, and how much of it: a few strokes, or one present. */
const CHEERS: Partial<Record<Deed, number>> = { touch: 0.07, pet: 0.14, gift: 0.5, play: 0.25, lift: 0.08, wish: 0.8, want: 0.8 };
const FORGETS = { yours: 3 * HOUR, theirs: 8 * HOUR }; // after so long, doing the same again counts half as new

export const bondOf = (c: Creature, other: string): number => c.bonds[other] ?? STRANGERS;
export const isClose = (c: Creature, o: Creature) => bondOf(c, o.id) >= CLOSE;
export const isNew = (c: Creature, o: Creature) => bondOf(c, o.id) < NEW;
export const isLonely = (c: Creature) => c.longing > LONELY;

/** Something was done to `c` by `by` (or by you). Both of them grow closer when it is something nice, the one who did it half as much. */
export function grow(life: Life, c: Creature, by: string, deed: Deed): void {
  const { now } = life.world, yours = by === OWNER, key = `${by} ${deed}`;
  c.past[key] = (c.past[key] ?? 0) + 1;
  const lately = c.lately[key], often = lately ? lately.times * 0.5 ** ((now - lately.at) / (yours ? FORGETS.yours : FORGETS.theirs)) : 0;
  c.lately[key] = { times: often + 1, at: now };
  const much = DEEDS[deed] / (1 + (deed === 'pet' ? often / 5 : often)); // stroking goes on for a while: that is what it is
  change(life, c, by, much);
  const o = life.creature(by);
  if (o && much > 0) change(life, o, c.id, much / 2);
  if (yours) cheer(life, c, CHEERS[deed] ?? 0);
  newHeart(life, c, by);
}
function change(life: Life, c: Creature, to: string, much: number): void {
  const is = bondOf(c, to), { now } = life.world;
  if (much <= 0) return void (c.bonds[to] = Math.max(0, is + much));
  const most = A_DAY * (to === OWNER ? 1 : gettingOn(life, c, to)), today = c.grown[to], had = today ? Math.max(0, today.much - (most * (now - today.at)) / DAY) : 0;
  const more = Math.min(much * Math.max(0, 1 - had / most), most - had, 1 - is);
  c.grown[to] = { much: had + Math.max(0, more), at: now };
  c.bonds[to] = is + Math.max(0, more);
}
/** Some simply get on a little better than others. */
const gettingOn = (life: Life, c: Creature, to: string) => 0.85 + 0.35 * ((c.bent[`with ${to}`] ??= between(life.world.luck, 0.5, 1.5)) - 0.5);

/** You were there, and it was awake. Watching counts, but it is slow. */
export function beingWatched(life: Life, c: Creature, hours: number): void {
  change(life, c, OWNER, 0.004 * hours);
  c.past.watched = (c.past.watched ?? 0) + hours;
}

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
  c.mood.joy = Math.min(1, c.mood.joy + 0.25);
  if (!asleep(c)) {
    c.owed = { to: 'cheered', until: life.world.now + 20_000 };
    soon(life, c);
  }
}

// ---- hearts ----------------------------------------------------------------------------------------------------------

const pairOf = (a: string, b: string) => [a, b].sort().join(' ');
/** Between two of them it is the middle of both sides. */
export function closeness(life: Life, a: string, b: string): number {
  const c = life.creature(a), o = life.creature(b);
  if (c && o) return (bondOf(c, b) + bondOf(o, a)) / 2;
  return bondOf((c ?? o)!, c ? b : a);
}
export const hearts = (close: number) => Math.min(MOST_HEARTS, Math.round(close * MOST_HEARTS * 2.1) / 2); // 2.1: the fifth heart can be reached

/** A whole heart more than they ever had: that is an event, and worth showing. */
function newHeart(life: Life, c: Creature, other: string): void {
  const w = life.world, pair = pairOf(c.id, other), has = Math.floor(hearts(closeness(life, c.id, other)));
  if (has <= (w.reached[pair] ?? 0)) return;
  w.reached[pair] = has;
  const o = life.creature(other);
  life.note({ kind: 'closer', from: 'world', who: c.id, whom: o?.id });
  // At the first heart there is nothing to celebrate yet: they have only just met.
  if (has > 1 && w.owner.watching) addFound(w, { kind: 'closer', who: o ? [c.id, o.id] : [c.id] });
}
/** Once, for a world in which bonds went up within days: everybody begins again at about one heart. The old numbers are kept. */
export function beginAgain(w: World): void {
  w.bondsBefore = Object.fromEntries(w.creatures.map((c) => [c.id, c.bonds]));
  for (const c of w.creatures) Object.assign(c, { lately: {}, grown: {}, bonds: Object.fromEntries([...w.creatures.filter((o) => o !== c).map((o) => o.id), OWNER].map((id) => [id, ONE_HEART])) });
  Object.assign(w, { slowBonds: true, reached: {}, before: {}, found: w.found.filter((f) => f.kind !== 'closer') });
}
/** Whoever is in the world already, or comes in, does not begin with a celebration. */
export function countHearts(life: Life): void {
  const w = life.world, ids = [...w.creatures.map((c) => c.id), OWNER];
  ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => (w.reached[pairOf(a, b)] ??= Math.floor(hearts(closeness(life, a, b))))));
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
    if (has > (w.before[pair] ?? has) && who.every((x) => x !== OWNER && life.creature(x))) addFound(w, { kind: 'closer', who });
  }
  for (const t of w.things.filter((x) => x.at && !x.wrapped && x.made && x.by && x.made > since).slice(-16)) addFound(w, { kind: 'made', thing: t.id, who: t.by ? [t.by] : [] });
}
/** Every present that waits for you, also an old thing that somebody has wrapped, and for as long as it waits. */
function listPresents(w: World): void {
  for (const t of w.things) if (t.at && isYours(t) && !w.found.some((f) => f.kind === 'present' && f.thing === t.id)) addFound(w, { kind: 'present', thing: t.id, who: t.from ? [t.from] : [] });
}
/** What is gone, opened or old is not news any more. */
function stillNew(life: Life, f: Found): boolean {
  const { now, owner, settings } = life.world, t = life.thing(f.thing);
  // Until it has been looked at, however long that takes. With growing switched off everybody is as they hatched.
  if (f.kind === 'grew') return settings.world.growing && f.who.every((id) => life.creature(id));
  if (f.kind !== 'closer') return f.kind === 'present' ? !!t?.at && isYours(t) : !!t?.at && now - f.when < 2 * DAY;
  return f.who.every((id) => life.creature(id)) && now - Math.max(f.when, owner.watching ? owner.since : 0) < 15 * MINUTE;
}
export function seen(w: World, number: number): void {
  w.found = w.found.filter((f) => f.number !== number);
}

// ---- for the page ----------------------------------------------------------------------------------------------------

const FIRST = ['grew', 'present', 'closer', 'made']; // the page shows a few, so what matters most comes first
const YOU = ['does not know you yet', 'is getting used to you', 'likes you', 'trusts you', 'loves you', 'would follow you anywhere'];
const THEY = ['have hardly met', 'are getting to know each other', 'like each other', 'are friends', 'are good friends', 'belong together'];

function betweenThem(life: Life, c: Creature, o: Creature): string {
  const [mine, theirs] = [bondOf(c, o.id), bondOf(o, c.id)], name = (x: Creature) => x.record.name;
  const cross = c.sore?.who === o.id ? c : o.sore?.who === c.id ? o : null;
  if (cross) return `${name(cross)} is cross at the moment`;
  if (Math.abs(mine - theirs) > 0.3) return `${name(mine > theirs ? c : o)} is the fonder one`;
  return THEY[Math.floor(hearts((mine + theirs) / 2))];
}
export function togetherNow(life: Life): Together {
  const w = life.world, here = w.creatures.filter((c) => (c.hatches ?? 0) <= w.now).slice(0, 12);
  listPresents(w);
  return {
    pairs: here.flatMap((c, i) => [
      { a: c.id, b: OWNER, hearts: hearts(bondOf(c, OWNER)), text: isLonely(c) ? 'would like to be stroked' : YOU[Math.floor(hearts(bondOf(c, OWNER)))], cross: false },
      ...here.slice(i + 1).map((o) => ({ a: c.id, b: o.id, hearts: hearts(closeness(life, c.id, o.id)), text: betweenThem(life, c, o).slice(0, 80), cross: c.sore?.who === o.id || o.sore?.who === c.id })),
    ]),
    each: here.map((c) => ({ who: c.id, lonely: isLonely(c), ...(c.wish && life.thing(c.wish.thing)?.in === DREAM && { wish: c.wish.thing }), ...(wantShown(w, c) && { wants: wantShown(w, c) }), full: full(w, c.id) })),
    found: w.found.filter((f) => stillNew(life, f)).sort((a, b) => FIRST.indexOf(a.kind) - FIRST.indexOf(b.kind) || b.number - a.number).map(({ number, kind, thing, who, grown }) => ({ number, kind, who, ...(thing && { thing }), ...(grown && { grown }) })),
  };
}
