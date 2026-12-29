// The hollow of the old tree is only the doorway to the homes: one walks through it, nobody stops, plays, sleeps or is put
// down there, and nothing is left lying in it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDoorway } from '../shared/place.ts';
import { makeLife } from './begin.ts';
import { whereNow, walking } from './life.ts';
import type { Life } from './life.ts';
import { drop, moveThing, ownerWatches, pickUp } from './owner.ts';
import { advance } from './run.ts';
import { MINUTE, SECOND, somewhere } from './state.ts';
import { tendTree } from './tree.ts';
import { freeSpot } from './walk.ts';

const DEEP = 'home/places/glade-deep.json', all = ['steepwell', 'selvedge', 'beware'];
const make = (seed = 1) => makeLife({ now: Date.UTC(2027, 0, 1, 10), seed, place: DEEP, creatures: all });
const doorway = (life: Life) => life.world.place.patches.filter((p) => isDoorway(life.world.place, p.id)).map((p) => p.id);

test('the hollow is a doorway, and the cave and the glade are not', () => {
  const life = make();
  assert.deepEqual(doorway(life), ['hollow']);
});

test('no spot picked by chance is in the doorway', () => {
  const life = make(3);
  for (let i = 0; i < 400; i++) assert.notEqual(somewhere(life.world, -3).patch, 'hollow');
  for (let i = 0; i < 40; i++) assert.notEqual(freeSpot(life.world.place, { patch: 'hollow', x: -2.8, z: -2.5 }, [], life.world.luck).patch, 'hollow');
});

test('the owner cannot put a creature or a thing down in the doorway', () => {
  const life = make(), w = life.world;
  tendTree(life);
  pickUp(life, 'selvedge');
  drop(life, 'selvedge', { patch: 'hollow', x: -2.8, z: -2.5 });
  assert.notEqual(whereNow(life.creature('selvedge')!, w.now).at.patch, 'hollow');
  moveThing(life, w.things[0].id, { patch: 'hollow', x: -2.8, z: -2.5 });
  assert.notEqual(w.things[0].at?.patch, 'hollow');
});

test('whoever is found standing in the doorway, long after the first emptying, leaves; things too', () => {
  const life = make(), w = life.world;
  tendTree(life);
  assert.ok(w.tree!.emptied);
  const c = life.creature('beware')!, t = w.things[0];
  Object.assign(c, { at: { patch: 'hollow', x: -2.7, z: -2.4 }, act: null, plan: null });
  t.at = { patch: 'hollow', x: -2.8, z: -2.5 };
  assert.ok(tendTree(life), 'a change to tell');
  assert.notEqual(t.at?.patch, 'hollow');
  advance(life, w.now + 30 * SECOND);
  assert.notEqual(whereNow(c, w.now).at.patch, 'hollow');
});

test('over hours nobody stands still in the doorway, and nothing lies in it', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const life = make(seed), w = life.world;
    ownerWatches(life, true, 'glade');
    for (let t = 0; t < 12 * 60; t++) {
      advance(life, w.now + 10 * SECOND);
      for (const c of w.creatures) {
        const at = whereNow(c, w.now).at;
        if (at.patch === 'hollow') assert.ok(walking(c, w.now), `seed ${seed}: ${c.id} stands in the doorway doing ${c.act?.do}`);
      }
      for (const t of w.things) assert.notEqual(t.at?.patch, 'hollow', `seed ${seed}: ${t.id} lies in the doorway`);
    }
  }
});
