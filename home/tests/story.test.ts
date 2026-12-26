// The line that says what is going on, the view that moves by itself, and what sleepers dream. All without a screen.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Act } from '../../shared/messages.ts';
import { Caption } from '../caption.ts';
import { Director, KEEPS_AWAY, MOST_FAR, STAYS, driftX, frame } from '../director.ts';
import type { Sight, Somebody } from '../director.ts';
import { EACH_PICTURE, Sleepers } from '../dreaming.ts';
import { Eye } from '../eye.ts';
import { startingSettings } from '../../shared/settings.ts';

const act = (who: string, what: Partial<Act> = {}): Act => ({ act: 1, who, do: 'look', path: [], starts: 0, arrives: 0, ends: 1000, works: true, ...what });

test('the line comes with the first beat, goes two seconds after the scene, and only about what is shown', () => {
  const line = new Caption(), scene = { scene: 3, cast: ['a'], at: { x: 0 }, ends: 30_000, upto: 'A wants the plum.', area: 'glade' };
  line.scene(scene, 1000);
  assert.equal(line.line(1100, 'glade', true), null);
  line.act(act('a', { starts: 1500 }));
  assert.equal(line.line(1600, 'glade', true), 'A wants the plum.');
  assert.equal(line.line(1600, 'cave', true), null);
  assert.equal(line.line(1600, 'glade', false), null, 'switched off');
  line.over(3, 20_000);
  assert.ok(line.line(21_900, 'glade', true));
  assert.equal(line.line(22_100, 'glade', true), null);
  line.scene({ ...scene, upto: undefined }, 40_000, true);
  assert.equal(line.line(40_100, 'glade', true), null, 'nothing to say');
  line.scene(scene, 50_000, true);
  assert.ok(line.line(50_000, 'glade', true), 'a page that opens in the middle reads it at once');
});

const one = (id: string, x: number, more: Partial<Somebody> = {}): Somebody => ({ id, x, asleep: false, walking: false, holding: false, busyWith: false, speaking: false, ...more });
const sight = (somebody: Somebody[], scene: Sight['scene'] = null): Sight => ({ somebody, scene, here: (x) => x < 50 });
const castOf = (d: Director) => d.subject && d.subject !== 'drift' && 'cast' in d.subject ? [...d.subject.cast] : null;

test('sitting back, the view goes to whoever does the most, and does not hurry from one to the next', () => {
  const d = new Director();
  d.mode = 'sitting-back';
  d.choose(0, sight([one('a', 0, { walking: true }), one('b', 2)]));
  assert.deepEqual(castOf(d), ['a']);
  d.choose(5000, sight([one('a', 0), one('b', 2, { holding: true })]));
  assert.deepEqual(castOf(d), ['a'], 'it stays a while');
  d.choose(STAYS + 1000, sight([one('a', 0, { speaking: true }), one('b', 2, { holding: true })]));
  assert.deepEqual(castOf(d), ['a'], 'not while that one speaks');
  d.choose(STAYS + 2000, sight([one('a', 0), one('b', 2, { holding: true })]));
  assert.deepEqual(castOf(d), ['b']);
  d.choose(STAYS + 3000, sight([one('a', 0), one('b', 2), one('c', 90, { busyWith: true })], null));
  assert.deepEqual(castOf(d), ['b'], 'not into the cave for that');
  d.choose(STAYS + 4000, sight([one('a', 0), one('b', 2), one('c', 90)], { cast: ['c'] }));
  assert.deepEqual(castOf(d), ['c'], 'for a scene it does, at once');
});

test('the one the owner touched counts for more, and while all sleep it drifts', () => {
  const d = new Director();
  d.mode = 'sitting-back';
  d.touched('b');
  d.choose(0, sight([one('a', 0, { walking: true }), one('b', 2)]));
  assert.deepEqual(castOf(d), ['b']);
  d.choose(STAYS * 2, sight([one('a', 0, { asleep: true }), one('b', 2, { asleep: true })]));
  assert.equal(d.subject, 'drift');
  const xs = Array.from({ length: 200 }, (_, i) => driftX(i * 1000, -12, 12));
  assert.ok(Math.min(...xs) >= -8 && Math.max(...xs) <= 8 && Math.abs(xs[1] - xs[0]) < 0.5 && Math.max(...xs) - Math.min(...xs) > 14);
});

