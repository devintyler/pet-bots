// The money locks. Before a call, the most it could cost is written to a file and has to fit under every lock; after the
// call the real cost takes its place. If the program dies in between, the most stays counted.
//
// `mind/` will own the spending of all models. It can then hand in a `Purse` of its own, and this file can go.
import fs from 'node:fs';
import path from 'node:path';
import type { Settings } from '../shared/settings.ts';
import { PRICE } from './limits.ts';

export type Lock = 'paused' | 'creature' | 'day' | 'month' | 'cap';
export type Usage = { input_tokens: number; output_tokens: number; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null };
export type Job = { what: string; creature: string; most: number; keep?: number }; // keep: must stay free for this creature's last look

export type Purse = {
  /** The first lock that says no, or null if the money is there. */
  refuses(job: Job): Lock | null;
  /** Sets the most aside and gives the call a number. Throws OverBudget. */
  reserve(job: Job): number;
  /** It was paid: gives the real cost. */
  settle(call: number, usage: Usage): number;
  /** It cost nothing. */
  release(call: number, why: string): void;
  spent(): { month: number; day: number; ever: number };
  spentOn(creature: string): number;
};

export class OverBudget extends Error {
  lock: Lock;
  constructor(lock: Lock, what: string) {
    super(`${what}: the money lock "${lock}" says no`);
    this.lock = lock;
  }
}

export const inputOf = (u: Usage) => u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
export const costOf = (u: Usage) =>
  (u.input_tokens * PRICE.input + (u.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite + (u.cache_read_input_tokens ?? 0) * PRICE.cacheRead + u.output_tokens * PRICE.output) / 1e6;
/** As if nothing came from the cache and the answer were as long as it may be. */
export const worstCase = (inputTokens: number, maxTokens: number) => (inputTokens * PRICE.cacheWrite + maxTokens * PRICE.output) / 1e6;
/** More tokens than a text can really be: English has about 4 characters for each, JSON 2.5, and this counts with 1.5. */
export const mostTokens = (text: string) => Math.ceil(text.length / 1.5);
/** A picture costs a token for each 28 x 28 pixels. */
export const pictureTokens = (width: number, height: number) => Math.ceil(width / 28) * Math.ceil(height / 28);

type Line = { call: number; at: number; dollars: number; state: 'reserved' | 'paid' | 'free'; what?: string; creature?: string; usage?: Usage; why?: string };
type Call = { at: number; creature: string; dollars: number };

export class FilePurse implements Purse {
  #file: string;
  #limits: () => Settings['money'];
  #clock: () => number;
  #cap: number;
  /** `limits` is asked every time, so that a changed setting works at once. `cap` is for everything ever in this file. */
  constructor(file: string, limits: () => Settings['money'], { cap = Infinity, clock = Date.now }: { cap?: number; clock?: () => number } = {}) {
    this.#file = file;
    this.#limits = limits;
    this.#cap = cap;
    this.#clock = clock;
  }
  /** Read anew every time: it is short, and nothing can then be forgotten. A file that cannot be read stops all spending. */
  #calls(): Map<number, Call> {
    const calls = new Map<number, Call>();
    if (!fs.existsSync(this.#file)) return calls;
    for (const text of fs.readFileSync(this.#file, 'utf8').split('\n').filter(Boolean)) {
      const l = JSON.parse(text) as Line;
      if (!Number.isFinite(l.dollars) || !Number.isFinite(l.at)) throw new Error(`a line in ${this.#file} makes no sense`);
      const known = calls.get(l.call);
      calls.set(l.call, { at: known?.at ?? l.at, creature: known?.creature ?? l.creature ?? '', dollars: l.dollars }); // the last word counts
    }
    return calls;
  }
  #write(line: Line): void {
    fs.mkdirSync(path.dirname(this.#file), { recursive: true, mode: 0o700 });
    fs.appendFileSync(this.#file, `${JSON.stringify(line)}\n`, { flush: true });
  }
  #sum(which: (c: Call) => boolean): number {
    return [...this.#calls().values()].filter(which).reduce((sum, c) => sum + c.dollars, 0);
  }
  spent() {
    const now = new Date(this.#clock());
    const sameMonth = (at: number) => new Date(at).getMonth() === now.getMonth() && new Date(at).getFullYear() === now.getFullYear();
    return { month: this.#sum((c) => sameMonth(c.at)), day: this.#sum((c) => sameMonth(c.at) && new Date(c.at).getDate() === now.getDate()), ever: this.#sum(() => true) };
  }
  spentOn(creature: string): number {
    return this.#sum((c) => c.creature === creature);
  }
  refuses({ creature, most, keep = 0 }: Job): Lock | null {
    const limits = this.#limits(), spent = this.spent(), all = most + keep;
    if (!(all >= 0)) throw new Error('a call without a price');
    if (limits.paused) return 'paused';
    // Written as "does not fit", so that a number that is none would refuse and not let through.
    if (!(spent.ever + all <= this.#cap)) return 'cap';
    if (!(spent.month + all <= limits.perMonth)) return 'month';
    if (!(spent.day + all <= limits.perDay)) return 'day';
    if (!(this.spentOn(creature) + all <= limits.perCreature)) return 'creature';
    return null;
  }
  reserve(job: Job): number {
    const lock = this.refuses(job);
    if (lock) throw new OverBudget(lock, job.what);
    const call = 1 + Math.max(0, ...this.#calls().keys());
    this.#write({ call, at: this.#clock(), state: 'reserved', dollars: job.most, what: job.what, creature: job.creature });
    return call;
  }
  settle(call: number, usage: Usage): number {
    const dollars = costOf(usage);
    this.#write({ call, at: this.#clock(), state: 'paid', dollars, usage });
    return dollars;
  }
  release(call: number, why: string): void {
    this.#write({ call, at: this.#clock(), state: 'free', dollars: 0, why });
  }
}
