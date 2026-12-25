import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { findFile, mayListenOn, sendFile } from './serve.ts';

test('only our own folders and the few libraries are handed out', () => {
  for (const ok of ['/shared/check.ts', '/studio/page/sheet.ts', '/studio/size.ts', '/shared/examples/items/paper-boat.json?x=1', '/lib/three.module.js', '/lib/delaunator.js', '/lib/robust-predicates/esm/util.js']) assert.ok(findFile(ok), ok);
  for (const no of ['/.env', '/studio/money.ts', '/studio/page/../money.ts', '/shared/../.env', '/shared/%2e%2e/package.json', '/shared/..%2fpackage.json', '/package.json', '/world/README.md', '/shared/README.md', '/node_modules/three/package.json', '/%', '/', '/shared/', '/shared/examples', '/lib/robust-predicates/esm/../../package.json', '/lib/robust-predicates/esm/nothing.js', `/shared/${'x'.repeat(5000)}.ts`, 'constructor', '__proto__', '', '/shared/%00.ts'])
    assert.equal(findFile(no), null, no);
});
test('a browser gets TypeScript as JavaScript, which still runs', async () => {
  const server = http.createServer((ask, answer) => sendFile(ask.url!, answer)).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const { port } = server.address() as AddressInfo;
  const answer = await fetch(`http://127.0.0.1:${port}/shared/check.ts`);
  const code = await answer.text();
  server.close();
  assert.match(answer.headers.get('content-type')!, /javascript/);
  assert.ok(!code.includes('export type'));
  const kit = await import(`data:text/javascript,${encodeURIComponent(code)}`);
  assert.equal(kit.check(kit.number(0, 1), 0.5).value, 0.5);
});
test('files are sent compressed, and not again while they have not changed', async () => {
  const server = http.createServer((ask, answer) => sendFile(ask.url!, answer)).listen(0, '127.0.0.1');
  try {
    await new Promise((r) => server.once('listening', r));
    const { port } = server.address() as AddressInfo;
    /** As a browser would ask, without anything being unpacked on the way. */
    const get = (address: string, headers: Record<string, string> = {}) =>
      new Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }>((ok, fail) => {
        http.get({ port, path: address, headers }, (answer) => {
          const parts: Buffer[] = [];
          answer.on('data', (p) => parts.push(p)).on('end', () => ok({ status: answer.statusCode!, headers: answer.headers, body: Buffer.concat(parts) }));
        }).on('error', fail);
      });
    const plain = await get('/lib/three.core.js');
    const small = await get('/lib/three.core.js', { 'accept-encoding': 'gzip, deflate' });
    assert.equal(plain.headers['content-encoding'], undefined);
    assert.equal(small.headers['content-encoding'], 'gzip');
    assert.ok(small.body.length < plain.body.length / 3);
    assert.deepEqual(gunzipSync(small.body), plain.body);
    const again = await get('/lib/three.core.js', { 'accept-encoding': 'gzip', 'if-none-match': small.headers.etag! });
    assert.equal(again.status, 304);
    assert.equal(again.body.length, 0);
    assert.equal((await get('/lib/three.core.js', { 'if-none-match': '"another"' })).status, 200);
  } finally {
    server.close();
  }
});
test('a request that cannot be answered does not stop the server', async () => {
  const broken = new URL('../shared/zz-broken.ts', import.meta.url);
  fs.writeFileSync(broken, 'const = {{{');
  const complain = console.error;
  console.error = () => {};
  const server = http.createServer((ask, answer) => sendFile(ask.url!, answer)).listen(0, '127.0.0.1');
  try {
    await new Promise((r) => server.once('listening', r));
    const at = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const status = async (address: string) => (await fetch(at + address)).status;
    assert.equal(await status('/shared/zz-broken.ts'), 500);
    assert.equal(await status('/lib/robust-predicates/esm/nothing.js'), 404);
    assert.equal(await status('/shared/check.ts'), 200);
  } finally {
    console.error = complain;
    server.close();
    fs.rmSync(broken);
  }
});
test('it does not listen on every address', () => {
  assert.ok(mayListenOn('127.0.0.1') && mayListenOn('192.168.50.92'));
  for (const all of ['0.0.0.0', '::', '[::]', '*', '']) assert.ok(!mayListenOn(all));
});
