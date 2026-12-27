// The "To do" page of the admin panel, the server's side: reads the two lists in docs/ as they are now, and keeps what the
// owner sends back in data/inbox.jsonl. The game never writes the docs files; the design session takes the inbox into them.
//
// What the owner types is theirs: it goes into that one file and back to their page, and nowhere else. Not into a log, an
// event, or anything a model is told.
import fs from 'node:fs';
import path from 'node:path';
import { SENT_KINDS, SENT_MOST } from '../shared/todo.ts';
import type { Sent, TodoItem, TodoNow, TodoWord } from '../shared/todo.ts';

export const DOCS = path.resolve(import.meta.dirname, '../docs'); // of the checkout the server runs from

const PER_MINUTE = 10;
const MOST_BYTES = 1_000_000; // of the whole inbox: a few thousand lines

// ---- the lists -------------------------------------------------------------------------------------------------------

type Lists = Omit<TodoNow, 'sent'>;

/** Read afresh every time it is asked, so a change in the files shows without a restart. Never throws. */
export function readLists(folder: string): Lists {
  const lists: Lists = { bugs: [], improvements: [], toTry: [], next: [], later: [], upkeep: [], problems: [] };
  const read = (name: string, take: (part: Part) => void) => {
    let text: string;
    try {
      text = fs.readFileSync(path.join(folder, name), 'utf8');
    } catch {
      lists.problems.push(`docs/${name} cannot be read.`);
      return;
    }
    // The parts of a file are told apart by their "## " headings.
    const parts = text.split(/^## /m).slice(1).map((p) => p.split('\n'));
    take((title, list) => {
      const lines = parts.find((p) => p[0].startsWith(title))?.slice(1);
      if (!lines) return void lists.problems.push(`docs/${name}: no “${title}” part was found.`);
      const { rows, bad } = list ? bullets(lines) : table(lines);
      if (bad) lists.problems.push(`docs/${name}: ${bad} ${bad === 1 ? 'row' : 'rows'} of “${title}” could not be read.`);
      return rows;
    });
  };
  const toTry: TodoItem[] = [];
  /** A fix whose state says "to try" waits for the owner, so it moves over there. */
  const fixes = (rows: TodoItem[] = []) => {
    const waits = (r: TodoItem) => /^to try/i.test(r.state ?? '');
    toTry.push(...rows.filter(waits));
    return byPriority(rows.filter((r) => !waits(r)));
  };
  read('fixes.md', (part) => {
    lists.bugs = fixes(part('Bugs'));
    lists.improvements = fixes(part('Improvements'));
    lists.toTry.push(...(part('To try') ?? []));
  });
  read('backlog.md', (part) => {
    lists.toTry.push(...(part('To try') ?? []));
    lists.next = part('Next') ?? [];
    lists.later = part('Later', true) ?? [];
    lists.upkeep = byPriority(part('Upkeep') ?? []);
  });
  lists.toTry.unshift(...byPriority(toTry));
  return lists;
}
/** Gives the rows of the part with that heading, or nothing if the part is not there. */
type Part = (title: string, bulleted?: boolean) => TodoItem[] | undefined;

const byPriority = (rows: TodoItem[]) => [...rows].sort((a, b) => (a.p ?? 'P9').localeCompare(b.p ?? 'P9'));
/** Markdown as plain words, and short enough for the format. */
const plain = (text: string, most: number) => text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '').trim().slice(0, most).trim();

