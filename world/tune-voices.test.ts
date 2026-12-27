import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { makeLife } from './begin.ts';
import { grownRecord } from './growth.ts';
import { Refused, Store } from './store.ts';
import { tuneSaved } from './tune-voices.ts';

test('tuned voices go into every record of a saved world, with a copy kept, and stay when it grows', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-tune-'));
  const world = makeLife({ now: Date.UTC(2027, 0, 1, 10), creatures: ['steepwell', 'beware'] }).world;
  const c = world.creatures[0]!;
  c.growth = { born: structuredClone(c.record), nights: 30, traits: { bold: 0, cheer: 0, curious: 0, bounce: 0, tempo: 0, awake: 0 }, counted: 0 };
  c.wardrobe = { original: structuredClone(c.record), liking: 1, forms: [], wears: 'original', before: 'original' };
  let store = new Store(folder);
  store.save(world, []);
  const settings = path.join(folder, 'settings.json');
  fs.writeFileSync(settings, JSON.stringify({ creatures: { 'game:steepwell': { pitch: 2, speed: 1.2, gaps: 1, tune: 1.5, variety: 0, bright: 0, punch: 0 }, 'game:nobody': {}, 'example:beware': { pitch: 3 } } }));
  assert.throws(() => tuneSaved(folder, settings, 0), Refused, 'not while somebody has the world open');
  store.close();

  const { copy, done, missing } = tuneSaved(folder, settings, Date.UTC(2027, 0, 1));
  assert.deepEqual(done, [{ id: 'steepwell', name: c.record.name, records: 3 }]);
  assert.deepEqual(missing, ['nobody']);
  assert.ok(fs.existsSync(path.join(folder, 'copies', copy)));
  store = new Store(folder);
  const [steepwell, beware] = store.load()!.creatures;
  store.close();
  for (const record of [steepwell!.record, steepwell!.growth!.born, steepwell!.wardrobe!.original, grownRecord(steepwell!.growth!)])
    assert.deepEqual([record.voice.tuned?.speed, record.voice.tuned?.melody], [1.2, 1.5]);
  assert.equal(beware!.record.voice.tuned?.pitch, 2, 'as its example file says: an example entry is not about a saved world');
  fs.rmSync(folder, { recursive: true });
});
