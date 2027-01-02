// The running game with models and eggs, from the server's side. The models are pretend ones, also where they are called real.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { HATCH_SECONDS } from '../draw/things/hatching.ts';
import { CallFailed } from '../mind/ask/question.ts';
import type { Asker } from '../mind/ask/question.ts';
import { MODELS } from '../mind/models.ts';
import { pretend } from '../mind/pretend/model.ts';
import { pretendRoom } from '../mind/pretend/room.ts';
import { must } from '../shared/check.ts';
import { Health } from '../shared/messages.ts';
import type { News } from '../shared/messages.ts';
import { Incubator } from '../studio/incubator.ts';
import { PRICE } from '../studio/limits.ts';
import { FilePurse } from '../studio/money.ts';
import { PretendOpus } from '../studio/pretend.ts';
import { BlankStudio } from '../studio/tests/kit.ts';
import { fillIn, loadCreature, makeLife } from './begin.ts';
import { setHearts } from './bonds.ts';
import { HATCHES, nestOf } from './eggs.ts';
import { connect } from './models.ts';
import type { Payable } from './models.ts';
import { situationNow } from './scenes.ts';
import { WorldServer } from './server.ts';
import { answerWish, startWish } from './baskets.ts';
import { HOUR, MINUTE, addCreature } from './state.ts';
import { Store } from './store.ts';

const GLADE = path.resolve(import.meta.dirname, '../home/places/glade.json');
const MORNING = Date.UTC(2027, 0, 1, 9);
const NO_KEYS = '/nowhere/.env';
// Lets the pretend model's answer arrive. It waits for nothing but its turn, so no time has to pass.
const soon = () => new Promise((ok) => setImmediate(ok));

type Setup = { folder?: string; clock?: { now: number }; paid?: Payable[]; asker?: Asker; place?: string };
async function open(t: TestContext, { folder, clock = { now: MORNING }, paid = ['scenes'], asker, place = GLADE }: Setup = {}) {
  if (!folder) {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-connect-'));
    t.after(() => fs.rmSync(folder!, { recursive: true, force: true }));
  }
  const store = new Store(folder), world = fillIn(store.load() ?? makeLife({ now: clock.now, seed: 3, place }).world);
  const offset = () => 0, model = asker ?? pretend(5, { mishaps: 0, clock: () => clock.now });
  const parts = await connect({ paid, keys: NO_KEYS, store, world, clock: () => clock.now, offset, models: paid.length ? { haiku: model, deepseek: model } : undefined });
  const server = new WorldServer({ port: 0, address: '127.0.0.1', store, world, clock: () => clock.now, offset, ...parts });
  await server.start();
  let stopped = false;
  const stop = async () => { if (!stopped) { stopped = true; await server.stop(); } };
  t.after(stop);
  /** The owner has the page open. */
  const watch = () => void (server as any).pages.set('page-1', { id: 'page-1', may: 'act', visible: true, line: null, since: Infinity });
  const news: News[] = (server as any).sent;
  const minutes = async (n: number) => {
    for (let i = 0; i < n * 6; i++) {
      clock.now += 10_000;
      server.tick();
      await soon();
    }
  };
  const count = (kind: string) => store.db.prepare('SELECT COUNT(*) AS n FROM events WHERE kind = ?').get(kind)!.n as number;
  return { server, store, world, clock, folder, stop, watch, minutes, news, count, parts };
}
/** Finished eggs, just as the studio leaves them behind. */
async function lay(folder: string, clock: { now: number }, real = true) {
  const dir = path.join(folder, 'studio'), opus = new PretendOpus({ seed: 4 });
  const purse = new FilePurse(path.join(folder, 'elsewhere.jsonl'), () => ({ perMonth: 99, perDay: 99, perCreature: 9, paused: false }), { clock: () => clock.now });
  const incubator = new Incubator({ folder: dir, purse, studio: new BlankStudio(), model: { real, ask: (r) => opus.ask(r) }, clock: () => clock.now }, () => 5);
  incubator.tend({ given: [], residents: [] });
  await incubator.working;
  assert.equal(incubator.shelf([]).length, 3);
}

