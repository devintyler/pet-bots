// What you do is answered only by those who can see it: the same part of the place, and near enough.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeLife } from './begin.ts';
import type { Life } from './life.ts';
import { giveThing, moveThing, ownerWatches } from './owner.ts';
import { openPresent } from './baskets.ts';
import { advance } from './run.ts';
import { situationNow } from './scenes.ts';
import { MINUTE, SECOND } from './state.ts';

const GLADE = { patch: 'glade', x: 0, z: 0.6 };
/** The first in the glade, the second in the cave, the third far off at the other end of the glade. */
function spread() {
  const life = makeLife({ now: Date.UTC(2027, 0, 1, 9), seed: 1, place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge', 'beware'] });
  ownerWatches(life, true);
  advance(life, life.world.now + 30 * SECOND);
  const [near, caved, far] = life.world.creatures;
  const put = (c: typeof near, patch: string, x: number) => Object.assign(c, { at: { patch, x, z: 0.6 }, act: null, plan: null, owed: null, noticed: null, stance: 'stand', freeAt: life.world.now + 10 * MINUTE });
  put(near, 'glade', 1);
  put(caved, life.world.place.points.find((p) => p.at.x > 90)!.at.patch, 100);
  put(far, 'glade', 12);
  life.events = [];
  life.world.recent = [];
  life.news = [];
  return { life, near, caved, far };
}
const loose = (life: Life) => {
  const plum = life.thing('plum')!;
  Object.assign(plum, { at: undefined, heldBy: undefined, in: 'owner' });
  return plum;
};

test('something out of your basket is noticed by who can see it, and by nobody else', () => {
  const { life, near, caved, far } = spread();
  loose(life);
  assert.ok(moveThing(life, 'plum', GLADE).ok);
  assert.deepEqual([near.noticed, caved.noticed, far.noticed], ['plum', null, null]);
});

test('a present that you open: who gave it is glad only if it can see that', () => {
  for (const sees of [true, false]) {
    const { life, near, caved } = spread(), giver = sees ? near : caved, plum = life.thing('plum')!;
    Object.assign(plum, { at: { ...GLADE }, heldBy: undefined, in: undefined, wrapped: true, from: giver.id, for: 'owner' });
    assert.ok(openPresent(life, 'plum').ok);
    assert.equal(giver.owed?.to === 'opened', sees);
  }
});

test('what you did in the glade is no news to a scene in the cave', () => {
  const { life, near } = spread();
  loose(life);
  moveThing(life, 'plum', GLADE);
  giveThing(life, 'rock', near.id);
  const about = (area: string) => situationNow(life, area).lately.filter((l) => /^You /.test(l) && !/came|left/.test(l));
  assert.ok(about('glade').length);
  assert.deepEqual(about('cave'), []);
});
