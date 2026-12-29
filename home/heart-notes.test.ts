import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BIG_HEARTS } from '../shared/together.ts';
import { BURST, heartLength, heartNotes, keyOf } from './heart-notes.ts';

test('each heart sounds a step higher than the one before, over two octaves', () => {
  const keys = Array.from({ length: 10 }, (_, i) => keyOf(i + 1));
  assert.deepEqual(keys, [...keys].sort((a, b) => a - b));
  assert.equal(new Set(keys).size, 10);
  assert.ok(keys[9] - keys[0] <= 24);
});
test('the big hearts last longer and have more notes; the golden one the most; the burst is where the page bursts', () => {
  for (let n = 1; n <= 10; n++) {
    const notes = heartNotes(n);
    assert.ok(notes.every((x) => x.hz > 200 && x.hz < 8000 && x.long > 0 && x.loud > 0 && x.loud < 0.5 && x.at >= 0), `heart ${n}`);
    assert.ok(notes.some((x) => Math.abs(x.at - BURST) < 0.01), `heart ${n} sounds at the burst`);
  }
  for (const big of BIG_HEARTS) assert.ok(heartNotes(big).length > heartNotes(2).length, `heart ${big}`);
  assert.ok(heartLength(3) > heartLength(2) + 1);
  assert.ok(heartLength(10) > heartLength(9));
});
