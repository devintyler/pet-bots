// The locks on the money, and who is asked when. No network: "providers" are functions, or a server on this machine.
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { startingSettings } from '../shared/settings.ts';
import { claude } from './ask/claude.ts';
import { deepseek } from './ask/deepseek.ts';
import { Desk } from './ask/desk.ts';
import type { Spell } from './ask/desk.ts';
import { CallFailed } from './ask/question.ts';
import type { Asker, Question, Reply } from './ask/question.ts';
import { costOf, isPeak, worstCase } from './models.ts';
import { Ledger, NoMoney } from './money.ts';
import type { Job } from './money.ts';

const USAGE = { input: 1000, cacheRead: 0, cacheWrite: 0, output: 3000 };
const question: Question = { job: 'scenes', what: 'a scene', rules: 'RULES', home: 'HOME', moment: 'MOMENT', longest: 20_000, keep: '5m', patience: 5 };
const good: Reply = { text: 'Here: {"fine": true}', finished: true, usage: USAGE };
const read = (w: unknown) => ((w as { fine?: boolean })?.fine ? { ok: true as const, value: 'fine' } : { ok: false as const, problems: ['not fine'] });

function purse(ever?: number) {
  const settings = startingSettings(), at = { now: Date.UTC(2027, 0, 30, 12) }, db = new DatabaseSync(':memory:');
  return { settings, at, db, ledger: new Ledger(db, () => settings.money, () => new Date(at.now), ever) };
}
function desk(models: { haiku?: Asker; deepseek?: Asker }) {
  const p = purse(), spells: Partial<Record<Job, Spell>> = {};
  Object.assign(p.settings.models.scenes, { use: 'haiku', backup: 'deepseek' }); // the two-step rule, whoever starts as which
  return { ...p, spells, desk: new Desk({ models, ledger: p.ledger, settings: () => p.settings, spells, clock: () => p.at.now }) };
}

test('a call must fit under the day, the month, the creature and the cap', () => {
  const { ledger, settings, at } = purse(5);
  Object.assign(settings.money, { perDay: 1, perMonth: 1.5, perCreature: 0.6 });
  ledger.reserve({ job: 'scenes', what: 'a', model: 'haiku' }, 0.9);
  assert.throws(() => ledger.reserve({ job: 'scenes', what: 'b', model: 'haiku' }, 0.2), /today/);
  at.now += 86_400_000;
  assert.equal(ledger.today, 0);
  assert.throws(() => ledger.reserve({ job: 'scenes', what: 'c', model: 'haiku' }, 0.7), /this month/);
  at.now += 2 * 86_400_000; // February
  assert.equal(ledger.thisMonth, 0);
  ledger.reserve({ job: 'creatures', what: 'egg', model: 'opus', creature: 'egg-1' }, 0.5);
  assert.throws(() => ledger.reserve({ job: 'creatures', what: 'egg', model: 'opus', creature: 'egg-1' }, 0.2), /for egg-1/);
  ledger.reserve({ job: 'creatures', what: 'egg', model: 'opus', creature: 'egg-2' }, 0.2);
  Object.assign(settings.money, { perDay: 20, perMonth: 100 });
  assert.throws(() => ledger.reserve({ job: 'scenes', what: 'd', model: 'haiku' }, 4), /in all/, 'the cap of a trial holds whatever the settings say');
  settings.money.paused = true;
  assert.throws(() => ledger.reserve({ job: 'scenes', what: 'e', model: 'haiku' }, 0), NoMoney);
  assert.throws(() => purse().ledger.reserve({ job: 'scenes', what: 'f', model: 'haiku' }, NaN), NoMoney);
});

test('the worst case counts until the bill comes, and the log cannot be changed', () => {
  const { ledger, db } = purse();
  const a = ledger.reserve({ job: 'scenes', what: 'a', model: 'haiku' }, 0.5), b = ledger.reserve({ job: 'scenes', what: 'b', model: 'haiku' }, 0.5), c = ledger.reserve({ job: 'scenes', what: 'c', model: 'haiku' }, 0.5);
  assert.equal(ledger.today, 1.5); // as after a crash
  ledger.settle(a, { dollars: 0.002, usage: USAGE, saved: 0, seconds: 1 });
  ledger.failed(b, true, 'the line went dead');
  ledger.failed(c, false, 'busy');
  assert.ok(Math.abs(ledger.today - 0.502) < 1e-9);
  assert.equal(ledger.errorsToday, 2);
  assert.throws(() => db.exec('UPDATE spending SET dollars = 0'), /only ever added/);
  assert.throws(() => db.exec('DELETE FROM spending'), /only ever added/);
});

test('no real call can cost more than its worst case', () => {
  const text = 'x'.repeat(12_000), tokens = 12_000 / 2.5;
  for (const who of ['haiku', 'deepseek'] as const) for (const u of [{ input: tokens, cacheWrite: 0 }, { input: 0, cacheWrite: tokens }]) assert.ok(costOf(who, { ...u, cacheRead: 0, output: 20_000 }, true) < worstCase(who, text, 20_000));
  assert.ok(isPeak(Date.UTC(2027, 0, 4, 7)) && !isPeak(Date.UTC(2027, 0, 4, 11)) && !isPeak(Date.UTC(2027, 0, 3, 7)), 'busy on Monday at 7 UTC; not at 11, not on Sunday');
});

