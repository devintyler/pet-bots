import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PATTERNS, dice, pickLook } from './look.ts';
import type { Look } from './look.ts';
import { MOST_ROOMS, onFloor, ringRadius, scaleFor, slotAngle, wallHeight } from './ring.ts';

test('rooms of the ring touch their neighbours, from three rooms on, and the door has a place of its own', () => {
  for (let n = 3; n <= MOST_ROOMS; n++) {
    const R = ringRadius(n), at = (k: number) => onFloor(slotAngle(k, n), R);
    for (let k = 0; k < n - 1; k++) assert.ok(Math.abs(Math.hypot(at(k).x - at(k + 1).x, at(k).y - at(k + 1).y) - 2) < 1e-9, `${k} of ${n}`);
    const door = onFloor(Math.PI / 2, R); // the last room and the first one are each a place away from the door
    for (const k of [0, n - 1]) assert.ok(Math.hypot(at(k).x - door.x, at(k).y - door.y) > 1.99);
  }
});

test('the circle grows with every room, and the view steps back only when it must', () => {
  for (let n = 1; n < MOST_ROOMS; n++) assert.ok(ringRadius(n + 1) > ringRadius(n));
  assert.equal(scaleFor(3, 1280, 720, 60), 60); // a small ring is not blown up to fill the screen
  assert.ok(scaleFor(12, 390, 700, 60) < 40); // twelve on a phone: stepped back
  assert.ok(scaleFor(12, 390, 700, 60) * 2 * (ringRadius(12) + 1.15) <= 390); // and inside the screen
});

test('the wall is tall at the back, low at the door, and never jumps', () => {
  assert.ok(wallHeight(-Math.PI / 2) > 1);
  assert.ok(wallHeight(Math.PI / 2) < 0.25);
  for (let a = 0; a < 6.3; a += 0.01) assert.ok(Math.abs(wallHeight(a + 0.01) - wallHeight(a)) < 0.03);
});

test('a room does not look like the rooms next to it in wall, lamp or rug, and a change is a change', () => {
  const roll = dice(7), looks: Look[] = [];
  for (let k = 0; k < MOST_ROOMS; k++) looks.push(pickLook(roll, k === 0 ? [] : k === MOST_ROOMS - 1 ? [looks[k - 1], looks[0]] : [looks[k - 1]]));
  for (let k = 0; k < MOST_ROOMS; k++) {
    const next = looks[(k + 1) % MOST_ROOMS];
    for (const part of ['wall', 'lamp', 'rug'] as const) assert.notEqual(looks[k][part], next[part], `${part} of ${k}`);
  }
  for (let t = 0; t < 50; t++) {
    const was = looks[3], now = pickLook(roll, [looks[2], looks[4]], was);
    for (const part of ['wall', 'lamp', 'rug'] as const) assert.notEqual(now[part], was[part]);
    assert.notEqual(now.pattern, was.pattern);
    assert.ok(PATTERNS.includes(now.pattern));
  }
});
