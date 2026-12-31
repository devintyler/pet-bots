// New forms: what may change and what may not, that nobody wears what was not looked at, and what it costs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import { change, compare, KEPT } from '../forms.ts';
import { firstMessage, lastMessage, lookMessage } from '../form-prompts.ts';
import { FORM_REVISIONS } from '../limits.ts';
import { PretendTailor } from '../pretend-forms.ts';
import type { FormMishap } from '../pretend-forms.ts';
import { Tailor } from '../tailor.ts';
import type { FormOrder } from '../tailor.ts';
import { formPromptsPage } from '../tools/form-prompts-page.ts';
import { BlankStudio, desk } from './kit.ts';

const record = (name: string) => must(CreatureFile, JSON.parse(fs.readFileSync(new URL(`../../shared/examples/creatures/${name}.json`, import.meta.url), 'utf8')), name).record;
const [teapot, moth, cloud] = ['steepwell', 'selvedge', 'thunderpuff'].map(record);
const egg: FormOrder = { id: 'form-a', kind: 'second-egg', who: ['thunderpuff'], records: [cloud], lives: [['It barked a lot.']] };
const pair: FormOrder = { id: 'form-b', kind: 'pair', who: ['steepwell', 'selvedge'], records: [teapot, moth], lives: [['It poured.'], ['It gave light.']] };

function setup(t: TestContext, { mishaps = [], faulty = [], money = {} }: { mishaps?: FormMishap[]; faulty?: number[]; money?: object } = {}) {
  const d = desk(t, money), model = new PretendTailor({ mishaps }), studio = new BlankStudio(...faulty);
  return { ...d, model, studio, tailor: new Tailor({ ...d.tools, model, studio }) };
}
async function finish(tailor: Tailor, order: FormOrder) {
  tailor.tend(order);
  await tailor.working;
  return tailor.tend(order);
}

test('a second egg: colours and parts may change, the face and the body never', () => {
  const r = change(cloud, { colors: { main: '#7a70d2' }, back: 'wings', eyes: { size: 0.6 }, body: { plan: 'quad' }, mouth: 'cat', note: 'New.' }, 'second-egg')!;
  for (const key of KEPT) assert.deepEqual(r.record[key], cloud[key], key);
  assert.equal(r.record.colors.main, '#7a70d2');
  assert.equal(r.record.colors.accent, cloud.colors.accent, 'what is not mentioned stays');
  assert.equal(r.record.back?.kind, 'wings');
  assert.match(r.repairs.join(), /eyes, body, mouth/);
  assert.deepEqual(r.problems, []);
});
test('a second egg that takes too much away, or adds nothing, cannot be approved', () => {
  assert.match(change(cloud, { colors: { main: '#7a70d2' } }, 'second-egg')!.problems.join(), /Nothing was added/);
  assert.match(change(moth, { ears: null, heart: null, top: 'crown' }, 'second-egg')!.problems.join(), /ears, heart/);
  assert.deepEqual(change(moth, { ears: null, top: 'crown' }, 'second-egg')!.problems, [], 'one part may go');
  // the same parts, moved a little and larger, are still there
  const own = cloud.own.map((p) => ({ ...p, len: 1, at: 170 }));
  assert.deepEqual(compare(cloud, change(cloud, { own, neck: 'bow' }, 'second-egg')!.record), { gone: [], added: 1 });
  assert.equal(change(cloud, 'a story', 'second-egg'), null);
  assert.equal(change(cloud, undefined, 'second-egg'), null);
});
test('a matching look is in the colours of the friend: anything else cannot be approved', () => {
  const theirs = teapot.colors.main, wrong = change(moth, { top: { kind: 'crown', color: '#8f5fd6' }, colors: { hands: theirs } }, 'pair', teapot)!;
  assert.match(wrong.problems.join(), /Not in a colour of .*: top\./);
  assert.deepEqual(change(moth, { top: { kind: 'crown', color: theirs.toUpperCase() }, colors: { hands: theirs } }, 'pair', teapot)!.problems, []);
  assert.match(change(moth, { top: 'crown' }, 'pair', teapot)!.problems.join(), /: top\./, 'no colour of its own is not borrowed either');
});