test('the owner who moves the view keeps it, until later or, sitting back, until something great happens', () => {
  const d = new Director(), both = sight([one('a', 0), one('b', 2)]);
  d.mode = 'sitting-back';
  d.choose(0, both);
  d.handed(1000);
  assert.equal(d.choose(2000, both), null);
  assert.ok(d.choose(1000 + KEEPS_AWAY, both));
  d.handed(100_000);
  d.big('egg', { x: 4 }, 130_000);
  assert.deepEqual(d.choose(101_000, both), { x: 4 });
  d.handed(102_000);
  assert.equal(d.choose(160_000, both)?.constructor, Object);
});

test('with "big moments" only what should not be missed moves the view, and it is not pulled back to what was left', () => {
  const d = new Director(), both = sight([one('a', 0, { busyWith: true }), one('b', 2)]);
  assert.equal(d.choose(0, both), null);
  d.big('egg', { x: 4 }, 8000);
  assert.deepEqual(d.choose(1000, both), { x: 4 });
  d.handed(2000);
  d.big('egg', { x: 4 }, 90_000);
  assert.equal(d.choose(3000, both), null);
  assert.equal(d.choose(2000 + KEEPS_AWAY, both), null, 'the same moment is not shown again');
  d.big('present', { x: 1 }, 100_000);
  assert.deepEqual(d.choose(3000 + KEEPS_AWAY, both), { x: 1 });
  d.mode = 'yours';
  assert.equal(d.choose(4000 + KEEPS_AWAY, both), null);
});

test('a scene is framed with room on each side, never nearer than following; one alone from just that distance', () => {
  const eye = new Eye();
  eye.shape(390, 800);
  const farFor = (w: number) => eye.farFor(w), tall = (h: number) => eye.farForTall(h);
  assert.equal(frame([{ x: 1, y: 0.5, height: 1 }], 7, farFor, tall)!.far, 7);
  eye.shape(1280, 720);
  const two = frame([{ x: -2, y: 0.5, height: 1 }, { x: 2, y: 0.5, height: 1 }], 7, farFor, tall)!;
  assert.ok(two.x === 0 && two.far > 7 && two.far === farFor(7));
  assert.equal(frame([{ x: 0, y: 0.5, height: 1 }, { x: 0.3, y: 0.5, height: 1 }], 25, farFor, tall)!.far, 25);
  assert.equal(frame([], 7, farFor, tall), null);
  // too far apart for one picture: with whoever comes first, and those near
  const apart = frame([{ x: 0, y: 0.5, height: 1 }, { x: 20, y: 0.5, height: 1 }, { x: 0.5, y: 0.5, height: 1 }], 7, farFor, tall)!;
  assert.ok(apart.far <= MOST_FAR && apart.x < 1);
});

test('following comes as near as the setting says, and goes along when it is changed', () => {
  const eye = new Eye();
  assert.equal(startingSettings().feel.near, 9);
  eye.near = 6;
  eye.follow('a');
  assert.equal(eye.wants.far, 6);
  eye.near = 9;
  assert.equal(eye.wants.far, 9);
  eye.zoom(0.5);
  eye.near = 7;
  assert.equal(eye.wants.far, 4.5, 'pinched closer by hand, it stays');
  const moved = eye.moved;
  eye.glide(0, 1, 8);
  assert.equal(eye.moved, moved, 'moving by itself is not the owner');
});

test('a dream shows its pictures one after the other, and is over when the sleeper does something else', () => {
  const s = new Sleepers();
  s.dream({ who: 'a', pictures: ['b', 'nest'], feel: 'love', until: 60_000 }, 1000);
  assert.equal(s.now(1000)[0].picture, 'b');
  assert.equal(s.now(1000 + EACH_PICTURE)[0].picture, 'nest');
  s.act(act('a', { do: 'nap' }));
  assert.equal(s.now(2000).length, 1);
  s.act(act('a', { do: 'startled' }));
  assert.equal(s.now(2000).length, 0);
  s.dream({ who: 'a', pictures: ['b'], feel: 'love', until: 60_000 }, 1000);
  assert.equal(s.now(60_000).length, 0);
});
