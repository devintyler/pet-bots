// From nothing to three hatched creatures with nobody helping, in the real world of `world/`, with a pretend Opus and a
// studio that draws nothing. The same with real drawings: node studio/tools/practice.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import { startingSettings } from '../../shared/settings.ts';
import { Incubator, wanted } from '../incubator.ts';
import { due, find, newNest, open } from '../nest.ts';
import type { Nest } from '../nest.ts';
import { PretendOpus } from '../pretend.ts';
import type { Mishap } from '../pretend.ts';
import { firstDays } from '../tools/first-days.ts';
import { BlankStudio, NOON, desk } from './kit.ts';

const DAY = 86_400_000;
const at = (now: number) => ({ now, offset: -new Date(now).getTimezoneOffset(), morning: 7, eggDays: 7 });

test('three creatures from nothing to hatching, one a day, although the model makes mistakes', async (t) => {
  const { tools, time } = desk(t);
  const mishaps: Record<number, Mishap> = { 1: 'busy', 3: 'half', 6: 'odd word', 7: 'cut off' };
  const told = await firstDays({ incubator: new Incubator({ ...tools, model: new PretendOpus({ mishaps }), studio: new BlankStudio(2, 5) }, () => 5), time });
  assert.equal(told.hatched.length, 3);
  assert.deepEqual(told.hatched.map((h) => h.day), [1, 2, 3]);
  assert.equal(new Set(told.hatched.map((h) => h.id)).size, 3);
  assert.ok(told.reserve >= 1, 'and one more waits in reserve');
  assert.ok(told.rested, 'a full home lets the next egg rest until there is room');
});
test('the first egg waits until three are finished', async (t) => {
  const { tools } = desk(t);
  const incubator = new Incubator({ ...tools, model: new PretendOpus(), studio: new BlankStudio() });
  incubator.tend({ given: [], residents: [] });
  await incubator.working;
  const shelf = incubator.shelf([]);
  assert.equal(shelf.length, 3);
  assert.equal(find(newNest(), shelf.slice(0, 2), at(NOON), 0.5), null);
  assert.ok(find(newNest(), shelf, at(NOON), 0.5));
  for (const c of shelf) assert.ok(check(CreatureFile, c).ok);
});
test('days: the next egg comes on the morning after a hatching, and later about every seven days', () => {
  const given = (n: number): string[] => Array.from({ length: n }, (_, i) => `c-${i}`);
  const early: Nest = { egg: null, given: given(1), foundAt: NOON - 5 * DAY, hatchedAt: NOON, stretch: 1 };
  assert.ok(!due(early, at(NOON + 10 * 3_600_000)), 'not the same evening');
  assert.ok(!due(early, at(NOON + 18 * 3_600_000)), 'not at six in the morning');
  assert.ok(due(early, at(NOON + 20 * 3_600_000)), 'at eight');
  const later = { ...early, given: given(3), foundAt: NOON, stretch: 0.8 };
  assert.ok(!due(later, at(NOON + 5 * DAY)));
  assert.ok(due(later, at(NOON + 6 * DAY)));
  assert.ok(!due({ ...later, hatchedAt: null, given: given(1) }, at(NOON + 90 * DAY)), 'an egg that was not opened is waited for');
});
test('in a full home the egg rests, and no other is laid', () => {
  const creature = { id: 'c-1' } as CreatureFile;
  const nest: Nest = { ...newNest(), egg: { id: 'egg-4', creature }, given: ['c-1'], foundAt: NOON };
  assert.ok('why' in open(nest, 'egg-4', { creatures: 3, most: 3 }, NOON));
  assert.ok(!due(nest, at(NOON + 400 * DAY)), 'nothing new meanwhile');
  const opened = open(nest, 'egg-4', { creatures: 3, most: 4 }, NOON + 400 * DAY);
  assert.ok('nest' in opened && opened.creature === creature && opened.nest.egg === null);
  assert.ok('why' in open(nest, 'egg-5', { creatures: 0, most: 3 }, NOON));
});
test('one is always kept in reserve, and nothing is made without need', async (t) => {
  assert.deepEqual([0, 1, 2, 3, 9].map((n) => wanted(n)), [3, 2, 1, 1, 1]);
  // A spare for the shop, also while there is no room at home; but never before the first ones.
  assert.deepEqual([0, 2, 3, 9].map((n) => wanted(n, { shop: true })), [3, 1, 2, 2]);
  assert.deepEqual([0, 3, 9].map((n) => wanted(n, { room: false, shop: true })), [0, 1, 1]);
  const { tools } = desk(t);
  const model = new PretendOpus(), incubator = new Incubator({ ...tools, model, studio: new BlankStudio() });
  incubator.tend({ given: ['a', 'b', 'c'], residents: [] });
  await incubator.working;
  const calls = model.requests.length;
  incubator.tend({ given: ['a', 'b', 'c'], residents: [] });
  assert.equal(incubator.working, null);
  assert.equal(model.requests.length, calls);
});
test('creatures from a practice run are never handed out by the real one', async (t) => {
  const { tools } = desk(t);
  const practice = new Incubator({ ...tools, model: new PretendOpus(), studio: new BlankStudio() });
  practice.tend({ given: [], residents: [] });
  await practice.working;
  const real = new Incubator({ ...tools, model: { real: true, ask: () => assert.fail('nobody may be asked') }, studio: new BlankStudio() });
  assert.deepEqual(real.shelf([]), []);
});
test('when it fails it rests longer and longer, and says so', async (t) => {
  const { tools, time } = desk(t);
  let drawn = 0;
  const incubator = new Incubator({ ...tools, model: new PretendOpus(), studio: { draw: async () => (drawn++, Promise.reject(new Error('no Firefox'))) } });
  const tend = async () => (incubator.tend({ given: [], residents: [] }), await incubator.working);
  await tend();
  await tend();
  assert.equal(drawn, 1);
  time.now += 3_600_000;
  await tend();
  time.now += 3_600_000;
  await tend();
  assert.equal(drawn, 2, 'the second rest is two hours');
  assert.deepEqual(incubator.mistakes.map((m) => m.what), ['no Firefox', 'no Firefox']);
  assert.equal(incubator.shelf([]).length, 0);
});
test('only one program at a time makes eggs', async (t) => {
  const { tools } = desk(t);
  const { writeFileSync } = await import('node:fs');
  writeFileSync(`${tools.folder}/busy`, String(process.ppid));
  const incubator = new Incubator({ ...tools, model: new PretendOpus(), studio: new BlankStudio() });
  incubator.tend({ given: [], residents: [] });
  await incubator.working;
  assert.match(incubator.mistakes[0].what, /another program/);
});
test('stopping finishes the step, and the next start goes on from there', async (t) => {
  const { tools } = desk(t);
  const studio = new BlankStudio(), model = new PretendOpus();
  const first = new Incubator({ ...tools, model, studio });
  first.tend({ given: ['a', 'b', 'c'], residents: [] });
  await first.stop();
  assert.equal(model.requests.length, 1);
  assert.equal(first.maker.eggs()[0].versions.length, 1);
  const next = new Incubator({ ...tools, model, studio });
  next.tend({ given: ['a', 'b', 'c'], residents: [] });
  await next.working;
  assert.equal(next.shelf([]).length, 1);
  assert.equal(next.maker.eggs().length, 1, 'the same egg');
});
test('the locks start at what the owner set: $30 a month, $1 for one creature', () => {
  const { perMonth, perCreature } = startingSettings().money;
  assert.deepEqual([perMonth, perCreature], [30, 1]);
});