test('a pair only adds: whatever is there already stays exactly as it was', () => {
  const r = change(moth, { colors: { main: '#000000', hands: '#6f8fd0' }, ears: 'cat', heart: 'orb', top: 'crown', own: [{ on: 'head', at: 0, widths: [0.3, 0.2] }], pattern: ['spots'] }, 'pair')!;
  assert.deepEqual(r.record.own.slice(0, moth.own.length), moth.own);
  assert.deepEqual([r.record.ears, r.record.heart, r.record.pattern, r.record.colors.main], [moth.ears, moth.heart, moth.pattern, moth.colors.main]);
  assert.equal(r.record.colors.hands, '#6f8fd0');
  assert.equal(r.record.own.length, moth.own.length + 1);
  assert.equal(r.record.top?.kind, 'crown');
  assert.deepEqual(r.problems, []);
  assert.ok(r.repairs.length >= 4, 'and Opus is told');
  assert.match(change(moth, { ears: 'cat' }, 'pair')!.problems.join(), /Nothing was added/);
  const many = Array.from({ length: 4 }, (_, i) => ({ on: 'body', at: i * 40, widths: [0.1, 0.1] }));
  assert.equal(change(teapot, { own: many }, 'pair')!.record.own.length, 5, 'one more than a creature is made with');
  assert.equal(change(teapot, { own: many }, 'second-egg')!.record.own.length, 4, 'and only a matching look');
});

