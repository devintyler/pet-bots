// The room, the recording player and the live connection, without a browser: with a stage that only takes notes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { must } from '../../shared/check.ts';
import type { Stage } from '../../shared/drawing.ts';
import { FORMAT, Recording } from '../../shared/messages.ts';
import type { News } from '../../shared/messages.ts';
import { Clock } from '../clock.ts';
import { live } from '../link.ts';
import { replay } from '../replay.ts';
import { Room } from '../room.ts';

const star = must(Recording, JSON.parse(fs.readFileSync(new URL('../../shared/examples/recordings/star.json', import.meta.url), 'utf8')), 'star');
const welcome = { ...(star.news[0] as Extract<News, { kind: 'welcome' }>), format: FORMAT }; // as if it had been recorded today

function notingStage() {
  const notes: string[] = [];
  const stage = new Proxy({}, { get: (_, what) => (x: any) => void notes.push(`${String(what)} ${x?.id ?? x?.who ?? x}`) }) as Stage;
  return { stage, notes };
}
function room() {
  const { stage, notes } = notingStage();
  const clock = new Clock(() => 0);
  const events: string[] = [];
  return { notes, events, clock, room: new Room(stage, clock, { together: () => {}, welcome: () => events.push('welcome'), farewell: (c) => events.push(`farewell ${c.id}`), left: (c) => events.push(`left ${c.id}`), act: (a) => events.push(a.do), feel: () => {}, changed: () => {} }) };
}

test('news waits for its moment, whatever the order it came in', () => {
  const { room: r, notes } = room();
  r.hear(welcome);
  notes.length = 0;
  const thing = welcome.things[0];
  const at = welcome.when;
  r.hear({ kind: 'thing', number: 2, when: at + 900, thing });
  r.hear({ kind: 'creature', number: 3, when: at + 100, creature: welcome.creatures[0] });
  r.update(at + 200);
  assert.deepEqual(notes, [`creature ${welcome.creatures[0].id}`]);
  r.update(at + 1000);
  assert.equal(notes.at(-1), `thing ${thing.id}`);
});
test('a second welcome takes away only who has left', () => {
  const { room: r, notes } = room();
  r.hear(welcome);
  notes.length = 0;
  const [stays, left] = welcome.creatures;
  r.hear({ ...welcome, creatures: [stays], acts: [] });
  assert.deepEqual(notes.filter((n) => n.startsWith('gone')), [`gone ${left.id}`]);
  assert.deepEqual([...r.creatures.keys()], [stays.id]);
});

