// The four things a finger does on somebody or something, kept apart (I76), and how fast the view goes along with what is carried (I78).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Grip, HOLD, drift, pullOf } from './grip.ts';
import type { Body, Does, On } from './grip.ts';

const body: Body = { x: 200, y: 300, half: 75, screen: 402 }; // as somebody followed looks on a phone
/** A finger that comes down in the middle and goes along `way` ([x, y, ms after the one before]). What it does after each step. */
function finger(on: On, way: [number, number, number][], is = body): Does[] {
  let now = 1000;
  const grip = new Grip(on, 200, 300, now);
  return way.map(([x, y, ms]) => {
    for (const end = now + ms; now < end; ) grip.rests((now += 16)); // the pictures in between
    return grip.moves(x, y, now, () => is);
  });
}
const swipe: [number, number, number][] = [[206, 300, 16], [220, 301, 16], [260, 302, 16], [330, 303, 16], [330, 303, 600]];

test('a tap: down and up, also when the finger rolls a little', () => {
  assert.deepEqual(finger('creature', [[203, 302, 60], [204, 304, 60]]), ['waits', 'waits']);
});
test('a swipe that starts at once only pans, whatever it starts on, and never takes hold later', () => {
  for (const on of ['creature', 'thing', null] as const) assert.deepEqual(finger(on, swipe), ['waits', 'pans', 'pans', 'pans', 'pans']);
});
test('a short hold takes hold, and then rubbing back and forth pets: big strokes do not lift it', () => {
  const does = finger('creature', [[200, 300, HOLD + 30], [240, 300, 60], [265, 302, 60], [230, 300, 60], [150, 298, 120], [138, 297, 60], [200, 300, 90], [262, 310, 90]]);
  assert.deepEqual(does.slice(0, 3), ['holds', 'holds', 'holds']);
  assert.ok(does.slice(3).every((d) => d === 'pets'), String(does));
});
test('held and pulled well away it is picked up, also after petting; upwards as sideways', () => {
  assert.equal(finger('creature', [[200, 300, HOLD + 30], [200, 250, 60], [200, 205, 60]]).at(-1), 'pulls');
  assert.equal(finger('creature', [[200, 300, HOLD + 30], [230, 300, 60], [180, 300, 60], [300, 300, 90]]).at(-1), 'pulls');
});
test('close up it fills the screen, and can still be picked up', () => {
  const close = { ...body, half: 320 };
  assert.ok(pullOf(close) < 150);
  assert.equal(finger('creature', [[200, 300, HOLD + 30], [200, 150, 90]], close).at(-1), 'pulls');
});
test('a thing takes the same hold, and then the first small move carries it', () => {
  assert.deepEqual(finger('thing', [[203, 300, HOLD + 30], [208, 300, 40], [216, 300, 40]]), ['holds', 'holds', 'pulls']);
});
test('empty ground never takes hold: the wind has its own rest (hand.ts)', () => {
  assert.deepEqual(finger(null, [[200, 300, 900], [203, 300, 40]]), ['waits', 'waits']);
});

test('what a finger carries to one side: the view goes faster the longer it stays there; the mouse as ever', () => {
  assert.equal(drift(0.5, 9, true), 0);
  assert.ok(drift(0, 0, true) > 0 && drift(1, 0, true) < 0, 'each to its own side');
  assert.ok(drift(0.02, 2, true) > 3 * drift(0.02, 0, true));
  assert.equal(drift(0.02, 9, true), drift(0.02, 2, true), 'and no faster than that');
  assert.equal(drift(0, 9, false), 0.5);
});
