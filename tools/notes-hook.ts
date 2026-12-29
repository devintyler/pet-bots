// Claude Code hooks for working notes (docs/notes/, the `notes` skill): hand a session's note back after compaction,
// tell the summary what to keep, and remind it to bring the note up to date before the window fills.
// Which note is whose is read from the transcript, so no session has to register one.
// A hook must never break a session: anything unexpected ends in silence.
import { closeSync, existsSync, fstatSync, openSync, readFileSync, readSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const NOTE_LIMIT = 9500; // a hook's output is cut at 10,000 characters, and the note needs a line above it
export const REMIND_AT = 320_000;

/** The transcript's main-thread lines. It is written late, so the last line may be half there. */
function* entries(transcript: string): Generator<any> {
  for (const line of transcript.split('\n')) {
    let entry;
    try { entry = JSON.parse(line); } catch { continue; }
    if (entry && !entry.isSidechain) yield entry;
  }
}

/** The last note this session wrote, or else the last one it read (a fresh session taking one over). */
export function findNote(transcript: string): string | null {
  let written: string | null = null;
  let read: string | null = null;
  for (const entry of entries(transcript)) {
    const content = entry.message?.content;
    if (entry.type !== 'assistant' || !Array.isArray(content)) continue;
    for (const block of content) {
      const path = block.type === 'tool_use' ? block.input?.file_path : null;
      if (typeof path !== 'string' || !/\/docs\/notes\/[^/]+\.md$/.test(path) || path.endsWith('/README.md')) continue;
      if (block.name === 'Write' || block.name === 'Edit') written = path;
      else if (block.name === 'Read') read = path;
    }
  }
  return written ?? read;
}

export function contextTokens(transcript: string): number {
  let tokens = 0;
  for (const entry of entries(transcript)) {
    const usage = entry.message?.usage;
    if (entry.type !== 'assistant' || !usage) continue;
    tokens = (usage.input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0);
  }
  return tokens;
}

export function afterCompact(notePath: string | null, note: string | null): string {
  if (!notePath) {
    return 'This session has no working note. If the work is longer than a quick task, start one now (notes skill).';
  }
  if (note === null) return `This session's working note was ${notePath}, which is not there now (moved or archived?).`;
  if (note.length > NOTE_LIMIT) {
    return `Read your working note now: ${notePath}. It is over ${NOTE_LIMIT} characters, so it is not shown here. `
      + 'Read it whole, then cut it down (notes skill).';
  }
  return `Your working note, ${notePath}. It holds the reasons and decisions behind this work:\n\n${note}`;
}

export function beforeCompact(notePath: string | null): string {
  return 'In the summary keep the reason behind each piece of open work, what was decided or rejected and why, '
    + `and what comes next.${notePath ? ` The working note is ${notePath}: keep that path.` : ''}`;
}

export function reminder(tokens: number, reminded: boolean): { text: string | null; reminded: boolean } {
  if (tokens < REMIND_AT) return { text: null, reminded: false };
  if (reminded) return { text: null, reminded: true };
  return {
    text: `The context is at about ${Math.round(tokens / 1000)}k and will be compacted soon. Bring your working note up to `
      + 'date now (notes skill): read it whole, fix what no longer holds, add what is missing.',
    reminded: true,
  };
}

/** The end of a file: the reminder runs after every tool call, and transcripts grow to many megabytes. */
function tail(path: string, bytes: number): string {
  const file = openSync(path, 'r');
  try {
    const size = fstatSync(file).size;
    const buffer = Buffer.alloc(Math.min(size, bytes));
    readSync(file, buffer, 0, buffer.length, size - buffer.length);
    return buffer.toString('utf8');
  } finally {
    closeSync(file);
  }
}

function run(mode: string | undefined): void {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  // Hooks also fire inside subagents, under the session's own id. The note and its reminder are the main session's.
  if (input.agent_id) return;
  const path: string = input.transcript_path;
  if (mode === 'remind') {
    const tokens = contextTokens(tail(path, 512 * 1024));
    if (tokens === 0) return; // no usage in the tail says nothing about the size
    const marker = join(tmpdir(), `pet-notes-${String(input.session_id).replace(/[^\w-]/g, '')}`);
    const before = existsSync(marker);
    const { text, reminded } = reminder(tokens, before);
    if (reminded && !before) writeFileSync(marker, '');
    if (!reminded && before) rmSync(marker);
    if (text) {
      console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: input.hook_event_name, additionalContext: text } }));
    }
    return;
  }
  const notePath = findNote(readFileSync(path, 'utf8'));
  if (mode === 'before-compact') console.log(beforeCompact(notePath));
  if (mode === 'after-compact') {
    console.log(afterCompact(notePath, notePath && existsSync(notePath) ? readFileSync(notePath, 'utf8') : null));
  }
}

if (import.meta.main) {
  try {
    run(process.argv[2]);
  } catch {
    // silence: see the top of the file
  }
}
