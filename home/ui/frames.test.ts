// The grown panels move parts of index.html into their frames by id (arrange.ts). One that is missing there would stop the whole page.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { HANGINGS } from './hangings.ts';

const read = (file: string) => fs.readFileSync(new URL(file, import.meta.url), 'utf8');
const page = read('../index.html'), ids = new Set([...page.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));

test('every part that a frame asks for stands in the page, once', () => {
  const asked = ['pop-ups.ts', 'mist.ts'].flatMap((f) => [...read(f).matchAll(/here\(([^)]*)\)/g)].flatMap((m) => [...m[1].matchAll(/'([^'$]+)'/g)].map((x) => x[1])));
  assert.ok(asked.length > 20);
  for (const id of [...asked, ...HANGINGS, ...['changed', 'grown'].flatMap((x) => [`${x}-two`, `${x}-before`, `${x}-now`])]) assert.ok(ids.has(id), id);
  assert.equal(new Set(asked).size, asked.length);
});
test('the loading screen comes first, and its styles before those of the panels', () => {
  assert.ok(page.indexOf('./loading.ts') < page.indexOf('./page.ts'));
  assert.ok(page.indexOf('ui/loading.css') < page.indexOf('ui/ui.css'));
  assert.ok(read('loading.css').length < 7000);
});
test('index.html asks for the same kind of screen as screen.ts, and the phone has the last word in the styles', async () => {
  const { WIDE } = await import('./screen.ts');
  assert.ok(page.includes(`matchMedia('${WIDE}')`));
  assert.ok(page.lastIndexOf('<link rel="stylesheet"') === page.indexOf('<link rel="stylesheet" href="./ui/phone.css"'));
  for (const id of ['bar', 'bar-say', 'bar-follow', 'bar-more', 'bar-goods', 'more', 'say-to']) assert.ok(ids.has(id), id);
});
