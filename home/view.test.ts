import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readView } from './view.ts';

const now = 1_800_000_000_000;
const view = { area: 'cave', x: 101.5, y: 0.9, far: 6, following: 'c-2', satBack: false, at: now - 60_000 };

test('the view you had comes back', () => {
  assert.deepEqual(readView(JSON.stringify(view), now), view);
});

test('after half a day it is a new visit', () => {
  assert.equal(readView(JSON.stringify({ ...view, at: now - 13 * 3600_000 }), now), null);
});

test('what cannot be believed is left alone', () => {
  for (const written of [null, '', 'no', '{}', JSON.stringify({ ...view, x: 'left' }), JSON.stringify({ ...view, far: -1 }), JSON.stringify({ ...view, at: now + 3600_000 })])
    assert.equal(readView(written, now), null, String(written));
});
