import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { makeServer } from '../serve.js';
import { makeMix } from '../mix.js';
import { plan } from '../write.js';
import { roll } from '../src/dice.js';
import { SECOND } from '../src/records.js';
import { HERE } from '../static.js';
import { promptsFile } from '../prompts-file.js';
import { GUIDE } from '../prompts.js';
import * as R from '../src/record.js';
import * as P from '../src/parts.js';

const eggs = plan().map((p) => ({ ...p, done: true, records: [roll(p.id)] }));
async function site(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-'));
  fs.mkdirSync(path.join(dir, 'creatures'));
  for (const e of eggs) fs.writeFileSync(path.join(dir, 'creatures', e.id + '.json'), JSON.stringify(e));
  const s = makeServer(dir);
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  t.after(() => (s.closeAllConnections(), s.close()));
  const at = `http://127.0.0.1:${s.address().port}`;
  return {
    get: (u) => fetch(at + u),
    post: (o) => fetch(at + '/api/answers', { method: 'POST', body: JSON.stringify(o) }),
  };
}

test('36 creatures, four of each group on every shelf, in a different order each time', () => {
  const m = makeMix(eggs);
  assert.equal(m.length, 36);
  for (let n = 0; n < 3; n++)
    for (const g of ['own', 'blind', 'looking']) assert.equal(m.slice(n * 12, n * 12 + 12).filter((c) => c.group === g).length, 4);
  assert.notDeepEqual(m.map((c) => c.record.name), makeMix(eggs).map((c) => c.record.name));
  assert.throws(() => makeMix(eggs.slice(1)), /of 12/);
});
test('the page learns who made what only after Finish, and then the answers are fixed', async (t) => {
  const s = await site(t);
  const before = await (await s.get('/api/test')).json();
  assert.deepEqual(Object.keys(before).sort(), ['creatures', 'done', 'picks', 'seen']);
  assert.ok(before.creatures.every((c) => Object.keys(c).sort().join() === 'id,record'));
  for (const hidden of ['/src/records.js', '/src/../src/records.js', '/src/%72ecords.js', '/out/mix.json', '/mix.js', '/page/../run.js', '/PROMPTS.md'])
    assert.equal((await s.get(hidden)).status, 404, hidden);
  assert.equal((await s.get('/page/page.js')).status, 200);
  assert.equal((await (await s.post({ picks: [1, 2], seen: [0], done: true })).json()).done, false); // not before all three shelves
  assert.equal((await s.post({ picks: [99], seen: [0], done: false })).status, 400);
  const end = await (await s.post({ picks: [1, 2, 3], seen: [0, 1, 2], done: true })).json();
  assert.ok(end.done);
  assert.equal(end.groups.reduce((n, g) => n + g.liked, 0), 3);
  const late = await (await s.post({ picks: [], seen: [0, 1, 2], done: false })).json();
  assert.deepEqual(late.picks, [1, 2, 3]);
});
test('the drawing code is the visual test, unchanged, and so are its twelve', () => {
  const old = path.join(HERE, '../visual-test/src');
  for (const f of fs.readdirSync(path.join(HERE, 'src')))
    assert.ok(fs.readFileSync(path.join(HERE, 'src', f)).equals(fs.readFileSync(path.join(old, f))), f);
  assert.equal(SECOND.length, 12);
});
test('PROMPTS.md is exactly what would be sent', () => {
  assert.equal(fs.readFileSync(path.join(HERE, 'PROMPTS.md'), 'utf8'), promptsFile());
});
test('every word the guide offers is one the drawing code knows', () => {
  const row = (name) => GUIDE.split('\n').find((l) => l.startsWith('| `' + name + '`')).split('|')[2];
  const words = (s) => s.split(/[,;]/).map((x) => x.trim()).filter((x) => /^[a-z]+$/.test(x));
  const lists = { skin: R.SKINS, mouth: R.MOUTHS, ears: P.EARS, top: P.TOPS, back: P.BACKS, tail: P.TAILS, neck: P.NECKS, arms: P.ARMS, legs: P.LEGS };
  for (const [name, known] of Object.entries(lists)) {
    const all = Array.isArray(known) ? known : Object.keys(known);
    assert.ok(words(row(name)).length > 2);
    for (const w of words(row(name))) assert.ok(all.includes(w), `${name}: ${w}`);
  }
});
test('starting without saying which costs nothing', () => {
  assert.throws(() => execFileSync('node', [path.join(HERE, 'run.js')], { stdio: 'pipe' }));
});
