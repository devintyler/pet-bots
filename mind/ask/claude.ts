import Anthropic from '@anthropic-ai/sdk';
import { MODELS } from '../models.ts';
import { CallFailed } from './question.ts';
import type { Asker, Question } from './question.ts';

/** `address` is only for tests, which talk to a pretend provider on this machine. */
export function claude(key: string, address = 'https://api.anthropic.com'): Asker {
  // The package also listens to the environment: a header set there would even replace the key given here. So nothing of
  // that is left for it to find. It must not try again by itself either: every try has to pass the money lock.
  for (const name of Object.keys(process.env)) if (name.startsWith('ANTHROPIC_')) delete process.env[name];
  const client = new Anthropic({ apiKey: key, authToken: null, baseURL: address, maxRetries: 0 });
  const { model, effort } = MODELS.haiku;
  const part = (text: string, keep: Question['keep']): Anthropic.TextBlockParam =>
    keep === 'no' ? { type: 'text', text } : { type: 'text', text, cache_control: { type: 'ephemeral', ttl: keep } };

  return async (q) => {
    try {
      const m = await client.messages
        .stream(
          {
            model, max_tokens: q.longest, ...(q.quick ? { thinking: { type: 'disabled' as const }, output_config: { effort: 'low' as const } } : { output_config: { effort } }),
            system: [part(q.rules, q.keep)],
            // An empty part would be refused: talking has nothing that stays the same for one home, only its rules and the moment.
            messages: [{ role: 'user', content: [...(q.home ? [part(q.home, q.keep)] : []), part(q.moment, 'no')] }],
          },
          { signal: AbortSignal.timeout(q.patience * 1000) },
        )
        .finalMessage();
      const u = m.usage;
      return {
        text: m.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join(''),
        finished: m.stop_reason === 'end_turn',
        usage: { input: u.input_tokens, cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0, output: u.output_tokens },
      };
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError) throw new CallFailed(`Anthropic is busy (${e.status})`, { billed: false, again: true });
      if (e instanceof Anthropic.APIError && e.status) throw new CallFailed(`Anthropic refused the request (${e.status})`, { billed: false, again: false });
      throw new CallFailed('Anthropic was too slow, or the connection broke', { billed: true, again: true });
    }
  };
}