test('the backup takes over after two bad answers, and alone after a bad spell', async () => {
  const asked: string[] = [];
  let bad = true;
  const { desk: d, at, spells } = desk({ haiku: async () => (asked.push('h'), bad ? { ...good, text: 'no' } : good), deepseek: async () => (asked.push('d'), good) });
  assert.equal((await d.ask(question, read))?.model, 'deepseek');
  assert.equal(asked.join(''), 'hhd');
  await d.ask(question, read);
  await d.ask(question, read);
  assert.deepEqual(d.resting, ['haiku'], 'three of the last ten went to the backup');
  asked.length = 0;
  bad = false;
  await d.ask(question, read);
  assert.equal(asked.join(''), 'd', 'it rests');
  at.now += 61 * 60_000;
  assert.equal((await d.ask(question, read))?.model, 'haiku');
  assert.deepEqual(spells.scenes!.last, [false], 'and starts again with a clean slate');
});

test('no money is no reason to ask the backup, and a refusal is not asked twice', async () => {
  let asked = 0;
  const count: Asker = async () => (asked++, good);
  const poor = desk({ haiku: count, deepseek: count });
  poor.settings.money.perDay = 0.001;
  assert.equal(await poor.desk.ask(question, read), null);
  assert.equal(asked, 0);
  assert.match(poor.desk.silent!, /could cost/);
  const refused = desk({ haiku: async () => { asked++; throw new CallFailed('refused', { billed: false, again: false }); } });
  assert.equal(await refused.desk.ask(question, read), null);
  assert.equal(asked, 1);
  assert.equal(refused.ledger.today, 0);
  assert.equal(await desk({ haiku: async () => ({ ...good, finished: false }) }).desk.ask(question, read), null, 'an answer that was cut off is not used');
});

test('both providers get only their own key, once, with the parts in the right order', async () => {
  const calls: { headers: http.IncomingHttpHeaders; body: any }[] = [];
  let status = 200;
  const server = http.createServer(async (ask, answer) => {
    let text = '';
    for await (const part of ask) text += part;
    const body = JSON.parse(text);
    calls.push({ headers: ask.headers, body });
    if (status !== 200) return void answer.writeHead(status, { 'content-type': 'application/json' }).end('{"type":"error","error":{"type":"x","message":"y"}}');
    if (!body.stream) return void answer.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: '{"fine":true}' } }], usage: { prompt_tokens: 100, completion_tokens: 50, prompt_cache_hit_tokens: 80, prompt_cache_miss_tokens: 20 } }));
    answer.writeHead(200, { 'content-type': 'text/event-stream' });
    const send = (type: string, more: object) => answer.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...more })}\n\n`);
    send('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, cache_read_input_tokens: 70, cache_creation_input_tokens: 20, output_tokens: 1 } } });
    send('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
    send('content_block_delta', { index: 0, delta: { type: 'text_delta', text: '{"fine":true}' } });
    send('content_block_stop', { index: 0 });
    send('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 44 } });
    send('message_stop', {});
    answer.end();
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`, before = { ...process.env };
  try {
    Object.assign(process.env, { ANTHROPIC_API_KEY: 'wrong', ANTHROPIC_AUTH_TOKEN: 'wrong', ANTHROPIC_CUSTOM_HEADERS: 'Authorization: Bearer wrong', ANTHROPIC_BASE_URL: 'http://wrong' });
    const c = await claude('right', address)(question);
    assert.deepEqual(c, { text: '{"fine":true}', finished: true, usage: { input: 10, cacheRead: 70, cacheWrite: 20, output: 44 } });
    assert.equal(calls[0].headers['x-api-key'] ?? calls[0].headers.authorization?.replace('Bearer ', ''), 'right');
    assert.ok(!JSON.stringify(calls[0].headers).includes('wrong'));
    assert.deepEqual([calls[0].body.system[0].text, ...calls[0].body.messages[0].content.map((p: { text: string }) => p.text)], ['RULES', 'HOME', 'MOMENT']);
    assert.deepEqual([calls[0].body.system[0].cache_control.ttl, ...calls[0].body.messages[0].content.map((p: { cache_control?: object }) => !!p.cache_control)], ['5m', true, false]);
    const d = await deepseek('its-own', address)(question);
    assert.deepEqual(d.usage, { input: 20, cacheRead: 80, cacheWrite: 0, output: 50 });
    assert.equal(calls[1].headers.authorization, 'Bearer its-own');
    status = 529;
    for (const ask of [claude('right', address), deepseek('its-own', address)]) await assert.rejects(ask(question), (e: CallFailed) => e instanceof CallFailed && !e.billed && e.again);
    status = 401;
    await assert.rejects(claude('right', address)(question), (e: CallFailed) => !e.billed && !e.again);
    assert.equal(calls.length, 5, 'nobody tried again on their own');
  } finally {
    process.env = before;
    server.closeAllConnections();
    server.close();
  }
});
