import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { made, takeMade } from '../draw/ink/made.ts';
import { oval, sketch } from '../draw/ink/index.ts';
import { makeSurfaces } from '../home/tools/make-surfaces.ts';
import { long } from '../tools/long.ts';
import { stampNow } from './made.ts';
import { sendFile } from './serve.ts';

/** Every number of a drawing made from two shapes. */
const drawn = (wide: number) => {
  const drawing = sketch([{ outline: oval(0, 0.3, wide, 0.3), color: [0.2, 0.4, 0.2] }, { outline: oval(0, 0.5, 0.1, 0.1), color: [0.4, 0.4, 0.2] }]);
  const g = drawing.mesh.geometry;
  return [...Object.keys(g.attributes).sort().flatMap((n) => [...g.attributes[n].array]), ...g.index!.array];
};
const forget = () => (made.known.clear(), (made.found = made.missed = 0));

test('a shape that was made ahead comes out the same to the last bit, and one that has changed is worked out anew', () => {
  forget();
  const here = drawn(0.25);
  made.keep = new Map();
  drawn(0.25);
  const all = made.keep;
  made.keep = null;
  forget();
  all.forEach((inside, key) => made.known.set(key, inside));
  assert.deepEqual(drawn(0.25), here);
  assert.equal(made.missed, 0);
  assert.equal(made.found, 2);
  drawn(0.26);
  assert.equal(made.missed, 1, 'only the shape that changed');
  forget();
});
test('a file that is cut short or is something else changes nothing', () => {
  forget();
  for (const bad of [new ArrayBuffer(0), new ArrayBuffer(64), new TextEncoder().encode('There is nothing ready.').buffer]) assert.equal(takeMade(bad), false);
  assert.equal(made.known.size, 0);
});
test('the whole place made ahead is found again, every shape of it', () => {
  forget();
  const file = makeSurfaces('winter');
  assert.equal(takeMade(file.buffer as ArrayBuffer), true);
  assert.ok(made.known.size > 1500);
  made.found = made.missed = 0;
  makeSurfaces('winter'); // building it once more asks for every one of them
  assert.equal(made.missed, 0);
  forget();
});
test('the server makes them once, keeps them, and sends them compressed', long(import.meta.filename, 'tools/made.ts', 'tools/serve.ts', 'home/tools/make-surfaces.ts', 'draw/ink/made.ts'), async () => {
  const server = http.createServer((ask, answer) => sendFile(ask.url!, answer)).listen(0, '127.0.0.1');
  try {
    await new Promise((r) => server.once('listening', r));
    const { port } = server.address() as AddressInfo;
    const get = (address: string, headers: Record<string, string> = { 'accept-encoding': 'gzip' }) =>
      new Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }>((ok, fail) => {
        http.get({ port, path: address, headers }, (answer) => {
          const parts: Buffer[] = [];
          answer.on('data', (p) => parts.push(p)).on('end', () => ok({ status: answer.statusCode!, headers: answer.headers, body: Buffer.concat(parts) }));
        }).on('error', fail);
      });
    const first = await get('/made/surfaces-autumn');
    assert.equal(first.status, 200);
    assert.equal(gunzipSync(first.body).readUInt32LE(0), 0x31667573);
    const file = new URL(`../made/surfaces-autumn-${stampNow()}.gz`, import.meta.url), when = fs.statSync(file).mtimeMs;
    assert.equal((await get('/made/surfaces-autumn', { 'accept-encoding': 'gzip', 'if-none-match': first.headers.etag! })).status, 304);
    assert.equal(fs.statSync(file).mtimeMs, when, 'not made again');
    assert.equal((await get('/made/surfaces-autumn', {})).status, 404);
    // A PC does not wait: it gets nothing while there is no file, and the file is made for the next time.
    fs.rmSync(new URL(`../made/surfaces-spring-${stampNow()}.gz`, import.meta.url), { force: true });
    assert.equal((await get('/made/surfaces-spring?if-ready')).status, 404);
    assert.equal((await get('/made/surfaces-spring')).status, 200);
    assert.equal((await get('/made/surfaces-spring?if-ready')).status, 200);
    assert.equal((await get('/made/surfaces-monsoon')).status, 404);
  } finally {
    server.close();
  }
});
