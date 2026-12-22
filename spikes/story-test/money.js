// The money lock, one for both providers. Before a call its worst case is written to a file and must fit under the
// cap; after the call the real cost replaces it. If the program dies in between, the worst case stays counted.
// (The same idea as in spikes/creature-test/money.js.)
import fs from 'node:fs';
import path from 'node:path';
import { CAP, MAX_TOKENS, MODELS } from './settings.js';

export class OverBudget extends Error {}

export function isPeak(date) {
  const day = date.getUTCDay(),
    h = date.getUTCHours();
  return day >= 1 && day <= 5 && ((h >= 1 && h < 4) || (h >= 6 && h < 10));
}
// usage: {input, cacheRead, cacheWrite, output} in tokens
export function costOf(who, usage, peak = true) {
  const m = MODELS[who],
    sum = Object.keys(m.price).reduce((n, k) => n + (usage[k] || 0) * m.price[k], 0);
  return (sum / 1e6) * (peak ? m.peak : 1);
}
// More tokens than the text can really be: English is about 2.5 to 4 characters per token, and this assumes 1.5.
export const mostTokens = (text) => Math.ceil(text.length / 1.5) + 500;
export const worstCase = (who, text) => costOf(who, { cacheWrite: mostTokens(text), output: MAX_TOKENS + MODELS[who].unsaid });

export class Ledger {
  constructor(file, cap = CAP) {
    this.file = file;
    this.cap = Math.min(cap, CAP); // tests may lower it, nothing can raise it
    this.lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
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
  reserve(what, dollars) {
    if (!(dollars >= 0) || this.spent + dollars > this.cap)
      throw new OverBudget(`"${what}" could cost $${dollars.toFixed(3)}, and $${this.spent.toFixed(3)} of $${this.cap.toFixed(2)} is used`);
    const call = 1 + this.lines.reduce((m, l) => Math.max(m, l.call), 0);
    this.write({ call, what, state: 'reserved', dollars });
    return call;
  }
  settle(call, dollars, usage) {
    this.write({ call, state: 'paid', dollars, usage });
  }
  release(call, why) {
    this.write({ call, state: 'not billed', dollars: 0, why });
  }
}
