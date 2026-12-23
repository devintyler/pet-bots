import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { FilePurse, OverBudget, costOf, worstCase } from '../money.ts';
import { NOON, desk } from './kit.ts';

const job = (most: number, creature = '1', keep = 0) => ({ what: 'a test', creature, most, keep });
const says = (lock: string) => (e: unknown) => e instanceof OverBudget && e.lock === lock;

test('each lock says no when its money is used up', (t) => {
  const { purse, money, time } = desk(t);
  purse.reserve(job(0.6));
  assert.throws(() => purse.reserve(job(0.5)), says('creature'));
  purse.reserve(job(1, '2'));
  purse.reserve(job(1, '3'));
  assert.throws(() => purse.reserve(job(0.5, '4')), says('day'));
  time.now += 86_400_000;
  purse.reserve(job(0.5, '4'));
  money.perMonth = 3.2;
  assert.throws(() => purse.reserve(job(0.5, '5')), says('month'));
  time.now = new Date(2027, 0, 2).getTime(); // a new month
  purse.reserve(job(0.5, '5'));
  money.paused = true;
  assert.throws(() => purse.reserve(job(0.01, '6')), says('paused'));
});
test('what must be kept for the last look counts too', (t) => {
  const { purse } = desk(t);
  assert.equal(purse.refuses(job(0.6, '1', 0.5)), 'creature');
  assert.equal(purse.refuses(job(0.6, '1', 0.3)), null);
});
test('the real cost takes the place of the most, and a call without an answer stays counted', (t) => {
  const { purse } = desk(t);
  const paid = purse.reserve(job(0.5)), free = purse.reserve(job(0.2)), lost = purse.reserve(job(0.1));
  assert.equal(lost, 3);
  purse.settle(paid, { input_tokens: 1000, cache_creation_input_tokens: 2000, cache_read_input_tokens: 10_000, output_tokens: 3000 });
  purse.release(free, 'busy');
  assert.ok(Math.abs(purse.spentOn('1') - (0.004 + 0.01 + 0.002 + 0.06 + 0.1)) < 1e-9);
});
test('the count survives a restart, and nothing raises the cap for the first eggs', (t) => {
  const { purse, dir, money } = desk(t);
  purse.reserve(job(0.9));
  Object.assign(money, { perMonth: 100, perDay: 20, perCreature: 5 });
  const again = new FilePurse(path.join(dir, 'spending.jsonl'), () => money, { cap: 1, clock: () => NOON });
  assert.throws(() => again.reserve(job(0.2, '2')), says('cap'));
});
test('a spending file that makes no sense stops all spending', (t) => {
  const { purse, dir } = desk(t);
  fs.writeFileSync(path.join(dir, 'spending.jsonl'), '{"call":1,"at":1,"state":"paid"}\n');
  assert.throws(() => purse.reserve(job(0.1)));
  assert.throws(() => desk(t).purse.reserve(job(NaN)));
});
test('the worst case is never less than what a call can cost', () => {
  assert.ok(worstCase(10_000, 12_000) >= costOf({ input_tokens: 0, cache_creation_input_tokens: 10_000, output_tokens: 12_000 }));
});
