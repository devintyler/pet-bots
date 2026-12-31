// The shop, sparks and care: what the owner asked for, as rules.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import type { CreatureFile } from '../shared/creature.ts';
import { ItemRecord, TASTES } from '../shared/item.ts';
import { News, Recording } from '../shared/messages.ts';
import type { Act } from '../shared/messages.ts';
import { isWater } from '../shared/place.ts';
import { SHOP, SLOTS } from '../shared/shop.ts';
import { OWNER } from '../shared/together.ts';
import { changeSetting } from '../shared/settings.ts';
import { long } from '../tools/long.ts';
import { fillIn, loadCreature, makeLife, moveInto, loadPlace } from './begin.ts';
import type { Choice } from './begin.ts';
import { answerWish, basketOf, keepThing, startWish } from './baskets.ts';
import { bondOf, setBond } from './bonds.ts';
import { FROM, bathes, brush, dirtSeen, soil, tasteOf } from './care.ts';
import { nestOf, tendNest } from './eggs.ts';
import { FOOD, ODD, pictureOfEgg } from './goods.ts';
import { SMALL_NAMES } from './making.ts';
import type { Life } from './life.ts';
import { whereNow } from './life.ts';
import { drop, giveThing, moveThing, ownerWatches, pickUp, poke } from './owner.ts';
import { advance } from './run.ts';
import { MOST_LYING, buy, shopNow, sparksNow, sparksSwitched, takeSpark, tendShop, forNest } from './shop.ts';
import { DAY, HOUR, MINUTE, SECOND } from './state.ts';
import type { World } from './state.ts';
import { welcome } from './welcome.ts';

const MORNING = Date.UTC(2027, 0, 1, 9), DEEP = 'home/places/glade-deep.json', three = ['steepwell', 'selvedge', 'beware'];
const make = (choice: Partial<Choice> = {}) => makeLife({ hearts: 3, now: MORNING, seed: 7, place: DEEP, ...choice });
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
const acts = (life: Life): Act[] => life.news.flatMap((n) => (n.kind === 'act' ? [n.act] : []));
const onSale = (w: World) => w.things.filter((t) => t.in === SHOP);
function sparks(life: Life, on: boolean): void {
  const r = changeSetting(life.world.settings, 'world.sparks', on);
  assert.ok(r.ok);
  life.world.settings = r.value;
  sparksSwitched(life);
}
/** Finished creatures, as the incubator would have them. */
const finished = (...ids: string[]): CreatureFile[] => ids.map((id) => ({ ...loadCreature('beware'), id }));

// ---- the counter -----------------------------------------------------------------------------------------------------

