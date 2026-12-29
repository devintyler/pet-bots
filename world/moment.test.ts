// The moment a heart fills, and being shy of you at 0 to 2 hearts (moment.ts, shy.ts).
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { OWNER } from '../shared/together.ts';
import { grow, setHearts, yourHearts } from './bonds.ts';
import { makeLife } from './begin.ts';
import { AFTER_THE_MOMENT, MOMENT, momentSteps, tryHeart } from './moment.ts';
import { View } from './ideas.ts';
import { front } from './ideas/steps.ts';
import { IDEAS } from './ideas.ts';
import { ownerWatches, pet, pickUp } from './owner.ts';
import { advance } from './run.ts';
import { heartsOf, shyOf } from './shy.ts';
import { SECOND } from './state.ts';
import type { Life } from './life.ts';

const GLADE = path.resolve(import.meta.dirname, '../home/places/glade-deep.json');
const MORNING = Date.UTC(2027, 0, 1, 9);
const make = (seed = 7) => makeLife({ now: MORNING, seed, place: GLADE, creatures: ['steepwell', 'selvedge'] });
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
const told = (life: Life) => life.news.filter((n) => n.kind === 'heart');

test('a heart that fills while you are there is told to the page, and the creature stops to look out at you', () => {
  const life = make(), c = life.creature('steepwell')!;
  ownerWatches(life, true);
  grow(life, c, OWNER, 'feast', 'plum');
  grow(life, c, OWNER, 'gift', 'plum');
  assert.equal(heartsOf(c), 1);
  run(life, 5);
  assert.deepEqual(told(life).map((n) => n.kind === 'heart' && [n.who, n.hearts]), [['steepwell', 1]]);
  assert.equal(c.plan?.idea, MOMENT);
  grow(life, c, OWNER, 'play'); // another deed, no new heart: no new moment
  run(life, 5);
  assert.equal(told(life).length, 1);
});

test('the moment is not played for a heart that nobody saw: it waits for your next touch', () => {
  const life = make(), c = life.creature('steepwell')!;
  grow(life, c, OWNER, 'gift', 'plum'); // you are not there: no point at all
  assert.equal(yourHearts(c), 0);
  ownerWatches(life, true);
  c.fond.points = 6; // it came by some other way while you were away
  grow(life, c, OWNER, 'spoke');
  run(life, 5);
  assert.equal(told(life).length, 1, 'now that you are there');
});

test('"Try a heart" plays the moment of any heart and changes no point; the heart 3 hook is called once', () => {
  const life = make(), c = life.creature('selvedge')!, calls: number[] = [];
  AFTER_THE_MOMENT[3] = (_l, _c, hearts) => void calls.push(hearts);
  try {
    assert.equal(tryHeart(life, 'selvedge', 3).ok, false, 'you are not looking');
    ownerWatches(life, true);
    const before = c.fond.points;
    assert.ok(tryHeart(life, 'selvedge', 3).ok);
    assert.equal(c.fond.points, before);
    assert.deepEqual(calls, [3]);
    assert.ok(told(life).some((n) => n.kind === 'heart' && n.hearts === 3));
    assert.equal(tryHeart(life, 'nobody', 3).ok, false);
  } finally {
    delete AFTER_THE_MOMENT[3];
  }
});

test('every heart has a moment of its own: the shy ones stay where they are, 2 comes close, 3 waves', () => {
  const life = make(), v = new View(life, life.creature('steepwell')!);
  for (let n = 1; n <= 10; n++) {
    const steps = momentSteps(v, n);
    assert.ok(steps.length >= 2 && steps.some((s) => s.main), `heart ${n}`);
    assert.ok(steps.every((s) => s.do !== 'go' || n >= 2), `heart ${n}: at 1 it does not come closer`);
  }
  assert.ok(momentSteps(v, 3).some((s) => s.do === 'wave'));
  assert.ok(momentSteps(v, 6).some((s) => s.do === 'dance'));
});

test('shy under three hearts: it wriggles free of a grab, which still counts; from three it can be carried', () => {
  const life = make(), c = life.creature('steepwell')!;
  ownerWatches(life, true);
  assert.equal(shyOf(c), 1);
  const before = c.fond.points;
  assert.equal(pickUp(life, c.id).ok, false);
  assert.ok(c.fond.points > before, 'the deed counted');
  assert.ok(!c.carried);
  for (const [hearts, shy] of [[1, 0.65], [2, 0.35], [3, 0]] as const) {
    setHearts(life, c, hearts);
    assert.equal(shyOf(c), shy, `${hearts} hearts`);
  }
  assert.ok(pickUp(life, c.id).ok && c.carried);
});

test('shy under two hearts: a stroke counts, and it scurries off; at two it holds still', () => {
  const life = make(), c = life.creature('steepwell')!;
  ownerWatches(life, true);
  setHearts(life, c, 1);
  const before = c.fond.points;
  pet(life, c.id);
  assert.ok(c.fond.points > before);
  assert.equal(c.plan?.idea, 'shy of you');
  assert.ok(!c.enjoys);
  const d = life.creature('selvedge')!;
  setHearts(life, d, 2);
  pet(life, d.id);
  assert.ok(d.enjoys, 'it holds still for a stroke');
});

test('shy: it keeps back from the front, never off its patch; at no hearts it watches from behind and does not start things with the others', () => {
  const life = make(), c = life.creature('steepwell')!, v = new View(life, c);
  const nearest = (shy: number) => Math.max(...Array.from({ length: 12 }, () => front(v, false, shy).z));
  assert.ok(nearest(1) < nearest(0), 'the shy one stands farther back');
  ownerWatches(life, true);
  assert.equal(IDEAS['watches from behind'].only!(v), true);
  setHearts(life, c, 1);
  assert.equal(IDEAS['watches from behind'].only!(new View(life, c)), false);
  run(life, 3 * SECOND); // and the world goes on
});
