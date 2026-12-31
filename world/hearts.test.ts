// Hearts with you and between them: the table of points, the daily limits, and how long each heart takes (bonds.ts).
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { Together, OWNER } from '../shared/together.ts';
import { must } from '../shared/check.ts';
import { A_DAY, PAIR_COSTS, YOUR_COSTS, beingWatched, bondOf, carryHearts, grow, heartsBetween, heartsFrom, setBond, setHearts, togetherNow, yourHearts } from './bonds.ts';
import { fillIn, makeLife } from './begin.ts';
import { Life } from './life.ts';
import { giveThing, moveThing, ownerWatches, poke } from './owner.ts';
import { lookedAt } from './looked.ts';
import { buy, shopNow } from './shop.ts';
import { advance } from './run.ts';
import { DAY, HOUR } from './state.ts';

const GLADE = path.resolve(import.meta.dirname, '../home/places/glade-deep.json');
const MORNING = Date.UTC(2027, 0, 1, 9); // the clock on the wall is UTC here: a day turns at four, so 9 o'clock is well inside it
const make = (creatures = ['steepwell', 'selvedge'], seed = 7) => makeLife({ now: MORNING, seed, place: GLADE, creatures });
const total = (n: number) => YOUR_COSTS.slice(0, n).reduce((a, b) => a + b, 0);

/** One day of what you do, and the day after begins at nine in the morning. `stroke`..`gift`: how many of each. */
type Day = { watchHours: number; strokes?: number; plays?: number; gifts?: string[]; asked?: string; food?: 'feast' | 'snack' };
function oneDay(life: Life, who: string, d: Day): void {
  const c = life.creature(who)!;
  ownerWatches(life, true);
  beingWatched(life, c, d.watchHours);
  for (let i = 0; i < (d.strokes ?? 0); i++) grow(life, c, OWNER, 'pet');
  for (let i = 0; i < (d.plays ?? 0); i++) grow(life, c, OWNER, 'play');
  for (const what of d.gifts ?? []) grow(life, c, OWNER, 'gift', what);
  if (d.food) grow(life, c, OWNER, d.food, `food-${life.world.now}`);
  if (d.asked) grow(life, c, OWNER, 'want', d.asked);
  life.world.now += DAY;
}
/** The day on which each of the nine hearts is full for the first time. */
function daysOfHearts(day: (n: number) => Day, most = 120): number[] {
  const life = make(['steepwell']), c = life.creature('steepwell')!, found: number[] = [];
  for (let n = 1; n <= most && found.length < 9; n++) {
    oneDay(life, c.id, day(n));
    while (found.length < Math.floor(yourHearts(c))) found.push(n);
  }
  return found;
}

test('the table: what each deed is worth, how many times a day, and that a day holds 10', () => {
  const life = make(['steepwell']), c = life.creature('steepwell')!;
  ownerWatches(life, true);
  const worth = (deed: Parameters<typeof grow>[3], what?: string) => { const was = c.fond.points; grow(life, c, OWNER, deed, what); return c.fond.points - was; };
  const nextDay = () => void (life.world.now += DAY);
  assert.deepEqual([worth('pet'), worth('pet'), worth('pet'), worth('pet')], [2, 2, 2, 0], 'a stroke: two, three times a day');
  assert.deepEqual([worth('lift'), worth('lift'), worth('lift')], [1, 1, 0], 'dragging it about: one, twice');
  nextDay();
  assert.deepEqual([worth('brush'), worth('bathe')], [2, 0], 'a brush or a bath: two, once');
  assert.deepEqual([worth('play'), worth('play'), worth('play')], [2, 2, 0], 'a game it asked for');
  assert.deepEqual([worth('lend'), worth('lend'), worth('lend')], [1, 1, 0], 'something to hold');
  nextDay();
  assert.deepEqual([worth('gift', 'plum'), worth('gift', 'stone')], [2, 0], 'a thing once a day');
  assert.deepEqual([worth('bought', 'kite'), worth('toast')], [3, 2], 'a thing you bought, and its marshmallow put out');
  nextDay();
  assert.equal(worth('gift', 'plum'), 0, 'and a thing counts once in its life, however often it is given again');
  assert.equal(worth('gift', 'stone'), 2);
  nextDay();
  assert.deepEqual([worth('feast', 'a'), worth('snack', 'b')], [3, 0], 'food to its taste is 3, any other 2, once a day');
  nextDay();
  assert.equal(worth('snack', 'c'), 2);
  nextDay();
  assert.deepEqual([worth('want', 'shop-1'), worth('wish', 'shop-2')], [4, 0], 'what it asked for: 4, once');
  assert.deepEqual([worth('opened'), worth('answered'), worth('named'), worth('spoke')], [2, 2, 1, 1]);
  assert.equal(c.fond.today, A_DAY);
  assert.equal(worth('turned'), 0, 'a full day: it is just as glad, and nothing more is written down');
  nextDay();
  assert.deepEqual([worth('looked'), worth('looked'), worth('looked'), worth('turned')], [1, 1, 0, 2]);
  assert.deepEqual([worth('tap'), worth('touch'), worth('pester'), worth('witness')], [0, 0, 0, 0], 'a tap and being there earn nothing');
});

