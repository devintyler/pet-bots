import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CAP, MAX_TOKENS, MODELS } from '../settings.js';
import { Ledger, OverBudget, costOf, isPeak, worstCase } from '../money.js';

const file = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'st-')), 'spent.jsonl');

test('the cap is one dollar and nothing can raise it', () => {
  assert.equal(CAP, 1);
  assert.equal(new Ledger(file(), 50).cap, 1);
});
test('both providers draw on the same dollar, and a broken call stays counted', () => {
  const f = file(),
    l = new Ledger(f);
  l.settle(l.reserve('a', 0.5), 0.3, {});
  l.reserve('b', 0.4); // never comes back
  const again = new Ledger(f);
  assert.ok(Math.abs(again.spent - 0.7) < 1e-9);
  assert.throws(() => again.reserve('c', 0.31), OverBudget);
  assert.throws(() => again.reserve('c', NaN), OverBudget);
  again.release(2, 'refused');
  again.reserve('c', 0.31);
});
test('the worst case is never below what a call can cost', () => {
  for (const who of Object.keys(MODELS)) {
    const text = 'word '.repeat(2000),
      most = costOf(who, { cacheWrite: 10000 / 2, output: MAX_TOKENS }, true);
    assert.ok(worstCase(who, text) > most, who);
  }
  assert.ok(worstCase('deepseek', '') >= costOf('deepseek', { output: 80000 }, true));
});
test('busy hours', () => {
  assert.equal(isPeak(new Date('2026-12-23T02:00:00Z')), true); // Wednesday
  assert.equal(isPeak(new Date('2026-12-23T04:00:00Z')), false);
  assert.equal(isPeak(new Date('2026-12-26T02:00:00Z')), false); // Saturday
  assert.equal(costOf('deepseek', { output: 1e6 }, true), 1.2);
  assert.equal(costOf('deepseek', { output: 1e6 }, false), 0.6);
  assert.equal(costOf('haiku', { output: 1e6 }, true), 0.5);
});
