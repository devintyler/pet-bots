// The rules of the world: that the same week comes out twice, and that what happens in it is possible.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, must } from '../shared/check.ts';
import { WorldEvent } from '../shared/event.ts';
import { Recording } from '../shared/messages.ts';
import type { Act, News } from '../shared/messages.ts';
import { canStand } from '../shared/place.ts';
import { Situation } from '../shared/scene.ts';
import { loadPlace, makeLife } from './begin.ts';
import type { Choice } from './begin.ts';
import { rollScene } from './dice/roll.ts';
import { asleep, whereNow } from './life.ts';
import { Life } from './life.ts';
import { between, one } from './luck.ts';
import { drop, giveThing, moveThing, ownerWatches, pet, pickUp, poke } from './owner.ts';
import { advance } from './run.ts';
import { situationNow, startScene } from './scenes.ts';
import { DAY, HOUR, MINUTE, SECOND } from './state.ts';
import { linesFor } from './tell.ts';
import { apart, findPath, pathLength } from './walk.ts';
import { welcome } from './welcome.ts';

const MORNING = Date.UTC(2027, 0, 1, 9);
const make = (choice: Partial<Choice> = {}) => makeLife({ now: MORNING, seed: 7, ...choice });
const both = ['steepwell', 'selvedge'];
const withDice = (life: Life, seed = 1) => (life.onScene = (s) => void startScene(life, rollScene(s, life.world.count.scene + seed)));
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
const acts = (life: Life): Act[] => life.news.flatMap((n) => (n.kind === 'act' ? [n.act] : []));

// ---- time ------------------------------------------------------------------------------------------------------------

test('a week gives the same result twice, in seconds', () => {
  const week = () => {
    const life = make({ creatures: both });
    withDice(life);
    const seen: string[] = [];
    for (let day = 0; day < 7; day++) {
      ownerWatches(life, true);
      run(life, HOUR);
      ownerWatches(life, false);
      run(life, 23 * HOUR);
      seen.push(JSON.stringify([life.news, life.events]));
      life.news = [];
      life.events = [];
    }
    return { seen, world: life.world };
  };
  const began = performance.now();
  const one = week(), long = performance.now() - began, two = week();
  assert.deepEqual(one.world, two.world);
  assert.ok(one.seen.every((day, i) => day === two.seen[i]));
  assert.ok(one.world.count.scene > 100 && one.world.count.event > 3000);
  assert.ok(long < 30_000, `a week took ${(long / 1000).toFixed(1)} seconds`);
});
test('it makes no difference in how many steps time passes, or whether the world was saved in between', () => {
  const whole = make({ creatures: both }), steps = make({ creatures: both });
  let saved = steps;
  for (const life of [whole, steps]) ownerWatches(life, true);
  run(whole, 3 * HOUR);
  for (let i = 0; i < 3 * 60 * 4; i++) {
    run(saved, 15 * SECOND);
    if (i % 100 === 0) saved = new Life(JSON.parse(JSON.stringify(saved.world)));
  }
  const plain = (life: Life) => JSON.parse(JSON.stringify(life.world));
  assert.deepEqual(plain(saved), plain(whole));
  assert.ok(whole.world.count.act > 1000);
});

// ---- what comes out --------------------------------------------------------------------------------------------------

