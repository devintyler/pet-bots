// What must not be lost, however clumsily the home is started, stopped and put back: the world, and what was spent. Everything
// happens in folders of its own under /tmp.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { Ledger } from '../mind/money.ts';
import { must } from '../shared/check.ts';
import { FORMAT } from '../shared/messages.ts';
import { Health } from '../shared/messages.ts';
import { codeMark, makeLife, wrongClock } from './begin.ts';
import { Life } from './life.ts';
import { connect } from './models.ts';
import { ownerWatches } from './owner.ts';
import { copiesIn, restore } from './restore.ts';
import { advance } from './run.ts';
import { WorldServer } from './server.ts';
import { DAY, HOUR, MINUTE } from './state.ts';
import type { World } from './state.ts';
import { Refused, Store } from './store.ts';

const MORNING = Date.UTC(2027, 0, 1, 9), DEEP = 'home/places/glade-deep.json', three = ['steepwell', 'selvedge', 'beware'];
const MAIN = path.join(import.meta.dirname, 'main.ts');
const temp = (t: TestContext) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-safety-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
};
const serverFor = (store: Store, world: World, clock: { now: number }, port = 0) => new WorldServer({ port, address: '127.0.0.1', store, world, clock: () => clock.now, offset: () => 0 });
/** Starts the real program on this folder and waits until it ends, which it does only if it refuses. */
const start = (folder: string, ...more: string[]) => spawnSync(process.execPath, [MAIN, '0', '--data', folder, ...more], { encoding: 'utf8', timeout: 60_000 });
const saved = (folder: string) => { const store = new Store(folder), world = store.load()!; store.close(); return world; };

// ---- started twice ---------------------------------------------------------------------------------------------------

test('a second start on the same data is refused, and the first one goes on saving', async (t) => {
  const folder = temp(t), clock = { now: MORNING }, store = new Store(folder), server = serverFor(store, makeLife({ now: MORNING }).world, clock);
  await server.start();
  t.after(() => server.stop());
  const second = start(folder);
  assert.equal(second.status, 1);
  assert.match(second.stderr, /Not started\. The saved world in .* is in use by another program/);
  assert.doesNotMatch(second.stderr, /at .*\.ts/, 'plain words, no list of code lines');
  assert.throws(() => new Store(folder), Refused);
  // Older code knows of no lock. It cannot write either.
  const old = new DatabaseSync(path.join(folder, 'world.sqlite'));
  assert.throws(() => old.exec("UPDATE state SET world = '{}'"), /locked/);
  old.close();
  clock.now += 10 * MINUTE;
  server.tick();
  assert.ok(server.save());
  assert.equal(server.health().notSaved, undefined);
});
test('a server of before the lock is noticed too, and a killed one leaves nothing in the way', async (t) => {
  const folder = temp(t), first = new Store(folder);
  first.save(makeLife({ now: MORNING }).world, []);
  first.close();
  const file = path.join(folder, 'world.sqlite'), old = new DatabaseSync(file);
  old.exec("PRAGMA journal_mode = WAL; SELECT world FROM state");
  assert.throws(() => new Store(folder), Refused);
  old.close();
  const code = `import { Store } from ${JSON.stringify(path.join(import.meta.dirname, 'store.ts'))}; globalThis.held = new Store(${JSON.stringify(folder)}); console.log('open'); setInterval(() => {}, 1000);`;
  const child = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'ignore'] });
  await new Promise((ok) => child.stdout.once('data', ok));
  assert.throws(() => new Store(folder), Refused);
  child.kill('SIGKILL');
  await new Promise((ok) => child.once('exit', ok));
  assert.equal(saved(folder).now, MORNING);
});
test('if the port is taken, nothing in the world has changed', async (t) => {
  const taken = http.createServer().listen(0, '127.0.0.1');
  await new Promise((ok) => taken.once('listening', ok));
  t.after(() => taken.close());
  const folder = temp(t), store = new Store(folder), world = makeLife({ now: MORNING }).world;
  store.save(world, []);
  const server = serverFor(store, store.load()!, { now: MORNING + 5 * HOUR }, (taken.address() as { port: number }).port);
  await assert.rejects(server.start(), (e: Error) => e instanceof Refused && /in use/.test(e.message));
  assert.deepEqual(store.load(), world);
  store.close();
});