/** The first table of a part. Which column is which is told by the header: the one with the words begins with "What". */
function table(lines: string[]): { rows: TodoItem[]; bad: number } {
  const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.replaceAll('\\|', '|').trim());
  const [header, , ...body] = lines.filter((l) => l.trim().startsWith('|')).map(cells);
  const what = header?.findIndex((h) => h.startsWith('What')) ?? -1;
  if (what < 0) return { rows: [], bad: 1 };
  const rows: TodoItem[] = [];
  let bad = 0;
  for (const row of body) {
    const of = (name: string, most: number) => plain(row[header.indexOf(name)] ?? '', most) || undefined;
    // An item is answered by its id, or else by its words: those must fit into what can be sent.
    const id = of('Id', 12), text = plain(row[what] ?? '', header.includes('Since') || header.includes('Added') ? SENT_MOST : 2000);
    if (row.length !== header.length || !text) {
      bad++;
      continue;
    }
    const p = of('P', 12), state = of('State', 300), since = of('Since', 40) ?? of('Added', 40);
    rows.push({ text, ...(id && { id }), ...(p && { p }), ...(state && { state }), ...(since && { since }) });
  }
  return { rows: rows.slice(0, 500), bad };
}
/** The "- " list of a part. An indented line goes on where the one above stopped. */
function bullets(lines: string[]): { rows: TodoItem[]; bad: number } {
  const found: string[] = [];
  for (const line of lines) {
    if (line.startsWith('- ')) found.push(line.slice(2));
    else if (/^\s+\S/.test(line) && found.length) found[found.length - 1] += ` ${line.trim()}`;
  }
  return { rows: found.map((t) => ({ text: plain(t, 2000) })).filter((r) => r.text).slice(0, 500), bad: 0 };
}

// ---- the inbox -------------------------------------------------------------------------------------------------------

/**
 * One JSON object a line, only ever added to:
 *   {"when":"2027-01-01T09:00:00.000Z","kind":"bug","text":"…"}      also "idea"; "works" and "broken" have "item"
 *   {"kind":"taken","upto":"2027-01-01T09:00:00.000Z"}               written by hand: all up to then is in the lists
 */
export class Inbox {
  private file: string;
  private clock: () => number;
  private lately: number[] = []; // when the last few were taken
  constructor(folder: string, clock: () => number) {
    this.file = path.join(folder, 'inbox.jsonl');
    this.clock = clock;
  }
  private read(): { text: string; lines: Record<string, unknown>[]; bad: number } {
    let text = '';
    try {
      text = fs.readFileSync(this.file, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    const lines: Record<string, unknown>[] = [];
    let bad = 0;
    for (const line of text.split('\n')) {
      if (!line.trim()) continue;
      try {
        const value = JSON.parse(line);
        if (typeof value?.kind !== 'string') bad++;
        else lines.push(value);
      } catch {
        bad++;
      }
    }
    return { text, lines, bad };
  }
  /** What was sent after the newest "taken" mark. */
  waiting(): { sent: Sent[]; problems: string[] } {
    let found;
    try {
      found = this.read();
    } catch {
      return { sent: [], problems: ['What you have sent cannot be read (data/inbox.jsonl).'] };
    }
    const upto = Math.max(0, ...found.lines.filter((l) => l.kind === 'taken').map((l) => Date.parse(String(l.upto)) || 0));
    const words = (value: unknown) => (typeof value === 'string' && value.trim() ? value.slice(0, SENT_MOST) : undefined);
    const sent = found.lines.flatMap((l): Sent[] => {
      const kind = SENT_KINDS.find((k) => k === l.kind), when = words(l.when);
      if (!kind || !when || !(Date.parse(when) > upto)) return [];
      const text = words(l.text), item = words(l.item);
      return [{ when: when.slice(0, 40), kind, ...(text && { text }), ...(item && { item }) }];
    });
    return { sent: sent.slice(-500), problems: found.bad ? [`${found.bad} ${found.bad === 1 ? 'line' : 'lines'} of data/inbox.jsonl could not be read.`] : [] };
  }
  /** Adds one line. Gives '' if it did, and otherwise why not. */
  add(word: TodoWord): string {
    const now = this.clock();
    this.lately = this.lately.filter((t) => now - t < 60_000);
    if (this.lately.length >= PER_MINUTE) return `That is ${PER_MINUTE} in one minute. Wait a moment and send it again.`;
    const { text, lines } = this.read();
    // Two lines never have the same time, and a later one is never earlier: a "taken" mark names a line by its time.
    const last = Math.max(0, ...lines.map((l) => Date.parse(String(l.when)) || 0));
    const line = JSON.stringify({ when: new Date(Math.max(now, last + 1)).toISOString(), ...word });
    const added = `${text && !text.endsWith('\n') ? '\n' : ''}${line}\n`; // a mark written by hand may lack the newline
    if (Buffer.byteLength(text) + Buffer.byteLength(added) > MOST_BYTES) return 'The inbox is full. The design session has to empty data/inbox.jsonl.';
    fs.appendFileSync(this.file, added, { mode: 0o600 });
    this.lately.push(now);
    return '';
  }
}
