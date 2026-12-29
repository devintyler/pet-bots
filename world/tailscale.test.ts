// The owner's own Tailscale devices: who is recognised, who is not, and that a recognised device gets only the ordinary cookie
// on a plain GET of the page. A pretend daemon answers; the real `tailscale` is never run.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { makeLife } from './begin.ts';
import { WorldServer } from './server.ts';
import { Store } from './store.ts';
import { OwnDevices, tailscaleAddress } from './tailscale.ts';
import type { Ask } from './tailscale.ts';

const ME = '100.100.0.1', MINE = '100.100.0.2', OTHERS = '100.100.0.3', TAGGED = '100.100.0.4', SHARED = '100.100.0.5', HOME = '192.168.50.20';
const folder = (t: TestContext) => {
  const f = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-ts-'));
  t.after(() => fs.rmSync(f, { recursive: true, force: true }));
  return f;
};
/** What the daemon would say about a small tailnet of user 7 (this machine and one device), user 8, a tagged and a shared-in device. */
function daemon(change: (state: any, who: any) => void = () => {}) {
  const calls: string[][] = [];
  const state: any = {
    BackendState: 'Running',
    Self: { UserID: 7, TailscaleIPs: [ME] },
    Peer: {
      a: { UserID: 7, TailscaleIPs: [MINE] }, b: { UserID: 8, TailscaleIPs: [OTHERS] },
      c: { UserID: 7, TailscaleIPs: [TAGGED], Tags: ['tag:server'] }, d: { UserID: 9, TailscaleIPs: [SHARED], ShareeNode: true },
    },
  };
  const whoOf: Record<string, any> = {
    [MINE]: { Node: { User: 7, Addresses: [`${MINE}/32`] }, UserProfile: { ID: 7 } },
    [OTHERS]: { Node: { User: 8, Addresses: [`${OTHERS}/32`] }, UserProfile: { ID: 8 } },
    [TAGGED]: { Node: { User: 7, Tags: ['tag:server'], Addresses: [`${TAGGED}/32`] }, UserProfile: { ID: 7 } },
    [SHARED]: { Node: { User: 9, Sharer: 7, Addresses: [`${SHARED}/32`] }, UserProfile: { ID: 9 } },
  };
  change(state, whoOf[MINE]);
  const ask: Ask = async (args) => {
    calls.push(args);
    if (args[0] === 'status') return JSON.stringify(state);
    const who = whoOf[args[2]];
    if (!who) throw new Error('no such peer');
    return JSON.stringify(who);
  };
  return { ask, calls, state };
}

test('only an address that Tailscale hands out counts, however it is written', () => {
  assert.equal(tailscaleAddress('100.64.0.1'), '100.64.0.1');
  assert.equal(tailscaleAddress('100.127.255.255'), '100.127.255.255');
  assert.equal(tailscaleAddress('::ffff:100.100.0.2'), '100.100.0.2');
  assert.equal(tailscaleAddress('fd7a:115c:a1e0::1234'), 'fd7a:115c:a1e0::1234');
  for (const no of ['127.0.0.1', '::1', '::ffff:127.0.0.1', HOME, '100.63.255.255', '100.128.0.1', '10.0.0.1', 'fd7a:115c:a1e1::1', 'fe80::1%tailscale0', '', undefined, 'localhost', '100.100.0.2.evil'])
    assert.equal(tailscaleAddress(no), null, String(no));
});

test('the own device is recognised; another user, a tagged, a shared-in device, loopback and the home network are not', async (t) => {
  const { ask, calls } = daemon(), own = new OwnDevices(folder(t), ask);
  assert.equal(await own.recognises(MINE, ME), true);
  assert.equal(await own.recognises(`::ffff:${MINE}`, `::ffff:${ME}`), true, 'as an IPv6 socket writes it');
  for (const [from, to] of [[OTHERS, ME], [TAGGED, ME], [SHARED, ME], ['100.100.0.99', ME]]) assert.equal(await own.recognises(from, to), false, from);
  const before = calls.length;
  for (const [from, to] of [['127.0.0.1', ME], [HOME, ME], [MINE, '127.0.0.1'], [MINE, HOME], [undefined, ME], [MINE, undefined]]) assert.equal(await own.recognises(from, to), false, `${from} ${to}`);
  assert.equal(calls.length, before, 'those never reach the daemon');
});

