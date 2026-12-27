// The "To do" page from the server's side: reading the two lists, keeping what the owner sends, and nobody else.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { must } from '../shared/check.ts';
import { TodoNow } from '../shared/todo.ts';
import { makeLife } from './begin.ts';
import { WorldServer } from './server.ts';
import { Store } from './store.ts';
import { readLists, Inbox } from './todo.ts';

const FIXES = `# Fixes

State: \`open\` · \`taken\`

## Bugs
| Id | P | What the owner saw | State |
| --- | --- | --- | --- |
| B2 | P2 | A [link](x.md) and \`code\` and a \\| bar | taken |
| B1 | P1 | First by priority | open |
| B3 | P1 | Already in the game | to try: tap it |

## Improvements
| Id | P | What | State |
| --- | --- | --- | --- |
| I1 | P2 | A sound | open |

## To try
| What | Since |
| --- | --- |
| The new mix | 12-27 |

Confirmed and removed: nothing.
`;
const BACKLOG = `# The list

## To try (features)
| What | Added |
| --- | --- |
| The album | 12-27 |

## Next, in order
| # | P | What |
| --- | --- | --- |
| 1 | P1 | A round |
| 2 | P2 | More |

## Later and ideas (P3, not scheduled)
- The pocket device: a trial
  on the phone.
- A show.

## Upkeep
| P | What |
| --- | --- |
| P3 | Thin the log |
`;

const temp = (t: TestContext) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
};
function docsIn(t: TestContext, fixes = FIXES, backlog = BACKLOG) {
  const folder = temp(t);
  fs.writeFileSync(path.join(folder, 'fixes.md'), fixes);
  fs.writeFileSync(path.join(folder, 'backlog.md'), backlog);
  return folder;
}

