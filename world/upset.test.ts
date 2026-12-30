// Upset and wanting you (upset.ts): jealous, fallen out with a friend, or left alone for a day.
import { OWNER } from '../shared/together.ts';
import { bondOf, setBond, setHearts } from './bonds.ts';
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
import { situationNow, startScene } from './scenes.ts';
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
    setBond(life.world, c, OWNER, 0.4);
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
  Object.assign(a, { plan: null, owed: null, freeAt: life.world.now + 10 * MINUTE });
  return { life, a, b, c };
}
/** `o` is shoved roughly by `c`, and it has had time to think about that. */
function fallOut(life: Life, c: Creature, o: Creature): void {
  for (const [i, x] of [c, o].entries()) Object.assign(x, { at: { patch: 'glade', x: -1 + i * 0.8, z: 0.6 }, act: null, plan: x.upset ? x.plan : null, owed: null, stance: 'stand', freeAt: life.world.now + 30 * SECOND });
  assert.equal(perform(life, c, { do: 'bump', to: o.id, how: 'rough' }, 'habit'), 'done');
  run(life, 20 * SECOND);
}

/** As the page strokes, for so many seconds. */
function stroking(life: Life, c: Creature, seconds: number): void {
  for (let left = seconds; left > 0; left -= 2.5) {
    pet(life, c.id);
    run(life, Math.min(left, 2.5) * SECOND);
  }
}
const busyWith = (life: Life, c: Creature) => (c.plan = { idea: 'toss', steps: [{ do: 'sit', stay: 60 }] });

test('somebody doing nothing in particular notices after four seconds, somebody busy after ten, and drops what it does', () => {
  const { life, all } = three(), [a, b, c] = all;
  busyWith(life, c);
  stroking(life, a, 3.5);
  assert.ok(!b.upset && !c.upset);
  stroking(life, a, 2);
  assert.ok(b.upset && !c.upset, 'the idle one only');
  stroking(life, a, 3.5);
  assert.equal(c.upset, undefined, 'still at its own thing');
  life.news = [];
  stroking(life, a, 2);
  assert.equal((c as Creature).upset?.why, 'jealous');
  assert.equal(c.plan?.idea, 'upset');
  assert.deepEqual([acts(life, c.id)[0]?.do, acts(life, c.id)[0]?.to], ['attend', a.id], 'it stops and looks');
});

/** The three of `three`, with so many hearts each: the first is stroked or brushed by `touch` for 14 s. */
function shyThree(hearts: number, touch: 'pet' | 'brush' = 'pet', seed = 1) {
  const { life, all } = three(seed), [a, b, c] = all;
  for (const x of all) setHearts(life, x, hearts);
  for (const x of all) Object.assign(x, { act: null, plan: null, owed: null, stance: 'stand', freeAt: life.world.now + 60 * SECOND });
  setHearts(life, a, 3); // the stroked one is not shy of the hand: it holds still
  const from = { b: { ...b.at }, c: { ...c.at } };
  life.news = [];
  for (let t = 0; t < 14; t += 2.5) {
    if (touch === 'pet') pet(life, a.id);
    else brush(life, a.id);
    run(life, 2.5 * SECOND);
  }
  return { life, a, b, c, from };
}

