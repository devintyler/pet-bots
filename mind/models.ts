// The exact model behind each short name, how it is asked, and what it costs. Settings only know the short names.
import type { ModelName } from '../shared/settings.ts';

// ---- the two things to turn when scenes take too long or read dull ----
// After a change: `node mind/tools/prompts-file.ts`, because PROMPTS.md shows what is sent, and a restart of the game.
// Measured on the real scene prompt, 2026-12-23, seconds for an answer:
//   Haiku      medium: 53 for three scenes, 20 for one.   low: 23 for three, 12 for one.
//   DeepSeek   high: about 80, and 3 of 4 answers ran out of room.   low: 30, and all 4 were good.
/** How long each may think before it answers, for scenes and nights: 'low', 'medium' or 'high'. */
export const THINKING: Record<'haiku' | 'deepseek', Effort> = { haiku: 'medium', deepseek: 'low' };
/** How many scenes are asked for at once, 1 to 5; code takes the one least like the last ones. With 1 there is no choice. */
export const SCENES: number = 3;

export type Effort = 'low' | 'medium' | 'high';
/** Tokens of one call, as both providers report them. */
export type Usage = { input: number; cacheRead: number; cacheWrite: number; output: number };

export type Model = {
  name: string;
  model: string;
  key: 'PETS_CLAUDE_KEY' | 'DEEPSEEK_API_KEY';
  effort: Effort;
  price: Usage; // dollars per million tokens, at the quiet hours
  peak: number; // times that in busy hours
  unsaid: number; // thinking that may come on top of the longest answer, for the worst case
};

// Read on 2026-12-23 from https://platform.claude.com/docs/en/about-claude/pricing and
// https://api-docs.deepseek.com/quick_start/pricing
export const MODELS: Record<ModelName, Model> = {
  haiku: { name: 'Claude Haiku', model: 'claude-haiku-5-5', key: 'PETS_CLAUDE_KEY', effort: THINKING.haiku, price: { input: 0.1, cacheRead: 0.01, cacheWrite: 0.125, output: 0.5 }, peak: 1, unsaid: 0 },
  // Its documentation does not say whether the longest answer includes thinking, so the worst case adds 64,000 tokens.
  deepseek: { name: 'DeepSeek', model: 'deepseek-flash', key: 'DEEPSEEK_API_KEY', effort: THINKING.deepseek, price: { input: 0.15, cacheRead: 0.003, cacheWrite: 0.15, output: 0.6 }, peak: 2, unsaid: 64_000 },
  // The one of the creature test. Asked by `studio/`, not from here; its price is kept with the others.
  opus: { name: 'Claude Opus', model: 'claude-opus-5-6', key: 'PETS_CLAUDE_KEY', effort: 'high', price: { input: 4, cacheRead: 0.2, cacheWrite: 5, output: 20 }, peak: 1, unsaid: 0 },
};

/** DeepSeek's busy hours: 1 to 4 and 6 to 10 UTC, Monday to Friday. (Chinese holidays are quiet; we count them as busy.) */
export function isPeak(at: number): boolean {
  const date = new Date(at), day = date.getUTCDay(), h = date.getUTCHours();
  return day >= 1 && day <= 5 && ((h >= 1 && h < 4) || (h >= 6 && h < 10));
}
export function costOf(who: ModelName, usage: Usage, peak: boolean): number {
  const { price, peak: times } = MODELS[who];
  const sum = (Object.keys(price) as (keyof Usage)[]).reduce((n, k) => n + usage[k] * price[k], 0);
  return (sum / 1e6) * (peak ? times : 1);
}
/** What rereading from the cache saved, compared with paying for every token in full. Negative if storing was in vain. */
export function savedBy(who: ModelName, u: Usage, peak: boolean): number {
  return costOf(who, { input: u.input + u.cacheRead + u.cacheWrite, cacheRead: 0, cacheWrite: 0, output: u.output }, peak) - costOf(who, u, peak);
}
/** The most a call can cost. English has 2.5 to 4 characters per token; this assumes 1.5. Always at the busy price,
 * and as if everything were stored in the cache for an hour (1.6 times the price of storing it for five minutes). */
export function worstCase(who: ModelName, text: string, longest: number): number {
  const m = MODELS[who], most = Math.ceil(text.length / 1.5) + 500;
  return costOf(who, { input: 0, cacheRead: 0, cacheWrite: 1.6 * most, output: longest + m.unsaid }, true);
}