test('every good can be told from the others, food tastes of something, and each taste is there at any time of the year', () => {
  const names = [...FOOD, ...ODD].map((g) => g.record.name);
  assert.equal(new Set(names).size, names.length);
  assert.ok(names.every((n) => !SMALL_NAMES.includes(n)), 'nothing that they can make themselves');
  for (const g of [...FOOD, ...ODD]) must(ItemRecord, g.record, g.record.name);
  assert.ok(FOOD.every((g) => g.record.food) && ODD.every((g) => !g.record.food));
  for (const taste of TASTES) assert.ok(FOOD.filter((g) => !g.only && g.record.food === taste).length >= 3, taste);
  assert.ok([...FOOD, ...ODD].every((g) => g.record.size <= 0.18), 'it has to fit beside the others on the counter');
});
test('a small stock that changes: new things every morning, and what is sold is gone until the next time', () => {
  const life = make(), { world: w } = life;
  run(life, MINUTE);
  const first = onSale(w).map((t) => t.record.name);
  assert.equal(first.length, SLOTS);
  assert.deepEqual(shopNow(w)!.offers.map((o) => o.kind), ['food', 'food', 'odd', 'odd', 'food', 'food', 'odd', 'odd']);
  assert.deepEqual(new Set(onSale(w).map((t) => t.slot)).size, SLOTS);
  w.shop.has = 50;
  const [a] = shopNow(w)!.offers;
  assert.ok(buy(life, a.thing).ok);
  assert.equal(shopNow(w)!.offers.length, SLOTS - 1);
  run(life, HOUR);
  assert.equal(shopNow(w)!.offers.length, SLOTS - 1, 'it is not filled at once');
  run(life, 6 * HOUR);
  assert.equal(shopNow(w)!.offers.length, SLOTS, 'but in the afternoon');
  const seen = new Set<string>();
  for (let day = 0; day < 6; day++) {
    run(life, DAY);
    assert.ok(onSale(w).length === SLOTS && w.things.length < 60);
    for (const t of onSale(w)) seen.add(t.record.name);
  }
  assert.ok(seen.size >= 18, `${seen.size} different things in six days`);
});
test('what costs too much stays there, what is bought is in the basket, and nothing on the counter can be taken in another way', () => {
  const life = make({ creatures: three }), { world: w } = life;
  run(life, MINUTE);
  const [o] = shopNow(w)!.offers, c = w.creatures[0];
  w.shop.has = o.price - 1;
  assert.match(buy(life, o.thing).why!, /costs/);
  for (const no of [moveThing(life, o.thing, c.at), giveThing(life, o.thing, c.id), keepThing(life, o.thing)]) assert.equal(no.ok, false);
  w.shop.has = o.price;
  assert.ok(buy(life, o.thing).ok);
  assert.equal(w.shop.has, 0);
  assert.deepEqual(basketOf(w, OWNER).map((t) => t.id), [o.thing]);
  assert.equal(buy(life, o.thing).ok, false, 'not twice');
  // And for a whole day nobody runs off with what is for sale.
  const all = onSale(w).map((t) => t.id);
  run(life, 4 * HOUR);
  assert.ok(all.every((id) => life.thing(id)?.in === SHOP));
});
test('a place without a counter has no shop, and a world from before there was one gets it', () => {
  const life = make({ place: 'corner' }), { world: w } = life;
  run(life, DAY);
  assert.equal(shopNow(w), undefined);
  assert.equal(onSale(w).length + sparksNow(w).length, 0);
  assert.equal(welcome(life, 'page-1', 'act').shop, undefined);

  const old = JSON.parse(JSON.stringify(make({ creatures: three }).world));
  delete old.shop;
  for (const c of old.creatures) for (const key of ['dirt', 'washing', 'brushedAt', 'meals', 'glow']) delete c[key];
  delete old.settings.world.sparks;
  delete old.place.counter;
  old.settings.world.sparks = true; // as `followDefaults` does
  const again = fillIn(old);
  moveInto(again, loadPlace(DEEP));
  life.world = again;
  run(life, HOUR);
  assert.equal(onSale(again).length, SLOTS);
});

// ---- an egg now and then ---------------------------------------------------------------------------------------------

test('an egg is there only sometimes, one at a time, never before the first three, and it goes into the nest', () => {
  const life = make(), { world: w } = life, spare = finished('late-one', 'later-one');
  w.nest = { ...nestOf(w), given: ['a', 'b'], foundAt: w.now, hatchedAt: w.now };
  let days = 0;
  for (let i = 0; i < 40; i++) {
    run(life, DAY);
    tendShop(life, () => spare);
  }
  assert.equal(w.shop.egg, undefined, 'the first ones are found');
  w.nest.given.push('c');
  for (let i = 0; i < 80; i++) {
    run(life, DAY / 2);
    tendShop(life, () => spare);
    const eggs = shopNow(w)!.offers.filter((o) => o.kind === 'egg');
    assert.ok(eggs.length <= 1);
    days += eggs.length / 2;
  }
  assert.ok(days > 3 && days < 24, `there on ${days} of 40 days`);
  while (!w.shop.egg) {
    run(life, HOUR);
    tendShop(life, () => spare);
  }
  assert.ok(!JSON.stringify(life.news).includes('later-one') && !JSON.stringify(welcome(life, 'page-1', 'act')).includes('later-one'), 'nobody is told who is in it');
  const o = shopNow(w)!.offers.find((x) => x.kind === 'egg')!;
  assert.equal(life.thing(o.thing)!.record.name, pictureOfEgg(spare[1].record).name);
  w.shop.has = o.price;
  assert.ok(buy(life, o.thing).ok);
  assert.equal(nestOf(w).egg!.creature.id, 'later-one');
  assert.equal(shopNow(w)!.offers.some((x) => x.kind === 'egg'), false);
  assert.equal(life.thing(o.thing), undefined);
});
test('the nest comes first: if it needs the egg that is for sale, that one is not for sale any more', () => {
  const life = make(), { world: w } = life, spare = finished('only-one');
  w.nest = { ...nestOf(w), given: ['a', 'b', 'c'], foundAt: w.now, hatchedAt: w.now };
  run(life, MINUTE);
  w.shop.wantsEgg = true;
  tendShop(life, () => spare);
  const o = shopNow(w)!.offers.find((x) => x.kind === 'egg')!;
  assert.ok(o);
  w.now += 12 * DAY; // a found one is due
  tendNest(life, () => spare);
  tendShop(life, () => spare.filter((c) => !nestOf(w).given.includes(c.id)));
  assert.equal(nestOf(w).egg!.creature.id, 'only-one');
  w.shop.has = 100;
  assert.equal(buy(life, o.thing).ok, false);
  assert.equal(w.shop.has, 100, 'and it costs nothing to have tried');
  // With an egg in the nest there is none on the counter.
  w.shop.wantsEgg = true;
  tendShop(life, () => finished('another'));
  assert.equal(w.shop.egg, undefined);
});