// ---- saving fails ----------------------------------------------------------------------------------------------------

test('when saving fails life goes on, the status page says so, and nothing is lost once it works again', async (t) => {
  t.mock.method(console, 'error', () => {});
  const clock = { now: MORNING }, store = new Store(temp(t)), server = serverFor(store, makeLife({ now: MORNING }).world, clock);
  const port = await server.start(), at = `http://127.0.0.1:${port}`, headers = { cookie: `pets-owner=${server.door.key}` };
  t.after(() => server.stop());
  const health = async () => must(Health, await (await fetch(`${at}/health`, { headers })).json(), 'health');
  assert.equal((await health()).notSaved, undefined);
  store.db.exec("CREATE TRIGGER full BEFORE INSERT ON events BEGIN SELECT RAISE(ABORT, 'the disk is full'); END");
  clock.now += 10 * MINUTE;
  server.tick();
  const { event } = server.life.world.count, since = clock.now;
  clock.now += 20 * MINUTE;
  server.tick();
  assert.ok(server.life.world.count.event > event, 'they live on');
  assert.deepEqual((await health()).notSaved, { since, why: 'the disk is full' });
  store.db.exec('DROP TRIGGER full');
  clock.now += MINUTE;
  server.tick();
  assert.equal((await health()).notSaved, undefined);
  assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM events').get()!.n, server.life.world.count.event);
});

// ---- the clock -------------------------------------------------------------------------------------------------------

test('a clock that cannot be right is refused before anything is changed', (t) => {
  assert.equal(wrongClock(MORNING, MORNING - 20 * MINUTE), null, 'a clock that is put right by a little');
  assert.equal(wrongClock(MORNING, MORNING + 59 * DAY), null);
  assert.match(wrongClock(MORNING, MORNING - 9 * HOUR)!, /put back a copy/);
  assert.match(wrongClock(MORNING, MORNING - 400 * DAY, true)!, /put back a copy/, 'no word helps against a world in the future');
  assert.match(wrongClock(MORNING, MORNING + 61 * DAY)!, /61 days later[^]*--clock-is-right/);
  assert.equal(wrongClock(MORNING, MORNING + 61 * DAY, true), null);
  for (const days of [400, -400]) {
    const folder = temp(t), store = new Store(folder), world = makeLife({ now: Date.now() + days * DAY }).world;
    store.save(world, []);
    store.close();
    const r = start(folder);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Not started\..*the clock of this computer says/);
    assert.deepEqual(saved(folder), world);
    assert.deepEqual(fs.readdirSync(path.join(folder, 'copies')), []);
  }
});

// ---- after days away -------------------------------------------------------------------------------------------------

