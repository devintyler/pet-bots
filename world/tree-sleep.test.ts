// Sleeping in the old tree: they choose, about six nights in ten at home, a sleepy one may sleep outside; woken in the night
// it stays in, in the morning it walks out of the door, and you can wake it there as anywhere.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inTree } from '../shared/tree.ts';
import { makeLife } from './begin.ts';
import { setHearts } from './bonds.ts';
import { asleep, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { ownerWatches, poke } from './owner.ts';
import { advance } from './run.ts';
import { DAY, HOUR, MINUTE, SECOND } from './state.ts';
import type { Creature } from './state.ts';
import { HOME_NIGHTS, cushionOf, nightInside, sleepsAtHome, openAtOnce, whereInTree } from './tree.ts';

const DEEP = 'home/places/glade-deep.json', all = ['steepwell', 'selvedge', 'beware'];
/** A home whose clock on the wall is UTC (offset 0), at `hour` on the first of January. */
function make(hour: number, seed = 1) {
  const life = makeLife({ now: Date.UTC(2027, 0, 1, hour), seed, place: DEEP, creatures: all }), w = life.world;
  w.offset = 0;
  for (const c of w.creatures) setHearts(life, c, 4);
  openAtOnce(life);
  return life;
}
const run = (life: Life, ms: number, step = 20 * SECOND) => {
  for (const end = life.world.now + ms; life.world.now < end; ) advance(life, Math.min(end, life.world.now + step));
};
const atHome = (life: Life, c: Creature) => inTree(whereNow(c, life.world.now).at.x) && whereInTree(life.world, c) === 'home';

test('each night it rolls once where it sleeps: about six nights in ten at home, the same all night', () => {
  const life = make(22), c = life.creature('selvedge')!;
  let home = 0;
  const nights = 400;
  for (let n = 0; n < nights; n++) {
    life.world.now = Date.UTC(2027, 0, 1, 22) + n * DAY;
    const evening = sleepsAtHome(life, c);
    life.world.now += 9 * HOUR; // seven in the morning: the same night
    assert.equal(sleepsAtHome(life, c), evening);
    if (evening) home++;
  }
  assert.ok(Math.abs(home / nights - HOME_NIGHTS) < 0.08, `${home} of ${nights}`);
  const without = make(22);
  setHearts(without, without.creature('selvedge')!, 2);
  openAtOnce(without);
  assert.equal(sleepsAtHome(without, without.creature('selvedge')!), false, 'no room built: never');
});

test('at night some sleep on their cushions in the tree and some outside, and in the morning those at home walk out of the door', () => {
  let home = 0, outside = 0, cameOut = 0, slept = 0;
  for (const seed of [1, 2, 3, 4]) {
    const life = make(21, seed), w = life.world;
    run(life, 5 * HOUR, 30 * SECOND); // two in the morning
    for (const c of w.creatures) {
      assert.ok(asleep(c), `seed ${seed}: ${c.id} is asleep at two in the morning (${c.plan?.idea})`);
      if (atHome(life, c)) home++;
      else {
        assert.ok(!inTree(whereNow(c, w.now).at.x), `seed ${seed}: ${c.id} sleeps in its room or outside, never elsewhere in the tree`);
        outside++;
      }
    }
    const sleepers = w.creatures.filter((c) => atHome(life, c));
    slept += sleepers.length;
    const out = new Set<string>(); // by nine in the morning it has been out at least once (it may go home again by day)
    for (const end = w.now + 7 * HOUR; w.now < end; ) {
      run(life, 30 * SECOND, 30 * SECOND);
      for (const c of sleepers) if (!inTree(whereNow(c, w.now).at.x)) out.add(c.id);
    }
    cameOut += out.size;
  }
  assert.ok(home >= 3 && outside >= 1, `at home ${home}, outside ${outside} (of 12)`);
  assert.equal(cameOut, slept, 'everybody who slept at home has walked out in the morning');
});

test('woken in the night at home, it stays in: by the fire a while or a look out of its window, then back to its cushion', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const life = make(1, seed), w = life.world, c = life.creature('selvedge')!, home = cushionOf(w, c.id)!;
    Object.assign(c, { at: home, plan: null, act: null, stance: 'stand' });
    const plan = nightInside(life, c)!;
    assert.equal(plan.idea, 'night walk');
    Object.assign(c, { plan, freeAt: w.now });
    for (let i = 0; i < 90; i++) {
      run(life, 2 * SECOND, 2 * SECOND);
      assert.ok(inTree(whereNow(c, w.now).at.x), `seed ${seed}: still in the tree (${c.plan?.idea})`);
    }
    run(life, 4 * MINUTE);
    assert.ok(atHome(life, c) && asleep(c), `seed ${seed}: back on its cushion, asleep (${whereInTree(w, c)}, ${c.stance})`);
  }
});

test('asleep in its room it can be woken as anywhere, and goes back to sleep there', () => {
  const life = make(1), w = life.world, c = life.creature('selvedge')!, home = cushionOf(w, c.id)!;
  ownerWatches(life, true, 'glade');
  while (!sleepsAtHome(life, c)) w.now += DAY; // a night it sleeps at home
  Object.assign(c, { at: home, plan: null, act: null, stance: 'sleep', freeAt: w.now + 5 * HOUR });
  assert.ok(poke(life, c.id).ok);
  assert.ok(!asleep(c), 'awake');
  run(life, 6 * MINUTE, 5 * SECOND);
  assert.ok(atHome(life, c) && asleep(c), `asleep at home again (${whereInTree(w, c)}, ${c.stance}, ${c.plan?.idea})`);
});