test('scenes from a model are played, remembered over a restart, and paid from the budget', async (t) => {
  const one = await open(t);
  one.watch();
  await one.minutes(12);
  one.server.save();
  assert.ok(one.count('scene-began') >= 2 && one.count('scene-ended') >= 2);
  const mind = one.parts.mind!, health = must(Health, one.server.health(), 'health');
  assert.ok(mind.state.played.length >= 2 && mind.state.played[0].works);
  assert.ok(health.spentToday > 0 && health.spentThisMonth >= health.spentToday);
  assert.ok(one.world.creatures.every((c) => !c.opinions.length), 'what they think is kept in one place, the mind');
  await one.stop();
  const two = await open(t, { folder: one.folder, clock: one.clock });
  assert.equal(two.parts.mind!.state.played.length, mind.state.played.length);
  assert.equal(two.server.health().spentToday, health.spentToday);
});
test('at night everybody looks back once, also with nobody watching', async (t) => {
  const { minutes, watch, server, clock, parts, store } = await open(t);
  watch();
  await minutes(6);
  (server as any).pages.clear();
  clock.now = MORNING + 21 * HOUR; // six in the morning
  await minutes(1);
  const nights = () => store.spending.prepare("SELECT COUNT(DISTINCT call) AS n FROM spending WHERE job = 'nights' AND day = '2027-01-02'").get()!.n;
  assert.equal(nights(), 1);
  assert.equal(parts.mind!.head('steepwell')!.diary.length > 0, true);
  await minutes(5);
  assert.equal(nights(), 1);
});
test('habits go on while a model thinks, and its scene still comes', async (t) => {
  const answers: (() => void)[] = [], real = pretend(5, { mishaps: 0 });
  const { minutes, watch, count, server, news } = await open(t, { asker: async (q) => { await new Promise<void>((ok) => answers.push(ok)); return real(q); } });
  watch();
  // the look back over the first moments is not asked: too little has happened
  await minutes(3);
  assert.equal(answers.length, 1);
  const acts = () => news.filter((n) => n.kind === 'act').length, before = acts();
  await minutes(2);
  assert.ok(acts() > before + 5, 'it did not stand and wait');
  answers[0]();
  await soon();
  await minutes(0.5);
  server.save();
  assert.equal(count('scene-began'), 1);
});
test('a model that is down, a pause and an empty purse all leave the habits as they are', async (t) => {
  let asked = 0;
  const down: Asker = async () => { asked++; throw new CallFailed('nobody there', { billed: false, again: true }); };
  const { minutes, watch, count, server, news, world, folder } = await open(t, { asker: down });
  watch();
  await minutes(2); // the one question of the visit, before the first round
  assert.equal(asked, 4, 'two tries, and two for the backup');
  assert.equal(server.health().modelErrorsToday, 4);
  world.settings.money.paused = true;
  await minutes(7);
  assert.equal(asked, 4);
  world.settings.money.paused = false;
  // What the studio has spent comes out of the same thirty dollars.
  fs.mkdirSync(path.join(folder, 'studio'), { recursive: true });
  fs.writeFileSync(path.join(folder, 'studio/spending.jsonl'), `${JSON.stringify({ call: 1, at: MORNING, dollars: 29.9999, state: 'paid', creature: '1' })}\n`);
  world.settings.money.perDay = 30;
  await minutes(7);
  assert.equal(asked, 4);
  assert.equal(server.health().spentThisMonth, 29.9999);
  assert.ok(news.filter((n) => n.kind === 'act').length > 30);
  server.save();
  assert.equal(count('scene-began'), 0);
});
test('the studio counts what the scenes have cost', async (t) => {
  const { minutes, watch, world, server, clock, store } = await open(t);
  watch();
  await minutes(12);
  const spent = server.health().spentThisMonth;
  assert.ok(spent > 0);
  world.settings.money.perMonth = world.settings.money.perDay = spent + 0.5;
  const { purse, incubator } = await connect({ paid: ['eggs'], keys: keyFile(t), store, world, clock: () => clock.now, offset: () => 0 });
  assert.ok(incubator, 'it is there only because it was asked for');
  assert.equal(purse.refuses({ what: 'a look', creature: '1', most: 0.49 }), null);
  assert.equal(purse.refuses({ what: 'a look', creature: '1', most: 0.51 }), 'month');
});
function keyFile(t: TestContext): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-key-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'env'), 'PETS_CLAUDE_KEY=not-a-key\n');
  return path.join(dir, 'env');
}