test('it is drawn as it is now, changed, looked at, and only then fit to wear', async (t) => {
  const { tailor, studio, model } = setup(t);
  assert.equal(tailor.tend(egg).state, 'making');
  await tailor.working;
  const made = tailor.tend(egg);
  assert.ok(made.state === 'ready');
  assert.deepEqual(studio.drawn[0], cloud, 'first of all, how it looks now');
  assert.deepEqual(made.forms[0].record, studio.drawn.at(-1), 'the very record that was drawn');
  assert.deepEqual([made.forms[0].id, made.forms[0].looked.by], ['form-a', 'opus']);
  const seen = JSON.stringify(model.requests.at(-1)!.messages).match(/"type":"image"/g)!.length;
  assert.equal(seen, studio.drawn.length, 'Opus got every picture');
});
test('two that match are always looked at together', async (t) => {
  const { tailor, studio, model } = setup(t);
  const made = await finish(tailor, pair);
  assert.ok(made.state === 'ready');
  assert.deepEqual(made.forms.map((f) => f.id), ['form-b-1', 'form-b-2']);
  assert.deepEqual(made.forms.map((f) => f.record.name), ['Steepwell', 'Selvedge']);
  for (const r of model.requests) assert.equal((r.messages.at(-1)!.content as { type: string }[]).filter((b) => b.type === 'image').length, 2);
  for (const f of made.forms) assert.ok(studio.drawn.some((d) => JSON.stringify(d) === JSON.stringify(f.record)));
});
test('whatever goes wrong, nothing is worn that has a problem', async (t) => {
  for (const mishaps of [['nothing added'], ['too much gone'], ['half'], ['touches the face'], ['never happy'], ['nothing added', 'never happy']] as FormMishap[][])
    for (const faulty of [[], [2], [3], [2, 3]]) {
      const { tailor, studio } = setup(t, { mishaps, faulty });
      const made = await finish(tailor, egg), label = `${mishaps} ${faulty}`;
      assert.ok(made.state === 'ready', `${label}: ${made.state}`);
      const at = studio.drawn.findLastIndex((r) => JSON.stringify(r) === JSON.stringify(made.forms[0].record));
      assert.ok(at > 0 && !faulty.includes(at + 1), label);
      assert.deepEqual(change(cloud, made.forms[0].record, 'second-egg')!.problems, [], label);
      assert.ok(studio.drawn.length <= 1 + FORM_REVISIONS + 1);
    }
});
test('if none is good enough, everybody stays as they are', async (t) => {
  const broken = await finish(setup(t, { faulty: [2, 3, 4, 5] }).tailor, egg);
  assert.equal(broken.state, 'given-up');
  const refused = await finish(setup(t, { mishaps: ['never happy', 'none is good'] }).tailor, egg);
  assert.equal(refused.state, 'given-up');
});
test('it goes on where it was after a restart, and pays for nothing twice', async (t) => {
  const s = setup(t);
  s.tailor.tend(egg);
  const stopping = s.tailor.stop(); // it finishes the step it is busy with
  await stopping;
  const before = s.model.requests.length;
  const again = new Tailor({ ...s.tools, model: s.model, studio: s.studio });
  const made = await finish(again, egg);
  assert.equal(made.state, 'ready');
  assert.ok(s.model.requests.length > before && s.model.requests.length <= 3);
  assert.equal(new Tailor({ ...s.tools, model: s.model, studio: s.studio }).tend(egg).state, 'ready', 'and what is ready stays ready');
});
test('no money today: it waits, nothing is asked, and it never costs more than its dollar', async (t) => {
  const poor = setup(t, { money: { perDay: 0.05 } });
  assert.equal((await finish(poor.tailor, egg)).state, 'making');
  assert.equal(poor.model.requests.length, 0);
  assert.equal(poor.tailor.mistakes.length, 1);
  poor.money.perDay = 3;
  poor.time.now += 2 * 3_600_000;
  assert.equal((await finish(poor.tailor, egg)).state, 'ready');
  const paused = setup(t, { money: { paused: true } });
  await finish(paused.tailor, egg);
  assert.equal(paused.model.requests.length, 0);
  for (const order of [egg, pair]) {
    const { tailor, purse } = setup(t, { mishaps: ['never happy', 'half'] });
    await finish(tailor, order);
    assert.ok(purse.spentOn(order.id) > 0 && purse.spentOn(order.id) <= 1, `${purse.spentOn(order.id)}`);
  }
});
test('what a pretend model has drawn is never worn in earnest', async (t) => {
  const { tailor, tools, studio } = setup(t);
  await finish(tailor, egg);
  const earnest = new Tailor({ ...tools, studio, model: new PretendTailor({ real: true }) });
  assert.equal(earnest.tend(egg).state, 'given-up');
});
test('no request has more than four places to remember', async (t) => {
  for (const order of [egg, pair]) {
    const { tailor, model } = setup(t, { mishaps: ['never happy'] });
    await finish(tailor, order);
    for (const r of model.requests) assert.ok((JSON.stringify(r).match(/cache_control/g) ?? []).length <= 4);
  }
});

test('PROMPTS-FORMS.md shows exactly what is sent (if not: node studio/tools/form-prompts-page.ts)', () => {
  assert.equal(fs.readFileSync(path.resolve(import.meta.dirname, '../PROMPTS-FORMS.md'), 'utf8'), formPromptsPage());
});
test('a look with a problem cannot be approved, and nothing is said about the owner', () => {
  assert.ok(!lookMessage('pair', 1, 2, { repairs: [], problems: ['It breaks.'] }).includes('"done"'));
  assert.ok(lookMessage('second-egg', 1, 2, { repairs: [], problems: [] }).includes('"done"'));
  const words = [firstMessage(egg), firstMessage(pair), lastMessage('pair', 3, [1, 2], { repairs: [], problems: [] })].join('\n').toLowerCase();
  for (const word of ['owner', 'devin', 'favourite creature']) assert.ok(!words.includes(word), word);
});
