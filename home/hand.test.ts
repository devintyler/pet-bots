import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { must } from '../shared/check.ts';
import { Place } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import { Hand } from './hand.ts';
import type { HandParts } from './hand.ts';

const place = must(Place, JSON.parse(fs.readFileSync(new URL('./places/glade-deep.json', import.meta.url), 'utf8')), 'the glade');
type Track = [x: number, y: number, at: number][];

/** A hand over a real camera and place, with the rest pretended. Drags one thing along the track; returns where it is sent. */
function drag(track: Track, liftAt = track.at(-1)![2]): { spot: Spot; speed: Vector3 } {
  const camera = new PerspectiveCamera(24, 16 / 9, 0.5, 80);
  camera.position.set(0, 2, 10.5);
  camera.lookAt(0, 1, 0);
  camera.updateMatrixWorld();
  const listeners = new Map<string, (e: unknown) => void>();
  const canvas = { addEventListener: (name: string, run: (e: unknown) => void) => listeners.set(name, run), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }), clientWidth: 1280, clientHeight: 720 };
  let sent: { spot: Spot; speed: Vector3 } | null = null;
  const stage = {
    under: () => 'ball',
    where: () => ({ middle: new Vector3(0, 0.2, 0.5), height: 0.4 }),
    carry: () => {},
    release: (_id: string, speed: Vector3, spot: Spot) => (sent = { spot, speed: speed.clone() }),
    touch: () => {},
  };
  const room = { may: 'act', place, things: new Map([['ball', { id: 'ball' }]]), creatures: new Map(), is: () => 'thing', putBack: () => {} };
  const hand = new Hand({ canvas, camera, eye: { stop: () => {}, following: null, pan: () => {} }, stage, room, tell: async () => ({ ok: true }), chosen: () => {}, firstTouch: () => {}, now: () => 0 } as unknown as HandParts);
  const event = (name: string, [x, y, at]: Track[number]) => listeners.get(name)!({ pointerId: 1, button: 0, clientX: x, clientY: y, timeStamp: at, pointerType: 'mouse' });
  event('pointerdown', track[0]);
  hand.update(0); // and it rests until it has hold of it (I76)
  const real = performance.now.bind(performance);
  performance.now = () => real() + 400;
  hand.update(0);
  performance.now = real;
  for (const step of track.slice(1)) event('pointermove', step);
  event('pointerup', [track.at(-1)![0], track.at(-1)![1], liftAt]);
  return sent!;
}
/** To the right, 30 pixels every 16 ms. */
const RIGHT: Track = Array.from({ length: 9 }, (_, i) => [500 + 30 * i, 500, 16 * i]);

test('let go of while moving, it drifts a little on, and never back', () => {
  const rested = drag(RIGHT, RIGHT.at(-1)![2] + 500), moving = drag(RIGHT);
  const on = moving.spot.x - rested.spot.x;
  assert.ok(on > 0.15 && on < 0.6, `drifts ${on}`);
  assert.equal(rested.speed.length(), 0);
  assert.ok(moving.speed.x > 0);
});
test('the other way round, the other way', () => {
  const left = RIGHT.map(([x, y, at]): Track[number] => [1280 - x, y, at]);
  assert.ok(drag(left).spot.x < drag(left, 2000).spot.x - 0.15);
});
test('however hard the flick, it is a soft throw', () => {
  const flick: Track = [[200, 500, 0], [500, 500, 16], [900, 500, 32]];
  assert.ok(drag(flick).spot.x - drag(flick, 2000).spot.x < 0.6);
});

