// A pretend Opus for forms: it recolours and adds a part by dice, so that everything can be tried without paying. What it makes
// is marked as practice (`real` is false), and never gets into a home that was started with the real one.
import type Anthropic from '@anthropic-ai/sdk';
import type { CreatureRecord } from '../shared/creature.ts';
import { MOST_OWN, PLACES } from './forms.ts';
import type { Model, Reply } from './model.ts';
import { pictureTokens } from './money.ts';
import type { Request } from './prompts.ts';
import { COLUMNS, ROWS, TILE } from './size.ts';

export type FormMishap = 'nothing added' | 'too much gone' | 'half' | 'touches the face' | 'never happy' | 'none is good';

export class PretendTailor implements Model {
  readonly real: boolean;
  readonly requests: Request[] = [];
  readonly #mishaps: readonly FormMishap[];
  #dice: number;
  /** `real` is only for tests that need what a real one leaves behind. */
  constructor({ seed = 1, mishaps = [], real = false }: { seed?: number; mishaps?: readonly FormMishap[]; real?: boolean } = {}) {
    this.#dice = seed;
    this.#mishaps = mishaps;
    this.real = real;
  }
  #pick<T>(list: readonly T[]): T {
    this.#dice = (this.#dice * 48271) % 2147483647;
    return list[this.#dice % list.length];
  }
  async ask(request: Request): Promise<Reply> {
    this.requests.push(structuredClone(request));
    const first = this.requests.length === 1, half = first && this.#mishaps.includes('half');
    const text = half ? '{"looks": "It gets a' : JSON.stringify(this.#answer(request));
    const words = (b: Anthropic.ContentBlockParam) => (b.type === 'text' ? Math.ceil(b.text.length / 3.5) : b.type === 'image' ? pictureTokens(COLUMNS * TILE, ROWS * TILE) : 500);
    const read = [...request.system, ...request.messages.flatMap((m) => (typeof m.content === 'string' ? [] : m.content))].reduce((sum, b) => sum + words(b as Anthropic.ContentBlockParam), 0);
    return { stop: 'end_turn', content: [{ type: 'text', text, citations: null }] as Anthropic.ContentBlock[], usage: { input_tokens: read, output_tokens: 1500 + Math.ceil(text.length / 2.5) } };
  }
  #answer({ messages }: Request): object {
    const textOf = (m: Request['messages'][number]) => (typeof m.content === 'string' ? m.content : m.content.map((b) => (b.type === 'text' ? b.text : '')).join(''));
    const now = textOf(messages.at(-1)!);
    const choice = /You can choose from: ([\d, ]+)\./.exec(now);
    if (choice) return { looks: 'Pretend: the last one.', show: this.#mishaps.includes('none is good') ? 0 : Number(choice[1].split(', ').at(-1)) };
    if (now.includes('"done": true') && messages.length > 3 && !this.#mishaps.includes('never happy')) return { looks: 'Pretend: happy with it.', done: true };
    // The records are in the first message, one on each line that begins with a brace.
    const old = textOf(messages[0]).split('\n').filter((l) => l.startsWith('{"name"')).map((l) => JSON.parse(l) as CreatureRecord);
    const first = messages.length === 1;
    if (old.length > 1) {
      const color = this.#pick(['#6f8fd0', '#e0707f', '#e8b23a', '#7a9a55']);
      return { looks: 'Pretend: the same colour for both.', changes: old.map((r) => this.#mark(r, color)) };
    }
    if (first && this.#mishaps.includes('nothing added')) return { looks: 'Pretend: only paint.', changes: { colors: { main: '#d06a50' } } };
    if (first && this.#mishaps.includes('too much gone')) return { looks: 'Pretend: a new one.', changes: { ...Object.fromEntries(PLACES.map((p) => [p, null])), own: [{ on: 'head', at: 90, widths: [0.2, 0.1] }] } };
    const main = this.#pick(['#c46a8a', '#5f8f8a', '#b98a3c', '#7a70c2', '#8aa04c']);
    return { looks: 'Pretend: other colours, and a crown.', changes: { ...this.#mark(old[0], '#ffd35e'), colors: { main, fade: '#f4d7a0' }, own: [...old[0].own, ...(this.#mark(old[0], '#ffd35e').own ?? [])], ...(this.#mishaps.includes('touches the face') && { eyes: { size: 0.6 }, mouth: 'fang' }) } };
  }
  /** Something in the first free place: at the top, at the neck, or a strip of its own. */
  #mark(r: CreatureRecord, color: string): Partial<Record<string, unknown>> & { own?: object[] } {
    if (!r.top) return { note: 'Pretend: it matches now.', top: { kind: 'flower', size: 1.1, color } };
    if (!r.neck && !r.heart) return { note: 'Pretend: it matches now.', neck: { kind: 'scarf', size: 1, color } };
    if (r.own.length < MOST_OWN) return { note: 'Pretend: it matches now.', own: [{ on: 'body', at: 140, len: 0.7, widths: [0.1, 0.2, 0.05], both: true, color }] };
    return { note: 'Pretend: it matches now.', tail: { kind: 'ribbon', size: 1, color } };
  }
}
