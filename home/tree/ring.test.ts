import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PATTERNS, dice, pickLook } from './look.ts';
import type { Look } from './look.ts';
import { MOST_ROOMS, farSide, onFloor, rimHeight, ringRadius, scaleFor, slotAngle, wallHeight } from './ring.ts';
import { ringView, trunkOf } from './flat.ts';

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

test('a room’s wall stands on its outer side in the ring, high at the back, and at its far side when close', () => {
  const n = 12, R = ringRadius(n), back = slotAngle(5, n), front = slotAngle(0, n);
  // the room at the back: high outwards (up the screen), nothing towards the fire
  assert.ok(rimHeight(back, back, R, 0) > 1.5);
  assert.equal(rimHeight(back + Math.PI, back, R, 0), 0);
  // the room beside the door: low, so that it hides nobody behind it
  assert.ok(rimHeight(front, front, R, 0) < 0.5);
  // close, any room has its far wall standing, away from the camera (up the screen), and is open towards you
  assert.ok(rimHeight(-Math.PI / 2, front, R, 1) > 1.5);
  assert.ok(rimHeight(Math.PI / 2, front, R, 1) < 0.5);
  assert.ok(Math.abs(farSide(front, 1) + Math.PI / 2) < 1e-9 || Math.abs(farSide(front, 1) - (3 * Math.PI) / 2) < 1e-9);
});

test('drawn with a pen: twelve rooms on an upright phone fill the width, seen from higher, and sit low', () => {
  const R = ringRadius(12), v = ringView(R, 390, 670, 40, 60);
  assert.ok(2 * (R + 1.08) * v.S <= 390 * 0.93 + 1e-9 && 2 * (R + 1.08) * v.S > 390 * 0.9); // as wide as the screen allows
  assert.ok(v.tilt > ringView(ringRadius(3), 390, 670, 40, 60).tilt); // a big ring is seen from higher
  assert.ok(Math.abs(v.oy + trunkOf(R) * v.tilt * v.S + 0.3 * v.S - (670 - 6)) < 1e-6); // its front edge just above the buttons
  assert.equal(ringView(ringRadius(3), 1280, 640, 40, 78).S, 78); // a small ring on a PC is not blown up
});
