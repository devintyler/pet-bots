// The shop in the glade, and the sparks that it costs.
//
//   the stall    has eight places, four on the counter and four on the shelf behind it: half of each for food, the others for
//                odd things or, now and then, an egg (on the counter). All of it is new every morning, and in the afternoon the empty places are filled once more. What is sold is gone
//   the egg      is one of the finished ones that the incubator has. On the counter lies only a picture of it, in two colours. The
//                nest comes first: if it needs that egg itself, it is not for sale any more. Buying one lays it into the nest
//   the sparks   are left behind by happy creatures: more by those who like you, who are clean, and while you watch. A few lie
//                about at most, so there is no use in waiting, and nothing is lost by staying away
//   switched off everything is free. What you have, and what lies about, is kept and comes back with the switch
//
// It has dice of its own, so that what lies on the counter changes nothing in what the creatures do.
import type { CreatureFile } from '../shared/creature.ts';
import type { ItemRecord } from '../shared/item.ts';
import type { Answer } from '../shared/messages.ts';
import { SHOP } from '../shared/shop.ts';
import type { Offer, ShopNow, SparkNow } from '../shared/shop.ts';
import { seasonNow } from '../shared/season.ts';
import { OWNER } from '../shared/together.ts';
import { lay } from '../studio/nest.ts';
import { FIRST } from '../studio/limits.ts';
import { full, takeAway } from './baskets.ts';
import { bondOf, isLonely } from './bonds.ts';
import { incubate, nestOf } from './eggs.ts';
import { spokenFor } from './wants.ts';
import { FOOD, ODD, choose, pictureOfEgg } from './goods.ts';
import { asleep, hatching, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { between, chance, one, roll } from './luck.ts';
import { DAY, MINUTE, behindCover } from './state.ts';
import type { Creature, Shop, World } from './state.ts';
import { giveThing } from './owner.ts';
import { dry, freeSpot } from './walk.ts';

const FOOD_SLOTS = [0, 1, 4, 5], ODD_SLOTS = [2, 3, 6, 7], EGG_SLOT = 3; // the first four as they were when there were no more
const EGG_PRICE = 30, DREAM_PRICE = 9;
const EGG_CHANCE = 0.3, EGG_REST = 3 * DAY, EGG_STAYS = 1.6 * DAY; // on a morning; between two; how long it lies there
const AFTERNOON = 15;
/** How many sparks lie about at most. */
export const MOST_LYING = 8;
/** Sparks an hour from somebody perfectly happy, clean and fond of you. */
const AN_HOUR = { seen: 2.2, unseen: 0.45 };

const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });

export const hasShop = (w: World): boolean => !!w.place.counter;
export const isFree = (w: World): boolean => !w.settings.world.sparks;
export function shopNow(w: World): ShopNow | undefined {
  const { goods, has, next } = w.shop;
  return hasShop(w) ? { offers: goods.map(({ thing, kind, price }) => ({ thing, kind, price })), sparks: has, free: isFree(w), ...(next && { next: Math.round(next) }) } : undefined;
}
export const sparksNow = (w: World): SparkNow[] => (isFree(w) ? [] : w.shop.lying);
function tellShop(life: Life): void {
  const shop = shopNow(life.world);
  if (shop) life.tell({ kind: 'shop', shop });
}

// ---- the counter -----------------------------------------------------------------------------------------------------

