// Two models with the same face: `call(request)` gives back the API's message object.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { KEY_FILE, KEY_NAME, MODEL } from './settings.js';
import { imageTokens } from './money.js';
import { roll } from './src/dice.js';

// Takes one line out of the file and looks at nothing else in it. The key is never printed or stored.
export function readKey(file = KEY_FILE) {
  const line = fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .find((l) => l.startsWith(KEY_NAME + '='));
  const key = line?.slice(KEY_NAME.length + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
  if (!key) throw new Error(`${KEY_NAME} is not in ${file}. No other key is tried.`);
  return key;
}

// What went wrong, in the one sense that matters here: may this call have cost money?
export class CallFailed extends Error {
  constructor(message, { billed, retry }) {
    super(message);
    Object.assign(this, { billed, retry });
  }
}

export class RealModel {
  constructor(key, { baseURL = 'https://api.anthropic.com' } = {}) {
    for (const name of Object.keys(process.env)) if (name.startsWith('ANTHROPIC_')) delete process.env[name];
    // Everything is given here, so the SDK has no reason to look for another key or sign-in.
    // It must not retry by itself either: every try has to pass the money lock.
    this.client = new Anthropic({ apiKey: key, authToken: null, baseURL, maxRetries: 0, timeout: 10 * 60 * 1000 });
  }
  async call(request) {
    try {
      const m = await this.client.messages.stream(request).finalMessage();
      if (m.model !== MODEL) throw new CallFailed(`answered by ${m.model}`, { billed: true, retry: false });
      return m;
    } catch (e) {
      if (e instanceof CallFailed) throw e;
      if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError)
        throw new CallFailed(`the API is busy (${e.status})`, { billed: false, retry: true });
      if (e instanceof Anthropic.APIError && e.status)
        throw new CallFailed(`the API refused the request (${e.status} ${e.type ?? ''})`, { billed: false, retry: false });
      throw new CallFailed('the connection broke', { billed: true, retry: true });
    }
  }
}

// Plays the model with dice, makes the mistakes a real one might make, and imitates the cache to check the design.
export class FakeModel {
  constructor({ mishaps = true, thinking = 3000 } = {}) {
    Object.assign(this, { mishaps, thinking, n: 0, seen: new Set(), requests: [] });
  }
  async call(request) {
    const n = ++this.n;
    this.requests.push(structuredClone(request));
    const last = request.messages.at(-1).content,
      looking = typeof last !== 'string',
      record = { ...roll(5000 + n), note: `Practice creature ${n}, rolled with dice.` };
    let stop_reason = 'end_turn',
      text = JSON.stringify(looking ? { looks: 'Practice: trying other dice.', record } : record);
    if (looking && n % 3 === 0) text = JSON.stringify({ looks: 'Practice: happy with it.', done: true });
    if (this.mishaps && n === 3) text = 'Here is your creature! {"name": "Half a rec';
    if (this.mishaps && n === 6) stop_reason = 'max_tokens';
    if (this.mishaps && n === 9) text = '```json\n' + text + '\n```';
    return {
      model: MODEL,
      stop_reason,
      content: [
        { type: 'thinking', thinking: '', signature: 'practice' },
        { type: 'text', text },
      ],
      usage: { ...this.cache(request), output_tokens: this.thinking + Math.ceil(text.length / 2.2) },
    };
  }
  cache(request) {
    const size = (b) =>
      b.type === 'image' ? imageTokens(...pngSize(b.source.data)) : b.type === 'thinking' ? this.thinking : Math.ceil(b.text.length / 2.5);
    const blocks = [
      ...request.system,
      ...request.messages.flatMap((m) => (typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content)),
    ];
    const hash = createHash('sha256');
    let total = 0,
      read = 0,
      write = 0;
    for (const { cache_control, ...b } of blocks) {
      hash.update(JSON.stringify(b));
      total += size(b);
      if (!cache_control) continue;
      const id = hash.copy().digest('hex');
      if (this.seen.has(id)) read = total;
      else write = total;
      this.seen.add(id);
    }
    write = Math.max(0, write - read);
    return { cache_read_input_tokens: read, cache_creation_input_tokens: write, input_tokens: total - read - write };
  }
}
export function pngSize(base64) {
  const b = Buffer.from(base64.slice(0, 40), 'base64');
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}
