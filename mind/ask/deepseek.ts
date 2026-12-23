import { MODELS } from '../models.ts';
import { CallFailed } from './question.ts';
import type { Asker } from './question.ts';

type Body = {
  choices?: { finish_reason?: string; message?: { content?: string | null } }[];
  usage?: { prompt_tokens: number; completion_tokens: number; prompt_cache_hit_tokens?: number; prompt_cache_miss_tokens?: number };
};

/** `address` is only for tests, which talk to a pretend provider on this machine. */
export function deepseek(key: string, address = 'https://api.deepseek.com'): Asker {
  const { model, effort } = MODELS.deepseek;
  return async (q) => {
    let status = 0, body: Body = {};
    try {
      const r = await fetch(`${address}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model, max_tokens: q.longest, thinking: { type: 'enabled' }, reasoning_effort: effort,
          messages: [{ role: 'system', content: q.rules }, { role: 'user', content: `${q.home}\n\n${q.moment}` }],
        }),
        signal: AbortSignal.timeout(q.patience * 1000),
      });
      status = r.status;
      if (r.ok) body = (await r.json()) as Body;
    } catch {
      throw new CallFailed('DeepSeek was too slow, or the connection broke', { billed: true, again: true });
    }
    if (status === 429 || status >= 500) throw new CallFailed(`DeepSeek is busy (${status})`, { billed: false, again: true });
    if (status < 200 || status >= 300) throw new CallFailed(`DeepSeek refused the request (${status})`, { billed: false, again: false });
    const u = body.usage, c = body.choices?.[0];
    if (!u || !c) throw new CallFailed('DeepSeek answered without a bill', { billed: true, again: false });
    const read = u.prompt_cache_hit_tokens ?? 0;
    return { text: c.message?.content ?? '', finished: c.finish_reason === 'stop', usage: { input: u.prompt_cache_miss_tokens ?? u.prompt_tokens - read, cacheRead: read, cacheWrite: 0, output: u.completion_tokens } };
  };
}