test('at two hearts it is jealous shyly: it stays where it is, sulks and peeks, and never pushes in, shows off or brings', () => {
  for (const touch of ['pet', 'brush'] as const) {
    const { life, a, b, c, from } = shyThree(2, touch);
    const shy = [b, c].filter((x) => x.upset?.why === 'jealous');
    assert.ok(shy.length, `somebody notices the ${touch}`);
    run(life, 2 * MINUTE);
    for (const x of shy) {
      assert.equal(x.upset?.way, 'peeks');
      const told = life.news.filter((n) => n.kind === 'creature' && n.creature.id === x.id).at(-1);
      if (told?.kind === 'creature') assert.equal(told.creature.upset?.shy, true, 'the page is told it is shy');
      assert.equal(x.upset?.of, a.id);
      const did = acts(life, x.id);
      assert.ok(did.some((d) => d.do === 'sulk') && did.some((d) => d.do === 'look' && d.how === 'secretly'), `${touch}: sulks and peeks`);
      assert.deepEqual(did.filter((d) => !['look', 'sulk', 'attend'].includes(d.do)), [], `${touch}: nothing else`);
      const was = from[x === b ? 'b' : 'c'];
      assert.ok(Math.abs(x.at.x - was.x) < 0.01 && Math.abs(x.at.z - was.z) < 0.01, `${touch}: it did not come over`);
    }
  }
});

test('at two hearts your attention ends it with joy too', () => {
  const { life, b, c } = shyThree(2);
  const x = [b, c].find((o) => o.upset)!;
  pet(life, x.id);
  assert.equal(x.upset, undefined);
  assert.equal(x.feel.is, 'joy');
});

test('at one heart nobody is jealous; from three as before', () => {
  const one = shyThree(1);
  assert.ok(!one.b.upset && !one.c.upset);
  const bold = shyThree(3);
  const x = [bold.b, bold.c].find((o) => o.upset)!;
  assert.ok(x, 'somebody is jealous at three');
  assert.notEqual(x.upset?.way, 'peeks');
});

test('one short stroke makes nobody jealous', () => {
  const { life, all } = three(), [a, b] = all;
  pet(life, a.id);
  run(life, 12 * SECOND);
  assert.equal(b.upset, undefined);
});

test('far off in the same part of the place it is noticed too, but not from the other part', () => {
  const { life, all } = three(), [a, b, c] = all;
  b.at = { patch: 'glade', x: a.at.x + 15, z: 0.6 };
  c.at = { patch: life.world.place.points.find((p) => p.at.x > 90)!.at.patch, x: 100, z: 0.6 };
  stroking(life, a, 12);
  assert.ok(b.upset);
  assert.equal(c.upset, undefined);
});

test('it is looked at for as long as you stroke: whoever wakes, or has had its rest, notices then', () => {
  const { life, all } = three(), [a, b] = all;
  Object.assign(b, { stance: 'sleep' });
  stroking(life, a, 12);
  assert.equal(b.upset, undefined);
  Object.assign(b, { stance: 'stand', plan: null, freeAt: life.world.now + MINUTE });
  stroking(life, a, 3);
  assert.ok(b.upset);
});

test('in a scene it leaves its part after ten seconds, and the scene goes on without it', () => {
  const { life, all } = three(), [a, b, c] = all;
  life.world.playing = { number: 1, scene: { why: 'x', beats: [{ who: c.id, do: 'wave', with: false }, { who: b.id, do: 'hop', with: false }, { who: c.id, do: 'nod', with: true }, { who: b.id, do: 'hug', to: c.id, with: false }], leaves: [] }, next: 1, cast: [b.id, c.id], tries: 0 };
  stroking(life, a, 9);
  assert.equal(b.upset, undefined);
  stroking(life, a, 3);
  assert.ok(b.upset);
  assert.deepEqual(life.world.playing?.cast ?? [], c.upset ? [] : [c.id]);
});

test('not the sleeping, the carried, the one in the bath, or anybody while an egg opens', () => {
  for (const [what, make] of [
    ['asleep', (o: Creature) => void (o.stance = 'sleep')],
    ['carried', (o: Creature) => void (o.carried = true)],
    ['in the bath', (o: Creature) => void (o.plan = { idea: 'has a bath', steps: [{ do: 'sit', stay: 60 }] })],
  ] as const) {
    const { life, all } = three(), [a, b] = all;
    make(b);
    stroking(life, a, 12);
    assert.equal(b.upset, undefined, what);
  }
  const { life, all } = three(), [a, b] = all;
  life.world.opening = { egg: 'e', stage: 'coming', until: life.world.now + MINUTE };
  stroking(life, a, 12);
  assert.equal(b.upset, undefined);
});