test('what your hand does: a tap and a dragged thing earn nothing, being followed does, and a bought thing counts 3', () => {
  const life = make(['steepwell']), w = life.world, c = life.creature('steepwell')!;
  ownerWatches(life, true);
  const loose = w.things.find((t) => t.at)!;
  poke(life, c.id);
  for (let i = 0; i < 3; i++) moveThing(life, loose.id, { ...c.at });
  assert.equal(c.fond.points, 0);
  assert.ok(lookedAt(life, c.id, true).ok);
  assert.equal(c.fond.points, 1, 'followed from further off');
  advance(life, w.now + 10_000); // the shop is stocked
  w.shop.has = 500;
  const odd = shopNow(w)!.offers.find((o) => o.kind === 'odd')!.thing;
  assert.ok(buy(life, odd).ok);
  assert.ok(giveThing(life, odd, c.id).ok);
  assert.equal(c.fond.points, 4);
});

test('a day turns at four in the morning', () => {
  const life = make(['steepwell']), c = life.creature('steepwell')!;
  ownerWatches(life, true);
  life.world.now = Date.UTC(2027, 0, 2, 3, 30);
  for (let i = 0; i < 4; i++) grow(life, c, OWNER, 'play');
  assert.equal(c.fond.points, 4);
  life.world.now = Date.UTC(2027, 0, 2, 3, 59);
  grow(life, c, OWNER, 'play');
  assert.equal(c.fond.points, 4, 'still the same day at one minute to four');
  life.world.now = Date.UTC(2027, 0, 2, 4, 1);
  grow(life, c, OWNER, 'play');
  assert.equal(c.fond.points, 6, 'and a new one at one minute past');
});

test('a heart with you fills only while you are there', () => {
  const life = make(['steepwell']), c = life.creature('steepwell')!;
  ownerWatches(life, false);
  for (const deed of ['pet', 'play', 'gift', 'want', 'brush'] as const) grow(life, c, OWNER, deed, 'x');
  beingWatched(life, c, 5);
  assert.equal(c.fond.points, 0, 'nothing counts while you are away, whatever is done to it');
  ownerWatches(life, true);
  grow(life, c, OWNER, 'play');
  assert.equal(c.fond.points, 2);
});

test('each heart comes on its day: ordinary days (6 points), full days (10), and nothing for only being there', () => {
  const normal = (): Day => ({ watchHours: 1, strokes: 2, plays: 1 }); // 4 + 2
  assert.deepEqual(daysOfHearts(normal), [1, 3, 6, 10, 15, 22, 30, 40, 52]);
  const full = (n: number): Day => ({ watchHours: 1, strokes: 3, plays: 2, gifts: [`g${n}`], food: 'feast' }); // more than 10
  assert.deepEqual(daysOfHearts(full), [1, 2, 4, 6, 9, 13, 18, 24, 31], 'a full day is 10 and no more');
  assert.deepEqual(daysOfHearts(() => ({ watchHours: 3 })), [], 'an open page earns nothing');
  // A mixed month: some busy days, some days without you at all. Skipped days cost nothing and take nothing.
  const some = (n: number): Day | null => (n % 3 === 0 ? null : normal());
  const life = make(['steepwell']), c = life.creature('steepwell')!;
  let had = 0;
  for (let n = 1; n <= 60; n++) {
    const d = some(n);
    if (d) oneDay(life, c.id, d);
    else (ownerWatches(life, false), (life.world.now += DAY));
    assert.ok(c.fond.points >= had, 'it never falls');
    had = c.fond.points;
  }
});

