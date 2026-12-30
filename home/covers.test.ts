import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hides, share } from './covers.ts';

// The settings as they were measured in a browser on 12-30: left, top, width and height, then the screen.
const box = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height });

test('the settings hide the home on a phone, and not on a PC', () => {
  assert.equal(hides(box(68, 62, 310, 574), 390, 664), true);
  assert.equal(hides(box(1078, 62, 310, 760), 1400, 850), false);
});

test('a closed window covers nothing, and a part off the screen does not count', () => {
  assert.equal(share(box(0, 0, 0, 0), 390, 664), 0);
  assert.equal(share(box(-100, 0, 200, 664), 200, 664), 0.5);
});
