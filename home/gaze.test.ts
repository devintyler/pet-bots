import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Gaze, RESTS, inTheMiddle } from './gaze.ts';

test('the view has to rest on somebody, and the same one is not told of again at once', () => {
  const gaze = new Gaze();
  assert.equal(gaze.update(0, 'a'), null);
  assert.equal(gaze.update(RESTS - 1, 'a'), null);
  assert.equal(gaze.update(RESTS, 'a'), 'a');
  assert.equal(gaze.update(RESTS + 100, 'a'), null);
  // looked away and back: it rests anew, and too soon for this one
  gaze.update(RESTS + 200, null);
  gaze.update(RESTS + 300, 'a');
  assert.equal(gaze.update(3 * RESTS, 'a'), null);
  gaze.update(3 * RESTS, 'b');
  assert.equal(gaze.update(5 * RESTS, 'b'), 'b');
});

test('whoever is nearest the middle of the picture, and nobody at its edge', () => {
  assert.equal(inTheMiddle([{ id: 'a', x: 0.3, y: 0 }, { id: 'b', x: -0.1, y: 0.2 }]), 'b');
  assert.equal(inTheMiddle([{ id: 'a', x: 0.8, y: 0 }]), null);
});
