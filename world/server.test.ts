// The server from outside, as a browser sees it, and as somebody sees it who should not get in.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { must } from '../shared/check.ts';
import { Answer, Health, LeftHome, News } from '../shared/messages.ts';
import { Settings } from '../shared/settings.ts';
import { HeartsNow } from '../shared/together.ts';
import { yourHearts } from './bonds.ts';
import { makeLife } from './begin.ts';
import { WorldServer } from './server.ts';
import type { ServerOptions } from './server.ts';
import { HOUR, MINUTE } from './state.ts';
import { Store } from './store.ts';

const MORNING = Date.UTC(2027, 0, 1, 9);
const temp = (t: TestContext) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
};
async function open(t: TestContext, folder = temp(t), clock = { now: MORNING }, more: Partial<ServerOptions> = {}) {
  const store = new Store(folder);
  const world = store.load() ?? makeLife({ hearts: 3, now: clock.now, seed: 3 }).world;
  const server = new WorldServer({ port: 0, address: '127.0.0.1', store, world, clock: () => clock.now, offset: () => 0, patience: 5000, ...more });
  const port = await server.start();
  let stopped = false;
  const stop = async () => { if (!stopped) { stopped = true; await server.stop(); } };
  t.after(stop);
  const at = `http://127.0.0.1:${port}`, cookie = `pets-owner=${server.door.key}`;
  const tell = async (word: object, headers: Record<string, string> = {}) => {
    const r = await fetch(`${at}/tell`, { method: 'POST', headers: { 'content-type': 'application/json', origin: at, cookie, ...headers }, body: JSON.stringify(word) });
    return { status: r.status, answer: must(Answer, await r.json(), 'the answer') };
  };
  return { server, clock, folder, port, at, cookie, tell, stop };
}
/** Listens to /news like a browser. `next(kind)` waits for news of that kind. */
async function listen(at: string, headers: Record<string, string> = {}) {
  const stop = new AbortController();
  const r = await fetch(`${at}/news`, { headers, signal: stop.signal });
  const all: News[] = [], ids: string[] = [];
  let wake = () => {};
  void (async () => {
    let text = '';
    for await (const part of r.body!.pipeThrough(new TextDecoderStream())) {
      const blocks = (text += part).split('\n\n');
      text = blocks.pop()!;
      for (const b of blocks) {
        const data = /^data: (.*)$/m.exec(b)?.[1];
        if (!data) continue;
        all.push(must(News, JSON.parse(data), 'the news'));
        ids.push(/^id: (.*)$/m.exec(b)![1]);
      }
      wake();
    }
  })().catch(() => {});
  const next = async <K extends News['kind']>(kind: K) => {
    const until = Date.now() + 5000;
    for (;;) {
      const found = all.find((n) => n.kind === kind);
      if (found) return found as Extract<News, { kind: K }>;
      if (Date.now() > until) throw new Error(`no news of the kind ${kind}`);
      await new Promise<void>((ok) => { wake = ok; setTimeout(ok, 100); });
    }
  };
  return { all, ids, next, close: () => stop.abort() };
}
/** fetch does not let us lie about the host. */
const raw = (port: number, options: http.RequestOptions, text = '') =>
  new Promise<number>((ok, fail) => http.request({ host: '127.0.0.1', port, ...options }, (r) => { r.resume(); ok(r.statusCode!); }).on('error', fail).end(text));

