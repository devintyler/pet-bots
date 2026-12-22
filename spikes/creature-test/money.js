// The money lock. Before a call its worst case is written to a file and must fit under the cap; after the call the
// real cost replaces it. If the program dies in between, the worst case stays counted.
import fs from 'node:fs';
import path from 'node:path';
import { CAP, MAX_TOKENS, PRICE } from './settings.js';

const M = 1e6;
export class OverBudget extends Error {}

export function costOf(u) {
  return (
    ((u.input_tokens || 0) * PRICE.input +
      (u.cache_creation_input_tokens || 0) * PRICE.cacheWrite +
      (u.cache_read_input_tokens || 0) * PRICE.cacheRead +
      (u.output_tokens || 0) * PRICE.output) /
    M
  );
}

// An image costs one token per 28x28 patch.
export const imageTokens = (w, h) => Math.ceil(w / 28) * Math.ceil(h / 28);

// More tokens than the request can really be: English is about 2.5 characters per token, and this assumes 1.5.
// `sentBack` is what the model wrote in earlier rounds (its hidden thinking is sent back too, and is not in the text).
export function mostInput(request, { images = 0, sentBack = 0 } = {}) {
  let chars = 0;
  const count = (c) => {
    if (typeof c === 'string') chars += c.length;
    else for (const b of c) if (b.type === 'text') chars += b.text.length;
  };
  count(request.system);
  for (const m of request.messages) count(m.content);
  return Math.ceil(chars / 1.5) + images + sentBack + 500;
}
export const worstCase = (inputTokens, maxTokens = MAX_TOKENS) =>
  (inputTokens * PRICE.cacheWrite + maxTokens * PRICE.output) / M;

export class Ledger {
  constructor(file, cap = CAP) {
    this.file = file;
    this.cap = Math.min(cap, CAP); // tests may lower it, nothing can raise it
    this.lines = fs.existsSync(file)
      ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
      : [];
  }
  get spent() {
    const calls = new Map();
    for (const l of this.lines) calls.set(l.call, l.dollars); // the last word on each call counts
    return [...calls.values()].reduce((a, b) => a + b, 0);
  }
  write(line) {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.appendFileSync(this.file, JSON.stringify(line) + '\n');
    this.lines.push(line);
  }
  fits(dollars, keep = 0) {
    return this.spent + dollars + keep <= this.cap;
  }
  // `keep` is money that must stay free for calls that matter more than this one
  reserve(what, dollars, keep = 0) {
    if (!(dollars >= 0) || !this.fits(dollars, keep))
      throw new OverBudget(
        `"${what}" could cost $${dollars.toFixed(2)}; $${this.spent.toFixed(2)} of $${this.cap.toFixed(2)} is used` +
          (keep ? ` and $${keep.toFixed(2)} is kept for later calls` : ''),
      );
    const call = 1 + this.lines.reduce((m, l) => Math.max(m, l.call), 0);
    this.write({ call, what, state: 'reserved', dollars });
    return call;
  }
  settle(call, usage, more = {}) {
    const dollars = costOf(usage);
    this.write({ call, state: 'paid', dollars, usage, ...more });
    return dollars;
  }
  release(call, why) {
    this.write({ call, state: 'not billed', dollars: 0, why });
  }
}