/** The next morning or afternoon at which something new comes. */
function nextDelivery(life: Life): { when: number; all: boolean } {
  const { world: w } = life, morning = (w.settings.world.nightTo + 1) % 24;
  const at = (hour: number) => { const when = life.nextTime(hour); return when > w.now + MINUTE ? when : when + DAY; };
  const [a, b] = [at(morning), at(AFTERNOON)];
  return a <= b ? { when: a, all: true } : { when: b, all: false };
}
/** The snail has been here. Called when it is time (run.ts). */
export function deliver(life: Life): void {
  const w = life.world, { shop } = w, { luck } = shop;
  if (!hasShop(w)) return;
  // What is due now is the morning if the next one after it is an afternoon. The first time there is everything, too.
  const next = nextDelivery(life), all = !next.all || !shop.goods.length;
  if (shop.egg && w.now - shop.egg.since > EGG_STAYS) takeEggBack(life);
  const kept = spokenFor(w); // what somebody wants stays where it is
  if (all) for (const g of shop.goods.filter((x) => x.kind !== 'egg' && !kept.has(x.thing))) remove(life, g);
  const season = seasonNow(w.settings.feel.season, w.now), taken = (slot: number) => shop.goods.some((g) => g.slot === slot);
  const known = [...w.things.map((t) => t.record.name), ...shop.lately];
  for (const slot of [...FOOD_SLOTS, ...ODD_SLOTS]) {
    if (taken(slot)) continue;
    if (slot === ODD_SLOTS[0] && shop.dream) {
      put(life, slot, 'odd', DREAM_PRICE, shop.dream);
      delete shop.dream;
      continue;
    }
    const kind = FOOD_SLOTS.includes(slot) ? 'food' : 'odd', { price, record } = choose(luck, kind === 'food' ? FOOD : ODD, known, season);
    put(life, slot, kind, price, record);
    known.push(record.name);
  }
  if (all && !shop.egg && w.now - shop.eggAt > EGG_REST && chance(luck, EGG_CHANCE)) shop.wantsEgg = true;
  else if (all) delete shop.wantsEgg;
  shop.next = next.when;
  life.later({ when: next.when, kind: 'shop' });
  tellShop(life);
}
function put(life: Life, slot: number, kind: Offer['kind'], price: number, record: ItemRecord): void {
  const { shop } = life.world, id = `good-${++shop.count}`, thing = { id, record, in: SHOP, slot };
  life.world.things.push(thing);
  shop.goods = [...shop.goods, { thing: id, kind, price, slot }].sort((a, b) => a.slot - b.slot);
  shop.lately = [...shop.lately.filter((n) => n !== record.name), record.name].slice(-16);
  life.tellThing(thing);
}
function remove(life: Life, good: Shop['goods'][number]): void {
  const { shop } = life.world, t = life.thing(good.thing);
  shop.goods = shop.goods.filter((g) => g !== good);
  if (t?.in === SHOP) takeAway(life, t);
}
function takeEggBack(life: Life): void {
  const { shop } = life.world, good = shop.goods.find((g) => g.kind === 'egg');
  delete shop.egg;
  if (good) remove(life, good);
}
/** The finished eggs that the nest may choose from: not the one on the counter, unless there is no other. It comes first. */
export function forNest(ready: readonly CreatureFile[], onSale: string | undefined): readonly CreatureFile[] {
  const others = ready.filter((c) => c.id !== onSale);
  return others.length ? others : ready;
}
/** Call it with every tick, after the nest: whether there can be an egg on the counter depends on the finished ones there are. */
export function tendShop(life: Life, shelf: () => readonly CreatureFile[]): void {
  const w = life.world, { shop } = w;
  if (!hasShop(w)) return;
  const { egg, given } = nestOf(w);
  if (shop.egg && given.includes(shop.egg.creature.id)) {
    takeEggBack(life); // the nest needed it
    return tellShop(life);
  }
  if (!shop.wantsEgg || shop.egg || egg || given.length < FIRST) return; // the first ones are found, not bought
  const creature = shelf().at(-1), there = shop.goods.find((g) => g.slot === EGG_SLOT);
  if (!creature || (there && spokenFor(w).has(there.thing))) return; // its place is taken by what somebody wants: later
  delete shop.wantsEgg;
  if (there) remove(life, there);
  shop.egg = { creature, since: w.now };
  shop.eggAt = w.now;
  put(life, EGG_SLOT, 'egg', EGG_PRICE, pictureOfEgg(creature.record));
  tellShop(life);
}

/**
 * You take something from the counter. It goes into your basket, and an egg into the nest. With `to`, it is bought for that
 * creature and given to it at once, by the same rules as any giving (owner.ts); nothing is paid unless it can be given now.
 * Somebody asleep may be given it: it finds it when it wakes, and the answer says so.
 */
