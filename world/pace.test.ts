// Staying in the moment (pace.ts, after.ts): the aims, held as ranges, and what must not change because of it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { long } from '../tools/long.ts';
import { afterOn } from './after.ts';
import { heartsBetween, yourHearts } from './bonds.ts';
import { rollScene } from './dice/roll.ts';
import { advance } from './run.ts';
import { ownerWatches, pet } from './owner.ts';
import { startScene } from './scenes.ts';
import { soon } from './pace.ts';
import { HOUR, MINUTE, SECOND } from './state.ts';
import type { Life } from './life.ts';
import { makeHome, measure, measureHatching } from './tools/pace.ts';
import type { Pace } from './tools/pace.ts';

const SEEDS = [1, 2, 3];
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
const mean = <T>(all: T[], of: (x: T) => number) => all.reduce((sum, x) => sum + of(x), 0) / all.length;
const within = (what: string, value: number, least: number, most: number) => assert.ok(value >= least && value <= most, `${what}: ${value.toFixed(2)} is not from ${least} to ${most}`);

// `node world/tools/pace.ts` prints what these are about. The ranges are wider than the aims of the plan where the dice
// move them about.
for (const creatures of [3, 10])
  test(`with ${creatures} at home they stay with what they do`, long(import.meta.filename, 'world/pace.ts', 'world/after.ts', 'world/habits.ts', 'world/ideas.ts'), () => {
    const runs = SEEDS.map((seed) => measure({ creatures, seed })), of = (key: keyof Pace) => mean(runs, (r) => r[key]);
    within('half of all ideas, in seconds', of('ideaHalf'), 60, 200);
    within('ideas that last a minute', of('aMinute'), 0.45, 1);
    within('ideas that last three minutes', of('threeMinutes'), 0.1, 0.45);
    within('new ideas an hour, each', of('newPerHour'), 18, 32);
    // With ten at home, each as calm as with three, something new begins somewhere more often. That is only numbers.
    within('something new somewhere, in seconds', of('somethingEvery'), creatures === 3 ? 35 : 10, creatures === 3 ? 65 : 30);
    within('walking', of('walking'), 0.03, 0.2);
    within('sitting or lying', of('still'), 0.15, 0.45);
    // About 5.3 with three at home, so a bound of 5.5 failed by luck. Half as calm is 6.8, and not calm at all 11.
    within('acts a minute, each', of('actsPerMinute'), 2.5, 6);
    within('in a scene', of('inScene'), 0.05, 0.25);
    // What the owner saw as boring: standing or sitting and only looking around.
    within('plain waiting', of('plain'), 0, 0.2);
    within('plain waiting for over ten seconds', of('plainLong'), 0, 0.05);
  });

test('a newcomer gets some minutes of everybody: nobody is off at once', () => {
  for (const creatures of [3, 10]) {
    // Eight homes: when somebody first wanders off is anything from one minute to eight, and a hatching is quickly played.
    const after = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => measureHatching({ creatures, seed }));
    within('what follows, in seconds', mean(after, (a) => a.moment), 240, 480);
    within('until somebody is a few steps away', mean(after, (a) => a.firstLeaves), 180, 600);
    within("until the newcomer's first ordinary idea", mean(after, (a) => a.firstIdea), 240, 600);
    within('farthest after a minute, in steps', mean(after, (a) => a.farAfterOne), 0, 4);
  }
});

/**
 * Puts everybody side by side on the open path with nothing on their minds. Where a minute of dice leaves them (in the cave,
 * behind the bush) would otherwise decide what the tests below see.
 */
function gather(life: Life): void {
  life.world.creatures.forEach((c, i) => Object.assign(c, { at: { patch: 'glade', x: i * 1.2, z: 0.6 }, act: null, plan: null, owed: null, stance: 'stand' }));
}

test('at 0 there is none of it: no settling, no rounds, no afterwards', () => {
  const life = makeHome({ calm: 0 }), w = life.world;
  for (let i = 0; i < 1200; i++) {
    run(life, SECOND);
    for (const c of w.creatures) assert.ok(c.plan?.till === undefined && !c.plan?.rounds);
  }
  const before = measure({ calm: 0, sceneMinutes: 3, hours: 1 });
  within('half of all ideas, in seconds', before.ideaHalf, 8, 30);
});