test('after a long pause nothing of what piled up is played: only the next welcome counts', () => {
  const { room: r, notes, events } = room();
  r.hear(welcome);
  for (const n of star.news.slice(1)) r.hear(n);
  notes.length = events.length = 0;
  r.startAfresh();
  for (const n of star.news.slice(1, 5)) r.hear(n); // the old connection still talks
  r.update(welcome.when + 60_000);
  assert.deepEqual([notes, events], [[], []]);
  r.hear(welcome);
  assert.match(notes[0], /^afresh/);
  assert.ok(events.includes('welcome'));
});
test('the page hears when somebody sets off for good, and when it is gone, but not of old goodbyes', () => {
  const { room: r, events } = room(), who = welcome.creatures[0].id;
  r.hear(welcome);
  events.length = 0;
  r.hear({ kind: 'farewell', number: 5000, when: welcome.when + 1000, who });
  r.hear({ kind: 'gone', number: 5001, when: welcome.when + 9000, what: 'creature', id: who });
  r.update(welcome.when + 1100);
  r.update(welcome.when + 9100);
  assert.deepEqual(events, [`farewell ${who}`, `left ${who}`]);
  const late = room();
  late.room.hear(welcome);
  late.events.length = 0;
  late.room.hear({ kind: 'farewell', number: 5000, when: welcome.when + 1000, who });
  late.room.update(welcome.when + 60_000);
  assert.deepEqual(late.events, []);
});
test('a recording plays to its end and starts again, and a looker may do nothing', async () => {
  const heard: News[] = [];
  const queue: { run: () => void; ms: number }[] = [];
  const link = replay(star, { news: (n) => heard.push(n), away: () => {} }, { may: 'look', timer: { set: (run, ms) => queue.push({ run, ms }), stop: () => {} } });
  for (let i = 0; i < star.news.length + 2; i++) queue.shift()!.run();
  assert.equal(heard.length, star.news.length + 1);
  assert.equal(heard.at(-1)!.kind, 'welcome');
  assert.equal((heard[0] as typeof welcome).may, 'look');
  assert.ok(heard.every((n, i) => !i || n.number > heard[i - 1].number));
  assert.equal((await link.tell({ kind: 'poke', who: welcome.creatures[0].id })).ok, false);
  assert.equal((await link.tell({ kind: 'watching', visible: true })).ok, true);
});
test('in a recording, somebody who was put elsewhere walks on from there', async () => {
  const heard: News[] = [];
  const queue: (() => void)[] = [];
  const link = replay(star, { news: (n) => heard.push(n), away: () => {} }, { timer: { set: (run) => queue.push(run), stop: () => {} } });
  queue.shift()!();
  const walk = star.news.find((n) => n.kind === 'act' && n.act.path.length) as Extract<News, { kind: 'act' }>;
  const at = { ...walk.act.path[0], x: walk.act.path[0].x + 0.2 };
  await link.tell({ kind: 'pick-up', who: walk.act.who });
  await link.tell({ kind: 'drop', who: walk.act.who, at });
  while (!heard.some((n) => n.kind === 'act' && n.act.act === walk.act.act)) queue.shift()!();
  const seen = heard.find((n) => n.kind === 'act' && n.act.act === walk.act.act) as typeof walk;
  assert.deepEqual(seen.act.path[0], at);
});

test('the live connection: broken news is passed over, words carry the page, and being away is calm', async () => {
  const saved = { EventSource: globalThis.EventSource, document: globalThis.document, fetch: globalThis.fetch, warn: console.warn };
  let stream: any;
  const sent: any[] = [];
  let down = false;
  Object.assign(globalThis, {
    EventSource: class {
      static CLOSED = 2;
      readyState = 1;
      constructor() {
        stream = this;
      }
      close() {
        this.readyState = 2;
      }
    },
    document: Object.assign(new EventTarget(), { hidden: false }),
    fetch: async (_: string, { body }: { body: string }) => {
      if (down) throw new Error('down');
      sent.push(JSON.parse(body));
      return { json: async () => ({ ok: true }) };
    },
  });
  console.warn = () => {};
  try {
    const heard: News[] = [];
    const away: boolean[] = [];
    const link = live({ news: (n) => heard.push(n), away: (a) => away.push(a) });
    const push = (data: unknown) => stream.onmessage({ data: typeof data === 'string' ? data : JSON.stringify(data) });
    assert.equal((await link.tell({ kind: 'poke', who: 'beware' })).ok, false); // nobody there yet
    push(welcome);
    push('{ broken');
    push({ kind: 'act', number: 5 });
    push({ kind: 'gone', number: 6, when: welcome.when, what: 'thing', id: welcome.things[0].id });
    push({ kind: 'gone', number: 6, when: welcome.when, what: 'thing', id: welcome.things[0].id }); // twice
    assert.deepEqual(heard.map((n) => n.kind), ['welcome', 'gone']);
    await link.tell({ kind: 'poke', who: 'beware' });
    assert.deepEqual(sent, [{ kind: 'watching', visible: true, active: true, page: 'page-1' }, { kind: 'poke', who: 'beware', page: 'page-1' }]);
    down = true;
    stream.onerror();
    assert.equal((await link.tell({ kind: 'poke', who: 'beware' })).ok, false);
    stream.onopen();
    assert.deepEqual(away, [false, true, false]);
    link.close();
  } finally {
    const { warn, ...rest } = saved;
    Object.assign(globalThis, rest);
    console.warn = warn;
  }
});
