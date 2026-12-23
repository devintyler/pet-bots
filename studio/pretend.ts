// A pretend Opus that rolls dice, for tests and practice runs. Free. It makes the mistakes a real one might make, and
// works out what a cache would have remembered, so that the design of the requests can be checked too.
//
// What it makes is never shown to anybody: `real` is false, and the eggs carry that along.
import { createHash } from 'node:crypto';
import type Anthropic from '@anthropic-ai/sdk';
import { roll } from '../draw/soak/dice.ts';
import { CallFailed } from './model.ts';
import type { Model, Reply } from './model.ts';
import { pictureTokens } from './money.ts';
import type { Request } from './prompts.ts';
import { COLUMNS, ROWS, TILE } from './size.ts';

export type Mishap = 'half' | 'cut off' | 'odd word' | 'fence' | 'busy' | 'broken line' | 'refusal';

export class PretendOpus implements Model {
  readonly real = false;
  readonly requests: Request[] = [];
  readonly #mishaps: Record<number, Mishap>;
  readonly #thinking: number;
  #seed: number;
  #remembered = new Set<string>();
  /** `mishaps`: what goes wrong at which call, counted from 1. */
  constructor({ seed = 1, mishaps = {}, thinking = 2000 }: { seed?: number; mishaps?: Record<number, Mishap>; thinking?: number } = {}) {
    this.#seed = seed * 1000;
    this.#mishaps = mishaps;
    this.#thinking = thinking;
  }
  async ask(request: Request): Promise<Reply> {
    this.requests.push(structuredClone(request));
    const mishap = this.#mishaps[this.requests.length];
    if (mishap === 'busy') throw new CallFailed('the API is busy (529)', { billed: false, again: true });
    if (mishap === 'broken line') throw new CallFailed('the connection broke', { billed: true, again: true });
    const answer = this.#answer(request, mishap === 'odd word');
    let text = JSON.stringify(answer);
    if (mishap === 'half') text = 'Here is your creature! {"name": "Half a rec';
    if (mishap === 'fence') text = `\`\`\`json\n${text}\n\`\`\``;
    const stop = mishap === 'cut off' ? 'max_tokens' : mishap === 'refusal' ? 'refusal' : 'end_turn';
    const content = [{ type: 'thinking', thinking: '', signature: `pretend-${this.requests.length}` }, { type: 'text', text, citations: null }] as Anthropic.ContentBlock[];
    return { stop, content, usage: { ...this.#cache(request), output_tokens: this.#thinking + Math.ceil(text.length / 2.5) } };
  }
  #answer(request: Request, odd: boolean): object {
    const last = request.messages.at(-1)!.content;
    const record = () => ({ ...roll(++this.#seed), name: `Pretend ${this.#seed}`, ...(odd ? { tail: 'a feathery thing' } : {}) });
    if (typeof last === 'string') return record();
    const text = last.map((b) => (b.type === 'text' ? b.text : '')).join('');
    const choice = /You can choose from: ([\d, ]+)\./.exec(text);
    if (choice) return { looks: 'Pretend: the latest one.', show: Number(choice[1].split(', ').at(-1)) };
    const happy = text.includes('"done": true') && Number(/^Picture (\d+)/.exec(text)![1]) >= 2;
    return happy ? { looks: 'Pretend: happy with it.', done: true } : { looks: 'Pretend: trying other dice.', record: record() };
  }
  #cache({ system, messages }: Request) {
    const size = (b: Anthropic.ContentBlockParam) => (b.type === 'image' ? pictureTokens(COLUMNS * TILE, ROWS * TILE) : b.type === 'text' ? Math.ceil(b.text.length / 3.5) : this.#thinking);
    const blocks = [...system, ...messages.flatMap((m): Anthropic.ContentBlockParam[] => (typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : m.content))];
    const hash = createHash('sha256');
    let total = 0, read = 0, stored = 0;
    for (const block of blocks) {
      const { cache_control, ...rest } = block as Anthropic.TextBlockParam;
      hash.update(JSON.stringify(rest));
      total += size(block);
      if (!cache_control) continue;
      const start = hash.copy().digest('hex');
      if (this.#remembered.has(start)) read = total;
      stored = total;
      this.#remembered.add(start);
    }
    return { cache_read_input_tokens: read, cache_creation_input_tokens: stored - read, input_tokens: total - stored };
  }
}
