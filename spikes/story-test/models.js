// Three writers with the same face: ask(system, user) gives {text, ok, usage, model}.
import fs from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { KEY_FILE, MAX_TOKENS, MODELS } from './settings.js';

// Takes one line out of the file and looks at nothing else in it. A key is never printed or stored.
export function readKey(name, file = KEY_FILE) {
  const line = fs.readFileSync(file, 'utf8').split('\n').find((l) => l.startsWith(name + '='));
  const key = line?.slice(name.length + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
  if (!key) throw new Error(`${name} is not in ${file}. No other key is tried.`);
  return key;
}

// What matters after a failure: may the call have cost money, and is it worth trying again?
export class CallFailed extends Error {
  constructor(message, { billed, retry }) {
    super(message);
    Object.assign(this, { billed, retry });
  }
}
const WAIT = 10 * 60 * 1000;

export class Haiku {
  constructor(key, { baseURL = 'https://api.anthropic.com' } = {}) {
    for (const name of Object.keys(process.env)) if (name.startsWith('ANTHROPIC_')) delete process.env[name];
    // Everything is given here, so the SDK has no reason to look for another key or sign-in. It must not retry by
    // itself either: every try has to pass the money lock.
    this.client = new Anthropic({ apiKey: key, authToken: null, baseURL, maxRetries: 0, timeout: WAIT });
  }
  async ask(system, user) {
    const { model, effort } = MODELS.haiku;
    try {
      const m = await this.client.messages
        .stream({ model, max_tokens: MAX_TOKENS, output_config: { effort }, system, messages: [{ role: 'user', content: user }] })
        .finalMessage();
      const u = m.usage;
      return {
        model: m.model,
        text: m.content.filter((b) => b.type === 'text').map((b) => b.text).join(''),
        ok: m.stop_reason === 'end_turn',
        usage: { input: u.input_tokens, cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0, output: u.output_tokens },
      };
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError)
        throw new CallFailed(`Anthropic is busy (${e.status})`, { billed: false, retry: true });
      if (e instanceof Anthropic.APIError && e.status)
        throw new CallFailed(`Anthropic refused the request (${e.status} ${e.type ?? ''})`, { billed: false, retry: false });
      throw new CallFailed('the connection to Anthropic broke', { billed: true, retry: true });
    }
  }
}

export class DeepSeek {
  #key;
  constructor(key, { baseURL = 'https://api.deepseek.com' } = {}) {
    this.#key = key;
    this.url = baseURL + '/chat/completions';
  }
  async ask(system, user) {
    const { model, effort } = MODELS.deepseek;
    let r, m;
    try {
      r = await fetch(this.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + this.#key },
        body: JSON.stringify({
          model,
          max_tokens: MAX_TOKENS,
          thinking: { type: 'enabled' },
          reasoning_effort: effort,
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        }),
        signal: AbortSignal.timeout(WAIT),
      });
      if (r.ok) m = await r.json();
    } catch {
      throw new CallFailed('the connection to DeepSeek broke', { billed: true, retry: true });
    }
    if (!r.ok) {
      const busy = r.status === 429 || r.status >= 500;
      throw new CallFailed(busy ? `DeepSeek is busy (${r.status})` : `DeepSeek refused the request (${r.status})`, { billed: false, retry: busy });
    }
    const u = m.usage,
      c = m.choices?.[0];
    if (!u || !c) throw new CallFailed('DeepSeek gave an answer without a bill', { billed: true, retry: false });
    return {
      model: m.model,
      text: c.message?.content ?? '',
      ok: c.finish_reason === 'stop',
      usage: { input: u.prompt_cache_miss_tokens ?? u.prompt_tokens, cacheRead: u.prompt_cache_hit_tokens ?? 0, cacheWrite: 0, output: u.completion_tokens },
    };
  }
}

// Plays a model for free. `write(user)` makes the beats; now and then it makes a mistake a real one might make.
export class Fake {
  constructor(write, { mishaps = true } = {}) {
    Object.assign(this, { write, mishaps, n: 0 });
  }
  async ask(system, user) {
    const n = ++this.n,
      beats = this.write(user, n);
    let text = JSON.stringify({ why: 'Practice: rolled with dice.', beats }),
      ok = true;
    if (this.mishaps && n === 2) text = 'Here is a scene! {"why": "it was going to';
    if (this.mishaps && n === 4) ok = false; // cut off
    if (this.mishaps && n === 5) text = '```json\n' + text + '\n```';
    if (this.mishaps && n === 6) text = JSON.stringify({ why: 'x', beats: [...beats, { who: 'nobody', do: 'fly' }] });
    return { model: 'practice', text, ok, usage: { input: Math.ceil((system.length + user.length) / 2.5), cacheRead: 0, cacheWrite: 0, output: 4000 } };
  }
}
