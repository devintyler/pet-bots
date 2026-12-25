// The shelf and the basket of the home, and the names that things are given.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHELF, SHELF_SLOTS } from '../shared/furniture.ts';
import { OWNER } from '../shared/together.ts';
import { News } from '../shared/messages.ts';
import { must } from '../shared/check.ts';
import { makeLife } from './begin.ts';
import { hasMade, keepThing, shelveThing } from './baskets.ts';
import type { Life } from './life.ts';
import { giveThing, moveThing, ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { MINUTE } from './state.ts';

const make = () => makeLife({ now: Date.UTC(2027, 0, 1, 9), seed: 7, place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge'] });
/** Somebody makes a thing and it is at once set down. */
function thing(life: Life): string {
  const c = life.world.creatures[0];
  Object.assign(c, { plan: null, act: null, stance: 'stand' });
  hasMade(life, c);
  const t = life.world.things.at(-1)!;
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

test('left alone for a while, they show some of what they make on the shelf, and nobody takes it down', () => {
  const life = make();
  ownerWatches(life, true);
  let most = 0;
  for (let i = 0; i < 600; i++) {
    const before = life.world.things.filter((t) => t.in === SHELF).map((t) => t.id);
    advance(life, life.world.now + MINUTE);
    for (const id of before) assert.equal(life.thing(id)?.in, SHELF);
    most = Math.max(most, life.world.things.filter((t) => t.in === SHELF).length);
    life.news = [];
  }
  assert.ok(most > 0 && most <= SHELF_SLOTS, `${most} on the shelf`);
});

test('a thing that a scene has named keeps that name, and looks like what it says, or like nothing else', () => {
  const life = make(), c = life.world.creatures[0];
  const madeAs = (words: string, about?: string) => {
    Object.assign(c, { plan: null, act: null });
    for (const t of life.world.things) if (t.heldBy === c.id) { delete t.heldBy; t.at = { patch: 'glade', x: 3, z: 1 }; }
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
