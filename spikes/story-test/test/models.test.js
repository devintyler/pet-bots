import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { CallFailed, DeepSeek, Haiku, readKey } from '../models.js';

// a stand-in for a provider on this machine; nothing here leaves it
async function provider(t, answer) {
  const seen = [];
  const s = http.createServer(async (req, res) => {
    const parts = [];
    for await (const p of req) parts.push(p);
    seen.push({ url: req.url, headers: req.headers, body: JSON.parse(Buffer.concat(parts)) });
    answer(res);
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  t.after(() => (s.closeAllConnections(), s.close()));
  return { seen, baseURL: `http://127.0.0.1:${s.address().port}` };
}
const events = (list) => list.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('');

test('a key is read by its own name only', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'st-')), 'env');
  fs.writeFileSync(f, 'ANTHROPIC_API_KEY=wrong\nOLD_PETS_CLAUDE_KEY=wrong\nPETS_CLAUDE_KEY="right"\n');
  assert.equal(readKey('PETS_CLAUDE_KEY', f), 'right');
  assert.throws(() => readKey('DEEPSEEK_API_KEY', f), /No other key is tried/);
});
test('Haiku: the right request, only the given key, thinking left out of the text', async (t) => {
  process.env.ANTHROPIC_API_KEY = 'wrong';
  process.env.ANTHROPIC_AUTH_TOKEN = 'wrong';
  const p = await provider(t, (res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.end(events([
      { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 1 } } },
      { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } },
      { type: 'content_block_stop', index: 0 },
      { type: 'content_block_start', index: 1, content_block: { type: 'text', text: '' } },
      { type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: '{"beats":[]}' } },
      { type: 'content_block_stop', index: 1 },
      { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 50 } },
      { type: 'message_stop' },
    ]));
  });
  const a = await new Haiku('pets', { baseURL: p.baseURL }).ask('rules', 'moment');
  assert.deepEqual([a.text, a.ok, a.usage.input, a.usage.output], ['{"beats":[]}', true, 100, 50]);
  const { headers, body } = p.seen[0];
  assert.equal(headers['x-api-key'] ?? headers.authorization.replace('Bearer ', ''), 'pets'); // newer packages use the second
  assert.ok(!JSON.stringify(headers).includes('wrong'));
  assert.equal(body.model, 'claude-haiku-5-5');
  assert.deepEqual(body.output_config, { effort: 'medium' });
  assert.equal(body.temperature, undefined);
});
test('DeepSeek: the right request and bill', async (t) => {
  const p = await provider(t, (res) =>
    res.end(JSON.stringify({ model: 'deepseek-flash', choices: [{ finish_reason: 'stop', message: { content: '{}', reasoning_content: 'hm' } }], usage: { prompt_tokens: 90, prompt_cache_hit_tokens: 60, prompt_cache_miss_tokens: 30, completion_tokens: 700 } })));
  const a = await new DeepSeek('deep', { baseURL: p.baseURL }).ask('rules', 'moment');
  assert.deepEqual(a.usage, { input: 30, cacheRead: 60, cacheWrite: 0, output: 700 });
  const { url, headers, body } = p.seen[0];
  assert.equal(url, '/chat/completions');
  assert.equal(headers.authorization, 'Bearer deep');
  assert.deepEqual([body.model, body.thinking.type, body.reasoning_effort, body.max_tokens], ['deepseek-flash', 'enabled', 'high', 16000]);
});
test('a busy provider is asked again by us, not by a package; a refusal is not', async (t) => {
  for (const [status, retry] of [[429, true], [500, true], [401, false]]) {
    const p = await provider(t, (res) => res.writeHead(status, { 'content-type': 'application/json' }).end('{"type":"error","error":{"type":"x","message":"secret"}}'));
    for (const m of [new Haiku('k', p), new DeepSeek('k', p)]) {
      const before = p.seen.length;
      await assert.rejects(m.ask('a', 'b'), (e) => e instanceof CallFailed && e.retry === retry && !e.billed && !e.message.includes('secret'));
      assert.equal(p.seen.length, before + 1);
    }
  }
});