test('after three days the page opens at once, waits for the world, and the life is the same as in one go', async (t) => {
  const store = new Store(temp(t)), { world } = makeLife({ now: MORNING, seed: 4, place: DEEP, creatures: three });
  const clock = { now: MORNING + 3 * DAY }, server = serverFor(store, world, clock);
  const other = new Life(structuredClone(world)); // as the server prepared it
  let caughtUp = false;
  const starting = server.start().then((port) => ((caughtUp = true), port));
  while (!server.http.listening) await new Promise((ok) => setImmediate(ok));
  t.after(() => server.stop());
  const { port } = server.http.address() as { port: number }, at = `http://127.0.0.1:${port}`;
  await new Promise((ok) => setImmediate(ok)); // now it knows its own name
  const page = await fetch(`${at}/home/`);
  assert.deepEqual([page.status, caughtUp], [200, false]);
  const news = await fetch(`${at}/news`), reader = news.body!.pipeThrough(new TextDecoderStream()).getReader();
  assert.equal(caughtUp, false);
  let text = '';
  while (!/^data: /m.test(text)) text += (await reader.read()).value;
  await starting;
  const first = JSON.parse(/^data: (.*)$/m.exec(text)![1]);
  assert.deepEqual([first.kind, first.when >= clock.now], ['welcome', true]);
  await reader.cancel();
  advance(other, clock.now);
  advance(other, clock.now + 250);
  assert.deepEqual(server.life.world.creatures.map((c) => [c.id, c.at, c.mood, c.bonds]), other.world.creatures.map((c) => [c.id, c.at, c.mood, c.bonds]));
  assert.equal(server.life.world.count.event, other.world.count.event);
  assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM events').get()!.n, other.world.count.event);
});
test('stopped while it still works out the missed time, it keeps what it has', async (t) => {
  const folder = temp(t), store = new Store(folder), { world } = makeLife({ now: MORNING, seed: 4, place: DEEP, creatures: three });
  const server = serverFor(store, world, { now: MORNING + 5 * DAY }), starting = server.start();
  while (!server.http.listening || world.now === MORNING) await new Promise((ok) => setImmediate(ok));
  await server.stop();
  await starting;
  const { now, count } = saved(folder);
  assert.ok(now > MORNING && now < MORNING + 5 * DAY, 'it was in the middle');
  const again = new Store(folder);
  assert.equal(again.db.prepare('SELECT COUNT(*) AS n FROM events').get()!.n, count.event);
  again.close();
});

// ---- guests ----------------------------------------------------------------------------------------------------------

test('however many guests have the page open, the owner gets in', async (t) => {
  const server = serverFor(new Store(temp(t)), makeLife({ now: MORNING }).world, { now: MORNING }), port = await server.start(), stop = new AbortController();
  t.after(async () => { stop.abort(); await server.stop(); });
  const open = async (headers = {}) => (await fetch(`http://127.0.0.1:${port}/news`, { headers, signal: stop.signal })).status;
  const guests = await Promise.all(Array.from({ length: 45 }, () => open()));
  assert.equal(guests.filter((s) => s === 200).length, 30);
  assert.equal(guests.filter((s) => s === 503).length, 15);
  assert.equal(await open({ cookie: `pets-owner=${server.door.key}` }), 200);
});

// ---- copies, and money -----------------------------------------------------------------------------------------------

