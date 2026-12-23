// The real client, talking to a small server of our own on this machine. No key, no money.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { rollStart } from '../dice.ts';
import { CallFailed, Opus, readKey } from '../model.ts';
import { draftTurn, request } from '../prompts.ts';
import { folder } from './kit.ts';

const asked = request([draftTurn(rollStart(1), [])], 500);

async function opus(t: TestContext, reply: (answer: ServerResponse) => void) {
  const calls: { ask: IncomingMessage; body: Record<string, unknown> }[] = [];
  const server = http.createServer(async (ask, answer) => {
    const parts: Buffer[] = [];
    for await (const p of ask) parts.push(p as Buffer);
    calls.push({ ask, body: JSON.parse(Buffer.concat(parts).toString()) });
    reply(answer);
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  t.after(() => (server.closeAllConnections(), server.close()));
  process.env.ANTHROPIC_API_KEY = 'somebody-elses-key';
  process.env.ANTHROPIC_AUTH_TOKEN = 'somebody-elses-sign-in';
  return { calls, model: new Opus('the-model', 'our-key', `http://127.0.0.1:${(server.address() as AddressInfo).port}`) };
}
function stream(answer: ServerResponse, model: string, whole = true): void {
  answer.writeHead(200, { 'content-type': 'text/event-stream' });
  const send = (data: { type: string } & Record<string, unknown>) => answer.write(`event: ${data.type}\ndata: ${JSON.stringify(data)}\n\n`);
  send({ type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, cache_creation_input_tokens: 4000, cache_read_input_tokens: 0, output_tokens: 1 } } });
  send({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
  send({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: '{"name": "x"}' } });
  if (!whole) return void answer.destroy();
  send({ type: 'content_block_stop', index: 0 });
  send({ type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 77 } });
  send({ type: 'message_stop' });
  answer.end();
}
const fails = (billed: boolean, again: boolean) => (e: unknown) => e instanceof CallFailed && e.billed === billed && e.again === again;

test('it uses our key and no other, and gives back the answer with what it used', async (t) => {
  const { model, calls } = await opus(t, (a) => stream(a, 'the-model'));
  const { stop, content, usage } = await model.ask(asked);
  assert.equal(stop, 'end_turn');
  assert.ok(content[0].type === 'text' && content[0].text === '{"name": "x"}');
  assert.equal(usage.output_tokens, 77);
  assert.equal(usage.cache_creation_input_tokens, 4000);
  const { ask, body } = calls[0];
  assert.equal(ask.headers.authorization, 'Bearer our-key'); // how this version of the SDK sends a key
  assert.ok(!JSON.stringify(ask.headers).includes('somebody-elses'));
  assert.equal(body.model, 'the-model');
  assert.equal(body.max_tokens, 500);
});
test('a busy API costs nothing, and is asked only once: every try has to pass the locks', async (t) => {
  const { model, calls } = await opus(t, (a) => void a.writeHead(529, { 'content-type': 'application/json' }).end('{"type":"error","error":{"type":"overloaded_error","message":"busy"}}'));
  await assert.rejects(model.ask(asked), fails(false, true));
  assert.equal(calls.length, 1);
});
test('a refused request is not tried again; a broken line and a stranger who answers count as paid', async (t) => {
  await assert.rejects((await opus(t, (a) => void a.writeHead(401, { 'content-type': 'application/json' }).end('{}'))).model.ask(asked), fails(false, false));
  await assert.rejects((await opus(t, (a) => stream(a, 'the-model', false))).model.ask(asked), fails(true, true));
  await assert.rejects((await opus(t, (a) => stream(a, 'another-model'))).model.ask(asked), fails(true, false));
});
test('only the line with our key is read', (t) => {
  const file = path.join(folder(t), 'keys');
  fs.writeFileSync(file, 'ANTHROPIC_API_KEY=wrong\nPETS_CLAUDE_KEY="right"\n');
  assert.equal(readKey(file), 'right');
  fs.writeFileSync(file, 'ANTHROPIC_API_KEY=wrong\n');
  assert.throws(() => readKey(file), (e: Error) => /No other key/.test(e.message) && !e.message.includes('wrong'));
});