test('without --paid nothing is spent, no key is needed, and the pretend model leaves no trace', async (t) => {
  const { minutes, watch, count, server, store, parts } = await open(t, { paid: [] });
  watch();
  await minutes(12);
  server.save();
  assert.ok(count('scene-began') >= 1);
  assert.equal(parts.incubator, undefined);
  assert.equal(server.health().spentThisMonth, 0);
  assert.equal(store.spending.prepare('SELECT COUNT(*) AS n FROM spending').get()!.n, 0);
  assert.equal(store.db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'mind'").get()!.n, 0);
});
test('the program refuses an unknown thing to pay for, and does not start paid without its keys', (t) => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-main-'));
  t.after(() => fs.rmSync(data, { recursive: true, force: true }));
  const run = (...more: string[]) => spawnSync(process.execPath, [path.resolve(import.meta.dirname, 'main.ts'), '0', '--data', data, ...more], { encoding: 'utf8', timeout: 20_000 });
  assert.equal(run('--paid', 'everything').status, 2);
  assert.equal(run('--paid', 'scenes', '--dice').status, 2);
  for (const what of ['away', 'wishes']) assert.equal(run('--paid', what).status, 2, 'it goes with scenes');
  for (const what of ['scenes', 'eggs']) assert.equal(run('--paid', what, '--keys', NO_KEYS).status, 1);
});

