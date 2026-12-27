// See it again: what is kept, which three of a day are shown, what goes and what stays, and that only the owner gets it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { check, must } from '../shared/check.ts';
import { News } from '../shared/messages.ts';
import { MomentsNow, Playback } from '../shared/moments.ts';
import type { MomentKind } from '../shared/moments.ts';
import { choose } from './album-choose.ts';
import { AlbumStore } from './album-store.ts';
import { Album, dayOf } from './album.ts';
import { loadCreature, makeLife } from './begin.ts';
import { rollScene } from './dice/roll.ts';
import { openEgg, tendNest } from './eggs.ts';
import { sayGoodbye } from './farewell.ts';
import { ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { startScene } from './scenes.ts';
import { WorldServer } from './server.ts';
import { DAY, HOUR, MINUTE, SECOND } from './state.ts';
import { Store } from './store.ts';

const MORNING = Date.UTC(2027, 0, 1, 9);
const temp = (t: TestContext) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
};
function home(t: TestContext, creatures = ['steepwell', 'selvedge', 'beware']) {
  const life = makeLife({ now: MORNING, seed: 5, place: 'home/places/glade-deep.json', creatures });
  life.onScene = (situation) => void startScene(life, rollScene(situation, life.world.count.scene + 1));
  const folder = temp(t), album = new Album(folder, life);
  album.listen();
  ownerWatches(life, true);
  /** As the server does it: a little at a time. */
  const run = (ms: number) => {
    for (const end = life.world.now + ms; life.world.now < end; ) {
      advance(life, Math.min(end, life.world.now + SECOND));
      album.tick(life.world.now);
      life.news = [];
    }
  };
  return { life, album, folder, run };
}
/** Every moment plays: it begins with a welcome, time goes forwards, and all of it is news that a page understands. */
function playable(album: Album) {
  const { moments } = must(MomentsNow, album.cards(), 'the cards');
  for (const m of moments) {
    const { news, why } = must(Playback, album.play(m.id), m.line);
    assert.equal(why, undefined, m.line);
    assert.equal(news[0].kind, 'welcome');
    news.forEach((n, i) => {
      must(News, n, m.line);
      assert.ok(!i || n.when >= news[0].when, `${m.line}: ${n.kind} is from before the moment`);
    });
    assert.ok(m.faces.length, m.line);
  }
  return moments;
}

test('three of a day: the big ones first, then a first time, a quarrel made up, and the best scenes with others in them', () => {
  const m = (id: string, kind: MomentKind, score: number, who: string[]) => ({ id, kind, score, who, at: Number(id.slice(1)) });
  const day = [m('m1', 'scene', 30, ['a', 'b']), m('m2', 'scene', 28, ['a', 'b']), m('m3', 'scene', 20, ['c', 'd']), m('m4', 'made-up', 5, ['a', 'b']), m('m5', 'together', 50, ['c'])];
  assert.deepEqual(choose(day).map((x) => x.id), ['m1', 'm3', 'm4']);
  assert.deepEqual(choose([...day, m('m6', 'hatching', 1, ['e']), m('m7', 'first', 1, ['d'])]).map((x) => x.id), ['m4', 'm6', 'm7']);
  assert.deepEqual(choose([m('m1', 'together', 1, ['a'])]).map((x) => x.id), ['m1']);
});

test('what happens is kept and plays again: scenes, a hatching and a goodbye', (t) => {
  const { life, album, run } = home(t);
  run(30 * MINUTE);
  const w = life.world;
  const scenes = playable(album);
  assert.ok(scenes.length >= 1 && scenes.length <= 3, `${scenes.length} moments`);

  const creature = loadCreature('thunderpuff');
  w.settings.world.creatures = 6;
  w.nest = { egg: { id: 'egg-1', creature }, given: [creature.id], foundAt: w.now, hatchedAt: null, stretch: 1 };
  tendNest(life, () => []);
  run(MINUTE);
  assert.equal(openEgg(life, 'egg-1').ok, true);
  run(5 * MINUTE);
  const hatched = playable(album).find((m) => m.kind === 'hatching');
  assert.ok(hatched, 'the hatching is shown');
  assert.match(hatched.line, /came out of the egg$/);
  assert.ok(album.play(hatched.id).news.some((n) => n.kind === 'hatch'));

  run(10 * MINUTE);
  assert.equal(sayGoodbye(life, 'beware').ok, true);
  run(12 * MINUTE);
  const bye = playable(album).find((m) => m.kind === 'farewell');
  assert.ok(bye, 'the goodbye is shown');
  assert.ok(album.play(bye.id).news.some((n) => n.kind === 'gone' && n.what === 'creature'));
});