// ---- sparks ----------------------------------------------------------------------------------------------------------

/** Sparks left in so many hours of watching, if all of them are collected. */
function left(hours: number, set: (w: World) => void, watching = true): number {
  const life = make({ creatures: three }), { world: w } = life;
  ownerWatches(life, watching);
  let many = 0;
  for (let i = 0; i < hours * 12; i++) {
    set(w);
    run(life, 5 * MINUTE);
    for (const s of [...w.shop.lying]) many += Number(takeSpark(life, s.id).ok);
  }
  assert.equal(w.shop.has, 5 + many);
  return many;
}
test('happy, clean creatures that love you leave more sparks, unhappy or dirty ones fewer', () => {
  const well = left(5, (w) => w.creatures.forEach((c) => (Object.assign(c, { dirt: 0, longing: 0 }), setBond(w, c, OWNER, 0.9))));
  const badly = left(5, (w) => w.creatures.forEach((c) => (Object.assign(c, { dirt: 1 }), setBond(w, c, OWNER, 0.1))));
  assert.ok(well >= 8 && well <= 45, `${well}`);
  assert.ok(badly < well / 2, `${badly} against ${well}`);
});
test('a few lie about at most, where one can stand and see them, and being away loses none', () => {
  const life = make({ creatures: three }), { world: w } = life;
  run(life, 3 * DAY);
  assert.ok(w.shop.lying.length > 3 && w.shop.lying.length <= MOST_LYING, `${w.shop.lying.length}`);
  for (const s of w.shop.lying) assert.ok(!isWater(w.place, s.at.patch));
  const { length } = w.shop.lying;
  run(life, 10 * DAY);
  assert.ok(w.shop.lying.length >= length);
  const [s] = w.shop.lying;
  assert.ok(takeSpark(life, s.id).ok);
  assert.equal(takeSpark(life, s.id).ok, false, 'not twice');
  must(Recording, JSON.parse(JSON.stringify({ about: 'x', news: [{ ...welcome(life, 'page-1', 'act'), number: 1 }] })), 'a welcome with sparks');
});
test('switched off, everything is free and the count is kept; switched on again it is as before', () => {
  const life = make({ creatures: three }), { world: w } = life;
  run(life, DAY);
  w.shop.has = 17;
  const lying = structuredClone(w.shop.lying);
  assert.ok(lying.length);
  life.news = [];
  sparks(life, false);
  assert.ok(shopNow(w)!.free && shopNow(w)!.sparks === 17);
  assert.deepEqual(sparksNow(w), []);
  assert.equal(life.news.filter((n) => n.kind === 'gone').length, lying.length);
  for (const o of [...shopNow(w)!.offers]) assert.ok(buy(life, o.thing).ok);
  assert.equal(w.shop.has, 17);
  assert.equal(takeSpark(life, lying[0].id).ok, false);
  ownerWatches(life, true);
  const glow = w.creatures.map((c) => c.glow);
  run(life, 3 * HOUR);
  assert.deepEqual(w.creatures.map((c) => c.glow), glow, 'none gather up meanwhile');
  sparks(life, true);
  assert.equal(shopNow(w)!.sparks, 17);
  assert.deepEqual(sparksNow(w), lying);
});

// ---- care ------------------------------------------------------------------------------------------------------------

