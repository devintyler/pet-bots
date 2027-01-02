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
import { setHearts } from './bonds.ts';
import { openRoom } from './ceremony.ts';
import { endOf } from '../shared/ceremony.ts';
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

test('five of a day: the big ones first, then a first time, a quarrel made up, and the best scenes with others in them', () => {
  const m = (id: string, kind: MomentKind, score: number, who: string[]) => ({ id, kind, score, who, at: Number(id.slice(1)) });
  const day = [m('m1', 'scene', 30, ['a', 'b']), m('m2', 'scene', 28, ['a', 'b']), m('m3', 'scene', 20, ['c', 'd']), m('m4', 'made-up', 5, ['a', 'b']), m('m5', 'together', 50, ['c'])];
  assert.deepEqual(choose(day, 3).map((x) => x.id), ['m1', 'm3', 'm4']);
  assert.deepEqual(choose([...day, m('m6', 'hatching', 1, ['e']), m('m7', 'first', 1, ['d'])], 3).map((x) => x.id), ['m4', 'm6', 'm7']);
  assert.deepEqual(choose([...day, m('m6', 'small', 99, ['e'])]).map((x) => x.id), ['m1', 'm2', 'm3', 'm4', 'm5']);
  assert.deepEqual(choose([m('m1', 'together', 1, ['a'])]).map((x) => x.id), ['m1']);
});

test('what happens is kept and plays again: scenes, a hatching and a goodbye', (t) => {
  const { life, album, run } = home(t);
  run(30 * MINUTE);
  const w = life.world;
  const scenes = playable(album);
  assert.ok(scenes.length >= 1 && scenes.length <= 5, `${scenes.length} moments`);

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

/** A moment as the store holds it, for trying what stays. */
const row = (id: string, day: number, score: number, more: object = {}) => ({ id, day, at: day * DAY + score, kind: 'scene' as const, score, who: ['a'], line: id, faces: [], hour: 9, cave: false, away: false, kept: false, format: 1, news: ['{}'], place: '{}', ...more });

test('at the end of a day its best five stay; kept ones stay too and use up none of the five', (t) => {
  const store = new AlbumStore(temp(t));
  t.after(() => store.close());
  for (let i = 1; i <= 9; i++) store.add(row(`m-${i}`, 100, i));
  store.keep('m-9', true);
  store.keep('m-1', true);
  const ids = () => store.shown(100).map((m) => m.id).sort();
  assert.deepEqual(ids(), ['m-1', 'm-4', 'm-5', 'm-6', 'm-7', 'm-8', 'm-9']);
  store.clear(100); // the day is not over: all of it is weighed at its end
  assert.equal(store.rows().length, 9);
  store.add(row('m-10', 100, 10)); // late in the day, and better
  store.clear(101);
  assert.deepEqual(store.rows().map((m) => m.id).sort(), ['m-1', 'm-10', 'm-5', 'm-6', 'm-7', 'm-8', 'm-9']);
});

test('the time you were away last is shown, however good the rest of the day was', (t) => {
  const store = new AlbumStore(temp(t));
  t.after(() => store.close());
  for (let i = 2; i <= 7; i++) store.add(row(`m-${i}`, 100, i));
  store.add(row('s-1', 100, 1, { kind: 'small', absence: 5000 }));
  const has = (today: number) => store.shown(today).some((m) => m.id === 's-1');
  assert.equal(has(100), false);
  store.set('back', '5000');
  assert.equal(has(100), true);
  store.clear(101); // also when the day is over before you have looked
  assert.equal(has(101), true);
  store.set('back', '9000'); // you have been away again
  store.clear(101);
  assert.equal(store.rows('id = ?', 's-1').length, 0);
});

test('back after an hour or more there is always something new to watch from that time; after less, nothing is made up', (t) => {
  const { life, album, run } = home(t);
  run(10 * MINUTE);
  album.looked();
  const newAway = () => playable(album).filter((m) => m.fresh && m.away);
  const awayFor = (ms: number) => {
    ownerWatches(life, false);
    run(ms);
    ownerWatches(life, true);
    run(2 * SECOND);
  };
  awayFor(20 * MINUTE);
  assert.equal(album.cards().moments.filter((m) => m.kind === 'small').length, 0);

  album.looked();
  awayFor(2 * HOUR);
  assert.ok(newAway().length >= 1, 'something from the two hours');

  // Nothing at all stirs: a quiet picture, from while you were gone.
  run(MINUTE);
  album.looked();
  ownerWatches(life, false);
  const since = life.world.now;
  life.world.now += 3 * HOUR;
  album.tick(life.world.now);
  life.world.now += HOUR;
  ownerWatches(life, true);
  life.news = [];
  const [quiet] = newAway();
  assert.equal(quiet.line, 'A quiet while');
  assert.ok(quiet.at >= since && quiet.at < life.world.now);
  assert.equal(album.play(quiet.id).news[0].kind, 'welcome');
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

test('the opening of a room is kept whole, and can be played again; one that was called off is not', (t) => {
  const { life, album, run } = home(t), w = life.world, c = w.creatures[0];
  setHearts(life, c, 3);
  run(20 * SECOND);
  life.treeSeen = true;
  assert.ok(openRoom(life, c.id).ok);
  run(30 * SECOND);
  life.treeSeen = false;
  run(20 * SECOND);
  assert.ok(!w.tree!.opening);
  run(MINUTE);
  assert.ok(!playable(album).some((m) => m.kind === 'room'));
  life.treeSeen = true;
  assert.ok(openRoom(life, c.id).ok);
  const opens = w.tree!.opening!.now;
  run(endOf(opens) - w.now + 10 * SECOND);
  const [m, ...more] = playable(album).filter((x) => x.kind === 'room');
  assert.ok(m && !more.length && m.line === `${c.record.name}’s room was opened` && m.faces[0].id === c.id);
  const { news } = album.play(m.id), first = news[0] as Extract<News, { kind: 'welcome' }>;
  assert.deepEqual(first.opens, opens, 'it begins with everybody setting off');
  assert.equal(first.tree!.rooms[0].built, false);
  assert.ok(news.some((n) => n.kind === 'act' && n.act.who === c.id && n.act.do === 'say'), 'it says why');
});
