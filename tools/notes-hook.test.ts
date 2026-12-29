import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findNote, contextTokens, afterCompact, beforeCompact, reminder, NOTE_LIMIT, REMIND_AT } from './notes-hook.ts';

const tool = (name: string, file_path: string, extra = {}) =>
  JSON.stringify({ type: 'assistant', ...extra, message: { content: [{ type: 'tool_use', name, input: { file_path } }] } });
const usage = (n: number, extra = {}) =>
  JSON.stringify({ type: 'assistant', ...extra, message: { content: [], usage: { input_tokens: 1, cache_read_input_tokens: n, cache_creation_input_tokens: 2 } } });

test('the last written note wins over a later read', () => {
  const t = [tool('Write', '/r/docs/notes/a.md'), tool('Edit', '/r/docs/notes/b.md'), tool('Read', '/r/docs/notes/c.md')].join('\n');
  assert.equal(findNote(t), '/r/docs/notes/b.md');
});

test('a note only read is found; README, sidechains and broken lines are not', () => {
  const t = [tool('Read', '/r/docs/notes/a.md'), tool('Write', '/r/docs/notes/README.md'),
    tool('Write', '/r/docs/notes/s.md', { isSidechain: true }), '{"type":"assis'].join('\n');
  assert.equal(findNote(t), '/r/docs/notes/a.md');
  assert.equal(findNote(''), null);
});

test('context is the last main-thread usage', () => {
  assert.equal(contextTokens([usage(10), usage(100), usage(999, { isSidechain: true }), '{"x'].join('\n')), 103);
  assert.equal(contextTokens(''), 0);
});

test('the note is handed back whole, or pointed at', () => {
  const p = '/r/docs/notes/a.md';
  assert.match(afterCompact(p, 'why: because'), /why: because/);
  const big = afterCompact(p, 'x'.repeat(NOTE_LIMIT + 1));
  assert.ok(big.includes(p) && big.length < 1000 && /over/i.test(big));
  assert.ok(afterCompact(p, 'x'.repeat(NOTE_LIMIT)).length <= 10_000);
  assert.ok(afterCompact(p, null).includes(p));
  assert.match(afterCompact(null, null), /notes skill/);
});

test('the summary is told to keep the path and the reasons', () => {
  const s = beforeCompact('/r/docs/notes/a.md');
  assert.ok(s.includes('/r/docs/notes/a.md') && /reason/i.test(s));
});

test('one reminder per climb', () => {
  assert.equal(reminder(REMIND_AT - 1, false).text, null);
  const first = reminder(REMIND_AT, false);
  assert.ok(first.text && first.reminded);
  assert.equal(reminder(REMIND_AT + 5000, true).text, null);
  assert.equal(reminder(50_000, true).reminded, false);
});
