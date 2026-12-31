// The page's side of the shop, sparks and care, without a browser.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import type { Mesh } from 'three';
import { must } from '../../shared/check.ts';
import type { Stage } from '../../shared/drawing.ts';
import { Recording } from '../../shared/messages.ts';
import type { News } from '../../shared/messages.ts';
import { Place } from '../../shared/place.ts';
import { brushWords, dirtWords } from '../card.ts';
import { Clock } from '../clock.ts';
import { spotSeen } from '../ground.ts';
import { Room } from '../room.ts';
import { Garden } from '../scenery/garden.ts';
import { plantsFor } from '../scenery/glade.ts';
import { keeperWatches, peek, snail, sorry } from '../scenery/snail.ts';
import { putStallAndTub } from '../scenery/stall.ts';
import { plural, whenNew } from '../shop.ts';

const read = (file: string) => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), 'utf8'));
const place = must(Place, read('../places/glade-deep.json'), 'the deep glade');
const star = must(Recording, read('../../shared/examples/recordings/star.json'), 'star');
const welcome = star.news[0] as Extract<News, { kind: 'welcome' }>;

test('sparks and offers come with the welcome and with the news, and a spark that was tapped is gone at once', () => {
  const notes: string[] = [], nothing = () => {};
  const stage = new Proxy({}, { get: (_, what) => (x: any) => void notes.push(`${String(what)} ${x?.id ?? x}`) }) as Stage;
  const r = new Room(stage, new Clock(() => 0), { together: nothing, welcome: nothing, farewell: nothing, left: nothing, act: nothing, feel: nothing, changed: () => notes.push('changed') });
  const at = { patch: 'path', x: 0, z: 0 }, shop = { offers: [], sparks: 3, free: false };
  r.hear({ ...welcome, shop, sparks: [{ id: 'spark-1', at }] });
  assert.deepEqual([r.shop?.sparks, r.is('spark-1')], [3, 'spark']);
  r.hear({ kind: 'spark', number: 9000, when: welcome.when + 10, spark: { id: 'spark-2', at } });
  r.hear({ kind: 'shop', number: 9001, when: welcome.when + 20, shop: { ...shop, sparks: 4 } });
  r.update(welcome.when + 100);
  assert.deepEqual([r.shop?.sparks, r.sparks.size], [4, 2]);
  notes.length = 0;
  r.takeSpark('spark-2');
  r.hear({ kind: 'gone', number: 9002, when: welcome.when + 200, what: 'spark', id: 'spark-2' }); // the server agrees, a moment later
  r.update(welcome.when + 300);
  assert.deepEqual(notes, ['gone spark-2']);
  r.hear({ ...welcome, number: 9003 });
  assert.deepEqual([r.shop, r.sparks.size], [null, 0]);
});
test('the words of the shop and of the card', () => {
  const at = (day: number, hour: number) => new Date(2027, 0, day, hour).getTime();
  assert.match(whenNew(at(1, 15), at(1, 10)), /in the afternoon/);
  assert.match(whenNew(at(2, 8), at(1, 18)), /tomorrow morning/);
  assert.match(whenNew(at(1, 8), at(1, 3)), /this morning/);
  assert.equal(whenNew(undefined, at(1, 3)), '');
  assert.deepEqual([plural(1), plural(0)], ['1 spark', '0 sparks']);
  assert.match(dirtWords(0), /clean/i);
  for (const dirt of [0, 0.05, 0.2, 0.5, 1]) assert.ok(dirtWords(dirt) && !/must|should|please|need/i.test(dirtWords(dirt)), 'never a chore');
});
test('the stall and the tub can be built, and leave the counter and whoever bathes to be seen', () => {
  const g = new Garden(place, 3);
  putStallAndTub(g, place, plantsFor(g.luck));
  const all = g.meshes().flatMap((m: Mesh) => [...m.geometry.getAttribute('position').array]);
  assert.ok(all.length > 10_000 && all.every(Number.isFinite));
  // Somebody whose feet are seen in the tub lands in it, too.
  const tub = place.points.find((p) => p.id === 'tub')!.at, spot = spotSeen(place, { x: tub.x, y: 1.4, z: 6 }, { x: tub.x, y: 0.17, z: tub.z }, true);
  assert.ok(spot && Math.hypot(spot.x - tub.x, spot.z - tub.z) < 0.6);
});
test('the bar of the brush says when somebody is clean', () => {
  assert.match(brushWords('Pim', 0, 0.8), /Pim is clean and shining/);
  assert.match(brushWords('Pim', 0, 0), /already/);
  assert.match(brushWords(undefined, 0, 0), /Rub somebody/);
});
test('the snail is awake: it blinks, its eyes follow you, and it is glad or sorry for a moment', () => {
  const { group, move } = snail(9, 1.7, -0.9), face = group.getObjectByName('face')!, [, white, , left, , lid, , joy, , smile, laugh, frown] = face.children;
  let open = 0, shut = 0;
  for (let t = 1; t < 30; t += 0.05) {
    move(t);
    assert.ok(white.visible !== lid.visible && !joy.visible && smile.visible && face.position.toArray().every(Number.isFinite));
    white.visible ? open++ : shut++;
  }
  assert.ok(shut > 3 && open > shut * 15, `${open} open, ${shut} shut`);
  const looks = (x: number, y: number, from: number) => {
    keeperWatches({ x, y });
    for (let t = from; t < from + 3; t += 0.05) move(t);
    return [left.position.x, left.position.y];
  };
  const [a, b] = [looks(4, 1, 30), looks(14, 3, 33)];
  assert.ok(a[0] < -0.01 && b[0] > 0.01 && a[1] < b[1]);
  peek();
  move(36);
  move(36.5);
  assert.ok(joy.visible && laugh.visible && !white.visible);
  move(39);
  assert.ok(!joy.visible && smile.visible);
  sorry();
  move(40);
  move(40.5);
  assert.ok(frown.visible && !laugh.visible);
  keeperWatches(null);
});
