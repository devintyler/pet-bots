import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { CallFailed, RealModel, readKey } from '../model.js';
import { MODEL } from '../settings.js';
import { draftTurn, request } from '../prompts.js';

// A stand-in for the API on this machine: the real SDK talks to it, so this shows what would really be sent.
async function standIn(reply) {
  const got = [];
  const server = http.createServer(async (req, res) => {
    let b = '';
    for await (const c of req) b += c;
    got.push({ url: req.url, headers: req.headers, body: JSON.parse(b) });
    reply(res, got.length);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { got, baseURL: `http://127.0.0.1:${server.address().port}`, close: () => (server.closeAllConnections(), server.close()) };
}
const stream = (res, model = MODEL) => {
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  const send = (type, o) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...o })}\n\n`);
  const usage = { input_tokens: 10, cache_creation_input_tokens: 2000, cache_read_input_tokens: 0, output_tokens: 1 };
  send('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model, content: [], stop_reason: null, stop_sequence: null, usage } });
  send('content_block_start', { index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } });
  send('content_block_delta', { index: 0, delta: { type: 'signature_delta', signature: 'sig' } });
  send('content_block_stop', { index: 0 });
  send('content_block_start', { index: 1, content_block: { type: 'text', text: '' } });
  send('content_block_delta', { index: 1, delta: { type: 'text_delta', text: '{"name":"A"}' } });
  send('content_block_stop', { index: 1 });
  send('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 321 } });
  send('message_stop', {});
  res.end();
};
const ask = request([draftTurn('here', [])]);

test('takes only its own key from the file, and no other', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ct-')), 'env');
  fs.writeFileSync(f, 'ANTHROPIC_API_KEY=wrong\nPETS_CLAUDE_KEY="right"\n');
  assert.equal(readKey(f), 'right');
  fs.writeFileSync(f, 'ANTHROPIC_API_KEY=wrong\n');
  assert.throws(() => readKey(f), (e) => /No other key/.test(e.message) && !/wrong/.test(e.message));
});
test('sends the given key only, whatever the surroundings say, and reads the answer and its usage', async () => {
  const s = await standIn((res) => stream(res));
  process.env.ANTHROPIC_API_KEY = 'decoy-key';
  process.env.ANTHROPIC_AUTH_TOKEN = 'decoy-token';
  process.env.ANTHROPIC_CUSTOM_HEADERS = 'x-decoy: decoy';
  const m = await new RealModel('pets-key', s).call(ask);
  s.close();
  const { headers, body, url } = s.got[0];
  assert.match(url, /^\/v1\/messages/);
  assert.equal(headers.authorization, 'Bearer pets-key');
  assert.ok(!JSON.stringify(headers).includes('decoy'));
  assert.deepEqual({ ...body, stream: undefined }, { ...JSON.parse(JSON.stringify(ask)), stream: undefined });
  assert.equal(m.content[1].text, '{"name":"A"}');
  assert.equal(m.usage.output_tokens, 321);
  assert.equal(m.usage.cache_creation_input_tokens, 2000);
});
test('knows which failures may have cost money, and never retries behind the money lock', async () => {
  const cases = [
    [(res) => res.writeHead(529, { 'content-type': 'application/json' }).end('{"type":"error","error":{"type":"overloaded_error","message":"x"}}'), false, true],
    [(res) => res.writeHead(401, { 'content-type': 'application/json' }).end('{"type":"error","error":{"type":"authentication_error","message":"x"}}'), false, false],
    [(res) => res.destroy(), true, true],
    [(res) => stream(res, 'claude-other'), true, false],
  ];
  for (const [reply, billed, retry] of cases) {
    const s = await standIn(reply);
    await assert.rejects(new RealModel('k', s).call(ask), (e) => e instanceof CallFailed && e.billed === billed && e.retry === retry);
    assert.equal(s.got.length, 1);
    s.close();
  }
});
