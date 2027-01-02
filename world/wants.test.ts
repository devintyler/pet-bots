// A thing out of the shop that somebody would love to have (wants.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { News } from '../shared/messages.ts';
import type { Act } from '../shared/messages.ts';
import type { CreatureFile } from '../shared/creature.ts';
import { OWNER } from '../shared/together.ts';
import { loadCreature, makeLife } from './begin.ts';
import { bondOf, setHearts, togetherNow } from './bonds.ts';
import { IDEAS, View } from './ideas.ts';
import type { Life } from './life.ts';
import { SHELF } from '../shared/furniture.ts';
import { giveThing, ownerWatches, pickUp } from './owner.ts';
import { advance } from './run.ts';
import { buy, deliver, shopNow, tendShop } from './shop.ts';
import { nestOf } from './eggs.ts';
import { DAY, HOUR, MINUTE, SECOND } from './state.ts';
import type { Creature } from './state.ts';
import { beginWant, mayWant, wanted, wantShown } from './wants.ts';

const MORNING = Date.UTC(2027, 0, 1, 9), DEEP = 'home/places/glade-deep.json', three = ['steepwell', 'selvedge', 'beware'];
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
const acts = (life: Life): Act[] => life.news.flatMap((n) => (n.kind === 'act' ? [n.act] : []));
/** A home with a stocked shop, you looking, and sparks enough for anything. */
function home(creatures = three, seed = 7) {
  const life = makeLife({ now: MORNING, seed, place: DEEP, creatures }), w = life.world;
  ownerWatches(life, true);
  run(life, 10 * SECOND);
  w.shop.has = 500;
  life.news = [];
  return life;
}
const offer = (life: Life, kind: 'food' | 'odd', n = 0) => shopNow(life.world)!.offers.filter((o) => o.kind === kind)[n].thing;
/** It wants one of the odd things, or of the food. */
function wanting(life: Life, c: Creature, kind: 'food' | 'odd' = 'odd') {
  const id = offer(life, kind);
  beginWant(life, c, id);
  return id;
}
const visit = (life: Life, c: Creature) => IDEAS['at the shop'].steps(new View(life, c));

