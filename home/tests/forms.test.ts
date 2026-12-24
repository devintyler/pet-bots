// Second eggs and wardrobes on the page, as far as they can be tried without a browser: the preview, the room, and the sentences.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { must } from '../../shared/check.ts';
import type { Stage } from '../../shared/drawing.ts';
import { ORIGINAL } from '../../shared/forms.ts';
import { Recording } from '../../shared/messages.ts';
import type { News } from '../../shared/messages.ts';
import { Clock } from '../clock.ts';
import { aboutEgg, formName, inAbout, whoChose } from '../forms-words.ts';
import { replay } from '../replay.ts';
import { Room } from '../room.ts';

const preview = must(Recording, JSON.parse(fs.readFileSync(new URL('../recordings/forms.json', import.meta.url), 'utf8')), 'forms');
const start = preview.news[0].when, find = <K extends News['kind']>(kind: K) => preview.news.filter((n): n is Extract<News, { kind: K }> => n.kind === kind);
function room() {
  const notes: string[] = [], left: string[] = [];
  const stage = new Proxy({}, { get: (_, what) => (x: any, y: any) => void notes.push(`${String(what)} ${x?.id ?? x} ${y?.id ?? ''}`.trim()) }) as Stage;
  const none = () => {};
  return { notes, left, room: new Room(stage, new Clock(() => 0), { together: none, welcome: none, farewell: none, left: (c) => left.push(c.id), act: none, feel: none, changed: none }) };
}

test('the preview shows all of it: wrapped up, ready, out again and asked about, and two that match', () => {
  const [wrap] = find('wrap'), [hatch] = find('hatch'), wardrobes = find('wardrobe');
  assert.equal(wrap.who, 'thunderpuff');
  assert.equal(hatch.creature.id, 'thunderpuff');
  assert.ok(find('egg').some((n) => n.egg.ready && n.egg.of?.who === 'thunderpuff'));
  assert.notDeepEqual(hatch.creature.record, find('welcome')[0].creatures.find((c) => c.id === 'thunderpuff')!.record);
  assert.deepEqual(wardrobes.map((n) => [n.wardrobe.who, !!n.wardrobe.asks]), [['thunderpuff', true], ['steepwell', false], ['selvedge', false]]);
  assert.ok(preview.news.at(-1)!.when - start < 5 * 60_000, 'short enough to watch');
});
test('whoever wraps itself up is not gone: its egg says who is in there', () => {
  const { room: r, notes, left } = room(), [wrap] = find('wrap'), [hatch] = find('hatch');
  for (const n of preview.news) r.hear(n);
  r.update(wrap.when + 1);
  assert.ok(!r.creatures.has('thunderpuff') && r.eggs.get(wrap.egg.id)?.of?.name === 'Thunderpuff');
  assert.ok(notes.includes(`wrap thunderpuff ${wrap.egg.id}`));
  assert.ok(!notes.includes('gone thunderpuff') && !left.length);
  r.update(hatch.when + 60_000);
  assert.ok(r.creatures.has('thunderpuff') && !r.eggs.size);
  assert.equal(r.wardrobes.get('thunderpuff')!.forms.length, 2);
});
test('a page that missed the moment finds the egg, and nobody walks off', () => {
  const { room: r, notes } = room(), [first] = find('welcome'), [wrap] = find('wrap');
  r.hear(first);
  r.hear({ ...first, creatures: first.creatures.filter((c) => c.id !== 'thunderpuff'), eggs: [wrap.egg], acts: [] });
  assert.ok(notes.includes(`wrap thunderpuff ${wrap.egg.id}`) && !notes.includes('gone thunderpuff'));
});
test('in the preview one can try the wardrobe and the question', async () => {
  const heard: News[] = [], queue: (() => void)[] = [];
  const link = replay(preview, { news: (n) => heard.push(n), away: () => {} }, { timer: { set: (run) => queue.push(run), stop: () => {} } });
  while (!heard.some((n) => n.kind === 'wardrobe')) queue.shift()!();
  const last = () => { const w = heard.findLast((n) => n.kind === 'wardrobe')!, c = heard.findLast((n) => n.kind === 'creature')!; return { wardrobe: w.wardrobe, record: c?.creature.record }; };
  const form = last().wardrobe.wears;
  assert.ok((await link.tell({ kind: 'answer-form', who: 'thunderpuff', keep: false })).ok);
  assert.deepEqual([last().wardrobe.wears, last().wardrobe.asks, last().wardrobe.forms[1].declined], [ORIGINAL, undefined, true]);
  assert.deepEqual(last().record, last().wardrobe.forms[0].record);
  assert.ok((await link.tell({ kind: 'wear', who: 'thunderpuff', form })).ok);
  assert.deepEqual([last().wardrobe.wears, last().wardrobe.by], [form, 'owner']);
  assert.equal((await link.tell({ kind: 'wear', who: 'beware', form })).ok, false);
});
test('the sentences: roughly when, and who has chosen', () => {
  assert.equal(inAbout(30_000), 'any moment now');
  assert.equal(inAbout(10 * 60_000), 'in about 10 minutes');
  assert.equal(inAbout(70 * 60_000), 'in about an hour');
  assert.equal(inAbout(20 * 3_600_000), 'in about 20 hours');
  assert.equal(inAbout(72 * 3_600_000), 'in about 3 days');
  const [wrap] = find('wrap'), pair = find('wardrobe')[1].wardrobe;
  assert.match(aboutEgg(wrap.egg, wrap.when, true), /Thunderpuff has wrapped itself up/);
  assert.match(aboutEgg({ ...wrap.egg, ready: true }, wrap.when, true), /Tap/);
  assert.ok(!aboutEgg({ ...wrap.egg, ready: true }, wrap.when, false).includes('Tap'), 'a visitor cannot');
  assert.equal(formName(pair.forms[1]), 'Matches Selvedge');
  assert.equal(formName({ ...pair.forms[1], ended: true }), 'When it matched Selvedge');
  assert.match(whoChose(pair, start), /for as long as it matches Selvedge/);
  assert.match(whoChose({ ...pair, by: 'owner', until: start + 3 * 86_400_000 }, start), /You chose this.*3 days/);
});