test('five days, then it is gone, unless it is kept; a kept one can be let go again', (t) => {
  const { life, album, folder, run } = home(t);
  run(30 * MINUTE);
  const [first] = album.cards().moments;
  assert.ok(first);
  assert.equal(album.keep(first.id, true), null);
  assert.equal(album.cards().moments.find((m) => m.id === first.id)!.stays, true);

  life.world.now += 4 * DAY; // the fifth day
  album.tick(life.world.now);
  assert.ok(album.cards().moments.length >= 1);
  life.world.now += DAY;
  album.tick(life.world.now);
  const after = album.cards().moments;
  assert.deepEqual(after.map((m) => [m.id, m.kept, m.stays]), [[first.id, true, false]]);
  assert.equal(album.play(first.id).why, undefined);
  album.stop();

  // It is there after a restart, and letting go of an old one removes it at once.
  const again = new Album(folder, life);
  assert.equal(again.cards().moments.length, 1);
  assert.equal(again.keep(first.id, false), null);
  assert.deepEqual(again.cards().moments, []);
  assert.match(again.play(first.id).why!, /not here any more/);
  again.stop();
  const store = new AlbumStore(folder);
  store.clear(dayOf(life.world.now, 0));
  assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM places').get()!.n, 0);
  store.close();
});

test('a kept moment from another version plays, or says why not', (t) => {
  const { album, folder, run } = home(t);
  run(30 * MINUTE);
  const [one] = album.cards().moments;
  album.stop();
  const change = (how: (news: any[], row: any) => void) => {
    const store = new AlbumStore(folder), m = store.rows('id = ?', one.id)[0], found = store.read(one.id)!;
    how(found.news as any[], m);
    store.add({ ...m, news: (found.news as any[]).map((n) => JSON.stringify(n)), place: JSON.stringify(found.place) });
    store.close();
  };
  const played = () => {
    const life = makeLife({ now: MORNING, seed: 1 }), a = new Album(folder, life), p = a.play(one.id);
    a.stop();
    return p;
  };
  change((news) => {
    news[0].somethingNewer = 1;
    news[0].creatures[0].jealous = { kind: 'gone-since' };
    news.push({ kind: 'no-such-news', number: 9, when: news[0].when });
  });
  assert.equal(played().why, undefined);
  change((news) => delete news[0].creatures);
  change((news) => (news[0].kind = 'other'));
  assert.match(played().why!, /older version/);
  change((_, row) => (row.format = 10_000));
  assert.match(played().why!, /newer version/);
});

test('a fault here does not stop the world', (t) => {
  const { life, album, run } = home(t);
  run(MINUTE);
  const log = t.mock.method(console, 'error', () => {});
  (album as any).store.db.close();
  const before = life.world.now;
  run(30 * MINUTE);
  assert.ok(life.world.now >= before + 30 * MINUTE);
  assert.ok(log.mock.callCount() >= 1);
  assert.deepEqual(album.cards().moments, []);
  assert.ok(album.cards().trouble);
  album.stop();
  // A file that is no database at all.
  const folder = temp(t);
  fs.writeFileSync(path.join(folder, 'moments.sqlite'), 'this is not a database, not at all, and long enough to be noticed'.repeat(20));
  const broken = new Album(folder, life);
  broken.listen();
  assert.equal(life.watch, undefined);
  assert.match(broken.cards().trouble!, /cannot be opened/);
});

test('the server gives them to the owner alone', async (t) => {
  const folder = temp(t), clock = { now: MORNING };
  const store = new Store(folder);
  const world = makeLife({ now: clock.now, seed: 3 }).world;
  const server = new WorldServer({ port: 0, address: '127.0.0.1', store, world, clock: () => clock.now, offset: () => 0 });
  const port = await server.start();
  t.after(() => server.stop());
  const at = `http://127.0.0.1:${port}`, cookie = `pets-owner=${server.door.key}`;
  const post = (body: object, headers: Record<string, string> = { cookie, origin: at }) => fetch(`${at}/moments`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  for (const url of ['/moments', '/moment?id=m-1-1']) {
    assert.equal((await fetch(`${at}${url}`)).status, 403);
    assert.equal((await fetch(`${at}${url}`, { headers: { cookie } })).status, 200);
  }
  assert.equal((await post({ kind: 'looked' }, { origin: at })).status, 403);
  assert.equal((await post({ kind: 'looked' }, { cookie, origin: 'http://elsewhere' })).status, 403);
  assert.equal((await post({ kind: 'looked' })).status, 200);
  assert.equal(((await (await post({ kind: 'keep', id: 'm-1-1', on: true })).json()) as { ok: boolean }).ok, false);
  assert.ok(check(MomentsNow, await (await fetch(`${at}/moments`, { headers: { cookie } })).json()).ok);
  assert.equal(dayOf(MORNING, 0), dayOf(MORNING + 18 * HOUR, 0));
  assert.notEqual(dayOf(MORNING, 0), dayOf(MORNING + 20 * HOUR, 0));
});
