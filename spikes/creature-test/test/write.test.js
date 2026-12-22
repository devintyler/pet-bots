import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Writer, Stopped, isRecord, parseAnswer, plan } from '../write.js';
import { CallFailed, FakeModel } from '../model.js';
import { Ledger } from '../money.js';
import { LOOKS } from '../settings.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ct-'));
// a studio that hands back an empty picture of the right size
const png = Buffer.alloc(33);
png.writeUInt32BE(1680, 16);
png.writeUInt32BE(1008, 20);
const studio = { drawn: 0, draw: async () => (studio.drawn++, { png, problems: [] }) };
const writer = (o = {}) => {
  const dir = o.dir ?? tmp();
  return new Writer({ dir, model: new FakeModel(), studio, ledger: new Ledger(path.join(dir, 'spent.jsonl'), o.cap), log: () => {}, wait: 0, ...o });
};
const bare = (m) => JSON.stringify(m, (k, v) => (k === 'cache_control' ? undefined : v));

test('twelve of each, taking turns', () => {
  const p = plan();
  for (const g of ['blind', 'looking']) assert.equal(p.filter((e) => e.group === g).length, 12);
  assert.equal(new Set(p.map((e) => e.place)).size, 24);
});
test('reads answers with a fence or stray words, and rejects broken or cut-off ones', () => {
  const say = (text, stop_reason = 'end_turn') => ({ stop_reason, content: [{ type: 'thinking', thinking: '{' }, { type: 'text', text }] });
  assert.deepEqual(parseAnswer(say('Sure:\n```json\n{"a":1}\n```')), { a: 1 });
  assert.equal(parseAnswer(say('{"a":')), null);
  assert.equal(parseAnswer(say('{"a":1}', 'max_tokens')), null);
  assert.equal(parseAnswer(say('{}', 'refusal')), null);
  assert.ok(!isRecord({ name: 'A', note: '' }));
});
test('a whole run: 24 creatures, blind ones never see a picture, conversations only grow, the cache is read', async () => {
  const w = writer(),
    eggs = await w.run();
  assert.ok(eggs.every((e) => e.done && isRecord(e.records.at(-1))));
  for (const e of eggs) {
    if (e.group === 'blind') assert.ok(e.records.length === 1 && !e.looks.length && !JSON.stringify(e.messages).includes('"image"'));
    else assert.ok(e.looks.length >= 1 && e.looks.length <= LOOKS);
  }
  const { requests } = w.model;
  requests.forEach((r, i) => {
    const before = requests[i - 1];
    if (r.messages.length === 1) return;
    // each longer request starts with exactly the one before it (the API refuses edited conversations)
    assert.equal(JSON.stringify(r.messages.slice(0, before.messages.length)), JSON.stringify(before.messages));
    assert.ok(JSON.stringify(r).split('cache_control').length - 1 <= 4);
  });
  const paid = w.ledger.lines.filter((l) => l.state === 'paid');
  assert.ok(paid.slice(1).every((l) => l.usage.cache_read_input_tokens > 0));
  assert.ok(w.ledger.spent < 8);
});
test('Opus is told nothing about the owner, the test or the creatures it is compared with', async () => {
  const w = writer();
  await w.run();
  const sent = w.model.requests.map(bare).join('\n'),
    { SECOND, FIRST, JELLY, HUSH } = await import('../src/records.js');
  for (const r of [...SECOND, ...FIRST, JELLY, HUSH]) {
    if (!['Jelly', 'Hush'].includes(r.name)) assert.ok(!sent.includes(r.name), r.name);
    assert.ok(!sent.includes(r.note), r.name);
  }
  assert.ok(!/teapot|owner|blind|untouched|visual test/i.test(sent.replace(/of the Teapot/g, '')));
});
test('a stopped run goes on where it was, without paying twice', async () => {
  const dir = tmp(),
    model = new FakeModel({ mishaps: false }),
    real = model.call.bind(model);
  let n = 0;
  model.call = (r) => (++n === 4 ? Promise.reject(new CallFailed('refused', { billed: false, retry: false })) : real(r));
  await assert.rejects(writer({ dir, model }).run(), Stopped);
  const calls = model.requests.length;
  const again = writer({ dir, model });
  await again.run();
  const drafts = model.requests.filter((r) => r.messages.length === 1);
  assert.equal(calls, 3);
  assert.equal(drafts.length, 24);
});
test('a busy API is asked again for free; a broken connection counts as paid', async () => {
  const model = new FakeModel({ mishaps: false }),
    real = model.call.bind(model);
  let n = 0;
  model.call = (r) => {
    n++;
    if (n === 1) return Promise.reject(new CallFailed('busy', { billed: false, retry: true }));
    if (n === 2) return Promise.reject(new CallFailed('broke', { billed: true, retry: true }));
    return real(r);
  };
  const w = writer({ model });
  await w.run();
  assert.equal(w.ledger.lines.filter((l) => l.state === 'not billed').length, 1);
  const settled = new Set(w.ledger.lines.filter((l) => l.state !== 'reserved').map((l) => l.call));
  assert.equal(w.ledger.lines.filter((l) => l.state === 'reserved' && !settled.has(l.call)).length, 1);
});
test('when answers are long, looks are skipped so that all 24 still get a record, under $8', async () => {
  const w = writer({ model: new FakeModel({ mishaps: false, thinking: 10500 }) }),
    eggs = await w.run();
  assert.ok(eggs.every((e) => e.records.length));
  assert.ok(eggs.some((e) => e.cut));
  assert.ok(w.ledger.spent <= 8);
});
