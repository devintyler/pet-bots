// Second eggs and wardrobes on the page, as far as they can be tried without a browser: the preview, the room, and the sentences.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { must } from '../../shared/check.ts';
import type { Stage } from '../../shared/drawing.ts';
import { ORIGINAL } from '../../shared/forms.ts';
import { AIMS, Recording } from '../../shared/messages.ts';
import type { News } from '../../shared/messages.ts';
import { Place } from '../../shared/place.ts';
import { Clock } from '../clock.ts';
import { Eye } from '../eye.ts';
import { AIM_SIGNS, aimShows, signNow } from '../aim-signs.ts';
import { aboutEgg, formName, inAbout, whoChose } from '../forms-words.ts';
import { whirlNotes } from '../music.ts';
import { noticesNow } from '../notices-words.ts';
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
test('it keeps its name while it is an egg, and the page knows which egg to show for it (B63)', () => {
  const { room: r } = room(), [wrap] = find('wrap'), [hatch] = find('hatch');
  for (const n of preview.news) r.hear(n);
  r.update(wrap.when - 1);
  assert.equal(r.eggOf('thunderpuff'), null);
  r.update(wrap.when + 1);
  assert.deepEqual([r.nameOf('thunderpuff'), r.eggOf('thunderpuff')], ['Thunderpuff', wrap.egg.id]);
  r.update(hatch.when + 1); // it has its name back already, but still no face: it is coming out of that egg
  assert.deepEqual([r.nameOf('thunderpuff'), r.eggOf('thunderpuff')], [hatch.creature.record.name, wrap.egg.id]);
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
test('the signs: fifteen seconds ahead, counting down, and never when it is over', () => {
  const { room: r } = room(), calls = find('ceremony'), [wrap] = find('wrap'), [hatch] = find('hatch');
  const at = (time: number, owner = true) => (r.update(time), noticesNow(r, time, owner)), texts = (time: number, owner = true) => at(time, owner).map((n) => n.text);
  for (const n of preview.news) r.hear(n);
  assert.deepEqual(texts(start + 1000), []);
  const { begins } = calls[0].ceremony;
  assert.deepEqual(at(begins - 14_500).map((n) => [n.text, n.soon]), [['Thunderpuff is about to wrap itself up', 15]]);
  assert.equal(at(begins - 900)[0].soon, 1);
  assert.deepEqual(texts(wrap.when + 15_000), []);
  const ready = find('egg').find((n) => n.egg.ready)!;
  assert.deepEqual(texts(ready.when + 100, false), [], 'a visitor cannot open it');
  assert.deepEqual(texts(ready.when + 100), ['Thunderpuff is ready to come out']);
  assert.deepEqual(texts(hatch.when - 500), ['Thunderpuff is coming out!']);
  const key = at(hatch.when - 500)[0].key;
  assert.equal(at(hatch.when + 500)[0].key, key, 'one sign for all of it');
  const whirl = calls.findLast((n) => n.ceremony.whirl)!.ceremony, first = calls.find((n) => n.ceremony.what === 'matching')!;
  assert.ok(whirl.whirl!.starts - first.when > 14_000, 'the live world tells it ahead too: the preview is made by it');
  assert.deepEqual(at(whirl.whirl!.starts - 10_000).map((n) => [n.text, n.soon! >= 9 && n.soon! <= 11]), [['Steepwell and Selvedge are up to something', true]]);
  assert.deepEqual(at(whirl.whirl!.starts + 2000).map((n) => [n.text, n.soon]), [['Something is happening with Steepwell and Selvedge!', undefined]]);
  assert.deepEqual(texts(whirl.whirl!.ends + 1), []);
});
test('an upright phone goes back far enough to see both, and knows what is outside of its narrow picture', () => {
  const deep = must(Place, JSON.parse(fs.readFileSync(new URL('../places/glade-deep.json', import.meta.url), 'utf8')), 'deep');
  for (const [w, h] of [[390, 844], [1280, 720]]) {
    const eye = new Eye();
    eye.shape(w, h);
    eye.place(deep);
    eye.jump(-4);
    assert.ok(eye.sees(-4) && !eye.sees(8) && !eye.sees(100));
    eye.show(3, 0.95, Math.max(6.5, eye.farFor(3.6)));
    for (let i = 0; i < 200; i++) eye.update(0.05, null);
    assert.ok(eye.sees(3 - 1.4) && eye.sees(3 + 1.4), `${w}`);
  }
});
test('the music for two who whirl follows the ceremony: it swells, gathers to a sweep, and opens wide when they match', () => {
  for (const swaps of [12.86, 6.9, 22.5]) {
    const notes = whirlNotes(swaps), before = notes.filter((n) => n.at < swaps), at = notes.filter((n) => n.at === swaps);
    assert.ok(notes.every((n) => n.at >= 0 && n.long > 0 && n.loud > 0 && n.loud < 0.4 && n.key > 20 && n.key < 110 && Math.abs(n.side) <= 1));
    const sweep = before.filter((n) => n.sound === 'harp' && n.at > swaps - 1.4);
    assert.ok(sweep.length >= 20 && sweep.at(-1)!.key > sweep[0].key + 30);
    assert.ok(at.filter((n) => n.sound === 'strings').length >= 8 && at.every((n) => n.sound !== 'harp'));
    const span = (some: typeof notes) => Math.max(...some.map((n) => n.key)) - Math.min(...some.map((n) => n.key));
    const chord = (when: number) => span(notes.filter((n) => n.at === when && n.sound === 'strings'));
    assert.ok(chord(swaps) > 40 && before.filter((n) => n.sound === 'strings').every((n) => chord(n.at) < 30), 'it opens wide');
    assert.ok(Math.max(...notes.map((n) => n.at + n.long)) > swaps + 9, 'it hangs in the air');
  }
});
test('a thought when it sets off, once more on a very long way, and none when it is there', () => {
  assert.ok(aimShows(0, 6000, 100) && !aimShows(0, 6000, 3300) && !aimShows(0, 6000, 6000) && !aimShows(0, 6000, -10));
  assert.ok(aimShows(0, 20_000, 1000) && !aimShows(0, 20_000, 5000) && aimShows(0, 20_000, 11_000) && !aimShows(0, 20_000, 15_000));
  for (const sign of AIMS) assert.ok(AIM_SIGNS[sign].startsWith('<'));
  // an egg is shown only while there is one; nothing else depends on it
  assert.equal(signNow('nest', false), 'empty-nest');
  assert.equal(signNow('nest', true), 'nest');
  assert.equal(signNow('gate', false), 'gate');
});