test('everything that comes out passes the formats, and every walk stays on the ground', () => {
  for (const place of ['corner', 'two-floors']) {
    const life = make({ creatures: [...both, 'beware'], place, seed: 3 });
    withDice(life);
    ownerWatches(life, true);
    const first = welcome(life.world, 'page-1', 'act');
    const news: News[] = [{ ...first, number: life.world.count.news + 1 }];
    life.world.count.news++;
    life.news = [];
    run(life, 3 * HOUR);
    must(Recording, { about: 'a test', news: [...news, ...life.news] }, place); // the checker follows every path too
    for (const e of life.events) assert.ok(check(WorldEvent, e).ok, JSON.stringify([e, check(WorldEvent, e)]));
    assert.ok(linesFor(life.events, (id) => id).length > 100);
    must(Situation, situationNow(life), 'the situation');
  }
});
test('a page that comes in the middle gets a welcome it can start from', () => {
  const life = make({ creatures: both });
  for (let i = 0; i < 200; i++) {
    run(life, 7 * SECOND);
    must(Recording, { about: 'a test', news: [welcome(life.world, 'page-1', 'look')] }, 'a welcome');
  }
});
test('a creature is always somewhere: each act begins where the last one had got to', () => {
  const life = make({ creatures: both, seed: 11 });
  withDice(life);
  ownerWatches(life, true);
  const last = new Map<string, { at: { x: number; z: number }; act?: Act }>(life.world.creatures.map((c) => [c.id, { at: c.at }]));
  run(life, 2 * HOUR);
  for (const a of acts(life)) {
    const before = last.get(a.who)!;
    const broken = before.act && a.starts < before.act.arrives; // stopped on the way: then it is somewhere along that path
    if (a.path.length && !broken) assert.ok(apart(a.path[0], before.at) < 0.01, `act ${a.act} jumps`);
    last.set(a.who, { at: a.path.at(-1) ?? (broken ? whereNow({ at: before.at, facing: 'left', act: before.act! } as any, a.starts).at : before.at), act: a });
  }
});
test('nobody walks through anybody', () => {
  for (const creatures of [both, [...both, 'beware']]) {
    const life = make({ creatures, seed: 5 }), { world } = life;
    world.settings.pace.sceneMinutes = 2;
    withDice(life);
    ownerWatches(life, true);
    let near = 0, looks = 0;
    for (let t = 0; t < 3 * HOUR; t += 200) {
      run(life, 200);
      world.creatures.forEach((a, i) => world.creatures.slice(i + 1).forEach((b) => {
        const [p, q] = [whereNow(a, world.now).at, whereNow(b, world.now).at];
        looks++;
        if (p.patch === q.patch && apart(p, q, 2) < 0.42) near++; // depth counts double: they are wide and thin
      }));
    }
    // Two never do. With three, a chase may once in a while brush past somebody who has just been stopped.
    assert.ok(near <= (creatures.length === 2 ? 0 : looks * 0.0005), `${near} of ${looks}`);
  }
});
test('a thing is in one pair of hands or on the ground, and nobody holds two', () => {
  const life = make({ creatures: both, seed: 9 });
  withDice(life);
  ownerWatches(life, true);
  for (let i = 0; i < 2000; i++) {
    run(life, 3 * SECOND);
    const holders = life.world.things.flatMap((t) => t.heldBy ?? []);
    assert.equal(new Set(holders).size, holders.length);
    for (const t of life.world.things) assert.ok(!t.at !== !t.heldBy && (!t.at || canStand(life.world.place, t.at)));
  }
});

// ---- habits ----------------------------------------------------------------------------------------------------------

test('one creature alone does many different things in ten minutes, and is calm in between', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const life = make({ seed });
    ownerWatches(life, true);
    const ideas = new Set<string>();
    let still = 0;
    for (let s = 0; s < 600; s++) {
      run(life, SECOND);
      const c = life.world.creatures[0];
      if (c.plan) ideas.add(c.plan.idea);
      if (!c.act || c.act.ends < life.world.now) still++;
    }
    assert.ok(ideas.size >= 8, `seed ${seed}: only ${[...ideas]}`);
    assert.ok(still > 90 && still < 480, `seed ${seed}: still for ${still} of 600 seconds`);
  }
});
test('two creatures meet, look, follow and play side by side', () => {
  const life = make({ creatures: both });
  ownerWatches(life, true);
  const seen = new Set<string>();
  for (let i = 0; i < 4 * 1200; i++) { // four hours
    run(life, 3 * SECOND);
    for (const c of life.world.creatures) if (c.plan) seen.add(c.plan.idea);
  }
  for (const idea of ['meet', 'watch them', 'follow', 'play beside', 'sit together', 'tag', 'gift', 'dance together']) assert.ok(seen.has(idea), idea);
  assert.ok(life.events.some((e) => e.kind === 'met'));
  for (const answer of ['attend', 'receive', 'run-away', 'dance-along', 'hugged']) assert.ok(acts(life).some((a) => a.do === answer), answer);
});
test('it sleeps at night and is up in the morning', () => {
  const life = make();
  run(life, 17 * HOUR); // two at night
  assert.equal(life.world.creatures[0].stance, 'sleep');
  run(life, 8 * HOUR);
  assert.notEqual(life.world.creatures[0].stance, 'sleep');
  const slept = life.events.filter((e) => e.kind === 'slept').length;
  assert.ok(slept < 20, `fell asleep ${slept} times in a day`);
});
test('feelings wear off', () => {
  const life = make();
  life.feels(life.world.creatures[0], 'cross', 'habit');
  assert.equal(situationNow(life).cast[0].feel, 'cross');
  life.world.now += 5 * MINUTE;
  assert.equal(situationNow(life).cast[0].feel, 'calm');
});