test('the ninth heart is the last that can be earned; the golden tenth is given, not earned', () => {
  const life = make(['steepwell']), c = life.creature('steepwell')!;
  for (let n = 0; n < 120; n++) oneDay(life, c.id, { watchHours: 1, strokes: 3, plays: 3, gifts: [`g${n}`], food: 'feast' });
  assert.equal(yourHearts(c), 9);
  assert.equal(c.fond.points, total(9));
  assert.equal(c.fond.golden, false);
  assert.equal(bondOf(life.world, c, OWNER), 1, 'as a share of the top it is all');
  const t = must(Together, togetherNow(life), 'together');
  assert.equal(t.pairs.find((p) => p.b === OWNER)!.hearts, 9);
});

test('"Set hearts": any number from 0 to 10, a part of a heart too; ten is the golden one', () => {
  const life = make(['steepwell']), c = life.creature('steepwell')!;
  const shown = () => must(Together, togetherNow(life), 'together').pairs.find((p) => p.b === OWNER)!.hearts;
  for (const n of [0, 1, 2.5, 3, 9, 10, 4, 0]) {
    setHearts(life, c, n);
    assert.equal(yourHearts(c), n);
    assert.equal(shown(), n);
    assert.equal(c.fond.golden, n === 10);
  }
  setHearts(life, c, 12);
  assert.equal(yourHearts(c), 10, 'not more than ten');
  setHearts(life, c, 9);
  grow(life, c, OWNER, 'play');
  assert.equal(yourHearts(c), 9, 'and from nine the points go no further');
});

test('hearts with you never fall: not for being away, not for a quarrel, not for being pestered', () => {
  const life = make(['steepwell', 'selvedge']), [c] = life.world.creatures;
  setHearts(life, c, 4.5);
  const was = c.fond.points;
  ownerWatches(life, true);
  for (let i = 0; i < 40; i++) grow(life, c, OWNER, 'pester');
  ownerWatches(life, false);
  life.world.now += 30 * DAY;
  grow(life, c, 'selvedge', 'rob');
  assert.equal(c.fond.points, was);
});

test('between two: one number, up to four a day, and never more than one heart lost in a day', () => {
  const life = make(['steepwell', 'selvedge']), [a, b] = life.world.creatures;
  const hearts = () => heartsBetween(life.world, a.id, b.id);
  assert.equal(bondOf(life.world, a, b.id), bondOf(life.world, b, a.id), 'one number');
  // Much together for one day: 4 at most (the roll of how well they get on moves it between 3 and 5).
  for (const deed of ['chase', 'dance', 'hug', 'comfort', 'give', 'sorry'] as const) (grow(life, a, b.id, deed), grow(life, b, a.id, deed));
  const first = life.world.pairs['selvedge steepwell'].points;
  assert.ok(first >= 3 && first <= 5, `${first} points in a day`);
  // Days until three hearts (cost 8 + 16 + 28): about two weeks of being much together.
  let day = 1;
  while (hearts() < 3 && day < 60) (life.world.now += DAY, day++, [['chase', a, b], ['dance', b, a], ['hug', a, b]].forEach(([deed, x, y]) => grow(life, x as typeof a, (y as typeof a).id, deed as 'hug')));
  assert.ok(day >= 11 && day <= 18, `friends after ${day} days`);
  // Going up and down. A taking counts once a day for now (until B8 tells a swap from a taking), and so does a shove.
  life.world.now += DAY;
  setBond(life.world, a, b.id, 0.9); // four and a half hearts
  const high = hearts();
  for (let i = 0; i < 20; i++) grow(life, a, b.id, i % 2 ? 'rob' : 'shove');
  assert.ok(hearts() < high && Math.floor(hearts()) >= Math.floor(high) - 1, `${high} to ${hearts()}: down, and not by a whole heart`);
  const low = hearts();
  life.world.now += DAY;
  grow(life, a, b.id, 'sorry');
  assert.ok(hearts() > low, 'making up brings it back up');
  // Never more than one whole heart in a day, however much goes wrong: 9 hearts' worth of trouble in a day cannot take more than one.
  setBond(life.world, a, b.id, 0.5); // two and a half hearts
  life.world.now += DAY;
  grow(life, a, b.id, 'rob'); // begins the day: its floor is two hearts less one
  const p = life.world.pairs['selvedge steepwell'];
  p.points = 0;
  grow(life, a, b.id, 'shove');
  assert.equal(p.points, p.floor, 'it stops at the floor of the day');
  assert.ok(p.floor > 0, `a floor of ${p.floor}`);
  assert.ok(PAIR_COSTS.length === 5);
});

