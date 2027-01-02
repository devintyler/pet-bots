// The homes in the old tree: a room for each from the day it comes, built at three hearts; the hollow emptied once; going
// home and coming out through the door; nobody else goes in; the owner can carry one in.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { News } from '../shared/messages.ts';
import { areaAt, isLeap } from '../shared/place.ts';
import { TREE, inTree } from '../shared/tree.ts';
import { makeLife } from './begin.ts';
import { setHearts } from './bonds.ts';
import { whereNow } from './life.ts';
import type { Life } from './life.ts';
import { ownerWatches, pickUp } from './owner.ts';
import { advance } from './run.ts';
import { MINUTE, SECOND } from './state.ts';
import { goHome, mayGoIn, openAtOnce, roomOf, tendTree, treeNow } from './tree.ts';
import { findPath } from './walk.ts';
import { welcome } from './welcome.ts';

const DEEP = 'home/places/glade-deep.json', all = ['steepwell', 'selvedge', 'beware'];
const make = (seed = 1, hour = 10) => makeLife({ now: Date.UTC(2027, 0, 1, hour), seed, place: DEEP, creatures: all });
const inside = (life: Life, id: string) => inTree(whereNow(life.creature(id)!, life.world.now).at.x);

test('every creature has a room being built from the start, and earns it at three hearts', () => {
  const life = make(), w = life.world;
  tendTree(life);
  assert.deepEqual(w.tree!.rooms.map((r) => [r.who, r.built]), all.map((id) => [id, false]));
  const c = life.creature('selvedge')!;
  Object.assign(c, { plan: null, owed: null, freeAt: w.now });
  setHearts(life, c, 3);
  const room = roomOf(w, c.id)!;
  tendTree(life);
  assert.ok(!room.built && room.earned === w.now && !mayGoIn(w, c), 'earned, and still being built until you see it opened (ceremony.test.ts)');
  openAtOnce(life);
  assert.ok(room.built && room.lit === w.now);
  assert.notEqual(room.wall, '#8a6a50', 'it has picked a colour');
  assert.ok(!tendTree(life), 'nothing more to tell');
  must(News, { kind: 'tree', number: 1, when: w.now, tree: treeNow(life) }, 'tree news');
  assert.ok(welcome(life, 'p', 'act').tree?.rooms.some((r) => r.built));
});

test('the hollow is emptied once: things are set down outside, and nobody stays in it', () => {
  const life = make(), w = life.world, t = w.things[0], c = w.creatures[0];
  t.at = { patch: 'hollow', x: -2.8, z: -2.5 };
  Object.assign(c, { at: { patch: 'hollow', x: -2.7, z: -2.4 }, act: null, plan: null });
  advance(life, w.now + 30 * SECOND);
  assert.notEqual(t.at?.patch, 'hollow');
  assert.notEqual(whereNow(c, w.now).at.patch, 'hollow');
  assert.ok(w.tree!.emptied);
});

test('nobody without a built room finds a way in; the way in goes through the door', () => {
  const life = make(), w = life.world;
  tendTree(life);
  const way = findPath(w.place, { patch: 'cave', x: 98, z: 0 }, { patch: TREE.area, x: TREE.x, z: 0 })!;
  assert.equal(way.filter((p, i) => i && isLeap(p, way[i - 1])).length, 2, 'from the cave through the glade');
  ownerWatches(life, true, 'glade');
  advance(life, w.now + 40 * MINUTE);
  assert.ok(all.every((id) => !inside(life, id)), 'nobody wanders in');
});

test('with a room it goes home now and then, sits there, and comes out again', () => {
  let went = 0, out = 0;
  for (const seed of [1, 2, 3]) {
    const life = make(seed), w = life.world;
    for (const c of w.creatures) setHearts(life, c, 4);
    openAtOnce(life);
    ownerWatches(life, true, 'glade');
    let was = false;
    for (let t = 0; t < 8 * 60; t++) {
      advance(life, w.now + 15 * SECOND);
      const now = all.some((id) => inside(life, id));
      if (now && !was) went++;
      if (!now && was) out++;
      was = now;
      for (const id of all) if (inside(life, id)) assert.equal(areaAt(w.place, whereNow(life.creature(id)!, w.now).at.x)?.id, TREE.area);
    }
  }
  assert.ok(went >= 2, `went home ${went} times`);
  assert.ok(out >= 1, `came out ${out} times`);
});

test('held over the door it goes in to its room; one without a room is too shy to be carried there', () => {
  const life = make(), w = life.world, [a, b] = w.creatures;
  tendTree(life);
  setHearts(life, a, 3);
  openAtOnce(life);
  assert.ok(pickUp(life, a.id).ok && goHome(life, a.id).ok);
  assert.ok(inTree(a.at.x));
  advance(life, w.now + 20 * SECOND);
  assert.ok(treeNow(life)!.rooms.find((r) => r.who === a.id)!.home);
  // One without a room has fewer than three hearts: it is shy, and pops free outside.
  assert.ok(pickUp(life, b.id).ok);
  goHome(life, b.id);
  assert.ok(!b.carried && !inTree(b.at.x));
});

test('while it is an egg and changes, its room stays as it is and waits for it (B62)', () => {
  const life = make(), w = life.world, c = life.creature('selvedge')!;
  tendTree(life);
  setHearts(life, c, 3);
  openAtOnce(life);
  const before = structuredClone(w.tree!.rooms);
  // as `wrapsUp` in forms.ts leaves it: out of the home, and kept whole in its egg
  w.creatures = w.creatures.filter((x) => x !== c);
  w.forms = { asksAt: 0, turned: {}, lastTurn: 0, lastPair: 0, order: null, turning: null, matching: null, pair: null, sixth: {}, wrapped: { creature: c, file: {} as never, egg: 'second-egg-1', at: whereNow(c, w.now).at, since: w.now, ready: w.now + MINUTE } };
  assert.ok(!tendTree(life), 'nothing to tell');
  assert.deepEqual(w.tree!.rooms, before, 'the same rooms, in the same order and colours');
  assert.equal(treeNow(life)!.rooms.find((r) => r.who === c.id)!.home, false, 'nobody is in it');
  w.creatures.push(c);
  w.forms.wrapped = null;
  assert.ok(!tendTree(life));
  assert.deepEqual(roomOf(w, c.id), before.find((r) => r.who === c.id));
  w.creatures = w.creatures.filter((x) => x !== c); // gone for good: the circle closes up
  assert.ok(tendTree(life) && !roomOf(w, c.id));
});
