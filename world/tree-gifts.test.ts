// What you give a creature is kept in its room in the old tree once it has one (three hearts): on its shelf, then in its
// chest. Only it takes a thing out of there (wherever it is), you can take a present back, and a goodbye brings it all back
// to your basket.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OWNER } from '../shared/together.ts';
import { inTree } from '../shared/tree.ts';
import { basketOf, full, keepThing, roomThings } from './baskets.ts';
import { makeLife } from './begin.ts';
import { setHearts } from './bonds.ts';
import { sayGoodbye, farewellGoesOn } from './farewell.ts';
import { IDEAS, View } from './ideas.ts';
import { Life, thingNow, whereNow } from './life.ts';
import { giveThing, ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { MINUTE, SECOND } from './state.ts';
import type { Thing } from './state.ts';
import { openAtOnce } from './tree.ts';

const DEEP = 'home/places/glade-deep.json';
function make(seed = 1, hearts = 4) {
  const life = makeLife({ now: Date.UTC(2027, 0, 1, 10), seed, place: DEEP, creatures: ['steepwell', 'selvedge'] }), w = life.world;
  for (const c of w.creatures) setHearts(life, c, hearts);
  openAtOnce(life);
  ownerWatches(life, true, 'glade');
  return life;
}
/** A thing of yours, out of the first record that is not food, in your basket. */
function yours(life: Life, id = `present-${life.world.things.length}`): Thing {
  const record = life.world.things.find((t) => !t.record.food && t.record.layers.length)!.record;
  const t: Thing = { id, record, in: OWNER };
  life.world.things.push(t);
  return t;
}
const until = (life: Life, done: () => boolean, most = 5 * MINUTE) => {
  for (let gone = 0; gone < most && !done(); gone += 500) advance(life, life.world.now + 500);
  return done();
};
const give = (life: Life, t: Thing, who: string) => {
  const c = life.creature(who)!;
  Object.assign(c, { plan: null, act: null, owed: null, stance: 'stand' });
  assert.ok(giveThing(life, t.id, who).ok);
};

test('what you give one with a room is kept there, not in its basket; before its room it is in its basket and goes in when the room is built', () => {
  const life = make(1, 2), w = life.world, c = life.creature('selvedge')!, t = yours(life);
  give(life, t, c.id);
  assert.ok(until(life, () => t.in === c.id), 'it puts it away');
  assert.ok(!t.room && basketOf(w, c.id).includes(t), 'two hearts: no room yet, so its basket');
  setHearts(life, c, 3);
  openAtOnce(life);
  assert.ok(t.room && roomThings(w, c.id).includes(t) && !basketOf(w, c.id).includes(t), 'its room is built: in it goes');
  assert.equal(thingNow(life, t).room, true, 'and the page is told');
  const u = yours(life);
  give(life, u, c.id);
  assert.ok(until(life, () => u.in === c.id));
  assert.equal(u.room, true, 'a present after that goes straight to its room');
});

test('its basket of four is for its own things: a room full of your presents never fills it', () => {
  const life = make(), w = life.world, c = life.creature('selvedge')!;
  for (let i = 0; i < 10; i++) Object.assign(yours(life), { in: c.id, from: OWNER, for: c.id });
  openAtOnce(life);
  assert.equal(roomThings(w, c.id).length, 10);
  assert.equal(full(w, c.id), false);
});

test('a present you hand it is often carried home at once, through the door and onto its shelf', () => {
  let carried = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const life = make(seed), w = life.world, c = life.creature('selvedge')!, t = yours(life);
    give(life, t, c.id);
    let inside = false;
    until(life, () => ((inside ||= t.heldBy === c.id && inTree(whereNow(c, w.now).at.x)), t.in === c.id), 3 * MINUTE);
    assert.equal(t.room, true, `seed ${seed}: in its room in the end`);
    if (inside) carried++;
  }
  assert.ok(carried >= 2 && carried <= 7, `carried home ${carried} times in 8: often, not always`);
});

test('only it takes things out of its room, and it does so wherever it is', () => {
  const life = make(), w = life.world, [a, b] = w.creatures, t = Object.assign(yours(life), { in: a.id, from: OWNER, for: a.id });
  openAtOnce(life);
  assert.ok(t.room);
  // Its basket is empty: looking into it, it takes out a thing from its room (here in the glade).
  const steps = IDEAS['look into its basket'].steps(new View(life, a))!;
  assert.equal(steps[0].do, 'take');
  assert.equal(steps[0].to, t.id);
  assert.ok(IDEAS['look into its basket'].only!(new View(life, a)));
  assert.ok(!IDEAS['look into its basket'].only!(new View(life, b)), 'the other has nothing of its own to look into');
  // An hour of their lives: whoever holds it, it is only ever a.
  for (let i = 0; i < 60 * 12; i++) {
    advance(life, w.now + 5 * SECOND);
    assert.notEqual(t.heldBy, b.id);
  }
});

test('you can take a present back out of its room: into your basket, with a small "oh" if it is at home to see it', () => {
  const life = make(), w = life.world, c = life.creature('selvedge')!, t = yours(life);
  give(life, t, c.id);
  assert.ok(until(life, () => t.in === c.id && !!t.room));
  const points = c.fond.points;
  Object.assign(c, { plan: null, act: null, owed: null, at: { patch: 'glade', x: 0, z: 0 } });
  const joy = c.mood.joy;
  assert.ok(keepThing(life, t.id).ok);
  assert.equal(t.in, OWNER);
  assert.equal(t.room, undefined);
  assert.equal(c.owed, null, 'out in the glade it does not see it go');
  assert.equal(c.mood.joy, joy, 'and nothing changes for it');
  assert.equal(c.fond.points, points, 'no hearts change');
  // Given again: it is glad, and it earns nothing (a thing earns its present points once in its life, bonds.ts).
  give(life, t, c.id);
  assert.ok(until(life, () => t.in === c.id && !!t.room));
  assert.equal(c.fond.given.filter((x) => x === t.id).length, 1);
  // Taken back while it sits at home.
  c.at = { ...c.at, patch: 'tree', x: 175, z: 0 };
  Object.assign(c, { plan: null, act: null, owed: null, freeAt: w.now });
  assert.ok(keepThing(life, t.id).ok);
  assert.equal((c.owed as { to: string } | null)?.to, 'taken back', 'at home it sees it go: a small "oh"');
});

test('a goodbye brings what you gave it back to your basket; what it made stays with the others', () => {
  const life = make(), w = life.world, c = life.creature('selvedge')!;
  const gift = Object.assign(yours(life), { in: c.id, from: OWNER, for: c.id }), own = Object.assign(yours(life), { in: c.id, by: c.id });
  openAtOnce(life);
  assert.ok(gift.room && !own.room);
  assert.ok(sayGoodbye(life, c.id).ok);
  for (let i = 0; i < 400 && w.creatures.includes(c); i++) {
    advance(life, w.now + SECOND);
    farewellGoesOn(life);
  }
  assert.ok(!w.creatures.includes(c), 'it has gone');
  assert.equal(gift.in, OWNER);
  assert.equal(gift.room, undefined);
  assert.ok(own.at && !own.in, 'its own thing is left lying for the others');
});