test('it must be this machine’s own Tailscale address, and a tagged or stopped machine recognises nobody', async (t) => {
  assert.equal(await new OwnDevices(folder(t), daemon().ask).recognises(MINE, '100.100.0.77'), false, 'not an address of this machine');
  for (const change of [(s: any) => (s.Self.Tags = ['tag:server']), (s: any) => (s.BackendState = 'Stopped'), (s: any) => (s.Self.UserID = 0)]) {
    const d = daemon();
    change(d.state);
    assert.equal(await new OwnDevices(folder(t), d.ask).recognises(MINE, ME), false);
  }
});

test('the two views of the daemon have to agree', async (t) => {
  for (const change of [
    (_: any, w: any) => (w.UserProfile.ID = 8), (_: any, w: any) => (w.Node.User = 8), (_: any, w: any) => (w.Node.Tags = ['tag:x']),
    (_: any, w: any) => (w.Node.Sharer = 9), (_: any, w: any) => (w.Node.Addresses = ['100.100.0.9/32']), (s: any) => (s.Peer.a.UserID = 8), (s: any) => (s.Peer.a.ShareeNode = true),
  ]) {
    const d = daemon(change);
    assert.equal(await new OwnDevices(folder(t), d.ask).recognises(MINE, ME), false);
  }
});

test('every error, odd answer and slow daemon means not recognised', async (t) => {
  for (const ask of [async () => { throw new Error('no daemon'); }, async () => 'not json', async () => 'null', async () => '{}', async () => '[]'] as Ask[])
    assert.equal(await new OwnDevices(folder(t), ask).recognises(MINE, ME), false);
});

test('answers are remembered briefly, asked once at a time, and limited', async (t) => {
  const clock = { now: 1_000_000 }, { ask, calls } = daemon(), own = new OwnDevices(folder(t), ask, () => clock.now);
  const together = await Promise.all([own.recognises(MINE, ME), own.recognises(MINE, ME), own.recognises(MINE, ME)]);
  assert.deepEqual(together, [true, true, true]);
  assert.equal(calls.length, 2, 'one lookup (status and whois) for all three');
  await own.recognises(MINE, ME);
  assert.equal(calls.length, 2, 'remembered');
  clock.now += 31_000;
  await own.recognises(MINE, ME);
  assert.equal(calls.length, 4, 'and asked again later');
  // A lookup that never ends does not hold up the game, and more than two at once are refused for now.
  const release: Array<() => void> = [];
  const slow = new OwnDevices(folder(t), () => new Promise<string>((ok) => release.push(() => ok('{}'))));
  const open = [slow.recognises('100.100.1.1', ME), slow.recognises('100.100.1.2', ME)];
  assert.equal(await slow.recognises('100.100.1.3', ME), false);
  release.forEach((r) => r());
  await Promise.all(open);
});

test('the switch: off, nobody is recognised, and it holds across restarts', async (t) => {
  const f = folder(t), { ask, calls } = daemon(), own = new OwnDevices(f, ask);
  assert.equal(own.on, true);
  own.on = false;
  assert.equal(new OwnDevices(f, ask).on, false);
  assert.equal(await own.recognises(MINE, ME), false);
  assert.equal(calls.length, 0);
  own.on = true;
  assert.equal(await own.recognises(MINE, ME), true);
});

// ---- in the server: the cookie, and where it is given ----------------------------------------------------------------

/** The server with a pretend `devices` that recognises everybody who is not a name in `not`, and notes what it was asked. */
async function open(t: TestContext, yes = true) {
  const f = folder(t), asked: Array<[string | undefined, string | undefined]> = [];
  const devices = new OwnDevices(f, async () => '{}');
  devices.recognises = async (from, to) => (asked.push([from, to]), yes);
  const server = new WorldServer({ port: 0, address: '127.0.0.1', store: new Store(f), world: makeLife({ now: Date.UTC(2027, 0, 1, 9), seed: 3 }).world, offset: () => 0, devices });
  const port = await server.start();
  t.after(() => server.stop());
  const go = (method: string, address: string, headers: Record<string, string> = {}, body?: string) =>
    new Promise<{ status: number; cookie?: string; text: string }>((ok, fail) => {
      const ask = http.request({ port, host: '127.0.0.1', path: address, method, headers: { host: `127.0.0.1:${port}`, ...headers } }, (reply) => {
        let text = '';
        reply.on('data', (d) => (text += d)).on('end', () => ok({ status: reply.statusCode!, cookie: reply.headers['set-cookie']?.[0], text }));
      });
      ask.on('error', fail).end(body);
    });
  return { server, port, asked, go };
}