test('dirt comes slowly, is only to be seen, and nobody stays as dirty as can be', long(import.meta.filename, 'world/care.ts'), () => {
  const life = make({ creatures: three }), { world: w } = life, seen: number[] = [];
  for (let day = 0; day < 5; day++) {
    ownerWatches(life, true);
    run(life, 2 * HOUR);
    life.news = [];
    seen.push(...w.creatures.map((c) => c.dirt));
    ownerWatches(life, false);
    run(life, 22 * HOUR);
    life.news = [];
    seen.push(...w.creatures.map((c) => c.dirt));
  }
  const first = Math.max(...seen.slice(0, 3)), later = seen.slice(12), mean = later.reduce((a, b) => a + b, 0) / later.length;
  assert.ok(first < 0.35, `after two hours ${first}`);
  assert.ok(mean > 0.3 && mean < 0.8, `usually ${mean.toFixed(2)}`);
  // The same life in the same moment, once clean and once full of mud: mood and bonds do not know the difference.
  const [a, b] = [make({ creatures: three }), make({ creatures: three })];
  sparks(a, false);
  sparks(b, false);
  for (const c of b.world.creatures) c.dirt = 0.3; // not so much that it would think of a bath
  for (const x of [a, b]) run(x, 20 * MINUTE);
  assert.deepEqual(a.world.creatures.map((c) => [c.mood, c.fond, c.longing]), b.world.creatures.map((c) => [c.mood, c.fond, c.longing]));
});
test('brushing makes clean, little by little, and it is glad; also somebody clean likes it, and a sleeper sleeps on', () => {
  const life = make(), { world: w } = life, [c] = w.creatures;
  ownerWatches(life, true); // hearts only come while you are there
  run(life, 5 * SECOND);
  Object.assign(c, { plan: null, act: null, freeAt: w.now + 60 * SECOND }); // standing about, not on its way somewhere
  c.dirt = 0.8;
  const bond = bondOf(life.world, c, OWNER), lay = w.shop.lying.length;
  let strokes = 0;
  life.news = []; // the hop may begin already while the loop lets the last moment pass
  for (; c.dirt > 0; strokes++) {
    assert.ok(brush(life, c.id).ok && strokes < 20);
    brush(life, c.id); // at once again: counts as the same
    run(life, 800);
  }
  assert.ok(strokes >= 4 && strokes <= 9, `${strokes} strokes`);
  assert.equal(life.events.filter((e) => e.kind === 'washed').length, 1);
  assert.ok(bondOf(life.world, c, OWNER) > bond);
  // So much work is worth a spark: it is still on its way, or lies there already (whether it falls at once is up to the dice).
  assert.ok(c.glow + (w.shop.lying.length - lay) >= 1, `${c.glow}, ${w.shop.lying.length - lay} lying`);
  run(life, 12 * SECOND);
  assert.ok(acts(life).some((a) => a.do === 'dance' || a.do === 'hop'), 'it shows how it shines');
  assert.ok(brush(life, c.id).ok);
  c.stance = 'sleep';
  c.dirt = 0.5;
  w.now += MINUTE;
  brush(life, c.id);
  assert.ok(c.stance === 'sleep' && c.dirt < 0.5);
});
test('made clean, it stays clean for six hours, whatever it plays in, and then gets dirty again as before', () => {
  const life = make({ creatures: three }), { world: w } = life, [c] = w.creatures;
  run(life, 5 * SECOND);
  c.dirt = 0.6;
  for (let i = 0; c.dirt > 0 && i < 20; i++) {
    brush(life, c.id);
    run(life, 800);
  }
  assert.equal(c.dirt, 0);
  const made = w.now;
  for (const much of [FROM.splash, FROM.leaves, FROM.make, 1]) soil(life, c, much);
  assert.equal(c.dirt, 0, 'puddles, leaves and glue slide off');
  while (w.now - made < 5.7 * HOUR) { // the last turn ends at 5.75; the six hours began a moment before `made`
    ownerWatches(life, true);
    run(life, 15 * MINUTE);
    assert.equal(c.dirt, 0, `after ${((w.now - made) / HOUR).toFixed(1)} hours`);
  }
  run(life, 4 * HOUR);
  assert.ok(c.dirt > 0.02, `${c.dirt}`);
});
test('clean out of the tub or the pond counts the same, and a swim of its own does not', () => {
  const life = make(), { world: w } = life, [c] = w.creatures;
  c.dirt = 0.9;
  bathes(life, c, 'pond', false);
  soil(life, c, 0.05);
  assert.ok(c.dirt > 0.85 - 0.1, 'nothing holds it off');
  c.dirt = 0.4;
  bathes(life, c, 'tub', true);
  soil(life, c, 0.05);
  assert.equal(c.dirt, 0);
});