// ---- time away -------------------------------------------------------------------------------------------------------

test('after the away days everyone sleeps, nothing more happens, and they wake when you come', () => {
  const life = make({ creatures: both });
  ownerWatches(life, true);
  run(life, MINUTE);
  ownerWatches(life, false);
  run(life, 3 * DAY + 2 * HOUR);
  const asleepNow = () => life.world.creatures.every((c) => c.stance === 'sleep');
  assert.ok(asleepNow());
  const events = life.world.count.event;
  run(life, 300 * DAY + 3 * HOUR); // about noon
  assert.equal(life.world.count.event, events);
  assert.ok(asleepNow());
  life.events = [];
  ownerWatches(life, true);
  run(life, 5 * MINUTE);
  assert.ok(life.world.creatures.every((c) => !asleep(c)));
  const came = life.events.find((e) => e.kind === 'owner-came')!;
  assert.ok(life.events.some((e) => e.because === came.number), 'somebody does something because you came');
});
test('if you come back at night after the long sleep, they are up in the morning', () => {
  const life = make();
  run(life, 5 * DAY + 16 * HOUR); // one at night
  ownerWatches(life, true);
  run(life, 9 * HOUR);
  assert.ok(life.world.creatures.every((c) => c.stance !== 'sleep'));
});
test('a creature is sad when you are gone for long, and glad again', () => {
  let sad = 0, glad = 0;
  for (let seed = 1; seed < 6; seed++) {
    const life = make({ seed });
    ownerWatches(life, true);
    run(life, MINUTE);
    ownerWatches(life, false);
    run(life, 2 * DAY);
    if (life.events.some((e) => e.kind === 'felt' && e.feel === 'sad')) sad++;
    life.events = [];
    ownerWatches(life, true);
    run(life, 3 * MINUTE);
    if (life.events.some((e) => e.kind === 'felt' && ['joy', 'love', 'happy'].includes(e.feel!))) glad++;
  }
  assert.deepEqual([sad, glad], [5, 5]);
});

// ---- the owner -------------------------------------------------------------------------------------------------------

