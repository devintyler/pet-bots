// Where the view goes when it is sent somewhere while a panel at the side has shifted the picture (beside.ts).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { Place } from '../shared/place.ts';
import { Eye } from './eye.ts';

const glade = must(Place, JSON.parse(fs.readFileSync(new URL('./places/glade-deep.json', import.meta.url), 'utf8')), 'glade');
function shifted(): Eye {
  const eye = new Eye();
  eye.shape(1600, 1000);
  eye.place(glade, 'glade');
  eye.show(-4, 1, 9);
  eye.slides = { x: 0.3, y: 0 }; // somebody had to come out from behind a card
  return eye;
}

test('moved by your hand, the view stays where it is when the panel closes', () => {
  const eye = shifted();
  eye.pan(0.05, 0);
  const { x } = eye.wants;
  eye.settle();
  assert.ok(eye.wants.x < x - 1, 'the shift has become its own place');
});
test('sent to somebody after that, it gets there, and not beside it (B64)', () => {
  const eye = shifted();
  eye.pan(0.05, 0);
  eye.show(4, 1, 9);
  eye.settle();
  assert.equal(eye.wants.x, 4);
});
test('the page can tell that the view was sent, and that a hand or the view itself moved it', () => {
  const eye = shifted(), before = eye.sent;
  eye.pan(0.05, 0);
  eye.glide(1, 1, 9);
  eye.follow(null);
  assert.equal(eye.sent, before);
  eye.follow('somebody');
  eye.show(4, 1, 9);
  assert.equal(eye.sent, before + 2);
});