test('for some minutes it goes back and forth: it wants your eye, then sulks, then wants your eye again', () => {
  const { life, a, b } = jealousOne();
  life.news = [];
  // The one that was stroked stays beside it, or it may wander off to the cave meanwhile.
  const spot = { patch: 'glade', x: -1, z: 0.6 };
  for (let t = 0; t < 3.5 * MINUTE; t += 2 * SECOND) {
    Object.assign(a, { at: spot, act: null, plan: null, owed: null, stance: 'stand', freeAt: life.world.now + MINUTE });
    run(life, 2 * SECOND);
  }
  assert.ok(b.upset, 'still, after three and a half minutes');
  const turns = acts(life, b.id).map((x) => x.do).filter((d) => d === 'wait' || d === 'sulk').filter((d, i, all) => d !== all[i - 1]);
  assert.ok(turns.length >= 6 && turns[0] === 'wait', turns.join(' '));
  const sulks = acts(life, b.id).filter((x) => x.do === 'sulk');
  assert.ok(sulks.every((x) => x.to === a.id || x.to === undefined) && sulks.some((x) => x.to === a.id), `its back to the one you stroked: ${sulks.map((x) => x.to)}`);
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
    assert.equal(b.feel.is, 'joy'); // at once: seconds later a leaf or a bubble may have surprised it, which is up to the dice
    life.news = [];
    run(life, 12 * SECOND);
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

test('when the one it is about has gone off, it sulks where it is', () => {
  const { life, a, b } = jealousOne();
  a.at = { patch: life.world.place.points.find((p) => p.at.x > 90)!.at.patch, x: 100, z: 0.6 };
  life.news = [];
  run(life, 2 * MINUTE);
  assert.ok(acts(life, b.id).some((x) => x.do === 'sulk'));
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
  // The world may have had its own quarrel in that hour: the hour counts from the last time it was upset.
  run(life, Math.max(0, (b.lastHurt ?? 0) + HOUR - life.world.now) + MINUTE);
  fallOut(life, a, b);
  assert.ok(b.upset);

  const cool = three();
  setBond(life.world, cool.all[1], OWNER, 0.1);
  fallOut(cool.life, cool.all[0], cool.all[1]);
  assert.equal(cool.all[1].upset, undefined);

  const unseen = three();
  ownerWatches(unseen.life, false);
  fallOut(unseen.life, unseen.all[0], unseen.all[1]);
  assert.equal(unseen.all[1].upset, undefined);
});

test('after a whole day away one of them, the one who is fondest of you, has felt left alone; the others are glad at once', () => {
  const { life, all } = three(), [a, b, c] = all;
  setBond(life.world, b, OWNER, 0.7);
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

test('it costs nothing for good: no bond with each other falls', () => {
  const { life, a, b, c } = jealousOne();
  const all = [a, b, c], bonds = all.map((o) => all.map((x) => bondOf(life.world, o, x.id)));
  run(life, 3.5 * MINUTE);
  // It may rise: in three and a half minutes they meet, sit and talk like any other day, and which of that happens is up to the dice.
  all.forEach((o, i) => all.forEach((x, j) => assert.ok(bondOf(life.world, o, x.id) >= bonds[i][j], `${o.id} and ${x.id}`)));
});

// ---- what is a loss, and what is not --------------------------------------------------------------------------------

const thingsOf = (life: Life) => life.world.things.slice(0, 2);
function hold(life: Life, c: Creature, i: number) {
  const t = thingsOf(life)[i];
  delete t.at;
  t.heldBy = c.id;
  return t;
}
/** Three side by side, the first two with something in their hands, and a scene of these beats between them. */
function traded(beats: (a: string, b: string, x: string, y: string) => object[]) {
  const { life, all } = three(), [a, b] = all, x = hold(life, b, 0), y = hold(life, a, 1);
  for (const c of all) Object.assign(c, { freeAt: life.world.now, feel: { is: 'calm', until: 0 } });
  life.world.owner.area = 'glade';
  const started = startScene(life, { why: 'x', beats: beats(a.id, b.id, x.id, y.id), leaves: [] });
  assert.deepEqual(started, { ok: true });
  for (let i = 0; i < 400 && life.world.playing; i++) run(life, 250);
  return { life, a, b, x, y };
}
const saddened = (b: Creature) => b.plan?.steps.some((s) => s.feel === 'sad');

test('after a trade nobody sits there sad: each has something new', () => {
  const { life, b, x, y } = traded((a, b, x, y) => [
    { who: b, do: 'look', to: x }, { who: a, do: 'put' }, { who: a, do: 'take', to: x }, { who: b, do: 'take', to: y },
  ]);
  assert.equal(life.held(b)?.id, y.id, 'the trade happened');
  assert.ok(x.heldBy);
  assert.ok(!saddened(b), JSON.stringify(b.plan));
  assert.notEqual(b.feel.until > life.world.now ? b.feel.is : 'calm', 'sad');
  run(life, 20 * SECOND);
  assert.equal(b.upset, undefined);
});

test('who only loses something still sits there sad', () => {
  const { life, b, x } = traded((a, b, x) => [{ who: b, do: 'look', to: x }, { who: a, do: 'put' }, { who: a, do: 'take', to: x }]);
  assert.notEqual(x.heldBy, b.id);
  assert.ok(!life.held(b) && saddened(b), JSON.stringify(b.plan));
});

test('who is given something afterwards is not sad any more, and has not fallen out', () => {
  const { life, all } = three(), [a, b] = all, x = hold(life, b, 0);
  all.forEach((c) => (c.freeAt = life.world.now + 10 * MINUTE));
  assert.equal(perform(life, a, { do: 'take', to: x.id }, 'habit'), 'done');
  run(life, 2 * SECOND);
  b.feel = { is: 'sad', until: life.world.now + MINUTE };
  const y = thingsOf(life)[1];
  delete y.at;
  y.heldBy = a.id;
  delete x.heldBy;
  x.at = { patch: 'glade', x: 8, z: 0.6 };
  a.act = null;
  assert.equal(perform(life, a, { do: 'give', to: b.id }, 'habit'), 'done');
  run(life, 30 * SECOND);
  assert.ok(life.events.some((e) => e.kind === 'thing-given' && e.whom === b.id && e.thing === y.id), 'it got the present');
  assert.equal(b.sore, null);
  assert.equal(b.upset, undefined);
  assert.ok(!(b.feel.is === 'sad' && b.feel.until > life.world.now));
});

test('playing is not done with a sad face', () => {
  const { life, all } = three(), [a] = all;
  for (const verb of ['dance', 'laugh', 'hop'] as const) {
    Object.assign(a, { feel: { is: 'sad', until: life.world.now + MINUTE }, act: null });
    assert.equal(perform(life, a, { do: verb }, 'habit'), 'done');
    assert.notEqual(a.act!.feel, 'sad', verb);
  }
  // unless that is what was asked for
  Object.assign(a, { act: null });
  perform(life, a, { do: 'dance', feel: 'sad' }, 'scene');
  assert.equal(a.act!.feel, 'sad');
});

test('who is drawn into a dance is not upset while it dances', () => {
  const { life, b, c } = jealousOne();
  Object.assign(c, { act: null, plan: null, freeAt: life.world.now + MINUTE, at: { ...b.at, x: b.at.x + 0.8 } });
  Object.assign(b, { act: null, freeAt: life.world.now + MINUTE });
  assert.equal(perform(life, c, { do: 'dance', to: b.id }, 'habit'), 'done');
  run(life, 4 * SECOND);
  assert.equal(b.upset, undefined);
});
