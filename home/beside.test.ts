import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beyond, free, slideFor, liftFor } from './beside.ts';

const screen = { w: 1600, h: 1000 }, card = { x: 40, y: 100, w: 460, h: 700 }, shop = { x: 1010, y: 100, w: 560, h: 750 }, still = { x: 0, y: 0 };
const it = (x: number, y = 400) => ({ x, y, w: 160, h: 180 });

test('nothing moves for somebody who is clear of every panel', () => {
  assert.deepEqual(slideFor(it(700), [card, shop], still, screen), still);
  assert.deepEqual(slideFor(it(200, 830), [card], still, screen), still, 'below the card one is seen');
});
test('whoever is covered comes out just far enough, at either side', () => {
  assert.equal(slideFor(it(200), [card], still, screen).x, 500 + 14 - 200);
  assert.equal(slideFor(it(1200), [shop], still, screen).x, 1010 - 14 - 160 - 1200);
  const x = slideFor(it(200), [card, shop], still, screen).x + 200;
  assert.ok(x > 500 && x + 160 < 1010);
});
test('it does not move back and forth: a shift that will do is kept', () => {
  const slide = slideFor(it(200), [card], still, screen);
  assert.deepEqual(slideFor(it(260), [card], slide, screen), slide);
  assert.ok(slideFor(it(150), [card], slide, screen).x > slide.x);
});
test('larger than the free part: in its middle', () => {
  const big = { x: 100, y: 300, w: 700, h: 400 }, x = slideFor(big, [card, shop], still, screen).x + 100;
  assert.equal(x + 350, (500 + 1010) / 2);
});
test('one may look past the edge by what is covered there, less what the shift shows', () => {
  assert.deepEqual(free([card, shop], 1600), { left: 500, right: 1010 });
  assert.deepEqual(beyond([], still, 1600), { left: 0, right: 0 });
  assert.equal(beyond([card], still, 1600).left, 500 / 1600);
  assert.equal(beyond([card], { x: 500, y: 0 }, 1600).left, 0);
});
test('on a phone held upright the picture goes up, so that whoever the sheet is about stands above it', () => {
  const sheet = [{ x: 10, y: 400, w: 370, h: 264 }], it = { x: 150, y: 330, w: 90, h: 120 }, view = { top: 8, h: 664 };
  const up = liftFor(it, sheet, { x: 0, y: 0 }, view);
  assert.ok(up.y < 0 && it.y + up.y + it.h <= 400);
  assert.deepEqual(liftFor(it, sheet, up, view), up); // it stays, and nothing trembles
  assert.deepEqual(liftFor({ ...it, y: 100 }, sheet, { x: 0, y: 0 }, view), { x: 0, y: 0 }); // nothing lies over it
  assert.ok(liftFor({ ...it, y: 300, h: 600 }, sheet, { x: 0, y: 0 }, view).y >= -332); // never farther than half the screen
});
