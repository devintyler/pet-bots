// Everything that decides who is asked, how, and what it may cost.
export const CAP = 1; // dollars, for everything this test ever spends, both providers together. No switch raises it.
export const MAX_TOKENS = 16000; // the most one answer can be, thinking included
export const TRIES = 3; // an answer that cannot be played is asked for again, at most this often in all
export const SCENE = { least: 40, most: 72, beats: 8 }; // seconds; beats: fewer than this is not a scene

// Dollars per million tokens, read 2026-12-22 from
// https://platform.claude.com/docs/en/about-claude/pricing and https://api-docs.deepseek.com/quick_start/pricing
export const MODELS = {
  deepseek: {
    name: 'DeepSeek', model: 'deepseek-flash', key: 'DEEPSEEK_API_KEY',
    effort: 'high', // its maker's standard setting
    price: { input: 0.15, cacheRead: 0.003, cacheWrite: 0.15, output: 0.6 },
    peak: 2, // twice the price from 1 to 4 and 6 to 10 UTC on weekdays
    // Its documentation does not say whether max_tokens includes thinking. So the lock also sets aside the 64,000
    // tokens that it may think by default.
    unsaid: 64000,
  },
  haiku: {
    name: 'Claude Haiku', model: 'claude-haiku-5-5', key: 'PETS_CLAUDE_KEY',
    effort: 'medium', // its maker's standard setting
    price: { input: 0.1, cacheRead: 0.01, cacheWrite: 0.125, output: 0.5 },
    peak: 1,
    unsaid: 0,
  },
};
export const KEY_FILE = '/home/devin/Friend/pet-bots/.env';
export const WEB = '/home/devin/Friend/pet-bots/build-web/web/story-test'; // what the server on port 8799 hands out
export const ADDRESS = 'http://192.168.50.92:8799/story-test/';
