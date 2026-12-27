// Your finger and your word, without a screen: what a tap means, where the scenery is, and what a recording makes of the words.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { must } from '../../shared/check.ts';
import { News, Recording } from '../../shared/messages.ts';
import { Place } from '../../shared/place.ts';
import { replay } from '../replay.ts';
import { Room } from '../room.ts';
import { Clock } from '../clock.ts';
import { swipeOf } from '../hand.ts';
import { nearest, spotsOf } from '../touches.ts';
import { linesLeft } from '../words.ts';

const read = (file: string) => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), 'utf8'));
const deep = must(Place, read('../places/glade-deep.json'), 'glade-deep');
const touched = must(Recording, read('../../shared/examples/recordings/touched.json'), 'touched');

test('a finger means what is nearest for its size, and never something out of reach', () => {
  const all = [{ x: 0, y: 0, r: 100, it: 'crown' }, { x: 90, y: 0, r: 30, it: 'lamp' }];
  assert.equal(nearest(all, 80, 0), 'lamp'); // within both, but nearer to the middle of the small one
  assert.equal(nearest(all, 10, 0), 'crown');
  assert.equal(nearest(all, 300, 0), null);
  assert.equal(nearest([{ x: 0, y: 0, r: 4, it: 'far away' }], 20, 0), 'far away', 'a fingertip is not smaller than itself');
});

test('everything that can be touched is where it is drawn: near its point, not on the floor under it', () => {
  for (const point of deep.points.filter((p) => p.touch)) {
    const [at] = spotsOf(deep, point);
    assert.ok(Math.abs(at.x - point.at.x) < 2, `${point.id} is far from its point`);
  }
  const willow = deep.points.find((p) => p.id === 'willow')!;
  assert.ok(spotsOf(deep, willow)[0].y > 1.5, 'one touches the hanging branches');
});

test('how many lines are left, in words', () => {
  assert.equal(linesLeft(3), '3 lines left today');
  assert.equal(linesLeft(1), '1 line left today');
  assert.equal(linesLeft(0), 'No more lines today');
});

test('a recording answers a touch, a gust, a name and a line, and its news are ones a server could send', async () => {
  const heard: News[] = [];
  const welcome = touched.news[0];
  const inTheGlade = { ...touched, news: [{ ...welcome, ...(welcome.kind === 'welcome' && { place: deep }) } as News, ...touched.news.slice(1)] };
  const link = replay(inTheGlade, { news: (n) => heard.push(n), away: () => {} }, { timer: { set: (run, ms) => (ms > 0 ? 0 : (run(), 0)), stop: () => {} } });
  const after = async (say: Parameters<typeof link.tell>[0]) => {
    const before = heard.length, answer = await link.tell(say);
    return { answer, news: heard.slice(before).map((n) => must(News, { ...n, number: 1 }, say.kind)) };
  };
  const lamp = (await after({ kind: 'touch', point: 'lamp-post' })).news[0];
  assert.ok(lamp.kind === 'touched' && lamp.until, 'a lamp goes out');
  const lit = (await after({ kind: 'touch', point: 'lamp-post' })).news[0];
  assert.ok(lit.kind === 'touched' && !lit.until, 'and on again');
  assert.equal((await after({ kind: 'touch', point: 'nest' })).answer.ok, false);
  assert.equal((await after({ kind: 'gust', from: -1, to: 2 })).news[0].kind, 'gusted');
  assert.deepEqual((await after({ kind: 'name', what: 'frog', name: 'Pim' })).news.map((n) => n.kind), ['named', 'name-wanted']);
  const said = await after({ kind: 'say', words: 'hello' });
  assert.ok(said.news.some((n) => n.kind === 'saying' && n.left === 4));
  for (let i = 0; i < 4; i++) await after({ kind: 'say', words: 'again' });
  assert.equal((await after({ kind: 'say', words: 'once more' })).answer.ok, false);
  link.close();
});

test('the room keeps names, lines and dark lamps, and a lamp lights itself again', () => {
  const stage = { place: () => {}, feel: () => {}, creature: () => {}, thing: () => {}, egg: () => {}, visitor: () => {}, spark: () => {}, act: () => {}, gone: () => {} };
  let changed = 0;
  const room = new Room(stage as never, new Clock(), { welcome: () => {}, act: () => {}, feel: () => {}, together: () => {}, farewell: () => {}, left: () => {}, changed: () => {}, lamps: () => changed++ });
  const [welcome] = touched.news;
  room.hear(welcome);
  const at = welcome.when;
  room.hear({ kind: 'named', number: 2, when: at, what: 'frog', name: 'Pim' });
  room.hear({ kind: 'saying', number: 3, when: at, left: 2, perDay: 5 });
  room.hear({ kind: 'touched', number: 4, when: at, point: 'lamp-post', how: 'light', by: 'owner', until: at + 1000 });
  room.hear({ kind: 'name-wanted', number: 5, when: at, what: 'star', who: 'beware' });
  room.update(at + 1);
  assert.equal(room.names.get('frog'), 'Pim');
  assert.deepEqual(room.saying, { left: 2, perDay: 5 });
  assert.equal(room.nameWanted?.who, 'beware');
  assert.ok(room.dark.has('lamp-post'));
  const before = changed;
  room.update(at + 2000);
  assert.equal(room.dark.size, 0);
  assert.equal(changed, before + 1);
});

test('after resting on nothing: sideways is wind, a finger that hardly moved is a tap, up and down is neither', () => {
  assert.equal(swipeOf(120, 20), 'gust');
  assert.equal(swipeOf(-120, -60), 'gust');
  assert.equal(swipeOf(5, -4), 'tap');
  assert.equal(swipeOf(10, -200), 'none');
});