export function buy(life: Life, id: string, to?: string): Answer {
  const w = life.world, { shop } = w, good = shop.goods.find((g) => g.thing === id), t = life.thing(id), c = to ? life.creature(to) : undefined;
  if (!good || !t || !hasShop(w)) return no('that is not here any more');
  if (to) {
    if (!c) return no('that one is not here any more');
    if (good.kind === 'egg') return no('an egg goes into the nest, and cannot be given');
    if (c.carried) return no(`${c.record.name} has to stand on its feet for that: put it down first`);
    if (hatching(c, w.now)) return no(`${c.record.name} is just changing: try again in a little while`);
  }
  const price = isFree(w) ? 0 : good.price;
  if (price > shop.has) return no(`that costs ${price} sparks, and you have ${shop.has}`);
  if (good.kind === 'egg') {
    const nest = nestOf(w);
    if (nest.egg) return no('there is an egg in the nest already');
    if (!shop.egg) return no('that is not here any more');
    w.nest = lay(nest, shop.egg.creature, w.now, roll(shop.luck));
    incubate(life);
    life.note({ kind: 'owner-bought', from: 'owner', thing: w.nest.egg!.id });
    takeEggBack(life);
  } else {
    if (!c && full(w, OWNER)) return no('your basket is full');
    shop.goods = shop.goods.filter((g) => g !== good);
    t.in = OWNER;
    t.bought = true;
    delete t.slot;
    life.note({ kind: 'owner-bought', from: 'owner', thing: id });
    life.tellThing(t);
  }
  shop.has -= price;
  tellShop(life);
  if (!c) return yes;
  const given = giveThing(life, id, c.id);
  if (!given.ok) return { ...yes, why: `It is in your basket: ${given.why}` }; // paid for, so it is not lost
  return asleep(c) ? { ...yes, why: `${c.record.name} is asleep: it will find it when it wakes up.` } : yes;
}

// ---- sparks ----------------------------------------------------------------------------------------------------------

/** Time passes for somebody: how near it is to leaving a spark. Nothing gathers up while everything is free. */
export function warmsUp(w: World, c: Creature, hours: number): void {
  if (isFree(w) || !hasShop(w) || asleep(c)) return;
  const fond = 0.45 + 0.55 * bondOf(w, c, OWNER), clean = 1 - 0.65 * c.dirt, alone = isLonely(c) ? 0.4 : 1;
  c.glow = Math.min(1.5, c.glow + hours * (w.owner.watching ? AN_HOUR.seen : AN_HOUR.unseen) * c.mood.joy * fond * clean * alone);
}
/** It has just finished something, and is content: then a spark may stay behind where it stands. */
export function maybeSpark(life: Life, c: Creature): void {
  const w = life.world, { shop } = w;
  if (c.glow < 1 || isFree(w) || !hasShop(w) || c.carried || hatching(c, w.now) || shop.lying.length >= MOST_LYING) return;
  const here = whereNow(c, w.now).at;
  if (behindCover(w.place, here)) return; // where nobody would find it
  c.glow -= 1;
  // In front of it, to one side: it is not to be hidden behind its feet, nor by another one.
  const at = freeSpot(w.place, dry(w.place, { ...here, x: here.x + one(shop.luck, [-1, 1]) * between(shop.luck, 0.35, 0.6), z: here.z + 0.18 }), shop.lying.map((s) => ({ ...s.at, r: 0.3, flat: 1.6 })));
  const spark: SparkNow = { id: `spark-${++shop.count}`, at };
  shop.lying.push(spark);
  life.tell({ kind: 'spark', spark });
}
export function takeSpark(life: Life, id: string): Answer {
  const { shop } = life.world;
  if (isFree(life.world) || !shop.lying.some((s) => s.id === id)) return no('somebody has it already');
  shop.lying = shop.lying.filter((s) => s.id !== id);
  shop.has++;
  life.tell({ kind: 'gone', what: 'spark', id });
  tellShop(life);
  return yes;
}
/** The switch was turned: those that lie about are hidden, or there again. */
export function sparksSwitched(life: Life): void {
  for (const spark of life.world.shop.lying) life.tell(isFree(life.world) ? { kind: 'gone', what: 'spark', id: spark.id } : { kind: 'spark', spark });
  tellShop(life);
}
