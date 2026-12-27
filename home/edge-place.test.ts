// The sums behind the tabs at the edges of the screen.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inView, thoughtTabs } from './edge-place.ts';

/** In screen units: -1 is the left edge, 1 the right, and `top` is where its head ends. */
const at = (x: number, half = 0.15, middle = 0, top = 0.2) => inView({ x, half, middle, top });

test('in view is somebody of whom most can be seen inside the outer tenth of each side', () => {
  assert.ok(at(0) && at(0.65) && at(-0.65));
  assert.equal(at(0.8), false, 'half of it is in the outer tenth');
  assert.equal(at(0.95), false, 'the middle is on the screen, but only just');
  assert.equal(at(-0.95), false);
  assert.ok(at(0, 1.5), 'one that is wider than the screen is in view');
  assert.equal(at(0, 0.15, 1.2, 1.4), false, 'below or above the screen');
  assert.equal(at(0, 0.15, 0.9, 1.3), false, 'the head is cut off');
});

const thought = (who: string, from: number) => ({ who, from, key: `${who}-${from}` });

test('at most two thoughts at once, the newest, one each, short, and speech comes first', () => {
  const all = [thought('a', 0), thought('b', 1000), thought('c', 2000), thought('c', 500)];
  assert.deepEqual(thoughtTabs(all, new Set(), 2500).map((t) => t.key), ['c-2000', 'b-1000']);
  assert.deepEqual(thoughtTabs(all, new Set(['c']), 2500).map((t) => t.who), ['b', 'a']);
  assert.deepEqual(thoughtTabs(all, new Set(), 5000).map((t) => t.who), ['c'], 'a thought is gone after a few seconds');
  assert.deepEqual(thoughtTabs(all, new Set(), -1), [], 'not before it has begun');
});