test('the owner sees the world, touches it, and changes a setting', async (t) => {
  const { at, cookie, tell, server, clock } = await open(t);
  const page = await listen(at, { cookie });
  const hello = await page.next('welcome');
  assert.deepEqual([hello.may, hello.hour, hello.when], ['act', 9, MORNING]);
  assert.equal(hello.creatures[0].id, 'steepwell');
  assert.ok((await tell({ kind: 'watching', page: hello.page, visible: true })).answer.ok);
  assert.ok(server.life.world.owner.watching);
  clock.now += 5000;
  const act = await page.next('act');
  assert.ok(act.act.starts >= act.when);
  assert.ok((await tell({ kind: 'pick-up', page: hello.page, who: 'steepwell' })).answer.ok);
  assert.equal((await page.next('creature')).creature.carried, true);
  assert.ok((await tell({ kind: 'drop', page: hello.page, who: 'steepwell', at: { patch: 'path', x: 0, z: 0.5 } })).answer.ok);
  assert.ok((await tell({ kind: 'change-setting', page: hello.page, path: 'feel.speed', to: 1 })).answer.ok);
  assert.equal((await page.next('feel')).feel.speed, 1);
  assert.equal((await tell({ kind: 'change-setting', page: hello.page, path: 'feel.speed', to: 99 })).answer.ok, false);
  assert.deepEqual((await tell({ kind: 'what-happened', page: hello.page })).answer.lines.slice(-2), ['You picked up Steepwell.', 'You put Steepwell down.']);
  assert.equal(must(Settings, await (await fetch(`${at}/settings`, { headers: { cookie } })).json(), 'settings').feel.speed, 1);
  must(Health, await (await fetch(`${at}/health`, { headers: { cookie } })).json(), 'health');
  const changes = server.store.db.prepare('SELECT setting, was, became FROM changes').all();
  assert.deepEqual(changes.map((c) => ({ ...c })), [{ setting: 'feel.speed', was: '0.7', became: '1' }]);
  page.close();
});
test('goodbye over the wire: the page hears of it, and the list of who left is there', async (t) => {
  const { at, cookie, tell, clock, server } = await open(t);
  const page = await listen(at, { cookie }), hello = await page.next('welcome');
  const list = async () => must(LeftHome, await (await fetch(`${at}/left`, { headers: { cookie } })).json(), 'who left').who;
  assert.deepEqual(await list(), []);
  assert.equal((await tell({ kind: 'say-goodbye', page: hello.page, who: 'nobody' })).answer.ok, false);
  assert.ok((await tell({ kind: 'say-goodbye', page: hello.page, who: 'steepwell' })).answer.ok);
  clock.now += 4 * MINUTE;
  server.tick();
  assert.equal((await page.next('gone')).id, 'steepwell');
  const [who] = await list();
  assert.deepEqual([who.id, who.came, who.record.name], ['steepwell', MORNING, 'Steepwell']);
  page.close();
});
test('a looker may only watch, and is no attention', async (t) => {
  const { at, tell, server } = await open(t);
  const page = await listen(at);
  const { may, page: name } = await page.next('welcome');
  assert.equal(may, 'look');
  const nobody = { cookie: 'pets-owner=wrong' };
  assert.ok((await tell({ kind: 'watching', page: name, visible: true }, nobody)).answer.ok);
  assert.equal(server.life.world.owner.watching, false);
  for (const word of [{ kind: 'poke', who: 'steepwell' }, { kind: 'toss-thing', thing: 'rock' }, { kind: 'what-happened' }, { kind: 'change-setting', path: 'feel.speed', to: 1 }]) assert.equal((await tell({ page: name, ...word }, nobody)).status, 403);
  for (const address of ['/settings', '/health', '/left']) assert.equal((await fetch(at + address)).status, 403);
  page.close();
});
test('the name they have for the owner reaches the owner and nobody else', async (t) => {
  const { at, cookie, tell, server, clock } = await open(t), { life } = server;
  const mine = await listen(at, { cookie }), theirs = await listen(at), hello = await mine.next('welcome');
  await theirs.next('welcome');
  const change = async (to: string) => (await tell({ kind: 'change-setting', page: hello.page, path: 'world.callsYou', to })).answer.ok;
  assert.equal(await change('<b>'), false);
  assert.equal(await change('a name that is far too long'), false);
  assert.ok(await change('Mo Quillon'));
  const [c] = life.world.creatures;
  const say = (...lines: string[]) => {
    Object.assign(c, { owed: null, plan: { idea: 'a test', steps: lines.map((words) => ({ do: 'say', words })) }, freeAt: life.world.now });
    for (let i = 0; i < 4 * lines.length; i++) (clock.now += 1000, server.tick());
  };
  say('hello ¤', 'where is mo?'); // as they say it here, and as a world might hold it that is older than the sign
  await new Promise((ok) => setTimeout(ok, 100));
  const heard = (page: typeof mine) => JSON.stringify(page.all);
  assert.match(heard(mine), /hello Mo Quillon.*where is Mo Quillon\?/);
  assert.match(heard(theirs), /hello you.*where is you\?/);
  // The name is changed while old words are still on their way, and then there is none.
  assert.ok(await change('Pim'));
  say('mo quillon is late');
  assert.ok(await change(''));
  say('pim? ¤?');
  const late = await listen(at); // whoever comes in the middle of it
  await late.next('welcome');
  await new Promise((ok) => setTimeout(ok, 100));
  for (const page of [theirs, late]) assert.doesNotMatch(heard(page), /quillon|\bmo\b|\bpim\b|¤/i);
  assert.match(heard(mine), /Pim is late.*you\? you\?/);
  for (const page of [mine, theirs, late]) page.close();
});
test('a second address, as of Tailscale, serves the same home; one that is not there yet does not stop it', async (t) => {
  const folder = temp(t), store = new Store(folder), world = makeLife({ hearts: 3, now: MORNING, seed: 3 }).world;
  // 192.0.2.1 is set aside for examples: no machine has it, like Tailscale before it is up.
  const server = new WorldServer({ port: 0, address: '127.0.0.1', also: ['127.0.0.2', '192.0.2.1'], store, world, clock: () => MORNING, offset: () => 0 });
  const port = await server.start();
  t.after(() => server.stop());
  const at = `http://127.0.0.2:${port}`, cookie = `pets-owner=${server.door.key}`;
  assert.equal((await fetch(`${at}/settings`, { headers: { cookie } })).status, 200);
  assert.equal((await fetch(`${at}/settings`)).status, 403);
  const page = await listen(at, { cookie }), hello = await page.next('welcome');
  const r = await fetch(`${at}/tell`, { method: 'POST', headers: { 'content-type': 'application/json', origin: at, cookie }, body: JSON.stringify({ kind: 'poke', page: hello.page, who: 'steepwell' }) });
  assert.equal(r.status, 200);
  page.close();
});
test('the link with the key makes an owner, once; another key does not', async (t) => {
  const { at, server, folder } = await open(t);
  const r = await fetch(`${at}/owner?key=${server.door.key}`, { redirect: 'manual' });
  assert.deepEqual([r.status, r.headers.get('location')], [303, '/home/']);
  assert.match(r.headers.get('set-cookie')!, /HttpOnly; SameSite=Strict/);
  for (const key of ['', '?key=', '?key=wrong']) assert.equal((await fetch(`${at}/owner${key}`, { redirect: 'manual' })).status, 403);
  assert.equal(fs.statSync(path.join(folder, 'owner-key')).mode & 0o777, 0o600);
});
test('other web pages, other names and other kinds of text are refused', async (t) => {
  const { at, port, tell, cookie } = await open(t);
  const page = await listen(at, { cookie });
  const word = { kind: 'poke', page: (await page.next('welcome')).page, who: 'steepwell' };
  assert.equal((await tell(word, { origin: 'http://evil.example' })).status, 403);
  assert.equal((await tell(word, { origin: 'null' })).status, 403);
  assert.equal((await tell(word, { 'content-type': 'text/plain' })).status, 415);
  const text = JSON.stringify(word), headers = { host: `127.0.0.1:${port}`, cookie, 'content-type': 'application/json' };
  assert.equal(await raw(port, { method: 'POST', path: '/tell', headers }, text), 403, 'no origin at all');
  assert.equal(await raw(port, { path: '/news', headers: { host: 'evil.example' } }), 421, 'a name that somebody pointed at us');
  assert.equal(await raw(port, { method: 'POST', path: '/tell', headers: { ...headers, host: 'evil.example', origin: 'http://evil.example' } }, text), 421);
  assert.equal((await tell({ kind: 'poke', page: 'page-9-xx', who: 'steepwell' })).status, 409);
  assert.equal((await tell({ kind: 'explode', page: word.page })).status, 400);
  assert.equal((await tell({ ...word, who: 'x'.repeat(20_000) })).status, 413);
  for (const address of ['/data/world.sqlite', '/data/owner-key', '/.env', '/world/server.ts', '/../data/owner-key']) assert.equal((await fetch(at + address)).status, 404, address);
  assert.equal((await fetch(`${at}/shared/verbs.ts`)).status, 200);
  assert.throws(() => new WorldServer({ port: 0, address: '0.0.0.0', store: null as any, world: null as any }), /one address/);
  page.close();
});
test('a page that was gone for a moment gets what it missed, and stays the same page', async (t) => {
  const { at, cookie, tell, server, clock } = await open(t);
  const page = await listen(at, { cookie });
  const hello = await page.next('welcome');
  await tell({ kind: 'watching', page: hello.page, visible: true });
  clock.now += 20_000;
  await page.next('act');
  page.close();
  clock.now += 2000;
  const had = page.all.at(-1)!.number;
  const again = await listen(at, { cookie, 'last-event-id': page.ids.at(-1)! });
  clock.now += 20_000;
  await again.next('act');
  assert.ok(!again.all.some((n) => n.kind === 'welcome'));
  assert.equal(again.all[0].number, had + 1);
  assert.ok(server.life.world.owner.watching, 'you were here all the time');
  again.close();
  await new Promise((r) => setTimeout(r, 300));
  clock.now += 6000;
  server.tick();
  assert.equal(server.life.world.owner.watching, false, 'and now you are gone');
  for (const id of [page.ids[0], '5', 'nonsense', `99999999.${hello.page}`]) {
    const late = await listen(at, { cookie, 'last-event-id': id });
    await late.next('welcome');
    late.close();
  }
});
test('the world survives a restart, and goes on with the time that has passed', async (t) => {
  const first = await open(t);
  const page = await listen(first.at, { cookie: first.cookie });
  await first.tell({ kind: 'watching', page: (await page.next('welcome')).page, visible: true });
  first.clock.now += 10 * MINUTE;
  first.server.tick();
  const { event } = first.server.life.world.count;
  page.close();
  await first.stop();
  first.clock.now += 26 * HOUR;
  const second = await open(t, first.folder, first.clock);
  const { world } = second.server.life;
  assert.ok(world.count.event > event + 100);
  assert.equal(world.now, first.clock.now + 250);
  assert.equal(world.owner.watching, false);
  assert.equal(second.cookie, first.cookie, 'the owner is still the owner');
  const numbers = second.server.store.db.prepare('SELECT count(*) AS n, max(number) AS last FROM events').get()!;
  assert.deepEqual([numbers.n, numbers.last], [world.count.event, world.count.event], 'no event is missing or there twice');
});
test('history cannot be changed, and there is one whole copy for each day', async (t) => {
  const folder = temp(t), store = new Store(folder), life = makeLife({ hearts: 3, now: MORNING });
  const event = { number: 1, when: MORNING, kind: 'owner-came', from: 'owner' } as const;
  store.save(life.world, [event]);
  assert.throws(() => store.db.exec('DELETE FROM events'), /only ever added/);
  assert.throws(() => store.db.exec("UPDATE events SET kind = 'left'"), /only ever added/);
  assert.throws(() => store.save({ ...life.world, now: 1 }, [event]), /UNIQUE/);
  assert.equal(store.load()!.now, MORNING, 'state and events are saved together or not at all');
  for (let day = 1; day <= 20; day++) store.copy(`2027-01-${String(day).padStart(2, '0')}`);
  assert.equal(store.copy('2027-01-20'), false);
  store.close();
  const copies = fs.readdirSync(path.join(folder, 'copies')).filter((f) => f.startsWith('world-')).sort();
  assert.deepEqual([copies.length, copies.at(-1)], [14, 'world-2027-01-20.sqlite']);
  const elsewhere = temp(t);
  fs.copyFileSync(path.join(folder, 'copies', copies.at(-1)!), path.join(elsewhere, 'world.sqlite'));
  const copy = new Store(elsewhere);
  assert.deepEqual(copy.load(), life.world);
  assert.equal(copy.latest(10).length, 1);
  copy.close();
});