test('some visits to the shop end in wanting a thing, not most, and not everybody at once', () => {
  let visits = 0, began = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const life = home(three, seed), w = life.world;
    for (const c of w.creatures) {
      if (!IDEAS['at the shop'].only!(new View(life, c))) continue; // it is through the ring, far from the stall
      visit(life, c);
      visits++;
    }
    const wanting_ = w.creatures.filter((c) => c.want);
    assert.ok(wanting_.length <= 1, 'with three at home one at a time');
    began += wanting_.length;
    for (const c of wanting_) {
      assert.ok(shopNow(w)!.offers.some((o) => o.thing === c.want!.thing && o.kind !== 'egg'));
      assert.equal(togetherNow(life).each.find((e) => e.who === c.id)!.wants, c.want!.thing);
    }
  }
  assert.ok(began >= 10 && began <= visits / 2, `${began} of ${visits}`);
});
test('never an egg, never what another one wants already, and only one new want a day each', () => {
  const life = home(), w = life.world, [a, b] = w.creatures;
  const id = offer(life, 'odd');
  assert.ok(mayWant(w, a, id));
  beginWant(life, a, id);
  assert.ok(!mayWant(w, b, id) && !mayWant(w, b, offer(life, 'food')), 'one at a time among three');
  giveAndFinish(life, a, id);
  assert.ok(!mayWant(w, a, offer(life, 'food')), 'not again today');
  assert.ok(mayWant(w, b, offer(life, 'food')));
  w.shop.goods.find((g) => g.thing === offer(life, 'food'))!.kind = 'egg';
  assert.ok(w.shop.goods.filter((g) => g.kind === 'egg').every((g) => !mayWant(w, b, g.thing)));
});
test('bought and put on the shelf, it is still shown to be wanted, and can be given from there', () => {
  const life = home(), w = life.world, [a] = w.creatures, id = offer(life, 'odd');
  beginWant(life, a, id);
  assert.ok(buy(life, id).ok);
  Object.assign(life.thing(id)!, { in: SHELF });
  assert.equal(wantShown(w, a), id);
});
function giveAndFinish(life: Life, c: Creature, id: string): void {
  if (life.world.shop.goods.some((g) => g.thing === id)) assert.ok(buy(life, id).ok);
  assert.ok(giveThing(life, id, c.id).ok);
}
test('it says so now and then, with the thing in the bubble, and not over and over', () => {
  // Three homes: when it gets round to saying it is chance, and now and then a whole afternoon goes by without.
  let all = 0;
  for (const seed of [7, 8, 9]) {
    const life = home(three, seed), [c] = life.world.creatures;
    const id = wanting(life, c);
    life.news = [];
    run(life, 4 * HOUR);
    const said = acts(life).filter((a) => a.who === c.id && a.do === 'say' && a.about === id);
    assert.ok(said.length <= 3, `${said.length}`);
    assert.ok(said.every((a) => a.words));
    all += said.length;
    for (const n of life.news) must(News, JSON.parse(JSON.stringify(n)), 'news');
  }
  assert.ok(all >= 2, `${all}`);
});
test('it wants it for the rest of the day, and then lets it go without losing anything', () => {
  const life = home(), w = life.world, [c] = w.creatures;
  const id = wanting(life, c), bond = bondOf(life.world, c, OWNER);
  run(life, 9 * HOUR);
  assert.equal(wanted(w, c)?.id, id, 'still in the evening');
  run(life, DAY);
  // That wish is gone. A new one may have begun on the new day: that is up to chance.
  assert.notEqual(c.want?.thing, id);
  assert.notEqual(togetherNow(life).each.find((e) => e.who === c.id)!.wants, id);
  assert.ok(bondOf(life.world, c, OWNER) >= bond && !c.sore && !c.upset);
});
test('what somebody wants stays in the shop, also when new things come or an egg wants its place', () => {
  const life = home(), w = life.world, [c] = w.creatures;
  const id = offer(life, 'odd', 1);
  beginWant(life, c, id);
  assert.equal(w.shop.goods.find((g) => g.thing === id)!.slot, 3, 'the place where an egg would go');
  // Every place is emptied in the morning; this one is not.
  w.shop.goods = w.shop.goods.filter((g) => g.thing === id);
  w.things = w.things.filter((t) => t.in !== 'shop' || t.id === id);
  for (let i = 0; i < 2; i++) deliver(life);
  assert.ok(w.shop.goods.some((g) => g.thing === id) && life.thing(id));
  w.nest = { ...nestOf(w), given: ['a', 'b', 'c'], foundAt: w.now, hatchedAt: w.now };
  w.shop.wantsEgg = true;
  const spare: CreatureFile = { ...loadCreature('beware'), id: 'late-one' };
  tendShop(life, () => [spare]);
  assert.ok(life.thing(id) && !w.shop.egg, 'the egg waits');
});
test('given the thing it wanted it is very happy, and likes you clearly more for it than for a present', () => {
  const rise = [false, true].map((wants) => {
    const life = home(), w = life.world, [c] = w.creatures;
    const id = offer(life, 'odd');
    if (wants) beginWant(life, c, id);
    const before = bondOf(life.world, c, OWNER);
    giveAndFinish(life, c, id);
    const got = bondOf(life.world, c, OWNER) - before;
    life.news = [];
    run(life, 40 * SECOND);
    if (wants) {
      const did = new Set(acts(life).filter((a) => a.who === c.id).map((a) => a.do));
      for (const verb of ['hop', 'dance', 'say']) assert.ok(did.has(verb as Act['do']), `${verb}: ${[...did]}`);
      assert.equal(c.want, undefined);
      assert.equal(c.got, undefined);
    }
    return got;
  });
  assert.ok(rise[1] > rise[0] * 1.3, `${rise}`);
});
test('dragged onto it, the wanted thing is a present and not a loan', () => {
  const life = home(), w = life.world, [c] = w.creatures;
  const id = wanting(life, c);
  assert.ok(buy(life, id).ok);
  assert.ok(giveThing(life, id, c.id, true).ok);
  run(life, 2 * MINUTE);
  assert.equal(life.thing(id)!.in, c.id);
});
test('wanted food is eaten with joy', () => {
  const life = home(), w = life.world, [c] = w.creatures;
  c.meals = [];
  const id = wanting(life, c, 'food');
  life.news = [];
  giveAndFinish(life, c, id);
  run(life, MINUTE);
  const did = acts(life).filter((a) => a.who === c.id).map((a) => a.do);
  assert.ok(did.includes('eat') && did.includes('hop'), `${did}`);
});
test('given in its sleep, it is happy about it when it wakes', () => {
  const life = home(), w = life.world, [c] = w.creatures;
  const id = wanting(life, c);
  Object.assign(c, { stance: 'nap', plan: null, act: null, freeAt: w.now + 2 * MINUTE });
  giveAndFinish(life, c, id);
  assert.equal(c.got, id);
  life.news = [];
  run(life, 5 * MINUTE);
  assert.ok(acts(life).some((a) => a.who === c.id && a.do === 'dance'));
  assert.equal(c.got, undefined);
});
test('when the thing is somebody else\'s, the wish is over', () => {
  const life = home(), w = life.world, [c, o] = w.creatures;
  const id = wanting(life, c);
  giveAndFinish(life, o, id);
  run(life, MINUTE);
  assert.equal(c.want, undefined);
});
test('what you have bought for it and not yet given is still wanted', () => {
  const life = home(), w = life.world, [c] = w.creatures;
  const id = wanting(life, c);
  assert.ok(buy(life, id).ok);
  run(life, HOUR);
  assert.equal(wanted(w, c)?.id, id);
  assert.equal(life.thing(id)!.in, OWNER);
});