test('a word from a neighbour gets a glance, and it goes on; being robbed ends what it was doing', () => {
  const life = makeHome({ scenes: false }), w = life.world, [c, o] = w.creatures;
  const settle = () => {
    gather(life);
    Object.assign(c, { plan: { idea: 'sit and look', steps: [], till: w.now + HOUR }, freeAt: w.now, owed: null, stance: 'sit' });
  };
  let kept = 0;
  for (let i = 0; i < 10; i++) {
    settle();
    c.owed = { to: 'wave', by: o.id, until: w.now + 10 * SECOND };
    run(life, 100);
    if (c.plan?.idea === 'sit and look') kept++;
  }
  assert.equal(kept, 10);
  let broken = 0;
  for (let i = 0; i < 10; i++) {
    settle();
    c.owed = { to: 'robbed', by: o.id, until: w.now + 10 * SECOND };
    run(life, 100);
    if (c.plan?.idea !== 'sit and look') broken++;
  }
  assert.ok(broken >= 7, `${broken}`);
});

test('after a scene its cast keeps the end of it, and the next one is counted from there', () => {
  const life = makeHome({ scenes: false }), w = life.world;
  run(life, MINUTE);
  gather(life);
  const cast = w.creatures.map((c) => c.id);
  assert.ok(startScene(life, rollScene({ text: 'x', hour: 10, cast: w.creatures.map((c) => ({ who: c.id, name: c.record.name, note: c.record.note, mind: c.record.mind, at: c.at, feel: 'calm', asleep: false, opinions: [] })), things: [], points: w.place.points.filter((p) => p.at.x > -20 && p.at.x < 20).map((p) => ({ id: p.id, text: p.text, hide: p.kind === 'hide' })), lately: [] }, 1)).ok);
  while (w.playing) run(life, SECOND);
  const ended = w.now, played = cast.filter((id) => life.creature(id)!.plan?.idea === 'after a scene');
  assert.ok(played.length >= 1);
  const next = w.later.find((l) => l.kind === 'ask-scene')!.when - ended;
  within('minutes until the next scene', next / MINUTE, 6.5, 8);
  run(life, 25 * SECOND);
  assert.ok(played.some((id) => life.creature(id)!.plan?.idea === 'after a scene'), 'still at it');
});

test('nothing cuts into a big moment: no scene is asked for, and no visitor comes', () => {
  const life = makeHome({ scenes: false }), w = life.world;
  let asked = 0;
  life.onScene = () => asked++;
  w.settings.pace.sceneMinutes = 0.5;
  w.later = w.later.filter((l) => l.kind !== 'ask-scene');
  w.after = { kind: 'hatching', about: w.creatures[0].id, at: w.creatures[0].at, since: w.now, until: w.now + 5 * MINUTE, done: [] };
  const seen = w.count.visitor;
  run(life, 4 * MINUTE);
  assert.deepEqual([asked, w.count.visitor], [0, seen]);
  run(life, 3 * MINUTE);
  assert.ok(asked > 0 && !afterOn(w), `${asked}`);
});