test('there is a copy from before new code, one for each change, and only the last five are kept', (t) => {
  const folder = temp(t), store = new Store(folder), { world } = makeLife({ now: MORNING });
  assert.equal(store.copyBefore('a', MORNING), null, 'there is no world yet');
  store.save(world, []);
  assert.equal(store.copyBefore('a', MORNING), null, 'the same code');
  const name = store.copyBefore('b', MORNING)!;
  assert.equal(name, 'before-2027-01-01T09-00-00.sqlite');
  assert.equal(store.copyBefore('b', MORNING + 1), null);
  assert.deepEqual(copiesIn(folder).map((c) => [c.name, c.at, c.who]), [[name, MORNING, ['Steepwell']]]);
  for (let i = 1; i < 8; i++) store.copyBefore(`c${i}`, MORNING + i * HOUR);
  assert.deepEqual(copiesIn(folder).length, 5);
  assert.equal(store.lastCopy(), undefined, 'the status page still speaks of the nightly copy');
  store.close();
  assert.match(codeMark(), /^[0-9a-f]{16}$/);
  assert.equal(codeMark(), codeMark());
});
const spend = (ledger: Ledger, dollars: number) => ledger.settle(ledger.reserve({ job: 'scenes', what: 'a scene', model: 'haiku' }, dollars), { dollars, usage: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 }, saved: 0, seconds: 1 });
/** The home with models that cost money, as main.ts puts it together. */
async function home(folder: string, clock: { now: number }) {
  const store = new Store(folder), world = store.load() ?? makeLife({ now: clock.now }).world;
  const parts = await connect({ paid: ['scenes'], keys: '/nowhere', store, world, clock: () => clock.now, offset: () => 0, models: {} });
  const close = () => { store.save(world, []); store.close(); };
  return { store, world, ledger: parts.mind!.ledger, spent: () => Math.round(parts.spending!().spentThisMonth * 100) / 100, close };
}
test('a copy that is put back brings back the world, but not the money: what was spent and what is allowed stay', async (t) => {
  const folder = temp(t), clock = { now: MORNING };
  const one = await home(folder, clock);
  one.world.creatures[0].mood.joy = 0.123;
  spend(one.ledger, 1);
  one.store.save(one.world, []);
  one.store.copy('2027-01-01');
  spend(one.ledger, 1.5);
  one.world.creatures[0].mood.joy = 0.9;
  Object.assign(one.world.settings.money, { perDay: 2.75, paused: true });
  one.store.save(one.world, []);
  assert.throws(() => restore(folder, 'world-2027-01-01.sqlite', clock.now), Refused, 'not while it runs');
  assert.deepEqual([fs.readdirSync(path.join(folder, 'copies')).sort(), fs.existsSync(path.join(folder, 'world.sqlite.new'))], [['spending.sqlite', 'world-2027-01-01.sqlite'], false]);
  one.close();

  const { copy, kept } = restore(folder, 'world-2027-01-01.sqlite', clock.now);
  assert.deepEqual([copy.at, copy.who], [MORNING, ['Steepwell']]);
  const two = await home(folder, clock);
  assert.equal(two.world.creatures[0].mood.joy, 0.123);
  assert.equal(two.spent(), 2.5);
  assert.deepEqual([two.world.settings.money.perDay, two.world.settings.money.paused], [2.75, true]);
  two.world.settings.money.paused = false;
  assert.throws(() => spend(two.ledger, 0.5), /today/, '2.50 of 2.75 are gone');
  two.close();

  restore(folder, kept!, clock.now + 1000); // and undone again
  const three = await home(folder, clock);
  assert.deepEqual([three.world.creatures[0].mood.joy, three.spent()], [0.9, 2.5]);
  three.close();
  for (const name of ['../world.sqlite', 'world-1999-01-01.sqlite']) assert.throws(() => restore(folder, name, clock.now), /no copy named/);
});
test('what was spent before the log had a file of its own is carried over once, also if older code runs in between', async (t) => {
  const folder = temp(t), clock = { now: MORNING }, first = new Store(folder);
  first.save(makeLife({ now: MORNING }).world, []);
  const old = () => new Ledger(first.db, () => ({ perDay: 9, perMonth: 9, perCreature: 9, paused: false }), () => new Date(clock.now)); // as it was until now
  spend(old(), 0.75);
  old().reserve({ job: 'nights', what: 'never answered', model: 'haiku' }, 0.25); // stays counted with the most
  first.copy('2027-01-01');
  first.close();
  for (const time of [1, 2]) {
    const game = await home(folder, clock);
    assert.equal(game.spent(), 1, `start ${time}`);
    game.close();
  }
  const new_ = await home(folder, clock);
  spend(new_.ledger, 0.5);
  new_.close();
  const back = new Store(folder);
  spend(new Ledger(back.db, () => ({ perDay: 9, perMonth: 9, perCreature: 9, paused: false }), () => new Date(clock.now)), 0.1); // the older code
  back.close();
  const again = await home(folder, clock);
  assert.equal(again.spent(), 1.6);
  again.close();
  restore(folder, 'world-2027-01-01.sqlite', clock.now); // a copy with the old table in it
  const last = await home(folder, clock);
  assert.equal(last.spent(), 1.6);
  last.close();
});
test('put back before the new code ever ran: the old log is saved from the world that is replaced', async (t) => {
  const folder = temp(t), clock = { now: MORNING }, store = new Store(folder), limits = () => ({ perDay: 9, perMonth: 9, perCreature: 9, paused: false });
  store.save(makeLife({ now: MORNING }).world, []);
  const old = new Ledger(store.db, limits, () => new Date(clock.now));
  spend(old, 1);
  store.copy('2027-01-01');
  spend(old, 1.5);
  store.close();
  for (const f of ['spending.sqlite', 'copies/spending.sqlite']) fs.rmSync(path.join(folder, f)); // older code did not have it
  restore(folder, 'world-2027-01-01.sqlite', clock.now);
  const game = await home(folder, clock);
  assert.equal(game.spent(), 2.5);
  game.close();
});
test('the companions of the old file never touch the new one: after a crash, and with a world that cannot be read', async (t) => {
  const folder = temp(t), file = path.join(folder, 'world.sqlite'), store = new Store(folder), { world } = makeLife({ now: MORNING });
  store.save(world, []);
  store.copy('2027-01-01');
  store.save({ ...world, now: MORNING + HOUR }, []);
  const crashed = temp(t); // the files as they lie there when the power fails
  fs.cpSync(folder, crashed, { recursive: true });
  store.close();
  assert.ok(fs.statSync(path.join(crashed, 'world.sqlite-wal')).size > 0);
  const { kept } = restore(crashed, 'world-2027-01-01.sqlite', MORNING);
  assert.equal(saved(crashed).now, MORNING);
  assert.equal(copiesIn(crashed).find((c) => c.name === kept)!.at, MORNING + HOUR, 'the last hour was still in the companion');

  fs.writeFileSync(file, 'this is no database'.repeat(500));
  fs.writeFileSync(`${file}-wal`, 'nor is this');
  const broken = restore(folder, 'world-2027-01-01.sqlite', MORNING);
  assert.match(broken.kept!, /^broken-/);
  assert.equal(saved(folder).now, MORNING);
  assert.ok(fs.existsSync(path.join(folder, 'copies', `${broken.kept}-wal`)));
  // A damaged copy is not offered, and not put back.
  fs.writeFileSync(path.join(folder, 'copies/world-2027-01-02.sqlite'), 'neither is this');
  assert.deepEqual(copiesIn(folder).map((c) => c.name), ['world-2027-01-01.sqlite']);
  assert.throws(() => restore(folder, 'world-2027-01-02.sqlite', MORNING), /damaged/);
  assert.equal(saved(folder).now, MORNING);
});

