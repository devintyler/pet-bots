// The shelf and the basket of the home, and the names that things are given.
import assert from 'node:assert/strict';
import { perform } from './acts.ts';
import { test } from 'node:test';
import { SHELF, SHELF_SLOTS } from '../shared/furniture.ts';
import { OWNER } from '../shared/together.ts';
import { News } from '../shared/messages.ts';
import { must } from '../shared/check.ts';
import { long } from '../tools/long.ts';
import { makeLife } from './begin.ts';
import { hasMade, BETWEEN_DRAWINGS, ROOM, keepThing, shelveThing } from './baskets.ts';
import { newsFor } from './called.ts';
import type { Life } from './life.ts';
import { giveThing, moveThing, ownerWatches, poke } from './owner.ts';
import { advance } from './run.ts';
import { MINUTE, DAY } from './state.ts';

const make = (seed = 9) => makeLife({ hearts: 3, now: Date.UTC(2027, 0, 1, 9), seed, place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge'] });
/** Somebody makes a thing and it is at once set down. */
function thing(life: Life): string {
  const c = life.world.creatures[0];
  Object.assign(c, { plan: null, act: null, stance: 'stand' });
  delete c.made; // as on a new day
  hasMade(life, c);
  const t = life.world.things.at(-1)!;
  delete t.record.food; // a plain thing: what comes out of the dice may be something to eat, and that would be eaten
  moveThing(life, t.id, { patch: 'glade', x: 3, z: 1 });
  return t.id;
}

test('the shelf takes six things, and each comes down again when you want it', () => {
  const life = make(), ids = Array.from({ length: SHELF_SLOTS + 1 }, () => thing(life));
  for (const id of ids.slice(0, SHELF_SLOTS)) assert.ok(shelveThing(life, id).ok);
  assert.equal(shelveThing(life, ids[SHELF_SLOTS]).why, 'the shelf is full');
  assert.equal(new Set(life.world.things.filter((t) => t.in === SHELF).map((t) => t.slot)).size, SHELF_SLOTS);
  assert.ok(keepThing(life, ids[0]).ok);
  assert.ok(moveThing(life, ids[1], { patch: 'glade', x: 3, z: 1 }).ok);
  assert.ok(giveThing(life, ids[2], 'selvedge').ok);
  for (const id of ids.slice(0, 3)) assert.equal(life.thing(id)!.slot, undefined);
  assert.equal(life.thing(ids[0])!.in, OWNER);
  assert.ok(shelveThing(life, ids[SHELF_SLOTS]).ok, 'there is room again');
  for (const n of life.news) must(News, JSON.parse(JSON.stringify(n)), 'news');
});

test('left alone for a while, they show some of what they make on the shelf, and nothing that has stood there is lost', long(import.meta.filename, 'world/baskets.ts', 'world/ideas/alone.ts'), () => {
  const life = make(1); // a seed on which the dice, who do not make much, let them show something within three days
  ownerWatches(life, true);
  const shown = new Set<string>();
  let most = 0, first = 0;
  for (let i = 0; i < 4500 && !(first && i > first + 24 * 60); i++) { // up to three days (they do not make much), and a day more once something is up
    advance(life, life.world.now + MINUTE);
    const there = life.world.things.filter((t) => t.in === SHELF);
    for (const t of there) shown.add(t.id);
    most = Math.max(most, there.length);
    if (most && !first) first = i;
    life.news = [];
  }
  assert.ok(most > 0 && most <= SHELF_SLOTS, `${most} on the shelf`);
  // They take things down again, and may give them away: but not one of them is gone. (Food would be eaten; they make none.)
  for (const id of shown) assert.ok(life.thing(id), `${id} is gone`);
});

test('a thing that a scene has named keeps that name, and looks like what it says, or like nothing else', () => {
  const life = make(), c = life.world.creatures[0];
  const madeAs = (words: string, about?: string) => {
    Object.assign(c, { plan: null, act: null });
    for (const t of life.world.things) if (t.heldBy === c.id) { delete t.heldBy; t.at = { patch: 'glade', x: 3, z: 1 }; }
    delete c.made;
    delete life.world.sinceDrawing;
    hasMade(life, c, about, undefined, words);
    return life.world.things.at(-1)!.record;
  };
  assert.equal(madeAs('  sorry   pebble. ').name, 'Sorry pebble');
  assert.equal(madeAs('soup for nobody').note, 'It needs salt. Or a spoon.');
  assert.equal(madeAs('the thing that listens when you are asleep').name, 'The thing that listens');
  assert.notDeepEqual(madeAs('glimmerwub').layers, madeAs('glimmerwub').layers);
  assert.equal(madeAs('Me but sad', 'selvedge').name, 'Me but sad');
  assert.match(madeAs('   ').name, /\w/);
  const act = life.news.flatMap((n) => (n.kind === 'act' ? [n.act] : []));
  assert.ok(act.every((a) => !a.words || a.do === 'say'));
});

test('a name for a thing never holds what you are called, however it is written, and visitors never read it', () => {
  const life = make(), w = life.world, c = w.creatures[0];
  w.called = ['Mary Ann'];
  for (const words of ['for mary   ann', 'Ann\u0000 soup', 'MARY pebble', 'ann', 'Maryannpebble', 'the mary-anns']) {
    Object.assign(c, { plan: null, act: null });
    for (const t of w.things) if (t.heldBy === c.id) { delete t.heldBy; t.at = { patch: 'glade', x: 3, z: 1 }; }
    delete c.made;
    hasMade(life, c, undefined, undefined, words);
    assert.doesNotMatch(w.things.at(-1)!.record.name, /mary|\bann/i, words);
  }
  const t = w.things.at(-1)!;
  t.record = { ...t.record, name: 'Ann pebble' }; // made before you told them
  life.tellThing(t);
  const news = life.news.at(-1)!, seen = (name: string) => { const n = newsFor(news, name, w.called)!; return n.kind === 'thing' ? n.thing.record.name : ''; };
  assert.deepEqual([seen(''), seen('Mary Ann')], ['Something', 'Ann pebble']);
});

test('a creature makes one or two things a day, whoever proposes it, and a drawing is rare', () => {
  const life = make(), w = life.world, [c] = w.creatures;
  let drawings = 0, most = 0;
  for (let day = 0; day < 12; day++) {
    let today = 0;
    for (let i = 0; i < 6; i++) {
      Object.assign(c, { plan: null, act: null, stance: 'stand' });
      for (const t of w.things) if (t.heldBy === c.id) { delete t.heldBy; t.at = { patch: 'glade', x: 3, z: 1 }; }
      const before = w.things.length;
      hasMade(life, c, 'view'); // always a drawing, if it were up to whoever asks
      if (w.things.length === before) continue;
      today++;
      if (w.sinceDrawing === 0) drawings++; // (by its shape, a small thing can look like a drawing)
    }
    assert.ok(today === 1 || today === 2, `${today} on day ${day}`);
    assert.equal(perform(life, c, { do: 'make' }, 'scene'), 'cannot');
    most += today;
    w.now += DAY;
  }
  assert.ok(drawings <= Math.ceil(most / (BETWEEN_DRAWINGS + 1)), `${drawings} drawings of ${most}`);
});

// ---- lending and giving ----------------------------------------------------------------------------------------------

/** A home where one of them stands about, and a plain thing of your own lies beside it. */
function handOver(lend: boolean, seed = 9) {
  const life = makeLife({ hearts: 3, now: Date.UTC(2027, 0, 1, 9), seed, place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge'] }), w = life.world;
  ownerWatches(life, true);
  advance(life, w.now + MINUTE);
  const id = thing(life), t = life.thing(id)!, c = w.creatures[1];
  Object.assign(c, { plan: null, act: null, owed: null, stance: 'stand' });
  Object.assign(t, { in: OWNER, by: undefined, from: undefined, for: undefined });
  delete t.at;
  assert.ok(giveThing(life, id, c.id, lend).ok);
  assert.equal(t.heldBy, c.id);
  return { life, w, c, t };
}
const until = (life: Life, done: () => boolean, most = 5 * MINUTE) => {
  for (let gone = 0; gone < most && !done(); gone += 500) advance(life, life.world.now + 500);
  return done();
};

test('what you lend is used and then set down again, and is still whose it was', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const { life, c, t } = handOver(true, seed), before = life.news.length;
    assert.ok(until(life, () => t.heldBy !== c.id), `seed ${seed}: it still has it`);
    assert.ok(t.at && !t.in, `seed ${seed}: it lies on the ground, not in a basket`);
    assert.deepEqual([t.from, t.for], [undefined, undefined]);
    const used = life.news.slice(before).flatMap((n) => (n.kind === 'act' && n.act.who === c.id ? [n.act.do] : []));
    assert.ok(used.some((d) => ['busy', 'toss', 'kick', 'run-away'].includes(d)), `seed ${seed}: ${used}`); // run away with: a game of tag over it is use too
  }
});

test('what you give it keeps, also if something comes in between, and also with a full basket', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const { life, w, c, t } = handOver(false, seed);
    assert.equal(t.from, OWNER);
    if (seed % 2) { // broken off: you poke it at once
      advance(life, w.now + 2500);
      poke(life, c.id);
    }
    assert.ok(until(life, () => t.in === c.id), `seed ${seed}: ${JSON.stringify([t.at, t.heldBy])}`);
  }
  const { life, c } = handOver(false);
  until(life, () => !life.held(c));
  for (let i = 0; i < 6; i++) {
    const id = `present-${i}`;
    life.world.things.push({ id, record: life.world.things.find((t) => t.record.name)!.record, in: OWNER });
    Object.assign(c, { plan: null, act: null, owed: null });
    assert.ok(giveThing(life, id, c.id, false).ok);
    assert.ok(until(life, () => life.thing(id)!.in === c.id), `the ${i + 2}. present`);
    assert.ok(life.world.things.filter((t) => t.in === c.id && !t.room).length <= ROOM); // what is kept in its room (three hearts and more) is not in its basket
  }
});

test('lent food is eaten all the same, and what you take back is no longer lent', () => {
  const { life, t } = handOver(true);
  moveThing(life, t.id, { patch: 'glade', x: 3, z: 1 });
  assert.ok(!t.hand && !t.heldBy, 'you have taken it back');
  const meal = life.thing(thing(life))!, c = life.world.creatures[1];
  meal.record = { ...meal.record, food: 'sweet' };
  Object.assign(c, { plan: null, act: null, owed: null });
  assert.ok(giveThing(life, meal.id, c.id, true).ok);
  assert.ok(until(life, () => !life.thing(meal.id)), 'it has eaten it');
});