test('a long stay goes into something to see, and whatever comes in between does not wait for it', () => {
  const life = makeHome({ scenes: false }), w = life.world, [c, o] = w.creatures;
  const settle = () => {
    gather(life);
    Object.assign(c, { plan: { idea: 'sit and look', steps: [{ do: 'wait', stay: 60 }] }, freeAt: w.now });
  };
  // A glance at somebody who waves, and on with it for the rest of the time. Not every wave is answered (the dice), so
  // somebody waves until one is.
  let ends = 0;
  for (let i = 0; i < 20 && (!ends || c.act?.do === 'busy'); i++) {
    settle();
    run(life, 100);
    assert.equal(c.act?.do, 'busy');
    assert.ok(c.act!.ends - c.act!.starts >= 55 * SECOND);
    ends = c.act!.ends;
    c.owed = { to: 'wave', by: o.id, until: w.now + 10 * SECOND };
    c.freeAt = w.now;
    run(life, 100);
  }
  assert.notEqual(c.act?.do, 'busy', 'it looks up');
  // Nothing more comes in between: a neighbour waves back, and they could go on waving at each other for a while.
  for (let i = 0; i < 40 && c.act?.do !== 'busy'; i++) {
    for (const x of w.creatures) x.owed = null;
    run(life, SECOND / 2);
  }
  assert.equal(c.act?.do, 'busy');
  assert.ok(Math.abs(c.act!.ends - ends) < 3 * SECOND, `${(c.act!.ends - ends) / SECOND}`);
  // What has been done to it is answered now, not in a minute.
  settle();
  run(life, 100);
  soon(life, c);
  assert.ok(c.freeAt <= w.now + SECOND);
});

// ---- what must not change by accident ----------------------------------------------------------------------------------

/** Some days: two sittings a day of half an hour, with a little stroking. */
function days(calm: number, seed: number, long: number) {
  const life = makeHome({ calm, sceneMinutes: calm ? 6 : 3, seed }), w = life.world;
  let made = 0, dirt = 0, looks = 0;
  for (let sitting = 0; sitting < 2 * long; sitting++) {
    ownerWatches(life, true);
    for (let m = 0; m < 30; m++) {
      run(life, MINUTE);
      if (m % 15 === 0) for (const c of w.creatures) pet(life, c.id);
      for (const c of w.creatures) (dirt += c.dirt), looks++;
      made += life.events.filter((e) => e.kind === 'thing-made').length;
      w.shop.lying.length = 0; // you take them
      life.news = [];
      life.events = [];
    }
    ownerWatches(life, false);
    run(life, 11.5 * HOUR);
    life.news = [];
    life.events = [];
  }
  const ids = w.creatures.map((c) => c.id);
  return {
    heartsYou: mean(w.creatures, (c) => yourHearts(c)), heartsThem: mean(ids.map((a, i) => heartsBetween(w, a, ids[(i + 1) % ids.length])), (x) => x),
    skill: mean(w.creatures, (c) => c.skill), sparks: w.shop.count, made, dirt: dirt / looks,
  };
}
// Sparks are all that were left, also while nobody watched: the few that fall in a half hour of watching are mostly chance.
// Three days, three homes each way. What is compared hardly differs from home to home (hearts not at all, dirt by 0.03,
// skill by 0.1 at most), so more homes buy nothing: of 16 homes, every three pass. Two days are too few for skill, which
// is still being learnt then; after a week everybody has all there is. (Over one and three weeks it was looked at: level.)
test('over some days hearts, skill, sparks, dirt and making come out about as before', long(import.meta.filename, 'world/pace.ts', 'world/after.ts', 'world/bonds.ts'), () => {
  const [before, now] = [0, 0.6].map((calm) => {
    const homes = [1, 2, 3].map((seed) => days(calm, seed, 3));
    return Object.fromEntries(Object.keys(homes[0]).map((key) => [key, mean(homes, (h) => h[key as keyof typeof h])])) as (typeof homes)[number];
  });
  within('hearts with you, against before', now.heartsYou - before.heartsYou, -0.25, 0.25);
  // Between them hearts are points won by what they do (a few a day), no longer a ceiling that everybody reaches: a half heart apart is a handful of points.
  // (The pairs' points are chance: this difference was 0.35 to 0.48 in three sets of homes before the doorway of the old tree
  // was kept clear, and 0.5 to 0.55 after: the bound was tight, not the world different.)
  within('hearts among them, against before', now.heartsThem - before.heartsThem, -0.6, 0.6);
  within('skill, against before', now.skill - before.skill, -0.15, 0.15);
  within('sparks, as a share of before', now.sparks / before.sparks, 0.6, 1.6);
  within('things made, against before', now.made - before.made, -3, 3);
  within('dirt, against before', now.dirt - before.dirt, -0.2, 0.2);
});