test('your finger and your word over the wire: a looker gets the falling snow, and no name, count or line', async (t) => {
  const { at, cookie, tell } = await open(t);
  const page = await listen(at, { cookie }), guest = await listen(at);
  const hello = await page.next('welcome'), other = await guest.next('welcome');
  assert.deepEqual(hello.saying, { left: 5, perDay: 5 });
  assert.equal(other.saying, undefined);
  assert.equal((await tell({ kind: 'name', page: other.page, what: 'bush', name: 'Gustav' }, { cookie: '' })).status, 403);
  assert.ok((await tell({ kind: 'name', page: hello.page, what: 'bush', name: 'Gustav' })).answer.ok);
  assert.ok((await tell({ kind: 'say', page: hello.page, words: 'go to gustav' })).answer.ok);
  assert.ok((await tell({ kind: 'touch', page: hello.page, point: 'bush' })).answer.ok);
  assert.ok((await tell({ kind: 'gust', page: hello.page, from: -1, to: 1 })).answer.ok);
  assert.equal((await page.next('named')).name, 'Gustav');
  assert.equal((await page.next('saying')).left, 4);
  assert.equal((await guest.next('touched')).how, 'rustle');
  await guest.next('gusted');
  assert.ok(!/gustav|"named"|"saying"/i.test(JSON.stringify(guest.all)));
  page.close();
  guest.close();
});