test('picked up, a creature does nothing by itself; put down, it lands on free ground and carries on', () => {
  const life = make({ creatures: both }), [c, o] = life.world.creatures;
  ownerWatches(life, true);
  run(life, 20 * SECOND);
  assert.ok(pickUp(life, c.id).ok);
  life.news = [];
  run(life, 30 * SECOND);
  assert.ok(!acts(life).some((a) => a.who === c.id));
  assert.ok(drop(life, c.id, { patch: 'nowhere', x: 40, z: whereNow(o, life.world.now).at.z }).ok);
  assert.ok(canStand(life.world.place, c.at) && !c.carried);
  assert.ok(apart(c.at, whereNow(o, life.world.now).at, 2) > 0.4);
  assert.equal(acts(life).findLast((a) => a.who === c.id)!.do, 'land');
  life.news = [];
  run(life, MINUTE);
  assert.ok(acts(life).filter((a) => a.who === c.id).length > 3);
  assert.equal(drop(life, c.id, c.at).ok, false);
});
test('dropped anywhere, even far outside, it lands near there and on nobody', () => {
  for (let seed = 1; seed < 80; seed++) {
    const life = make({ creatures: both, seed }), [c, o] = life.world.creatures;
    ownerWatches(life, true);
    run(life, 20 * SECOND);
    pickUp(life, c.id);
    run(life, 5 * SECOND);
    drop(life, c.id, { patch: 'path', x: seed % 2 ? 40 : -40, z: 0.3 });
    assert.ok(canStand(life.world.place, c.at) && Math.abs(c.at.x) > 0.9 && c.at.x > 0 === seed % 2 > 0, `seed ${seed}: ${c.at.x}`);
    assert.ok(apart(c.at, whereNow(o, life.world.now).at, 2) > 0.4, `seed ${seed}`);
  }
});
test('nobody is left hanging in the air', () => {
  const life = make(), c = life.world.creatures[0];
  ownerWatches(life, true);
  pickUp(life, c.id);
  run(life, 4 * MINUTE);
  assert.equal(c.carried, false);
  pickUp(life, c.id);
  ownerWatches(life, false);
  assert.equal(c.carried, false);
});
test('lifting somebody out of a scene breaks it off gracefully, at any moment', () => {
  for (let at = 0; at < 40; at++) {
    const life = make({ creatures: both, seed: at + 1 });
    ownerWatches(life, true);
    run(life, 10 * SECOND);
    assert.ok(startScene(life, rollScene(situationNow(life), at)).ok);
    run(life, at * SECOND);
    if (!life.world.playing) continue;
    const who = life.world.playing.cast[0];
    pickUp(life, who);
    assert.equal(life.world.playing, null);
    assert.equal(life.events.find((e) => e.kind === 'scene-ended')!.works, false);
    run(life, 5 * SECOND);
    drop(life, who, { patch: 'path', x: 0, z: 0.5 });
    life.news = [];
    run(life, 2 * MINUTE);
    for (const c of life.world.creatures) assert.ok(acts(life).some((a) => a.who === c.id), `${c.id} is stuck`);
  }
});
test('petting is liked and lets a sleeper sleep; poking wakes, and too much of it makes cross', () => {
  const life = make(), c = life.world.creatures[0];
  ownerWatches(life, true);
  run(life, MINUTE);
  const before = c.mood.affection;
  pet(life, c.id);
  assert.ok(c.mood.affection > before && c.feel.is === 'love' && c.act!.do === 'patted');
  for (let i = 0; i < 4; i++) {
    poke(life, c.id);
    run(life, 300);
  }
  assert.equal(c.act!.feel, 'cross');
  ownerWatches(life, false);
  run(life, 17 * HOUR);
  assert.equal(c.stance, 'sleep');
  pet(life, c.id);
  assert.equal(c.stance, 'sleep');
  poke(life, c.id);
  assert.notEqual(c.stance, 'sleep');
  run(life, 10 * MINUTE);
  assert.ok(asleep(c), 'and then it goes back to bed');
});
test('things can be moved and given, also to somebody with full hands', () => {
  const life = make(), c = life.world.creatures[0];
  ownerWatches(life, true);
  run(life, MINUTE);
  assert.ok(giveThing(life, 'rock', c.id).ok);
  assert.ok(giveThing(life, 'boat', c.id).ok);
  assert.equal(life.thing('boat')!.heldBy, c.id);
  assert.ok(life.thing('rock')!.at);
  assert.ok(moveThing(life, 'boat', { patch: 'path', x: 99, z: 0 }).ok);
  assert.ok(canStand(life.world.place, life.thing('boat')!.at!));
  life.events = [];
  run(life, 2 * MINUTE);
  assert.ok(life.events.some((e) => e.kind === 'did' && e.thing === 'boat'), 'it goes to see what has moved');
  assert.equal(moveThing(life, 'nothing', c.at).ok, false);
});

test('whatever you do, and whenever, the world goes on and stays possible', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const life = make({ creatures: [...both, 'beware'], seed, place: seed % 2 ? 'corner' : 'two-floors' }), { world } = life;
    world.settings.pace.sceneMinutes = 1;
    withDice(life);
    ownerWatches(life, true);
    const hand = { at: seed }; // dice of our own
    const first = { ...welcome(world, 'page-1', 'act'), number: ++world.count.news };
    life.news = [];
    for (let i = 0; i < 150; i++) {
      run(life, between(hand, 50, 9000));
      const who = one(hand, world.creatures).id, thing = one(hand, world.things).id;
      const at = { patch: one(hand, world.place.patches).id, x: between(hand, -9, 9), z: between(hand, -4, 4) };
      one(hand, [() => pickUp(life, who), () => drop(life, who, at), () => pet(life, who), () => poke(life, who), () => moveThing(life, thing, at), () => giveThing(life, thing, who), () => ownerWatches(life, i % 5 > 0)])();
    }
    for (const c of world.creatures) if (c.carried) drop(life, c.id, c.at);
    must(Recording, { about: 'a test', news: [first, ...life.news] }, `seed ${seed}`);
    for (const e of life.events) must(WorldEvent, e, 'an event');
    life.news = [];
    ownerWatches(life, true);
    run(life, 5 * MINUTE);
    for (const c of world.creatures) assert.ok(acts(life).some((a) => a.who === c.id), `seed ${seed}: ${c.id} is stuck`);
  }
});