test('let down into the tub it takes a whole bath and comes out clean; the pond does it too', () => {
  for (const [where, seed] of [['tub', 1], ['pond', 2], ['tub', 3]] as const) {
    const life = make({ seed }), { world: w } = life, [c] = w.creatures;
    run(life, 5 * SECOND);
    c.dirt = where === 'tub' ? 0.95 : 0.55;
    pickUp(life, c.id);
    run(life, SECOND);
    // Beside the tub is near enough: fingers are not that exact.
    drop(life, c.id, where === 'tub' ? { patch: 'glade', x: -10.2, z: -0.3 } : { patch: 'pond', x: -6.4, z: -2.6 });
    assert.equal(whereNow(c, w.now).at.patch, where);
    run(life, MINUTE);
    assert.equal(dirtSeen(c), 0, where);
    assert.notEqual(whereNow(c, w.now).at.patch, where, 'and it is out again');
    if (where === 'tub') assert.ok(acts(life).filter((a) => a.do === 'hop' && a.to === 'tub').length >= 2);
  }
});
test('it sees its bath through, whoever waves to it, and also if you tap it to see its card', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const life = make({ seed, creatures: three }), { world: w } = life, [c] = w.creatures;
    run(life, 5 * SECOND);
    for (const o of w.creatures) if (o !== c && o.at.patch === 'tub') Object.assign(o, { at: { patch: 'glade', x: 0, z: 0.5 }, act: null }); // the tub is free
    c.dirt = 0.9;
    pickUp(life, c.id);
    drop(life, c.id, { patch: 'tub', x: -10.6, z: -0.7 });
    c.owed = { to: 'wave', by: w.creatures[1].id, until: w.now + 10 * SECOND };
    run(life, 5 * SECOND);
    poke(life, c.id);
    run(life, 45 * SECOND);
    assert.equal(dirtSeen(c), 0, `seed ${seed}`);
  }
});
test('two do not sit in the tub at once', () => {
  const life = make({ creatures: ['steepwell', 'selvedge'] }), { world: w } = life, [a, b] = w.creatures;
  for (const c of [a, b]) {
    pickUp(life, c.id);
    drop(life, c.id, { patch: 'tub', x: -10.6, z: -0.7 });
  }
  assert.ok(whereNow(a, w.now).at.patch === 'tub' && whereNow(b, w.now).at.patch !== 'tub');
});

// ---- food ------------------------------------------------------------------------------------------------------------