test('bought for somebody it goes to it at once, at the same price, and counts as what it wished for', () => {
  const life = home(), w = life.world, [c, other] = w.creatures;
  const id = wanting(life, c), price = w.shop.goods.find((g) => g.thing === id)!.price, before = bondOf(w, c, OWNER);
  assert.ok(buy(life, id, c.id).ok);
  assert.equal(w.shop.has, 500 - price, 'the same price');
  assert.ok(life.thing(id)!.in !== OWNER && (life.thing(id)!.heldBy === c.id || life.thing(id)!.in === c.id), 'never left in your basket');
  assert.equal(c.want, undefined);
  assert.equal(c.got, id, 'it is happy about it as soon as it can be');
  assert.ok(bondOf(w, c, OWNER) > before);
  assert.notEqual(other.got, id);
});
test('bought for somebody it is not paid for unless it can be given now, and the answer says why', () => {
  const life = home(), w = life.world, [c, other] = w.creatures;
  const id = offer(life, 'odd');
  w.shop.has = 1;
  assert.match(buy(life, id, c.id).why!, /costs/);
  w.shop.has = 500;
  setHearts(life, c, 3); // a shy one wriggles free
  assert.ok(pickUp(life, c.id).ok);
  const carried = buy(life, id, c.id);
  assert.ok(!carried.ok && /put it down/.test(carried.why!));
  assert.equal(w.shop.has, 500, 'nothing was paid');
  assert.equal(life.thing(id)!.in, 'shop');
  assert.match(buy(life, id, 'nobody').why!, /not here/);
  const egg = w.shop.goods.find((g) => g.kind === 'egg');
  if (egg) assert.match(buy(life, egg.thing, other.id).why!, /egg/);
  other.stance = 'sleep';
  const asleep = buy(life, id, other.id);
  assert.ok(asleep.ok && /asleep/.test(asleep.why!), 'a sleeper is told so');
  assert.equal(life.thing(id)!.in, other.id, 'in its basket, for when it wakes');
  assert.match(buy(life, id, other.id).why!, /not here any more/, 'and gone from the counter');
});