test('finished eggs hatch one a day, and the third rests in a home of three; nothing is given away before', async (t) => {
  const clock = { now: MORNING };
  let game = await open(t, { clock, paid: [] });
  assert.equal(game.world.eggs.length, 0);
  await lay(game.folder, clock);
  await game.minutes(1.5);
  const inside = nestOf(game.world).egg!.creature;
  assert.deepEqual(game.world.eggs.map((e) => [e.id, e.ready]), [['egg-1', true]]);
  assert.equal(game.server.health().eggsInReserve, 2);
  const told = JSON.stringify([game.news, situationNow(game.server.life)]);
  assert.ok(!told.includes(inside.id) && !told.includes(inside.record.name) && !told.includes(inside.record.note));

  const tap = (egg: string) => (game.server as any).hear({ kind: 'open-egg', page: 'page-1', egg }, {});
  assert.equal(tap('egg-7').ok, false);
  assert.ok(tap('egg-1').ok);
  assert.equal(game.world.creatures.length, 1, 'it waits for the other one');
  assert.deepEqual(game.world.eggs.map((e) => [e.ready, e.called]), [[false, true]]);
  for (let i = 0; i < 60 && game.world.creatures.length < 2; i++) await game.minutes(1 / 6);
  assert.equal(game.world.creatures.length, 2);
  assert.ok(!situationNow(game.server.life).cast.some((c) => c.who === inside.id), 'nobody writes a scene for somebody still in the shell');
  assert.equal(game.store.db.prepare('SELECT COUNT(*) AS n FROM records WHERE creature = ?').get(inside.id)!.n, 1);
  assert.equal(tap('egg-1').ok, false, 'an egg opens once');
  await game.minutes(1);
  assert.equal(game.news.filter((n) => n.kind === 'hatch').length, 1);
  const hatched = game.news.find((n) => n.kind === 'hatch')!.when;
  assert.ok(!game.news.some((n) => n.kind === 'act' && n.act.who === inside.id && n.act.starts < hatched + (HATCHES / 0.7) * 1000), 'it comes out in peace');
  assert.ok(situationNow(game.server.life).cast.some((c) => c.who === inside.id));
  assert.equal(game.world.eggs.length, 0, 'one a day');

  // A restart in between, and the next morning.
  await game.stop();
  clock.now += 24 * HOUR;
  game = await open(t, { folder: game.folder, clock, paid: [] });
  assert.deepEqual(game.world.eggs.map((e) => [e.id, e.ready]), [['egg-2', true]]);
  assert.ok(tap('egg-2').ok);
  await game.minutes(2);
  clock.now += 24 * HOUR;
  await game.minutes(1);
  assert.deepEqual(game.world.eggs.map((e) => [e.id, e.ready]), [['egg-3', false]], 'the home is full');
  assert.match(tap('egg-3').why, /full/);
  game.world.settings.world.creatures = 4;
  await game.minutes(1);
  assert.equal(game.world.eggs[0].ready, true);
  assert.ok(tap('egg-3').ok);
  await game.minutes(2);
  assert.equal(new Set(game.world.creatures.map((c) => c.id)).size, 4);
});
test('what a pretend Opus made, and a file that is broken, stay on the shelf', async (t) => {
  const clock = { now: MORNING }, game = await open(t, { clock, paid: [] });
  await lay(game.folder, clock, false);
  await game.minutes(1.5);
  assert.equal(game.world.eggs.length, 0);
  assert.equal(game.server.health().eggsInReserve, 0);
  const complain = console.error, said: string[] = [];
  console.error = (line: string) => void said.push(line);
  t.after(() => void (console.error = complain));
  fs.writeFileSync(path.join(game.folder, 'studio/egg-0009.json'), '{ "half": ');
  await game.minutes(1.5);
  assert.match(said[0], /egg-0009.json cannot be read/);
});
test('the nightly copy holds the eggs in reserve and what they cost', async (t) => {
  const clock = { now: MORNING }, game = await open(t, { clock, paid: [] });
  await lay(game.folder, clock);
  clock.now += 24 * HOUR;
  game.server.tick();
  assert.ok(fs.existsSync(path.join(game.folder, 'copies/studio/egg-0001.json')));
});
test('away for five days: something happens on the first three, at most five calls a day, and you can read it', async (t) => {
  const clock = { now: MORNING }, real = pretend(5, { mishaps: 0, clock: () => clock.now }), calls: number[] = [];
  const game = await open(t, { clock, paid: ['scenes', 'away'], asker: async (q) => { if (q.what.startsWith('away')) calls.push(clock.now); return real(q); } });
  const { world, server } = game;
  game.watch();
  await game.minutes(1);
  (server as any).pages.clear();
  for (let i = 0; i < 5 * 24 * 12; i++) {
    clock.now += 5 * MINUTE;
    server.tick();
    await soon();
  }
  assert.ok(calls.length >= 9 && calls.length <= 15, `${calls.length} calls`);
  assert.ok(calls.every((at) => calls.filter((x) => x > at - 24 * HOUR && x <= at).length <= 5 && at < MORNING + 73 * HOUR));
  assert.ok(world.creatures.every((c) => c.stance === 'sleep'));
  assert.ok(world.stories.length >= calls.length / 2 && world.stories.length <= calls.length, `${world.stories.length} stories`);
  assert.ok(world.stories.every((s) => s.left.length), 'something is left of each');
  game.watch();
  await game.minutes(0.5);
  const { lines } = (server as any).hear({ kind: 'what-happened', page: 'page-1', who: 'steepwell' }, {});
  assert.match(lines[0], /^[2-5] days ago, .*: Steepwell /);
  assert.ok(lines.length <= 20 && lines.at(-1) !== undefined);
});
test('a model thinks up things to wish for only with a word of its own, ahead of time, and three times a day at most', async (t) => {
  const usage = { input: 900, cacheRead: 0, cacheWrite: 0, output: 900 }, real = pretend(5, { mishaps: 0 });
  const thing = { name: 'Umbrella for a snail', note: 'It rains a lot down there.', size: 0.5, layers: [{ form: 'cap', color: '#c94f6d' }, { form: 'stick', w: 0.4, y: -0.5, color: '#7a5a48', surface: 'velvet' }] };
  for (const paid of [['scenes'], ['scenes', 'wishes']] as Payable[][]) {
    let asked = 0;
    const game = await open(t, { paid, asker: async (q) => (q.what.startsWith('wish') ? (asked++, { text: JSON.stringify(asked === 1 ? thing : { name: 'Blob', layers: [{ color: '#ffffff' }] }), finished: true, usage }) : real(q)) });
    const [c] = game.world.creatures;
    game.watch();
    await game.minutes(2);
    if (!paid.includes('wishes')) {
      assert.equal(asked, 0);
      await game.stop();
      continue;
    }
    if (!c.wish) assert.equal(c.dream?.name, thing.name);
    if (!c.wish) startWish(game.server.life, c);
    const wished = game.server.life.thing(c.wish!.thing)!;
    assert.deepEqual([wished.record.name, wished.record.size, wished.record.layers.length], [thing.name, 0.2, 2]); // and what was wrong is repaired
    for (let i = 0; i < 6; i++) {
      answerWish(game.server.life, c.id, false);
      game.clock.now += HOUR;
      await game.minutes(12); // when a scene is being written it waits, and asks again after ten minutes
    }
    assert.ok(asked >= 2 && asked <= 3, `${asked} calls`);
    assert.equal(c.dream, undefined, 'one plain blob is refused');
  }
});
test('while you are away a model that writes nonsense is asked five times a day, a paused one never', async (t) => {
  const clock = { now: MORNING };
  let asked = 0;
  const game = await open(t, { clock, paid: ['scenes', 'away'], asker: async () => (asked++, { text: '{"scenes": []}', finished: true, usage: { input: 1, cacheRead: 0, cacheWrite: 0, output: 1 } }) });
  const hours = async (n: number) => { for (let i = 0; i < n * 6; i++) { clock.now += 10 * MINUTE; game.server.tick(); await soon(); } };
  game.world.settings.money.paused = true;
  await hours(8);
  assert.equal(asked, 0);
  game.world.settings.money.paused = false;
  await hours(9);
  assert.equal(asked, 5, 'the backup is one of the five');
  assert.equal(game.world.stories.length, 0);
  const only = await open(t, { clock: { now: MORNING }, asker: async () => assert.fail('scenes alone do not pay for this') });
  only.clock.now += 4 * HOUR;
  only.server.tick();
  await soon();
  assert.equal(only.world.nextHappening, 0);
});
test('a goodbye makes room, is kept over a restart, and no model takes the party for its own scene', async (t) => {
  const clock = { now: MORNING }, game = await open(t, { clock });
  addCreature(game.world, loadCreature('selvedge'));
  game.watch();
  await game.minutes(0.5);
  const mind = game.parts.mind!;
  await mind.scene(situationNow(game.server.life)); // written, and never played
  assert.ok((game.server as any).hear({ kind: 'say-goodbye', page: 'page-1', who: 'selvedge' }, {}).ok);
  assert.match((game.server as any).hear({ kind: 'open-egg', page: 'page-1', egg: 'egg-1' }, {}).why, /first the goodbye/);
  await game.minutes(5);
  assert.deepEqual([game.world.creatures.map((c) => c.id), game.news.some((n) => n.kind === 'gone' && n.id === 'selvedge')], [['steepwell'], true]);
  assert.ok(!mind.state.played.some((p) => p.event === game.store.after(0).find((e) => e.kind === 'scene-began' && e.from === 'owner')!.number));
  await game.stop();
  const again = await open(t, { folder: game.folder, clock });
  assert.equal(again.world.left[0].creature.id, 'selvedge');
  const { lines } = (again.server as any).hear({ kind: 'what-happened', page: 'page-1' }, {});
  assert.ok(lines.includes('Selvedge said goodbye and left.'));
});
test('a new egg is only bought when none is in reserve and there will be room for it', async (t) => {
  const clock = { now: MORNING }, game = await open(t, { clock, paid: [] }), { world, server } = game;
  let bought = 0;
  server.options.incubator = { tend: () => void bought++, stop: async () => {}, mistakes: [] } as unknown as Incubator;
  await game.minutes(1.5);
  assert.ok(bought > 0, 'one of three lives here');
  world.settings.world.creatures = 1;
  bought = 0;
  await game.minutes(3);
  assert.equal(bought, 0, 'the home is full');
  world.settings.world.creatures = 2;
  await lay(game.folder, clock);
  await game.minutes(1.5);
  assert.equal(world.eggs.length, 1);
  bought = 0;
  await game.minutes(3);
  assert.equal(bought, 0, 'the last place is for the one in the nest');
});
test('numbers that are written down twice are the same', () => {
  assert.equal(HATCHES, HATCH_SECONDS);
  assert.deepEqual(PRICE, MODELS.opus.price);
});

