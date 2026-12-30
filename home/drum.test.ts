// The drum of the rhythm game (drum.ts): whom it is for, and when. The drawing of it is judged by eye.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import type { Act, CreatureNow } from '../shared/messages.ts';
import { drumNow } from './drum.ts';

const read = (name: string) => JSON.parse(fs.readFileSync(new URL(`../shared/examples/heart-moments/${name}.json`, import.meta.url), 'utf8'));

test('the drum: "listen" while it hops (the rhythm from its first landing), "your turn" while it waits, nothing otherwise', () => {
  const waits: CreatureNow = read('rhythm').creature, hop: Act = read('rhythm-hops').act;
  const { rhythm, ...plain } = waits;
  const room = (c: CreatureNow, act?: Act) => ({ creatures: new Map([[c.id, c]]), acts: new Map(act ? [[c.id, act]] : []) });
  const hopping = drumNow(room(plain, hop), hop.arrives + 100)!;
  assert.equal(hopping.listens, false);
  assert.deepEqual(hopping.beats, [0, 450, 900, 1600], 'counted from its first landing');
  const yours = drumNow(room(waits, hop), hop.ends + 1)!;
  assert.ok(yours.listens && !yours.hops);
  assert.deepEqual(yours.beats, rhythm!.beats);
  assert.equal(drumNow(room(waits), rhythm!.until + 1), null, 'it has given up');
  assert.equal(drumNow(room(plain), hop.ends + 1), null);
  assert.equal(drumNow(room(waits, hop), hop.ends + 1, () => false), null, 'not for one in another part of the place');
});
