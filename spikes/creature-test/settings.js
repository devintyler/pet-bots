// Everything that decides what is asked and what it may cost.
export const MODEL = 'claude-opus-5-6';
export const EFFORT = 'high'; // how long it may think; the records it is compared with were not rushed either
export const MAX_TOKENS = 12000; // the most one answer (thinking included) can be
export const LOOKS = 3; // rounds of looking, at most
export const PER_GROUP = 12;
export const CAP = 8; // dollars, for everything this test ever spends. There is no switch to raise it.

// Dollars per million tokens. https://platform.claude.com/docs/en/about-claude/pricing, read 2026-12-22.
export const PRICE = { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 };

export const KEY_FILE = '/home/devin/Friend/pet-bots/.env';
export const KEY_NAME = 'PETS_CLAUDE_KEY';
