// B18: a thing the owner moves is noticed now, by one or two who see it, and not taken up by everybody as each finishes
// what it was doing, minutes later.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeLife } from './begin.ts';
import { moveThing, ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { MINUTE, SECOND } from './state.ts';

const DEEP = 'home/places/glade-deep.json', all = ['steepwell', 'selvedge', 'beware'];

test('a moved thing: at most two take it up, soon, and nobody minutes later', () => {
  let late = 0, most = 0;
  // Not at ten sharp: whether one goes home is the dice of the moment, the same for every seed, and at ten the same one always did.
  for (const seed of [1, 2, 3, 4, 5]) {
    const life = makeLife({ now: Date.UTC(2027, 0, 1, 10, 3), seed, place: DEEP, creatures: all, hearts: 3 }), w = life.world;
    ownerWatches(life, true, 'glade');
    advance(life, w.now + 2 * MINUTE); // everybody is at something
    const t = w.things.find((x) => x.at)!, movedAt = w.now;
    moveThing(life, t.id, { patch: t.at!.patch, x: t.at!.x + 0.8, z: t.at!.z });
    const took = new Map<string, number>();
    for (let s = 0; s < 6 * 60; s++) {
      advance(life, w.now + SECOND);
      for (const c of w.creatures) if (c.plan?.idea === 'something moved' && !took.has(c.id)) took.set(c.id, w.now - movedAt);
    }
    most = Math.max(most, took.size);
    late += [...took.values()].filter((ms) => ms > 20 * SECOND).length;
  }
  assert.ok(most >= 1, "somebody notices now and then");
  assert.ok(most <= 2, `at most two take it up (${most})`);
  assert.equal(late, 0, 'nobody takes it up more than twenty seconds later');
});
