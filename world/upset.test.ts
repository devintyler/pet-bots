// Upset and wanting you (upset.ts): jealous, fallen out with a friend, or left alone for a day.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Act, News } from '../shared/messages.ts';
import { perform } from './acts.ts';
import { makeLife } from './begin.ts';
import { brush } from './care.ts';
import { rollScene } from './dice/roll.ts';
import type { Life } from './life.ts';
import { drop, giveThing, ownerWatches, pet, pickUp, poke } from './owner.ts';
import { advance } from './run.ts';
import { say } from './saying.ts';
import { situationNow } from './scenes.ts';
import { DAY, HOUR, MINUTE, SECOND } from './state.ts';
import type { Creature } from './state.ts';

const make = (seed = 1) => {
  const life = makeLife({ now: Date.UTC(2027, 0, 1, 9), seed, place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge', 'beware'] });
  ownerWatches(life, true);
  advance(life, life.world.now + 30 * SECOND);
  life.news = [];
  return life;
};
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
const acts = (life: Life, who: string): Act[] => (life.news.filter((n) => n.kind === 'act') as Extract<News, { kind: 'act' }>[]).flatMap((n) => (n.act.who === who ? [n.act] : []));
/** Three in a row with nothing on their minds, and a heart for you. */
function three(seed = 1) {
  const life = make(seed), all = life.world.creatures;
  all.forEach((c, i) => {
    Object.assign(c, { at: { patch: 'glade', x: -1 + i * 1.6, z: 0.6 }, act: null, plan: null, owed: null, stance: 'stand', freeAt: life.world.now + 60 * SECOND });
    c.bonds.owner = 0.4;
  });
  return { life, all };
}
/** You stroke the first one for long enough; the second is what is looked at. */
function jealousOne(seed = 1) {
  const { life, all } = three(seed), [a, b, c] = all;
  for (let t = 0; t < 12; t += 2.5) {
    pet(life, a.id);
    run(life, 2.5 * SECOND);
  }
  assert.equal(b.upset?.why, 'jealous');
  return { life, a, b, c };
}
/** `o` is shoved roughly by `c`, and it has had time to think about that. */
function fallOut(life: Life, c: Creature, o: Creature): void {
  for (const [i, x] of [c, o].entries()) Object.assign(x, { at: { patch: 'glade', x: -1 + i * 0.8, z: 0.6 }, act: null, plan: x.upset ? x.plan : null, owed: null, stance: 'stand', freeAt: life.world.now + 30 * SECOND });
  assert.equal(perform(life, c, { do: 'bump', to: o.id, how: 'rough' }, 'habit'), 'done');
  run(life, 20 * SECOND);
}

test('for some minutes it goes back and forth: it wants your eye, then sulks, then wants your eye again', () => {
  const { life, a, b } = jealousOne();
  life.news = [];
  run(life, 3.5 * MINUTE);
  assert.ok(b.upset, 'still, after three and a half minutes');
  const turns = acts(life, b.id).map((x) => x.do).filter((d) => d === 'wait' || d === 'sulk').filter((d, i, all) => d !== all[i - 1]);
  assert.ok(turns.length >= 6 && turns[0] === 'wait', turns.join(' '));
  assert.ok(acts(life, b.id).filter((x) => x.do === 'sulk').every((x) => x.to === a.id), 'its back to the one you stroked');
  run(life, MINUTE);
  assert.equal(b.upset, undefined, 'it wears off');
  assert.notEqual(b.plan?.idea, 'upset');
});

const ATTENTION: [string, (life: Life, c: Creature) => void][] = [
  ['a stroke', (life, c) => void pet(life, c.id)],
  ['the brush', (life, c) => void brush(life, c.id)],
  ['a tap', (life, c) => void poke(life, c.id)],
  ['a word to it', (life, c) => void say(life, 'hello you', c.id)],
  ['a word to all', (life, c) => void say(life, 'hello all', undefined, [c.id])],
  ['something to play with', (life, c) => void giveThing(life, 'plum', c.id, true)],
  ['being picked up and set down', (life, c) => (pickUp(life, c.id), void drop(life, c.id, { patch: 'glade', x: 0, z: 0.6 }))],
];
for (const [what, attend] of ATTENTION)
  test(`your attention ends it with joy: ${what}`, () => {
    const { life, b } = jealousOne();
    run(life, 30 * SECOND);
    attend(life, b);
    assert.equal(b.upset, undefined);
    life.news = [];
    run(life, 12 * SECOND);
    assert.ok(acts(life, b.id).some((x) => x.feel === 'joy') || b.feel.is === 'joy', `${b.feel.is}: ${acts(life, b.id).map((x) => `${x.do} ${x.feel}`)}`);
    assert.ok(!acts(life, b.id).some((x) => x.do === 'sulk'));
  });

test('when you go away it ends; a look at another app for a moment does not end it', () => {
  const { life, b } = jealousOne();
  ownerWatches(life, false);
  run(life, 20 * SECOND);
  ownerWatches(life, true);
  run(life, 20 * SECOND);
  assert.ok(b.upset, 'you were only gone for a moment');
  ownerWatches(life, false);
  run(life, 35 * SECOND);
  assert.equal(b.upset, undefined);
});

test('a scene that is asked for leaves the upset ones alone', () => {
  const { life, a, b, c } = jealousOne();
  assert.deepEqual(situationNow(life).cast.map((x) => x.who), [a.id]);
  assert.ok(b.upset && c.upset);
  rollScene(situationNow(life), 1);
});

test('after it has fallen out with somebody, it turns to you for comfort', () => {
  const { life, all } = three(), [a, b] = all;
  fallOut(life, a, b);
  assert.deepEqual([b.upset?.why, b.upset?.of], ['fell out', a.id]);
  life.news = [];
  run(life, MINUTE);
  assert.ok(acts(life, b.id).some((x) => x.do === 'sulk' && x.to === a.id));
  assert.equal(a.upset, undefined, 'not the one who did it');
  pet(life, b.id);
  assert.equal(b.upset, undefined);
  assert.equal(b.plan?.idea, 'made up');
});

test('not after every quarrel: once an hour for each, one at a time, and only with a heart for you, while you watch', () => {
  const { life, all } = three(), [a, b, c] = all;
  fallOut(life, a, b);
  assert.ok(b.upset);
  fallOut(life, a, c);
  assert.equal(c.upset, undefined, 'one at a time');
  pet(life, b.id);
  run(life, 20 * MINUTE);
  fallOut(life, a, b);
  assert.equal(b.upset, undefined, 'not again so soon');
  run(life, HOUR);
  fallOut(life, a, b);
  assert.ok(b.upset);

  const cool = three();
  cool.all[1].bonds.owner = 0.1;
  fallOut(cool.life, cool.all[0], cool.all[1]);
  assert.equal(cool.all[1].upset, undefined);

  const unseen = three();
  ownerWatches(unseen.life, false);
  fallOut(unseen.life, unseen.all[0], unseen.all[1]);
  assert.equal(unseen.all[1].upset, undefined);
});

test('after a whole day away one of them, the one who is fondest of you, has felt left alone; the others are glad at once', () => {
  const { life, all } = three(), [a, b, c] = all;
  b.bonds.owner = 0.7;
  ownerWatches(life, false);
  run(life, DAY);
  ownerWatches(life, true);
  assert.ok(!situationNow(life).cast.some((x) => x.who === b.id), 'no scene takes it, also before it has greeted you');
  life.news = [];
  run(life, 40 * SECOND);
  assert.deepEqual([b.upset?.why, b.upset?.of], ['left alone', undefined]);
  assert.deepEqual([a.upset, c.upset], [undefined, undefined]);
  for (const o of [a, c]) assert.ok(!acts(life, o.id).some((x) => x.do === 'sulk'), `${o.id} does not sulk`);
  pet(life, b.id);
  assert.equal(b.upset, undefined);
  assert.equal(b.plan?.idea, 'made up');
});

test('after some hours away nobody is upset', () => {
  const { life, all } = three();
  ownerWatches(life, false);
  run(life, 5 * HOUR);
  ownerWatches(life, true);
  run(life, 40 * SECOND);
  assert.ok(all.every((c) => !c.upset));
});

test('it changes nothing for good: bonds with each other stay as they were', () => {
  const { life, a, b, c } = jealousOne();
  const bonds = [a, b, c].map((o) => ({ ...o.bonds, owner: 0 }));
  run(life, 5 * MINUTE);
  assert.deepEqual([a, b, c].map((o) => ({ ...o.bonds, owner: 0 })), bonds);
});
