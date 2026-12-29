# Working Notes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sessions keep a working note per piece of work and get it back after compaction, so the window can be 400k.

**Architecture:** One dependency-free script, `tools/notes-hook.ts`, serves all the hooks; it finds the session's note from the transcript. A skill holds the writing rules.

**Tech Stack:** TypeScript run directly by Node 22 (`erasableSyntaxOnly`), `node:test`, Claude Code hooks (2.1.351).

**Spec:** `docs/superpowers/specs/2026-12-28-working-notes-design.md`

## Global Constraints
- Notes: `docs/notes/<topic>.md`, own words, no quotes, no real names.
- Window: 400,000. Reminder: 320,000. Note limit: 9,500 characters (the spec's 10,000 is the cap on a hook's whole output, so the header needs room).
- This project only: never edit `~/.claude/settings.json`.
- A hook never breaks a session: any error means no output and exit 0.
- No paid API calls. Run test sessions with `env -u ANTHROPIC_API_KEY`.

## Review Focus
1. Transcript missing, or with a half-written last line (it is written late): no crash, no output.
2. A session that only read a note (a fresh agent taking over): that note comes back.
3. A subagent's writes (`isSidechain`): they do not change which note is the session's.
4. The note was deleted or archived: say so by path, do not fail.
5. The reminder after a compaction: it can fire again on the next climb.

---

### Task 1: The hook script

**Files:**
- Create: `tools/notes-hook.ts`
- Test: `tools/notes-hook.test.ts`

**Interfaces (Produces):**
- `findNote(transcript: string): string | null` — path of the last note written (`Write`/`Edit`), else the last one read (`Read`). A note is a path matching `/docs/notes/<name>.md`, not `README.md`. Skips sidechain and unparsable lines.
- `contextTokens(transcript: string): number` — `input_tokens + cache_read_input_tokens + cache_creation_input_tokens` of the last non-sidechain assistant `usage`; 0 if none.
- `afterCompact(notePath: string | null, note: string | null): string`
- `beforeCompact(notePath: string | null): string`
- `reminder(tokens: number, reminded: boolean): { text: string | null; reminded: boolean }`
- `NOTE_LIMIT = 9500`, `REMIND_AT = 320_000`
- CLI: `node tools/notes-hook.ts after-compact | before-compact | remind`, hook JSON (`session_id`, `transcript_path`, `hook_event_name`) on stdin.

- [ ] **Step 1: Write the failing tests**

```ts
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
```

- [ ] **Step 2:** Run `npm run check -- tools/notes-hook.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** CLI part, only when run directly:
  - `after-compact` and `before-compact` print their function's text.
  - `remind` reads only the last 512 KB of the transcript, keeps `reminded` in `<os.tmpdir()>/pet-notes-<session_id>`, and prints `{"hookSpecificOutput":{"hookEventName":<hook_event_name>,"additionalContext":<text>}}` only when there is text.
  - Everything sits in one `try` that ends in exit 0.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Pipe `{}` and `{"transcript_path":"/nonexistent","session_id":"x"}` into each mode. Expected: exit 0 and no stack trace.
- [ ] **Step 6:** Commit.

### Task 2: The skill, the pointers and the hooks

**Files:**
- Create: `.claude/skills/notes/SKILL.md`, `.claude/settings.json`
- Modify: `CLAUDE.md` ("Read first"), `docs/README.md` ("When you need it" table), `docs/handoff.md` ("How the owner likes to work")

- [ ] **Step 1: Write the skill** (`name: notes`; description: "Use when a discovery talk settles, the owner decides or changes something, work is about to go to a builder, a reminder says the context is large, or when taking over work that has a note."). Body: the spec's "The note" section, with the limit 9,500, these five headings, and "write notes with Write or Edit, not a shell command, or the hooks cannot find them".
  - `## Why` · `## Learned` · `## Decisions` · `## Rejected` · `## Where it stands`
- [ ] **Step 2: One line each in the three documents:** keep a working note (`notes` skill) for any work longer than a quick task; to take over work, read its note in `docs/notes/`.
- [ ] **Step 3: Write `.claude/settings.json`** with `hooks` only (no window yet), each command `node "$CLAUDE_PROJECT_DIR"/tools/notes-hook.ts <mode>`: `SessionStart` matcher `compact` → `after-compact`; `PreCompact` → `before-compact`; `UserPromptSubmit` and `PostToolUse` → `remind`.
- [ ] **Step 4:** `npm run check`. Expected: PASS. Commit.

### Task 3: Prove it in a real session, then set up the trial

**Files:**
- Create: `.claude/settings.local.json` (in the trial checkout, not committed)
- Modify: the spec, "To check while building"

- [ ] **Step 1:** From this worktree, `env -u ANTHROPIC_API_KEY claude -p` a prompt that writes `docs/notes/probe.md` containing a random word; then `claude -p "/compact" --resume <id>`; then ask, with no tools allowed, for the word. Expected: the word, and the transcript shows the hook's output after the compaction. If not, stop and report: the design rests on this.
- [ ] **Step 2:** Set `{"env":{"CLAUDE_CODE_AUTO_COMPACT_WINDOW":"400000"}}` in `.claude/settings.local.json`, run `claude -p "/context"` with the same env scrub. Expected: a 400k window despite the 1M in user settings. Run once without the file to see the difference.
- [ ] **Step 3:** In a scratch copy of a probe transcript, raise the last usage over 320,000 and run `remind` twice. Expected: text, then nothing.
- [ ] **Step 4:** Delete the probe note, record the three results in the spec, commit.
- [ ] **Step 5:** Tell the owner how to start the trial (window file in the checkout where the design chat runs) and the pass test from the spec. Only after a pass, move the `env` line into `.claude/settings.json`.