test('food is a present: it eats it at once, shows how it likes it, and nobody gets hungry', () => {
  const said = { loves: 0, odd: 0 };
  for (const wants of ['loves', 'odd'] as const) {
    const life = make({ seed: 4 }), { world: w } = life, [c] = w.creatures;
    w.shop.has = 100;
    run(life, 5 * SECOND);
    const taste = tasteOf(w, c)[wants], record = FOOD.find((g) => g.record.food === taste)!.record;
    w.things.push({ id: 'meal', record, in: OWNER });
    assert.ok(giveThing(life, 'meal', c.id).ok);
    life.news = [];
    run(life, 40 * SECOND);
    assert.equal(life.thing('meal'), undefined, 'eaten');
    assert.ok(life.events.some((e) => e.kind === 'thing-eaten' && e.who === c.id));
    said[wants] = acts(life).filter((a) => a.do === (wants === 'loves' ? 'eat' : 'refuse') && (wants === 'odd' || a.feel === 'love')).length;
  }
  assert.ok(said.loves && said.odd);
  // Weeks without a bite: nothing in its state speaks of it.
  const life = make(), [c] = life.world.creatures;
  run(life, 14 * DAY);
  assert.ok(c.mood.joy > 0.1 && !('hunger' in c.mood));
});
test('after three helpings it is round, and keeps the next for later', () => {
  const life = make(), { world: w } = life, [c] = w.creatures;
  run(life, 5 * SECOND);
  for (let i = 0; i < 4; i++) {
    w.things.push({ id: `meal-${i}`, record: FOOD[i].record, in: OWNER });
    giveThing(life, `meal-${i}`, c.id);
    run(life, 40 * SECOND);
  }
  assert.deepEqual([0, 1, 2, 3].map((i) => !!life.thing(`meal-${i}`)), [false, false, false, true]);
  assert.equal(life.thing('meal-3')!.in, c.id);
});
test('nobody eats what is meant for somebody else, what is on the counter, or what you keep; and only food', () => {
  const life = make({ creatures: three }), { world: w } = life;
  ownerWatches(life, true);
  w.things.push({ id: 'mine', record: FOOD[0].record, in: OWNER }, { id: 'hers', record: FOOD[1].record, at: { patch: 'glade', x: 0, z: 0.6 }, for: 'selvedge', from: OWNER });
  let whose = 'selvedge'; // handed on, by that one or by one who plays with it, it is the other one's
  for (let i = 0; i < 60; i++) {
    run(life, 10 * MINUTE);
    for (const e of life.events.splice(0)) {
      if (e.kind === 'thing-given' && e.thing === 'hers') whose = e.whom!;
      if (e.kind !== 'thing-eaten') continue;
      assert.ok(e.thing !== 'mine' && (e.thing !== 'hers' || e.who === whose) && !e.thing!.startsWith('good-'));
    }
  }
  assert.ok(['plum', 'rock', 'boat', 'jar'].every((id) => life.thing(id)));
});
test('what it had looked at in the shop is worth more to it than anything else', () => {
  const [plain, wanted] = [false, true].map((fancies) => {
    const life = make(), { world: w } = life, [c] = w.creatures;
    ownerWatches(life, true);
    w.shop.has = 100;
    run(life, 5 * SECOND);
    const o = shopNow(w)!.offers[2];
    delete c.fancies;
    if (fancies) c.fancies = o.thing;
    buy(life, o.thing);
    giveThing(life, o.thing, c.id);
    return bondOf(life.world, c, OWNER);
  });
  assert.ok(wanted > plain);
});
test('in a week they go to the shop, take a bath, and eat something, all by themselves; and every news about it can be sent', long(import.meta.filename, 'world/shop.ts', 'world/care.ts'), () => {
  const life = make({ creatures: three }), { world: w } = life, did = { shop: 0, bath: 0, ate: 0 };
  w.things.push({ id: 'left-over', record: FOOD[0].record, at: { patch: 'glade', x: 0, z: 0.6 } }); // something lies about that may be eaten
  startWish(life, w.creatures[0]);
  answerWish(life, w.creatures[0].id, true);
  ownerWatches(life, true);
  w.creatures[1].dirt = 0.9; // whether one gets this dirty by itself within the time, the dice decide
  for (let i = 0; i < 4; i++) {
    run(life, 9 * HOUR);
    for (const n of life.news) must(News, JSON.parse(JSON.stringify(n)), 'news');
    did.shop += acts(life).filter((a) => a.do === 'think' && a.about?.startsWith('good-')).length;
    did.bath += acts(life).filter((a) => a.do === 'hop' && a.to === 'tub').length;
    did.ate += acts(life).filter((a) => a.do === 'eat').length;
    life.news = [];
  }
  assert.ok(did.shop && did.bath && did.ate, JSON.stringify(did));
});
test('a thought of the bathtub goes with the way there, and the brush leaves somebody alone who is just changing', () => {
  const life = make({ creatures: ['beware'] }), { world: w } = life, [c] = w.creatures;
  run(life, 5 * SECOND);
  c.plan = { idea: 'takes a bath', steps: [{ do: 'go', to: 'tub' }, { do: 'hop', to: 'tub', own: true, main: true }] };
  c.lastTime = {};
  c.freeAt = w.now;
  life.news = [];
  run(life, 10 * SECOND);
  assert.equal(acts(life).find((a) => a.do === 'go' && a.to === 'tub')?.aim?.sign, 'bath');
  Object.assign(c, { dirt: 0.8, hatches: w.now + 10 * SECOND });
  const before = c.act;
  brush(life, c.id);
  assert.ok(c.dirt === 0.8 && c.act === before);
});

test('the nest leaves the egg on the counter alone as long as it has another', () => {
  const [a, b] = finished('a', 'b');
  assert.deepEqual(forNest([a, b], 'a'), [b]);
  assert.deepEqual(forNest([a], 'a'), [a], 'the nest comes first');
  assert.deepEqual(forNest([a, b], undefined), [a, b]);
});
