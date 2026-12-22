import '../hooks.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Ledger, OverBudget } from '../money.js';
import { CallFailed, Fake } from '../models.js';
import { promptsFile } from '../prompts-file.js';
import { build } from '../publish.js';
import { luck, report, score, verdict } from '../page/score.js';
const { SITUATIONS } = await import('../situations.js');
const { RECORDS } = await import('../cast.js');
const { rollScene } = await import('../dice.js');
const { Stopped, Writer, draw, parse } = await import('../write.js');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'st-'));
const pretend = (o) => new Fake((user, n) => rollScene(SITUATIONS.find((x) => user.includes(x.text)), RECORDS, 500 + n, 55), o);
const writer = (dir, o = {}) => new Writer({ dir, models: { deepseek: pretend(), haiku: pretend() }, ledger: new Ledger(path.join(dir, 'spent.jsonl')), records: RECORDS, situations: SITUATIONS, wait: 0, say: () => {}, ...o });

test('the lots are fair', () => {
  for (let i = 0; i < 20; i++) {
    const p = draw(SITUATIONS);
    for (const m of ['deepseek', 'haiku']) {
      const mine = p.filter((x) => x.model === m);
      assert.equal(mine.length, 6);
      assert.equal(mine.filter((x) => x.side === 0).length, 3);
      assert.equal(new Set(mine.map((x) => SITUATIONS.find((s) => s.id === x.id).kind)).size, 6);
    }
  }
});
test('a whole run, mistakes included; starting again asks nothing', async () => {
  const dir = tmp(),
    { test: t, key } = await writer(dir).run();
  assert.equal(t.pairs.length, 12);
  assert.equal(key.pairs.length, 12);
  // the page's file does not say, or hint at, who wrote what
  const text = JSON.stringify(t);
  for (const word of ['deepseek', 'haiku', 'model', 'why', 'side', 'dice', 'tries', ...SITUATIONS.map((s) => s.text)]) assert.ok(!text.toLowerCase().includes(word.toLowerCase()), word);
  for (const p of t.pairs) {
    assert.ok(Math.abs(p.seconds[0] - p.seconds[1]) <= 8, `${p.seconds}`);
    for (const s of p.scenes) for (const b of s) assert.ok(Object.keys(b).every((k) => ['who', 'do', 'to', 'about', 'mark', 'how', 'feel', 'with'].includes(k)));
  }
  assert.ok(key.pairs.some((p) => p.tries > 1));
  const spent = new Ledger(path.join(dir, 'spent.jsonl')).spent,
    nobody = { ask: () => assert.fail('asked again') };
  const second = await writer(dir, { models: { deepseek: nobody, haiku: nobody } }).run();
  assert.deepEqual(second.key, key);
  assert.equal(new Ledger(path.join(dir, 'spent.jsonl')).spent, spent);
  // and it makes a folder that works by itself
  const out = tmp();
  build(out, dir);
  for (const f of ['index.html', 'story-test/page/test.json', 'story-test/page/key.json', 'visual-test/src/world.js', 'visual-test/vendor/three/three.module.js']) assert.ok(fs.existsSync(path.join(out, f)), f);
  assert.ok(!fs.existsSync(path.join(out, 'visual-test/src/records.js')));
});
test('it stops before the call that would not fit', async () => {
  const dir = tmp(),
    ledger = new Ledger(path.join(dir, 'spent.jsonl'), 0.1);
  let asked = 0;
  const count = (f) => ({ ask: (...a) => (asked++, f.ask(...a)) });
  ledger.settle(ledger.reserve('x', 0.099), 0.0995, {});
  await assert.rejects(writer(dir, { ledger, models: { deepseek: count(pretend()), haiku: count(pretend()) } }).run(), OverBudget);
  assert.equal(asked, 0);
});
test('it gives up on a model that never answers properly, and on a refusal', async () => {
  const bad = { ask: async () => ({ text: 'no', ok: true, usage: { output: 10 } }) };
  await assert.rejects(writer(tmp(), { models: { deepseek: bad, haiku: bad } }).run(), /3 answers/);
  let n = 0;
  const shut = { ask: async () => (n++, Promise.reject(new CallFailed('refused', { billed: false, retry: false }))) };
  const dir = tmp();
  await assert.rejects(writer(dir, { models: { deepseek: shut, haiku: shut } }).run(), Stopped);
  assert.equal(n, 1);
  assert.equal(new Ledger(path.join(dir, 'spent.jsonl')).spent, 0);
});
test('PROMPTS.md is exactly what would be sent', () => {
  assert.equal(fs.readFileSync(new URL('../PROMPTS.md', import.meta.url), 'utf8'), promptsFile());
});
test('answers in different wrappings', () => {
  assert.equal(parse('```json\n{"beats": [1]}\n```').beats.length, 1);
  assert.equal(parse('{"beats": [1'), null);
  assert.equal(parse('{"why": "x"}'), null);
  assert.equal(parse(''), null);
});
test('counting', () => {
  assert.ok(Math.abs(luck(10, 12) - 79 / 4096) < 1e-12);
  assert.ok(Math.abs(luck(6, 6) - 1 / 64) < 1e-12);
  assert.equal(luck(0, 6), 1);
  const key = { models: { a: 'A', b: 'B' }, pairs: [{ id: 'x', model: 'a', side: 1 }, { id: 'y', model: 'b', side: 0 }] },
    s = score([1, 1], key);
  assert.deepEqual([s.all.won, s.groups[0].won, s.groups[1].won], [1, 1, 0]);
  assert.match(report('t', [1, 1], key), /2\. y: picked second = dice \(against B\)/);
  assert.match(verdict({ won: 10, of: 12 }), /beat the dice/);
  assert.match(verdict({ won: 9, of: 12 }), /leans/);
});
