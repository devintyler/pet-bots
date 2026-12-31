// What can be said of the interface without a page: which look it wears, how things grow, and that secondary sounds go by one level.
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { Passing, pop, push, sprigs, swing, way } from './paint.ts';
import { opens } from './pieces.ts';
import { SECONDARY, UiSounds, pitch, trimOf } from './sound.ts';
import { LOOKS, lookAt } from './themes.ts';
import { arch, boardShape, widened } from './tree-wood.ts';

test('the look goes by the hour, and in the cave it is always the cave', () => {
  assert.deepEqual([3, 6, 12, 19.4, 19.5, 23.9].map((h) => lookAt(h, false)), ['night', 'day', 'day', 'day', 'night', 'night']);
  assert.equal(lookAt(12, true), 'cave');
});
test('a vine goes through its points and keeps its leaves when it is laid out again', () => {
  const steps = way([[0, 0], [60, 20], [90, 80]]);
  assert.deepEqual([steps[0].slice(0, 2), steps.at(-1)!.slice(0, 2)], [[0, 0], [90, 80]]);
  assert.ok(steps.some(([x, y]) => Math.hypot(x - 60, y - 20) < 0.01));
  assert.deepEqual(sprigs(steps, 3, 8), sprigs(steps, 3, 8));
});
test('what grows ends at its full size; a pushed leaf comes to rest, so that nothing has to be drawn any more', () => {
  assert.deepEqual([pop(0), pop(1), pop(9)], [0, 1, 1]);
  const leaf = { x: 10, y: 10, ang: 0, vel: 0 };
  assert.equal(push([leaf], 200, 10, 48, 1), 0);
  assert.equal(push([leaf], 5, 10, 48, 1), 1);
  let frames = 0;
  while (swing(leaf, 1 / 60)) assert.ok(++frames < 600);
  assert.ok(frames > 10);
});
test('the bud opens slowly and arrives', () => {
  let open = 0, seconds = 0;
  for (; open < 1; seconds += 1 / 60) open = opens(open, 1, 1 / 60);
  assert.ok(seconds > 1.5 && seconds < 1.9);
});
test('neighbours on the scale sound different, and every secondary sound carries the one level', () => {
  assert.equal(pitch(330, 5), 660);
  assert.ok(pitch(330, -1) < 330);
  assert.equal(trimOf('night', 'hover'), 0.5 + SECONDARY);
  assert.equal(trimOf('night', 'press'), 0.9);
  for (const look of LOOKS) assert.ok(Number.isFinite(trimOf(look, 'leaves')));
});
test('outlines in wood stay about as large as they are meant to be, and grow on every side', () => {
  for (const outline of [arch(476, 750), boardShape(0, 0, 400, 206)]) {
    const across = (o: typeof outline) => Math.max(...o.map(([x]) => x)) - Math.min(...o.map(([x]) => x)), w = across(outline);
    assert.ok(outline.length > 40 && outline.every((p) => p.every(Number.isFinite)));
    assert.ok(Math.abs(w - (outline.some(([, y]) => y > 300) ? 476 : 400)) < 12, String(w));
    assert.ok(across(widened(outline, 20)) > w + 30);
  }
});
test('a quick hand comes to every leaf once, also between two moves, and to one again only after it has left it', () => {
  let now = 0;
  const clock = mock.method(performance, 'now', () => now), row = () => Array.from({ length: 20 }, (_, i) => ({ x: 100 + i * 30, y: 50, ang: 0, vel: 0 }));
  for (const step of [5, 40, 200]) {
    const hand = new Passing(), leaves = row();
    let n = 0;
    for (let x = 0; x <= 800; x += step, now += 16) n += step > 14 ? Number(hand.over(leaves, x, 50) > 0) : hand.over(leaves, x, 50);
    if (step < 14) assert.equal(n, 20);
    assert.equal(leaves.filter((s) => 'under' in s).length, 20, `steps of ${step}`);
    now += 1000;
  }
  const hand = new Passing(), leaves = row();
  assert.equal(hand.over(leaves, 100, 50), 1);
  let again = 0;
  for (let i = 0; i < 50; i++, now += 16) again += hand.over(leaves, 100 + (i % 2) * 14, 50); // it trembles on the edge of one
  assert.equal(again, 0);
  hand.over(leaves, 100, 90);
  assert.equal(hand.over(leaves, 100, 50), 1);
  clock.mock.restore();
});
test('what passes by sounds every time, at once', () => {
  let asked = 0;
  const ui = new UiSounds(() => (asked++, null));
  for (const look of LOOKS) for (let i = 0; i < 5; i++) ui.leaves(look), ui.hover(look, i), ui.hover(look, i, true), ui.over();
  assert.equal(asked, LOOKS.length * 20);
});