test('both lists are read: by priority, with what waits to be tried taken together', (t) => {
  const lists = readLists(docsIn(t));
  assert.deepEqual(lists.problems, []);
  assert.deepEqual(lists.bugs.map((r) => r.id), ['B1', 'B2']);
  assert.equal(lists.bugs[1].text, 'A link and code and a | bar');
  assert.deepEqual(lists.toTry.map((r) => [r.id, r.text]), [['B3', 'Already in the game'], [undefined, 'The new mix'], [undefined, 'The album']]);
  assert.equal(lists.toTry[0].state, 'to try: tap it');
  assert.deepEqual(lists.next.map((r) => r.text), ['A round', 'More']);
  assert.deepEqual(lists.later.map((r) => r.text), ['The pocket device: a trial on the phone.', 'A show.']);
  assert.deepEqual(lists.upkeep, [{ text: 'Thin the log', p: 'P3' }]);
});
test('a file that is missing or cannot be parsed is said, and the rest is still read', (t) => {
  const docs = docsIn(t, FIXES.replace('## Improvements', '## Something else').replace('| First by priority |', '|'));
  fs.rmSync(path.join(docs, 'backlog.md'));
  const lists = readLists(docs);
  assert.deepEqual(lists.bugs.map((r) => r.id), ['B2']);
  assert.equal(lists.problems.length, 3, lists.problems.join('\n'));
  assert.match(lists.problems.join('\n'), /backlog\.md cannot be read/);
  assert.match(lists.problems.join('\n'), /fixes\.md: no “Improvements” part/);
  assert.match(lists.problems.join('\n'), /fixes\.md: 1 row of “Bugs” could not be read/);
});
test('what is sent is one line each, and shows until it is marked as taken in', (t) => {
  const folder = temp(t), clock = { now: Date.UTC(2027, 0, 1, 9) };
  const inbox = new Inbox(folder, () => clock.now);
  assert.deepEqual(inbox.waiting(), { sent: [], problems: [] });
  assert.equal(inbox.add({ kind: 'bug', text: 'one\ntwo' }), '');
  assert.equal(inbox.add({ kind: 'works', item: 'B3' }), '');
  const lines = fs.readFileSync(path.join(folder, 'inbox.jsonl'), 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(lines.map((l) => [l.when, l.kind]), [['2027-01-01T09:00:00.000Z', 'bug'], ['2027-01-01T09:00:00.001Z', 'works']]);
  assert.equal(fs.statSync(path.join(folder, 'inbox.jsonl')).mode & 0o777, 0o600);
  assert.equal(inbox.waiting().sent.length, 2);
  // The design session appends its mark by hand, here without a newline at the end.
  fs.appendFileSync(path.join(folder, 'inbox.jsonl'), '{"kind":"taken","upto":"2027-01-01T09:00:00.000Z"}');
  assert.deepEqual(inbox.waiting().sent.map((s) => s.kind), ['works']);
  assert.equal(inbox.add({ kind: 'idea', text: 'later' }), '');
  assert.deepEqual(inbox.waiting(), { sent: inbox.waiting().sent, problems: [] });
  assert.deepEqual(inbox.waiting().sent.map((s) => s.kind), ['works', 'idea']);
  fs.appendFileSync(path.join(folder, 'inbox.jsonl'), 'not json\n');
  assert.match(inbox.waiting().problems[0], /1 line/);
});
test('the inbox is limited in how fast it takes and how big it gets', (t) => {
  const folder = temp(t), clock = { now: Date.UTC(2027, 0, 1, 9) };
  const inbox = new Inbox(folder, () => clock.now);
  for (let i = 0; i < 10; i++) assert.equal(inbox.add({ kind: 'idea', text: `number ${i}` }), '');
  assert.match(inbox.add({ kind: 'idea', text: 'one too many' }), /minute/);
  clock.now += 61_000;
  assert.equal(inbox.add({ kind: 'idea', text: 'again' }), '');
  fs.appendFileSync(path.join(folder, 'inbox.jsonl'), `${' '.repeat(1_000_000)}\n`);
  assert.match(inbox.add({ kind: 'idea', text: 'no room' }), /full/);
});
test('over the wire: the owner reads and sends; a looker gets nothing; a broken list breaks nothing', async (t) => {
  const folder = temp(t), docs = docsIn(t);
  const store = new Store(folder);
  const server = new WorldServer({ port: 0, address: '127.0.0.1', store, world: makeLife({ now: Date.UTC(2027, 0, 1, 9), seed: 3 }).world, docs });
  const at = `http://127.0.0.1:${await server.start()}`;
  t.after(() => server.stop());
  const owner = { cookie: `pets-owner=${server.door.key}` }, own = { ...owner, origin: at, 'content-type': 'application/json' };
  const send = (word: unknown, headers: Record<string, string> = own) => fetch(`${at}/todo`, { method: 'POST', headers, body: JSON.stringify(word) });
  const now = async () => must(TodoNow, await (await fetch(`${at}/todo`, { headers: owner })).json(), 'the lists');

  const looker = await fetch(`${at}/todo`);
  assert.equal(looker.status, 403);
  assert.doesNotMatch(await looker.text(), /First by priority/);
  assert.equal((await send({ kind: 'bug', text: 'x' }, { origin: at, 'content-type': 'application/json' })).status, 403);
  assert.equal((await send({ kind: 'bug', text: 'x' }, { ...own, origin: 'http://elsewhere' })).status, 403);
  assert.equal((await send({ kind: 'bug', text: '  ' })).status, 400);
  assert.equal((await send({ kind: 'bug', text: 'x'.repeat(501) })).status, 400);
  assert.equal((await send({ kind: 'bug', text: 'x'.repeat(20_000) })).status, 413);
  assert.equal((await send({ kind: 'taken', upto: 'x' })).status, 400);
  assert.ok(!fs.existsSync(path.join(folder, 'inbox.jsonl')));

  assert.deepEqual(await (await send({ kind: 'broken', item: 'B3', text: 'still' })).json(), { ok: true, lines: [] });
  const seen = await now();
  assert.deepEqual(seen.sent.map((s) => [s.kind, s.item, s.text]), [['broken', 'B3', 'still']]);
  assert.equal(seen.bugs[0].id, 'B1');

  fs.writeFileSync(path.join(docs, 'fixes.md'), 'nonsense');
  fs.rmSync(path.join(docs, 'backlog.md'));
  assert.ok((await now()).problems.length > 1);
  assert.equal((await fetch(`${at}/health`, { headers: owner })).status, 200);
  assert.equal((await fetch(`${at}/todo`, { method: 'DELETE', headers: own })).status, 405);
});
