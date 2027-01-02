// The nook at the foot of the old tree: a place to rest, with the door to the homes as its back wall. One may stop, sleep and
// be put down there; whoever goes through the door, or out of the nook, squeezes past those resting in it, so nobody is ever
// kept in the nook, or out of its home.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDoorway } from '../shared/place.ts';
import { inTree } from '../shared/tree.ts';
import { begin, wayTo } from './acts.ts';
import { makeLife } from './begin.ts';
import { setHearts } from './bonds.ts';
import { asleep, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { drop, ownerWatches, pickUp } from './owner.ts';
import { advance } from './run.ts';
import { SECOND, somewhere } from './state.ts';
import type { Creature } from './state.ts';
import { openAtOnce } from './tree.ts';
import { freeSpot } from './walk.ts';

const DEEP = 'home/places/glade-deep.json', all = ['steepwell', 'selvedge', 'beware'];
const make = (seed = 1) => makeLife({ now: Date.UTC(2027, 0, 1, 10), seed, place: DEEP, creatures: all });
const doorway = (life: Life) => life.world.place.patches.filter((p) => isDoorway(life.world.place, p.id)).map((p) => p.id);
/** Asleep right here, for an hour. */
const sleepsAt = (life: Life, c: Creature, x: number, z: number) => {
  Object.assign(c, { at: { patch: 'hollow', x, z }, act: null, plan: null, owed: null });
  begin(life, c, { do: 'nap', takes: 3600 });
};

test('the nook is the one patch with the door in it, and the cave and the glade are not', () => {
  assert.deepEqual(doorway(make()), ['hollow']);
});

test('nobody strolls into the nook by chance, though a spot to rest may be found in it', () => {
  const life = make(3);
  for (let i = 0; i < 400; i++) assert.notEqual(somewhere(life.world, -3).patch, 'hollow');
  assert.equal(freeSpot(life.world.place, { patch: 'hollow', x: -2.8, z: -2.5 }, [], life.world.luck).patch, 'hollow');
});

test('the owner can put a creature down in the nook, and it stays there', () => {
  const life = make(), w = life.world, c = life.creature('selvedge')!;
  openAtOnce(life);
  setHearts(life, c, 4); // not shy: it does not pop free
  assert.ok(pickUp(life, c.id).ok);
  assert.ok(drop(life, c.id, { patch: 'hollow', x: -2.8, z: -2.5 }).ok);
  assert.equal(whereNow(c, w.now).at.patch, 'hollow');
  const plan = c.plan;
  openAtOnce(life);
  assert.equal(c.plan, plan, 'nobody sends it out');
});

test('one asleep in the middle of the nook keeps nobody from going through the door, either way', () => {
  const life = make(), w = life.world, [sleeper, a] = w.creatures;
  openAtOnce(life);
  setHearts(life, a, 4);
  openAtOnce(life); // its room is built: it may go in
  sleepsAt(life, sleeper, -2.8, -2.6); // right on the way in
  assert.ok(asleep(sleeper));
  const into = wayTo(life, a, { patch: 'glade', x: -2.8, z: -0.6 }, { patch: 'tree', x: 175, z: 2 });
  assert.ok(into && inTree(into.at(-1)!.x), 'the way in');
  const out = wayTo(life, a, { patch: 'tree', x: 175, z: 2 }, { patch: 'glade', x: -1, z: -0.6 });
  assert.ok(out, 'the way out');
});

test('one asleep at the mouth of the nook keeps nobody in it', () => {
  const life = make(), w = life.world, [sleeper, a] = w.creatures;
  openAtOnce(life);
  sleepsAt(life, sleeper, -2.8, -2.2);
  const way = wayTo(life, a, { patch: 'hollow', x: -3.1, z: -2.75 }, { patch: 'glade', x: -1, z: -0.6 });
  assert.ok(way, 'out past the sleeper');
});

test('with somebody asleep in the nook for hours, the others still go home and come out', () => {
  let went = 0, out = 0;
  for (const seed of [1, 2, 3]) {
    const life = make(seed), w = life.world, [sleeper, ...rest] = w.creatures;
    for (const c of rest) setHearts(life, c, 4);
    openAtOnce(life);
    ownerWatches(life, true, 'glade');
    const inside = () => rest.map((c) => inTree(whereNow(c, w.now).at.x));
    let was = inside();
    for (let t = 0; t < 6 * 60; t++) {
      if (!asleep(sleeper)) sleepsAt(life, sleeper, -2.8, -2.6); // it keeps sleeping right on the way in
      advance(life, w.now + 15 * SECOND);
      const now = inside();
      now.forEach((v, i) => (v && !was[i] ? went++ : !v && was[i] ? out++ : 0));
      was = now;
    }
  }
  assert.ok(went >= 2, `went home ${went} times`);
  assert.ok(out >= 1, `came out ${out} times`);
});