// ---- scenes ----------------------------------------------------------------------------------------------------------

const stage = (seed = 1) => {
  const life = make({ creatures: [...both, 'beware'], seed });
  ownerWatches(life, true);
  return life;
};
const play = (life: Life, ...beats: object[]) => {
  const r = startScene(life, { why: 'a test', beats });
  assert.ok(r.ok, JSON.stringify(r));
  for (let i = 0; i < 300 && life.world.playing; i++) run(life, SECOND);
  assert.equal(life.world.playing, null, 'the scene comes to an end');
};
test('who is bolder gets the plum, and whoever something is done to has an act of its own', () => {
  for (const [who, from, works] of [['beware', 'selvedge', true], ['selvedge', 'beware', false]] as const) {
    const life = stage();
    giveThing(life, 'plum', from);
    play(life, { who, do: 'take', to: 'plum' });
    assert.equal(life.thing('plum')!.heldBy === who, works);
    const take = acts(life).find((a) => a.do === 'take' && a.to === 'plum' && a.who === who)!;
    assert.equal(take.works, works);
    const answer = acts(life).find((a) => a.because === take.act && a.do !== 'attend')!;
    assert.deepEqual([answer.who, answer.do], [from, works ? 'startled' : 'tug']);
    assert.equal(life.events.find((e) => e.kind === 'did' && e.from === 'scene')!.works, works);
  }
});
test('a scene leaves opinions behind, and refuses nonsense', () => {
  const life = stage();
  const r = startScene(life, { why: 'a test', beats: [{ who: 'selvedge', do: 'laugh' }], leaves: [{ who: 'selvedge', about: 'beware', opinion: 'Beware is loud.' }] });
  assert.ok(r.ok);
  run(life, 20 * SECOND);
  assert.deepEqual(situationNow(life).cast.find((c) => c.who === 'selvedge')!.opinions, ['Beware is loud.']);
  assert.equal(startScene(life, { beats: 'no' }).ok, false);
  assert.equal(startScene(life, null).ok, false);
});
test('dice scenes come to an end by themselves and use most verbs', () => {
  const life = stage(4);
  life.world.settings.pace.sceneMinutes = 0.5;
  withDice(life);
  run(life, 5 * HOUR);
  const ends = life.events.filter((e) => e.kind === 'scene-ended');
  assert.ok(ends.length > 100 && ends.every((e) => e.works));
  const verbs = new Set(life.events.flatMap((e) => (e.kind === 'did' && e.from === 'scene' ? [e.verb] : [])));
  assert.ok(verbs.size >= 24, [...verbs].join(' '));
});

// ---- walking ---------------------------------------------------------------------------------------------------------

test('a path goes around blocks and people, and over joins', () => {
  const place = loadPlace('two-floors');
  const from = { patch: 'path', x: 0, z: 0 }, to = { patch: 'path', x: 2, z: 0 };
  const around = findPath(place, from, to)!; // the pond lies between
  assert.ok(around.length > 2 && pathLength(around) < 2.6);
  const up = findPath(place, from, { patch: 'hill', x: 3.5, z: -2 })!;
  assert.deepEqual([up[0].patch, up.at(-1)!.patch], ['path', 'hill']);
  const wall = { patch: 'path', x: -3, z: 0.5, r: 5, flat: 1 };
  assert.equal(findPath(place, { patch: 'path', x: 5, z: 1 }, { patch: 'tree-house', x: -3, z: 0 }, [wall]), null, 'somebody stands on the only way up');
  assert.equal(findPath(place, from, { patch: 'path', x: 1, z: 0 }), null, 'nobody can go into the pond');
});