test('five hearts between two take about six weeks of being together every day', () => {
  const life = make(['steepwell', 'selvedge']), [a, b] = life.world.creatures;
  let day = 0;
  while (heartsBetween(life.world, a.id, b.id) < 5 && day < 120) {
    day++;
    life.world.now += DAY;
    for (const deed of ['chase', 'dance', 'hug', 'give'] as const) grow(life, a, b.id, deed);
  }
  assert.ok(day >= 32 && day <= 52, `${day} days`);
});

// ---- worlds from before -------------------------------------------------------------------------------------------------

/** A world as it was saved before hearts were points: two numbers for a pair, and a number from 0 to 1 for you. */
function oldWorld(owner: number[], between: number[][]): Life {
  const life = make(['steepwell', 'selvedge', 'beware']), old = JSON.parse(JSON.stringify(life.world));
  delete old.pairs;
  for (const [i, c] of old.creatures.entries()) {
    delete c.fond;
    c.bonds = { [OWNER]: owner[i], ...Object.fromEntries(old.creatures.map((o: { id: string }, j: number) => [o.id, between[i][j]]).filter(([id]: [string]) => id !== c.id)) };
    c.grown = {};
    c.lately = {};
  }
  return new Life(fillIn(old));
}
test('a world from before: everybody keeps the hearts that they show today, not doubled, and a half is a part-filled heart', () => {
  // What the old page showed was round(bond * 10.5) / 2 hearts out of five.
  const life = oldWorld([0.3, 0.6, 0.95], [[0, 0.5, 0.2], [0.3, 0, 0.9], [0.2, 0.7, 0]]);
  const showed = (bond: number) => Math.round(bond * 10.5) / 2;
  assert.deepEqual(life.world.creatures.map((c) => yourHearts(c)), [0.3, 0.6, 0.95].map(showed), 'with you: 1.5, 3 and 5 hearts');
  const t = must(Together, togetherNow(life), 'together');
  assert.deepEqual(t.pairs.filter((p) => p.b === OWNER).map((p) => p.hearts), [1.5, 3, 5]);
  const pair = (a: string, b: string) => t.pairs.find((p) => p.a === a && p.b === b)!.hearts;
  assert.equal(pair('steepwell', 'selvedge'), showed((0.5 + 0.3) / 2), 'between two, the middle of both sides was shown');
  assert.equal(pair('steepwell', 'beware'), showed((0.2 + 0.2) / 2));
  assert.equal(pair('selvedge', 'beware'), showed((0.9 + 0.7) / 2));
  assert.ok(life.world.creatures.every((c) => !('bonds' in c) && !('grown' in c)), 'the old numbers are gone');
  // Read again, nothing changes.
  const again = new Life(fillIn(JSON.parse(JSON.stringify(life.world))));
  assert.deepEqual(togetherNow(again).pairs, togetherNow(life).pairs);
  assert.equal(heartsFrom(0, YOUR_COSTS), 0);
  assert.ok(typeof carryHearts === 'function');
});
