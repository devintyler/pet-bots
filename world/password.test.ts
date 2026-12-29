// Signing in with the password, from outside: what lets a browser in, what does not, and how guessing is slowed down.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { makeLife } from './begin.ts';
import { Password } from './password.ts';
import { WorldServer } from './server.ts';
import { MINUTE, SECOND } from './state.ts';
import { Store } from './store.ts';

const MORNING = Date.UTC(2027, 0, 1, 9), WORD = 'plum jam 7';
const temp = (t: TestContext) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
};
async function open(t: TestContext) {
  const folder = temp(t), clock = { now: MORNING }, store = new Store(folder), world = makeLife({ now: clock.now, seed: 3 }).world;
  const server = new WorldServer({ port: 0, address: '127.0.0.1', store, world, clock: () => clock.now, offset: () => 0 });
  const port = await server.start();
  t.after(() => server.stop());
  const at = `http://127.0.0.1:${port}`, owner = `pets-owner=${server.door.key}`;
  const post = async (address: string, body: unknown, headers: Record<string, string> = {}) => {
    const r = await fetch(at + address, { method: 'POST', headers: { 'content-type': 'application/json', origin: at, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
    return { status: r.status, cookie: r.headers.get('set-cookie')?.split(';')[0], full: r.headers.get('set-cookie'), ...(await r.json() as { ok: boolean; why?: string }) };
  };
  const signIn = (password: string) => post('/sign-in', { password });
  const set = async () => ((await (await fetch(`${at}/sign-in`)).json()) as { set: boolean }).set;
  const isOwner = async (cookie: string) => (await fetch(`${at}/settings`, { headers: { cookie } })).status === 200;
  return { server, folder, clock, at, owner, post, signIn, set, isOwner };
}

test('without a password nobody gets in by one; the owner sets it, and only a slow hash of it is kept', async (t) => {
  const { folder, owner, post, signIn, set, isOwner } = await open(t), file = path.join(folder, 'owner-password');
  assert.equal(await set(), false);
  assert.equal((await signIn(WORD)).status, 409);
  assert.equal((await post('/password', { password: WORD })).status, 403, 'a looker may not set it');
  assert.equal((await post('/password', { password: 'abc' }, { cookie: owner })).ok, false);
  assert.equal(await set(), false);
  assert.ok((await post('/password', { password: WORD }, { cookie: owner })).ok);
  assert.equal(await set(), true);
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  assert.ok(!fs.readFileSync(file, 'utf8').includes('plum'));
  const wrong = await signIn('plum jam 8');
  assert.deepEqual([wrong.status, wrong.cookie], [403, undefined]);
  const right = await signIn(WORD);
  assert.equal(right.status, 200);
  assert.match(right.full!, /HttpOnly; SameSite=Strict; Path=\/; Max-Age=/);
  assert.ok(await isOwner(right.cookie!));
  // Changed, and then removed. Whoever is signed in stays signed in.
  assert.ok((await post('/password', { password: 'another one' }, { cookie: owner })).ok);
  assert.equal((await signIn(WORD)).status, 403);
  assert.equal((await signIn('another one')).status, 200);
  assert.ok((await post('/password', { password: null }, { cookie: owner })).ok);
  assert.equal((await signIn('another one')).status, 409);
  assert.ok(await isOwner(right.cookie!));
});

test('a change that is still being worked out when its browser is signed out changes nothing', async (t) => {
  const password = new Password(temp(t), () => MORNING);
  assert.match((await password.change(WORD, () => false))!, /signed out/);
  assert.equal(password.set, false);
});

test('it is taken only from our own page, under a name we know, and as JSON', async (t) => {
  const { owner, post } = await open(t);
  await post('/password', { password: WORD }, { cookie: owner });
  for (const address of ['/sign-in', '/password', '/sign-out-others']) {
    assert.equal((await post(address, { password: WORD }, { cookie: owner, origin: 'http://evil.example' })).status, 403, address);
    assert.equal((await post(address, { password: WORD }, { cookie: owner, 'content-type': 'text/plain' })).status, 415, address);
  }
  assert.equal((await post('/sign-in', 'no json')).status, 400);
  assert.equal((await post('/sign-in', 'null')).status, 400);
  assert.equal((await post('/sign-in', { password: 7 })).status, 400);
  assert.equal((await post('/sign-in', { password: 'x'.repeat(5000) })).status, 413);
});

test('wrong tries make one wait, longer each time, and the right word has to wait too', async (t) => {
  const { owner, post, signIn, clock } = await open(t);
  await post('/password', { password: WORD }, { cookie: owner });
  for (let i = 0; i < 3; i++) assert.equal((await signIn('not it at all')).status, 403);
  const held = await signIn(WORD);
  assert.deepEqual([held.status, held.why], [429, 'Too many wrong tries. Wait 5 seconds, then try again.']);
  clock.now += 5 * SECOND;
  assert.equal((await signIn('not it at all')).status, 403);
  clock.now += 9 * SECOND;
  assert.equal((await signIn(WORD)).status, 429, 'ten seconds this time');
  clock.now += SECOND;
  assert.equal((await signIn(WORD)).status, 200);
  assert.equal((await signIn('not it at all')).status, 403, 'and this address is forgiven');
});

test('many addresses do not get around it, and the wait of all together has an end', async (t) => {
  const folder = temp(t), clock = { now: MORNING }, password = new Password(folder, () => clock.now);
  await password.change(WORD);
  const status = async (word: string, from: string) => {
    const tried = await password.try(word, from);
    return tried.ok ? 200 : tried.status;
  };
  for (let i = 0; i < 10; i++) assert.equal(await status('guess it', `10.0.0.${i}`), 403);
  assert.equal(await status(WORD, '10.0.0.99'), 429, 'somebody new waits too');
  for (let i = 0; i < 12; i++) {
    clock.now += 10 * MINUTE; // never longer than this
    assert.equal(await status('guess it', `10.0.1.${i}`), 403);
  }
  clock.now += 10 * MINUTE;
  assert.equal(await status(WORD, '10.0.0.99'), 200);
  // Tries side by side do not slip through together.
  clock.now += 25 * 60 * MINUTE;
  const together = await Promise.all(Array.from({ length: 8 }, (_, i) => status('guess it', `10.0.2.${i}`)));
  assert.deepEqual(together.filter((s) => s === 403).length, 1);
});

test('signing out the others: a new key, and only who asked keeps the home', async (t) => {
  const { folder, at, owner, post, signIn, isOwner, server } = await open(t);
  await post('/password', { password: WORD }, { cookie: owner });
  const phone = (await signIn(WORD)).cookie!;
  const page = await fetch(`${at}/news`, { headers: { cookie: phone } }), reader = page.body!.getReader();
  await reader.read();
  assert.equal((await post('/sign-out-others', {})).status, 403);
  const done = await post('/sign-out-others', {}, { cookie: owner });
  assert.equal(done.status, 200);
  assert.notEqual(done.cookie, owner);
  assert.ok(await isOwner(done.cookie!));
  assert.ok(!(await isOwner(owner)) && !(await isOwner(phone)));
  while (!(await reader.read()).done); // the page that was open is cut off
  assert.equal((await fetch(`${at}/owner?key=${server.door.key}`, { redirect: 'manual' })).status, 303);
  assert.equal(fs.readFileSync(path.join(folder, 'owner-key'), 'utf8'), server.door.key);
  assert.equal(fs.statSync(path.join(folder, 'owner-key')).mode & 0o777, 0o600);
  assert.equal((await signIn(WORD)).status, 200, 'the password stays');
});

test('four characters are enough, three are not', async (t) => {
  const { owner, post, signIn } = await open(t);
  assert.equal((await post('/password', { password: 'abc' }, { cookie: owner })).ok, false);
  assert.ok((await post('/password', { password: '7391' }, { cookie: owner })).ok);
  assert.equal((await signIn('7390')).status, 403);
  assert.equal((await signIn('7391')).status, 200);
  // What guessing can get from outside (the test above shows the limits at work): 10 free tries from anywhere, then 5 s, 10 s,
  // 20 s ... up to 10 minutes between tries for all addresses together, so about 17 tries in the first 11 minutes and about
  // 144 more in each day after that.
});