test('"Set hearts" works only in a test home: the running game refuses it, and says nothing is on', async (t) => {
  const panel = async (at: string, cookie: string) => must(HeartsNow, await (await fetch(`${at}/hearts`, { headers: { cookie } })).json(), 'the panel');
  const set = async (home: Awaited<ReturnType<typeof open>>, hearts: number) => {
    const page = await listen(home.at, { cookie: home.cookie }), hello = await page.next('welcome');
    return home.tell({ kind: 'set-hearts', page: hello.page, who: home.server.life.world.creatures[0].id, hearts });
  };
  const real = await open(t);
  assert.equal((await set(real, 7)).answer.ok, false);
  assert.equal(yourHearts(real.server.life.world.creatures[0]), 3, 'nothing changed');
  assert.equal((await panel(real.at, real.cookie)).on, false);
  const test = await open(t, undefined, undefined, { testHearts: true });
  assert.equal((await set(test, 7)).answer.ok, true);
  assert.equal(yourHearts(test.server.life.world.creatures[0]), 7);
  const now = await panel(test.at, test.cookie);
  assert.equal(now.on, true);
  assert.equal(now.who[0].hearts, 7);
});

test('a scene to watch plays only in a test home, for the owner: the running game refuses it', async (t) => {
  const play = async (home: Awaited<ReturnType<typeof open>>, cookie = home.cookie) => {
    const page = await listen(home.at, { cookie: home.cookie });
    await page.next('welcome');
    const r = await fetch(`${home.at}/scene`, { method: 'POST', headers: { 'content-type': 'application/json', origin: home.at, cookie }, body: JSON.stringify({ name: 'shy-1' }) });
    page.close();
    return { status: r.status, answer: (await r.json()) as { ok: boolean } };
  };
  const real = await open(t);
  assert.equal((await play(real)).status, 403);
  const test = await open(t, undefined, undefined, { testHearts: true });
  assert.equal((await play(test, '')).status, 403, 'not for one who only looks');
  assert.equal((await play(test)).answer.ok, true);
  assert.equal(yourHearts(test.server.life.world.creatures[0]), 1);
});
