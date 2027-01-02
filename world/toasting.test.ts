// Toasting a marshmallow by the fire (toasting.ts): it comes often from the afternoon into the night, needs nobody watching,
// never twice in a row; a friend sits beside it; the owner may put out the flame of one toasting alone, and only while it burns;
// a staged scene goes as asked; and nothing of it is saved.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { News } from '../shared/messages.ts';
import { lengthOf, plan, PICKED, tapWindow } from '../shared/toasting.ts';
import type { ToastNow } from '../shared/toasting.ts';
import { fireAt, inTree, seatFor } from '../shared/tree.ts';
import { pairSeats } from '../shared/toasting.ts';
import { drop, pickUp } from './owner.ts';
import { long } from '../tools/long.ts';
import { makeLife } from './begin.ts';
import { setHearts } from './bonds.ts';
import { whereNow } from './life.ts';
import type { Life } from './life.ts';
import { ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { stage } from './staged.ts';
import { HOUR, SECOND } from './state.ts';
import { helpToast, toastingNow } from './toasting.ts';
import { openAtOnce } from './tree.ts';
import { welcome } from './welcome.ts';

const DEEP = 'home/places/glade-deep.json', all = ['steepwell', 'selvedge', 'beware'];
function make(seed = 1, hour = 13) {
  const life = makeLife({ now: Date.UTC(2027, 0, 1, hour), seed, place: DEEP, creatures: all });
  for (const c of life.world.creatures) setHearts(life, c, 4);
  openAtOnce(life);
  return life;
}
/** Lets the world run in short steps and notes every toasting that began, with the hour it began at. */
function watch(life: Life, hours: number): (ToastNow & { hour: number })[] {
  const w = life.world, seen = new Map<string, ToastNow & { hour: number }>(), end = w.now + hours * HOUR;
  while (w.now < end) {
    advance(life, w.now + 5 * SECOND);
    for (const t of toastingNow(w)) seen.set(`${t.who} ${t.starts}`, { ...t, hour: life.hour(t.starts) });
  }
  return [...seen.values()];
}

test('from the afternoon into the night it comes often, nobody watching; golden most often; never twice in a row', long(import.meta.filename, 'world/toasting.ts'), () => {
  const found: (ToastNow & { hour: number })[] = [];
  for (const seed of [1, 2, 3]) {
    const life = make(seed);
    if (seed === 3) ownerWatches(life, true, 'tree');
    const list = watch(life, 11); // 13:00 to midnight
    found.push(...list);
    for (const t of list) assert.ok(t.hour >= 14 || t.hour < 2, `not before the afternoon (${t.hour.toFixed(2)})`);
    // never one right after the other: something else came between (at least a plain sitting, or going out)
    for (const id of all) {
      const mine = list.filter((t) => t.who === id).sort((a, b) => a.starts - b.starts);
      for (let i = 1; i < mine.length; i++) assert.ok(mine[i].starts - (mine[i - 1].starts + lengthOf(plan(mine[i - 1].ending, !!mine[i - 1].friend, PICKED)) * 1000) > 8 * SECOND, `${id} toasts again only after something else`);
    }
  }
  const per = found.length / 3, golden = found.filter((t) => t.ending === 'golden').length, friends = found.filter((t) => t.friend).length;
  console.log(`marshmallows from 13:00 to midnight, three creatures: ${found.map((t) => `${t.hour.toFixed(1)}h ${t.who} ${t.ending}${t.friend ? ' +friend' : ''}`).join('; ')}`);
  console.log(`about ${per.toFixed(1)} an afternoon and evening; golden ${golden} of ${found.length}; with a friend ${friends}`);
  assert.ok(per >= 3, `often: ${per.toFixed(1)} an afternoon and evening`);
  assert.ok(golden > found.length / 3, 'golden most often');
  assert.ok(friends > 0, 'sometimes with a friend');
});

test('a staged one with a friend: they sit side by side in front of the fire, and it is told to the page and in the welcome', () => {
  const life = make(5, 16), w = life.world, c = w.creatures[0];
  const answer = stage(life, { name: 'toast', who: c.id, ending: 'saved' });
  assert.ok(answer.ok && answer.other);
  advance(life, w.now + 20 * SECOND);
  const [t] = toastingNow(w);
  assert.ok(t, 'it has begun');
  assert.equal(t.who, c.id);
  assert.equal(t.friend, answer.ok ? answer.other : undefined);
  assert.equal(t.ending, 'saved');
  const a = whereNow(c, w.now).at, b = whereNow(life.creature(t.friend!)!, w.now).at, f = fireAt(w.tree!.rooms.length);
  assert.ok(inTree(a.x) && inTree(b.x));
  assert.ok(Math.sign(a.x - f.x) === -Math.sign(b.x - f.x), 'across the fire from each other (I49)');
  assert.ok(a.z > f.z && b.z > f.z, 'both a little in front of the fire: the friend is never behind the toaster');
  must(News, { kind: 'toasting', number: 1, when: w.now, toasting: toastingNow(w) }, 'toasting news');
  assert.equal(welcome(life, 'p', 'act').toasting?.[0].who, c.id);
  assert.ok(!helpToast(life, c.id).ok, 'its friend helps it, not your tap');
  advance(life, t.starts + 30 * SECOND);
  assert.equal(toastingNow(w).length, 0, 'and then it is over');
  assert.equal(welcome(life, 'p', 'act').toasting, undefined);
});

test('alone, a tap on the flame puts it out, but only while it burns', () => {
  const life = make(6, 17), w = life.world, c = w.creatures[1];
  assert.ok(stage(life, { name: 'toast-alone', who: c.id, ending: 'lost' }).ok);
  advance(life, w.now + 15 * SECOND);
  const [t] = toastingNow(w), window = tapWindow(plan('lost', false, PICKED))!;
  assert.ok(t && !t.friend);
  assert.ok(!helpToast(life, c.id).ok || w.now - t.starts >= window.from * 1000, 'not before it burns');
  advance(life, t.starts + (window.from + 0.5) * 1000);
  ownerWatches(life, true);
  const points = c.fond.points;
  assert.ok(helpToast(life, c.id).ok);
  assert.equal(c.fond.points, points + 2, 'putting it out counts toward a heart');
  assert.equal(toastingNow(w)[0].rescued, w.now);
  assert.ok(!helpToast(life, c.id).ok, 'once is enough');
});

test('nothing of it is saved: the saved world knows only the ideas, as any other', () => {
  const life = make(7, 18), w = life.world;
  stage(life, { name: 'toast-alone', who: w.creatures[0].id, ending: 'golden' });
  advance(life, w.now + 20 * SECOND);
  assert.equal(toastingNow(w).length, 1);
  const saved = JSON.stringify(w);
  assert.ok(!saved.includes('"ending"') && !saved.includes('"rescued"'), 'no new kind of thing in the saved world');
});

test('anybody else sitting at a marshmallow seat moves to the back of the fire, and nobody new sits there (I49)', () => {
  const life = make(8, 16), w = life.world, [c, o, x] = w.creatures, n = w.tree!.rooms.length, f = fireAt(n);
  const p = pairSeats(f, seatFor(n), true);
  for (const [who, at] of [[c, { x: f.x - 1.6, z: f.z + 0.4 }], [x, p.friend]] as const) (pickUp(life, who.id), drop(life, who.id, { patch: 'tree', ...at }));
  advance(life, w.now + 2 * SECOND);
  assert.ok(stage(life, { name: 'toast', who: c.id, ending: 'golden' }).ok);
  advance(life, w.now + 25 * SECOND);
  const [t] = toastingNow(w);
  assert.equal(t?.friend, o.id, 'the friend is beside it');
  const at = whereNow(x, w.now).at;
  assert.ok([p.toaster, p.friend].every((s) => Math.hypot(s.x - at.x, s.z - at.z) > 0.8), 'the third has moved out of their seats');
});