test('a recognised device gets the owner cookie on a plain GET of the page, and nowhere else', async (t) => {
  const { server, port, asked, go } = await open(t);
  const page = await go('GET', '/home/');
  assert.equal(page.status, 200);
  assert.equal(page.cookie, server.door.cookie);
  assert.match(page.cookie!, /HttpOnly; SameSite=Strict/);
  assert.deepEqual(asked[0], ['127.0.0.1', '127.0.0.1'], 'it is given the addresses of the socket');
  assert.ok((await go('GET', '/home/index.html')).cookie);
  // Not on anything else, not on other methods, not on a page that is not a person opening it.
  for (const [method, address] of [['GET', '/home/page.ts'], ['GET', '/settings'], ['GET', '/health'], ['POST', '/home/'], ['POST', '/tell'], ['POST', '/sign-in'], ['HEAD', '/home/']])
    assert.equal((await go(method, address, { origin: `http://127.0.0.1:${port}`, 'content-type': 'application/json' }, method === 'POST' ? '{}' : undefined)).cookie, undefined, `${method} ${address}`);
  assert.equal((await go('GET', '/home/', { 'sec-fetch-site': 'cross-site' })).cookie, undefined);
  assert.equal((await go('GET', '/home/', { 'sec-fetch-dest': 'image' })).cookie, undefined);
  assert.ok((await go('GET', '/home/', { 'sec-fetch-site': 'none', 'sec-fetch-dest': 'document' })).cookie);
  // The cookie it gets opens what an owner's does, and a header about forwarding changes nothing.
  assert.equal((await go('GET', '/settings', { cookie: page.cookie!.split(';')[0] })).status, 200);
  assert.equal((await go('GET', '/settings', { 'x-forwarded-for': '100.100.0.2' })).status, 403);
});

test('a wrong Host gets nothing, not even a question to the daemon', async (t) => {
  const { asked, go } = await open(t);
  const bad = await go('GET', '/home/', { host: 'attacker.example:80' });
  assert.deepEqual([bad.status, bad.cookie, asked.length], [421, undefined, 0]);
});

test('not recognised: no cookie; one who is the owner already is not asked again', async (t) => {
  const none = await open(t, false);
  assert.equal((await none.go('GET', '/home/')).cookie, undefined);
  const { server, asked, go } = await open(t);
  await go('GET', '/home/', { cookie: `pets-owner=${server.door.key}` });
  assert.equal(asked.length, 0);
  // A browser signed out by a new key is recognised again on its next visit.
  assert.ok((await go('GET', '/home/', { cookie: 'pets-owner=old' })).cookie);
});

test('the switch is the owner’s, from our own page, and "sign out the others" brings recognised devices back on the next visit', async (t) => {
  const { server, port, go, asked } = await open(t), owner = `pets-owner=${server.door.key}`, json = { 'content-type': 'application/json', origin: `http://127.0.0.1:${port}` };
  assert.equal(JSON.parse((await go('GET', '/sign-in')).text).own, undefined, 'a looker is not told');
  assert.equal(JSON.parse((await go('GET', '/sign-in', { cookie: owner })).text).own, true);
  assert.equal((await go('POST', '/own-devices', json, '{"on":false}')).status, 403, 'a looker cannot switch it');
  assert.equal((await go('POST', '/own-devices', { ...json, cookie: owner }, '{"on":"no"}')).status, 400);
  assert.equal((await go('POST', '/own-devices', { ...json, cookie: owner }, '{"on":false}')).status, 200);
  assert.equal(server.devices.on, false);
  assert.equal(JSON.parse((await go('GET', '/sign-in', { cookie: owner })).text).own, false);
  assert.equal((await go('POST', '/own-devices', { ...json, cookie: owner }, '{"on":true}')).status, 200);
  const done = await go('POST', '/sign-out-others', { ...json, cookie: owner }, '{}');
  assert.equal(done.status, 200);
  asked.length = 0;
  assert.ok((await go('GET', '/home/', { cookie: owner })).cookie, 'the old cookie is nothing now, and the device is recognised again');
});