test('a page that nobody sits at asks for a scene much more rarely after an hour, and at once as often again when somebody stirs', () => {
  const life = makeLife({ now: Date.UTC(2027, 0, 1, 9), seed: 3, place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge'] });
  let asked = 0;
  life.onScene = () => void asked++;
  ownerWatches(life, true);
  const during = (minutes: number) => {
    asked = 0;
    advance(life, life.world.now + minutes * 60_000);
    return asked;
  };
  const often = during(30);
  life.world.owner.active = false;
  assert.ok(during(55) > often, 'for the first hour as before');
  during(10);
  assert.ok(during(60) <= 5, 'then a few in an hour');
  life.world.owner.active = true;
  assert.ok(during(30) >= often - 2);
});

test('a world that newer code has saved is refused by older code, and said in plain words', (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-newer-'));
  const store = new Store(folder);
  t.after(() => (store.close(), fs.rmSync(folder, { recursive: true, force: true })));
  const life = makeLife({ now: Date.UTC(2027, 0, 1, 9), seed: 3 });
  store.save(life.world, []);
  assert.deepEqual(store.load(), JSON.parse(JSON.stringify(life.world)));
  store.db.prepare("UPDATE state SET world = json_set(world, '$.madeBy', ?)").run(FORMAT + 1);
  assert.throws(() => store.load(), /newer code.*restore/);
});
