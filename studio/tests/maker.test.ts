import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { roll } from '../../draw/soak/dice.ts';
import { rollStart } from '../dice.ts';
import { REVISIONS } from '../limits.ts';
import { Maker, NotNow } from '../maker.ts';
import { PretendOpus } from '../pretend.ts';
import type { Mishap } from '../pretend.ts';
import { BlankStudio, desk } from './kit.ts';

function setup(t: TestContext, { mishaps = {}, faulty = [], thinking, money = {} }: { mishaps?: Record<number, Mishap>; faulty?: number[]; thinking?: number; money?: object } = {}) {
  const d = desk(t, money),
    model = new PretendOpus({ mishaps, thinking }),
    studio = new BlankStudio(...faulty);
  const maker = new Maker({ ...d.tools, model, studio });
  return { ...d, model, studio, maker, egg: maker.begin(1, rollStart(1), [roll(9)]) };
}

test('it draws, looks, changes, and stops when Opus is happy', async (t) => {
  const { maker, egg, studio, dir } = setup(t);
  await maker.make(egg);
  assert.equal(egg.state, 'ready');
  assert.equal(studio.drawn.length, 2);
  assert.deepEqual(egg.creature!.record, studio.drawn[1], 'the very record that was drawn');
  assert.equal(egg.creature!.looked.by, 'opus');
  assert.deepEqual(maker.eggs()[0], JSON.parse(JSON.stringify(egg)), 'and it is saved');
  assert.ok(fs.existsSync(path.join(dir, 'egg-0001-look-2.png')));
});
test('whoever hatches was always seen exactly so, and passed the soak test', async (t) => {
  for (const faulty of [[2], [1, 2], [1, 2, 3], [2, 3, 4]]) {
    const { maker, egg, studio, model } = setup(t, { faulty });
    await maker.make(egg);
    assert.equal(egg.state, 'ready', String(faulty));
    const at = studio.drawn.findIndex((r) => r.name === egg.creature!.record.name);
    assert.deepEqual(studio.drawn[at], egg.creature!.record);
    assert.ok(!faulty.includes(at + 1), 'a faulty one hatched');
    assert.ok(studio.drawn.length <= REVISIONS + 1);
    const asked = model.requests.at(-1)!.messages;
    assert.equal(asked.filter((m) => JSON.stringify(m.content).includes('"type":"image"')).length, studio.drawn.length, 'Opus got every picture');
  }
});
test('if nothing passes the soak test, the egg is given up', async (t) => {
  const { maker, egg } = setup(t, { faulty: [1, 2, 3, 4] });
  await maker.make(egg);
  assert.equal(egg.state, 'given-up');
  assert.equal(egg.creature, undefined);
});
test('it lives with everything a model can do wrong', async (t) => {
  const { maker, egg, model, purse } = setup(t, { mishaps: { 1: 'busy', 2: 'half', 3: 'odd word', 4: 'cut off', 5: 'fence' } });
  await maker.make(egg);
  assert.equal(egg.state, 'ready');
  assert.equal(egg.bad, 2);
  assert.match(egg.versions[0].repairs.join(), /tail/);
  assert.match(JSON.stringify(model.requests[3].messages.at(-1)), /could not use a value/, 'Opus is told about repairs');
  assert.ok(purse.spentOn('1') < 1);
});
test('after two useless answers it rests, and later goes on where it was', async (t) => {
  const { maker, egg, studio } = setup(t, { mishaps: { 2: 'refusal', 3: 'half' } });
  await assert.rejects(maker.make(egg), NotNow);
  const [saved] = maker.eggs();
  assert.equal(saved.state, 'making');
  assert.equal(saved.versions.length, 1);
  await maker.make(saved);
  assert.equal(saved.state, 'ready');
  assert.equal(studio.drawn.length, 2, 'nothing was drawn twice');
});
test('a creature never costs more than its dollar, and is looked at to the end', async (t) => {
  for (const thinking of [2000, 5000, 8000, 11_000]) {
    const { maker, egg, purse } = setup(t, { thinking, faulty: [1, 2, 3] });
    await maker.make(egg);
    assert.ok(purse.spentOn('1') <= 1, `${thinking}: ${purse.spentOn('1')}`);
    if (egg.state === 'ready') assert.deepEqual(egg.versions.find((v) => v.record.name === egg.creature!.record.name)!.drawn!.problems, []);
  }
});
test('with ordinary answers there is money for all three changes', async (t) => {
  const { maker, egg, studio } = setup(t, { thinking: 3000, faulty: [2, 3] });
  await maker.make(egg);
  assert.equal(studio.drawn.length, REVISIONS + 1);
});
test('no money today: it waits, and nothing is asked', async (t) => {
  const { maker, egg, model, money } = setup(t, { money: { perDay: 0.05 } });
  await assert.rejects(maker.make(egg), NotNow);
  assert.equal(model.requests.length, 0);
  money.perDay = 3;
  await maker.make(egg);
  assert.equal(egg.state, 'ready');
});
test('a lost connection counts as paid', async (t) => {
  const { maker, egg, purse } = setup(t, { mishaps: { 1: 'broken line' } });
  await maker.make(egg);
  assert.ok(purse.spentOn('1') > 0.25);
});
test('requests are only ever added to, and the cache is read', async (t) => {
  const { maker, egg, model, dir } = setup(t, { faulty: [2, 3] });
  await maker.make(egg);
  const plain = (r: { messages: unknown[] }) => r.messages.map((m) => JSON.stringify(m));
  for (let i = 1; i < model.requests.length; i++) {
    const [before, after] = [plain(model.requests[i - 1]), plain(model.requests[i])];
    assert.deepEqual(after.slice(0, before.length), before);
    assert.deepEqual(model.requests[i].system, model.requests[0].system);
  }
  for (const r of model.requests) assert.ok((JSON.stringify(r).match(/cache_control/g) ?? []).length <= 4, 'four places are the most');
  const paid = fs.readFileSync(path.join(dir, 'spending.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((l) => l.state === 'paid');
  for (const l of paid.slice(1)) assert.ok(l.usage.cache_read_input_tokens > 0);
});
