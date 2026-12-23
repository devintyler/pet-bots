// The short soak test, for every `npm test`: one creature of each kind of body. The long one is `node draw/soak/run.ts`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import { roll } from './dice.ts';
import { soak } from './soak.ts';

const example = (name: string) => must(CreatureFile, JSON.parse(fs.readFileSync(new URL(`../../shared/examples/creatures/${name}.json`, import.meta.url), 'utf8')), name).record;

test('four legs, and one with wings: nothing breaks', () => {
  assert.deepEqual(soak(example('beware'), example('selvedge'), { quick: true }).problems, []);
});
test('one body, and a floater: nothing breaks', () => {
  assert.deepEqual(soak(example('steepwell'), example('thunderpuff'), { quick: true }).problems, []);
});
test('two that were rolled with dice, on two legs: nothing breaks', () => {
  const biped = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(roll).filter((r) => r.body.plan === 'biped');
  assert.ok(biped.length >= 2);
  assert.deepEqual(soak(biped[0], biped[1], { quick: true }).problems, []);
});
test('the soak test can see loose joints', () => {
  // As loose as they were first built, ears flapped for seconds. If this passes without a complaint, the check is broken.
  assert.ok(soak(example('selvedge'), example('beware'), { quick: true, settings: { springiness: 1 } }).problems.some((p) => p.includes('still swings')));
});
