import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Ledger, OverBudget, costOf, imageTokens, mostInput, worstCase } from '../money.js';

const file = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ct-')), 'spent.jsonl');

test('costs follow the price list', () => {
  assert.equal(costOf({ input_tokens: 1e6 }), 4);
  assert.equal(costOf({ cache_creation_input_tokens: 1e6 }), 5);
  assert.equal(costOf({ cache_read_input_tokens: 1e6 }), 0.2);
  assert.equal(costOf({ output_tokens: 1e6 }), 20);
  assert.equal(imageTokens(1680, 1008), 60 * 36);
});
test('nothing can raise the cap above $8', () => {
  assert.equal(new Ledger(file(), 100).cap, 8);
  const l = new Ledger(file());
  assert.throws(() => l.reserve('too much', 8.01), OverBudget);
  assert.throws(() => l.reserve('nonsense', NaN), OverBudget);
});
test('a call that never came back stays counted at its worst case, also after a restart', () => {
  const f = file(),
    a = new Ledger(f);
  a.reserve('lost', 5);
  const b = new Ledger(f);
  assert.equal(b.spent, 5);
  assert.throws(() => b.reserve('next', 3.5), OverBudget);
});
test('settling replaces the worst case; an unbilled call frees it; money can be kept for later', () => {
  const l = new Ledger(file());
  l.settle(l.reserve('a', 5), { output_tokens: 100000 });
  assert.equal(l.spent, 2);
  l.release(l.reserve('b', 5), 'busy');
  assert.equal(l.spent, 2);
  assert.throws(() => l.reserve('c', 1, 5.5), /kept for later/);
  assert.equal(l.reserve('c', 1, 4.5), 3);
});
test('the worst case is above any likely real count', () => {
  const r = { system: [{ type: 'text', text: 'x'.repeat(5000) }], messages: [{ role: 'user', content: 'y'.repeat(1000) }] };
  assert.ok(mostInput(r, { images: 2160, sentBack: 3000 }) >= 6000 / 1.6 + 5160);
  assert.ok(worstCase(1000, 12000) > 0.24);
});