/** A finger that rests on nothing for `ms`: does the hand say that it has taken the wind? `door`: that spot takes a hold. */
function rests(door: boolean, through = false): { wind: boolean; chosen: number } {
  const listeners = new Map<string, (e: unknown) => void>(), eye = { stop: () => {}, following: null, area: 'glade' };
  const canvas = { addEventListener: (name: string, run: (e: unknown) => void) => listeners.set(name, run), clientWidth: 1280, clientHeight: 720, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
  let chosen = 0;
  const hand = new Hand({ canvas, camera: new PerspectiveCamera(), eye, stage: { under: () => null }, room: { may: 'act', place }, tell: async () => ({ ok: true }), chosen: () => chosen++, gust: () => {}, takesHold: () => door, firstTouch: () => {}, now: () => 0 } as unknown as HandParts);
  const at = { pointerId: 1, button: 0, clientX: 600, clientY: 300, timeStamp: 0, pointerType: 'mouse' }, real = performance.now.bind(performance);
  listeners.get('pointerdown')!(at);
  performance.now = () => real() + 400;
  hand.update(0.016);
  performance.now = real;
  const wind = !!hand.winds;
  if (through) eye.area = 'tree';
  listeners.get('pointerup')!(at);
  return { wind, chosen };
}
test('a resting finger takes the wind, but not on a door or another way through (B42)', () => {
  assert.deepEqual(rests(false), { wind: true, chosen: 1 });
  assert.deepEqual(rests(true), { wind: false, chosen: 1 });
});
test('a finger that was let through a door while it rested is no tap on the other side', () => {
  assert.equal(rests(true, true).chosen, 0);
});

/** A finger on a creature: what the world hears of it, and how far the view was moved. `rest`: ms before the first move. */
function on(rest: number, way: [x: number, y: number][]): { said: string[]; panned: number; held: boolean } {
  const camera = new PerspectiveCamera(24, 16 / 9, 0.5, 80), listeners = new Map<string, (e: unknown) => void>(), said: string[] = [];
  camera.position.set(0, 2, 10.5);
  camera.lookAt(0, 1, 0);
  camera.updateMatrixWorld();
  const canvas = { addEventListener: (name: string, run: (e: unknown) => void) => listeners.set(name, run), clientWidth: 1280, clientHeight: 720, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) };
  let panned = 0, now = 100_000;
  const room = { may: 'act', place, things: new Map(), eggs: new Map(), creatures: new Map(), is: () => 'creature', putBack: () => {} };
  const stage = { under: () => 'star', where: () => ({ middle: new Vector3(0, 1, 0), height: 1 }), carry: () => {}, release: () => {}, touch: () => {} };
  const hand = new Hand({ canvas, camera, eye: { stop: () => {}, following: null, area: 'glade', pan: () => panned++, fling: () => {} }, stage, room, tell: async (say: { kind: string }) => (said.push(say.kind), { ok: true }), chosen: () => said.push('card'), firstTouch: () => {}, now: () => 0 } as unknown as HandParts);
  const event = (name: string, [x, y]: readonly [number, number]) => listeners.get(name)!({ pointerId: 1, button: 0, clientX: x, clientY: y, timeStamp: now, pointerType: 'touch' });
  const real = performance.now, pass = (ms: number) => { for (const end = now + ms; now < end; ) (now += 16), hand.update(0.016); };
  performance.now = () => now;
  try {
    event('pointerdown', [640, 360]);
    pass(rest);
    const held = !!hand.holds;
    for (const at of way) (pass(40), event('pointermove', at));
    if (way.length) pass(600);
    event('pointerup', way.at(-1) ?? [640, 360]);
    return { said, panned, held };
  } finally {
    performance.now = real;
  }
}
test('on a creature: a tap is a tap, a swipe pans and touches nobody, a hold shows itself (I76)', () => {
  assert.deepEqual(on(100, []).said, ['card', 'poke']);
  const swiped = on(20, [[660, 360], [720, 360], [800, 360]]);
  assert.deepEqual([swiped.said, swiped.panned > 0, swiped.held], [[], true, false]);
});
test('held, then rubbed: petted, and never lifted; held, then pulled away: picked up (I76)', () => {
  const rubbed = on(300, [[680, 360], [640, 362], [590, 360], [640, 358], [685, 360], [600, 360]]), pulled = on(300, [[640, 300], [640, 220], [640, 160]]);
  assert.ok(rubbed.held && pulled.held);
  assert.deepEqual([rubbed.said[0], rubbed.said.at(-1), rubbed.said.includes('pick-up'), rubbed.panned], ['pet', 'let-be', false, 0]);
  assert.deepEqual([pulled.said[0], pulled.said.at(-1)], ['pick-up', 'drop']);
});