test('why it takes that colour for its room: asked once with --paid rooms, ahead, and not again after a restart; never without it', async (t) => {
  let asked = 0, fails = true;
  const printed = t.mock.method(console, 'error', () => {}); // the running game keeps errors only (deploy/pets-home.service)
  const real = pretendRoom(3), deep = path.resolve(import.meta.dirname, '../home/places/glade-deep.json');
  const asker: Asker = async (q) => { asked++; if (fails) throw new CallFailed('busy', { billed: false, again: true }); return real(q); };
  const one = await open(t, { paid: ['rooms'], asker, place: deep });
  one.watch();
  await one.minutes(1);
  assert.ok(Number(asked) === 0, 'nobody has three hearts');
  setHearts(one.server.life, one.world.creatures[0], 3);
  await one.minutes(1);
  const room = one.world.tree!.rooms[0];
  assert.ok(Number(asked) === 1 && room.choice!.by === 'code' && one.world.tree!.next, 'the call failed: plain words, and it waits for you all the same');
  assert.match(String(printed.mock.calls.at(-1)?.arguments[0]), /a room's colour: plain words for .*: .*busy/);
  fails = false;
  await one.minutes(12);
  assert.ok(Number(asked) === 2 && (room.choice!.by as string) === 'model', 'a second try');
  const says = room.choice!.says;
  await one.stop();
  const two = await open(t, { folder: one.folder, clock: one.clock, paid: ['rooms'], asker });
  await two.minutes(30);
  assert.ok(Number(asked) === 2 && two.world.tree!.rooms[0].choice!.says === says, 'kept');
  await two.stop();
  const free = await open(t, { paid: [], asker, place: deep });
  assert.equal(free.parts.chooser, undefined);
  setHearts(free.server.life, free.world.creatures[0], 3);
  await free.minutes(30);
  assert.ok(Number(asked) === 2 && free.world.tree!.rooms[0].choice!.by === 'code');
});
