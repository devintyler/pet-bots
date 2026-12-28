import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Gaze, RESTS, inTheMiddle } from './gaze.ts';

test('the view has to rest on somebody, and it is told once for each time it does', () => {
  const gaze = new Gaze();
  assert.equal(gaze.update(0, 'a'), null);
  assert.equal(gaze.update(RESTS - 1, 'a'), null);
  assert.equal(gaze.update(RESTS, 'a'), 'a');
  assert.equal(gaze.update(20 * RESTS, 'a'), null); // still looking: once is enough
  // looked away and back: it is told again, every time
  gaze.update(21 * RESTS, null);
  gaze.update(22 * RESTS, 'a');
  assert.equal(gaze.update(23 * RESTS, 'a'), 'a');
});

test('whoever is nearest the middle of the picture, and nobody at its edge', () => {
  assert.equal(inTheMiddle([{ id: 'a', x: 0.3, y: 0 }, { id: 'b', x: -0.1, y: 0.2 }]), 'b');
  assert.equal(inTheMiddle([{ id: 'a', x: 0.8, y: 0 }]), null);
});
