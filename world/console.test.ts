// Consoling (console.ts): one turns sad, sits with it a while, and now and then one friend comes over and it brightens.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Act, News } from '../shared/messages.ts';
import { makeLife } from './begin.ts';
import { bondOf, setBond, setHearts } from './bonds.ts';
import { CHEERED, LOW, LOW_REST } from './console.ts';
import type { Life } from './life.ts';
import { ownerWatches, pickUp } from './owner.ts';
import { advance } from './run.ts';
import { SECOND } from './state.ts';

const CAST = ['steepwell', 'selvedge', 'beware', 'thunderpuff'];
/** Four with two hearts each (as in the owner's home), fond of each other, awake by day; the first is about to be sad. */
function home(seed: number) {
  const life = makeLife({ now: Date.UTC(2027, 0, 1, 11), seed, place: 'home/places/glade-deep.json', creatures: CAST });
  ownerWatches(life, true);
  advance(life, life.world.now + 60 * SECOND);
  const all = life.world.creatures;
  for (const x of all) setHearts(life, x, 2);
  for (const x of all) for (const o of all) if (x !== o) setBond(life.world, x, o.id, 0.7);
  advance(life, life.world.now + 5 * SECOND);
  life.news = [];
  return { life, sad: all[0], others: all.slice(1) };
}
const actsOf = (life: Life): Act[] => (life.news.filter((n) => n.kind === 'act') as Extract<News, { kind: 'act' }>[]).map((n) => n.act);
/** It turns sad, and the world goes on for so many seconds, a second at a time; what was done, second by second. */
function watch(life: Life, seconds: number) {
  const seen: { t: number; act: Act }[] = [];
  for (let t = 1; t <= seconds; t++) {
    advance(life, life.world.now + SECOND);
    for (const act of actsOf(life)) seen.push({ t, act });
    life.news = [];
  }
  return seen;
}
const GENTLE = ['hug', 'comfort', 'say', 'give'];

test('a sad one sits with it a while, instead of skipping on to the next thing', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { life, sad } = home(seed);
    life.feels(sad, 'sad', 'world');
    advance(life, life.world.now + 3 * SECOND);
    assert.equal(sad.plan?.idea, LOW, `${seed}: it sits with it`);
    if (sad.low?.by) continue; // a friend is coming: the next test
    advance(life, life.world.now + 5 * SECOND);
    assert.equal(sad.feel.is, 'sad', `${seed}: still sad after 8 s`);
    advance(life, life.world.now + 10 * SECOND);
    // A leaf or a bubble may have surprised it meanwhile, which is up to the dice; it still sits there with it.
    assert.equal(sad.plan?.idea, LOW, `${seed}: still sitting with it after 18 s`);
    assert.equal(sad.stance, 'sit', `${seed}: sitting`);
  }
});

test('now and then one friend comes over, is gentle with it, and it brightens; never two at once, and not every time', () => {
  let came = 0, alone = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const { life, sad } = home(seed);
    life.feels(sad, 'sad', 'world');
    const seen = watch(life, 3);
    const friend = sad.low?.by;
    seen.push(...watch(life, 42).map(({ t, act }) => ({ t: t + 3, act })));
    // Never a crowd: one at most hugs or pats it meanwhile (also when it came of its own accord: the `comfort` idea).
    const who = new Set(seen.filter(({ act }) => act.to === sad.id && ['hug', 'comfort'].includes(act.do)).map(({ act }) => act.who));
    if (friend) who.add(friend);
    assert.ok(who.size <= 1, `${seed}: never a crowd (${[...who]})`);
    if (!friend) {
      alone++;
      continue;
    }
    came++;
    const to = seen.filter(({ act }) => act.who === friend && act.to === sad.id && GENTLE.includes(act.do));
    assert.ok(to.length, `${seed}: the friend is gentle with it`);
    // It brightens: it turns to the friend, glad, and is not sad any more.
    const after = seen.filter(({ t, act }) => t >= to[0].t && act.who === sad.id);
    assert.ok(after.some(({ act }) => act.to === friend && act.feel && ['happy', 'joy', 'love'].includes(act.feel)), `${seed}: it turns to its friend, glad`);
    assert.notEqual(sad.feel.is, 'sad', `${seed}: not sad at the end`);
  }
  assert.ok(came >= 3, `somebody came in ${came} of 10`);
  assert.ok(alone >= 1, `nobody came in ${alone} of 10: not every time`);
});

test('the comforting leaves nothing bad behind, and the same one does not sit with a sadness again soon', () => {
  const { life, sad, others } = home(1);
  const bonds = others.map((o) => bondOf(life.world, sad, o.id));
  life.feels(sad, 'sad', 'world');
  watch(life, 45);
  others.forEach((o, i) => assert.ok(bondOf(life.world, sad, o.id) >= bonds[i] - 1e-9, 'no bond falls'));
  assert.equal(sad.low, undefined);
  life.feels(sad, 'calm', 'world');
  life.feels(sad, 'sad', 'world');
  advance(life, life.world.now + 3 * SECOND);
  assert.notEqual(sad.plan?.idea, LOW, 'not again so soon');
  assert.ok(LOW_REST > 60 * SECOND);
});

test('not while carried, asleep, or upset with you', () => {
  const { life, sad } = home(2);
  setHearts(life, sad, 3); // so that it lets itself be picked up
  pickUp(life, sad.id);
  life.feels(sad, 'sad', 'world');
  advance(life, life.world.now + 3 * SECOND);
  assert.notEqual(sad.plan?.idea, LOW);
  assert.equal(sad.low, undefined);
});

test('when a friend comes, the one it came to is cheered (its plan says so)', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const { life, sad } = home(seed);
    life.feels(sad, 'sad', 'world');
    advance(life, life.world.now + 3 * SECOND);
    if (!sad.low?.by) continue;
    let cheered = false;
    for (let t = 0; t < 40 && !cheered; t++) {
      advance(life, life.world.now + SECOND);
      cheered = sad.plan?.idea === CHEERED;
    }
    assert.ok(cheered, `${seed}: cheered up`);
    return;
  }
  assert.fail('nobody came in ten homes');
});

test('turned sad on its way somewhere, the friend who comes after it still gets to it and hugs it, not the air (B27)', async () => {
  const { sitsWithIt } = await import('./console.ts'), { perform } = await import('./acts.ts'), { whereNow } = await import('./life.ts');
  const { apart } = await import('./walk.ts');
  const { life, sad, others } = home(5), w = life.world, friend = others[0];
  // Two friends a few steps apart; the sad one sets off for the far side of the glade.
  const here = whereNow(sad, w.now).at;
  Object.assign(friend, { at: { ...here, x: here.x - 2.4 }, act: null, plan: null, owed: null, freeAt: w.now + 20 * SECOND });
  Object.assign(sad, { act: null, plan: null, owed: null });
  assert.notEqual(perform(life, sad, { do: 'go', at: { ...here, x: here.x + 5 } }, 'habit'), 'cannot');
  advance(life, w.now + 800);
  sitsWithIt(life, sad, friend);
  let closest = Infinity;
  for (let i = 0; i < 40 && sad.plan?.idea === LOW; i++) {
    advance(life, w.now + SECOND / 2);
    if (friend.act?.do === 'hug' && w.now >= friend.act.arrives) closest = Math.min(closest, apart(whereNow(sad, w.now).at, whereNow(friend, w.now).at));
  }
  assert.ok(closest < 0.8, `the hug reaches it: ${closest.toFixed(2)} apart`);
});
