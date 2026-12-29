// The rules of the world: that the same week comes out twice, and that what happens in it is possible.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, must } from '../shared/check.ts';
import { WorldEvent } from '../shared/event.ts';
import { Recording } from '../shared/messages.ts';
import type { Act, News } from '../shared/messages.ts';
import { canStand } from '../shared/place.ts';
import { Situation } from '../shared/scene.ts';
import { fillIn, followDefaults, loadPlace, makeLife, moveInto } from './begin.ts';
import type { Choice } from './begin.ts';
import { rollScene } from './dice/roll.ts';
import { asleep, whereNow } from './life.ts';
import { Life } from './life.ts';
import { between, one } from './luck.ts';
import { drop, giveThing, moveThing, ownerWatches, pet, pickUp, poke } from './owner.ts';
import { advance } from './run.ts';
import { situationNow, startScene } from './scenes.ts';
import { DAY, HOUR, MINUTE, SECOND, behindCover } from './state.ts';
import { linesFor } from './tell.ts';
import { startingSettings } from '../shared/settings.ts';
import { visitorKind } from '../shared/visitor.ts';
import { apart, findPath, freeSpot, pathLength } from './walk.ts';
import { welcome } from './welcome.ts';

const MORNING = Date.UTC(2027, 0, 1, 9);
const make = (choice: Partial<Choice> = {}) => makeLife({ hearts: 3, now: MORNING, seed: 7, ...choice });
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
  assert.ok(one.world.count.scene > 50 && one.world.count.event > 3000);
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
    const first = welcome(life, 'page-1', 'act');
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
    must(Recording, { about: 'a test', news: [welcome(life, 'page-1', 'look')] }, 'a welcome');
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
        // Depth counts double: they are wide and thin. Whoever runs after somebody is on their heels, and a little nearer in a bend.
        const chases = a.act?.do === 'chase' || b.act?.do === 'chase';
        if (p.patch === q.patch && apart(p, q, 2) < (chases ? 0.36 : 0.42)) near++;
      }));
    }
    // Two never do. With three, a chase may once in a while brush past somebody who has just been stopped.
    assert.ok(near <= (creatures.length === 2 ? 0 : looks * 0.0005), `${near} of ${looks}`);
  }
});
test('a thing is in one pair of hands, in one basket or on the ground, and nobody holds two', () => {
  const life = make({ creatures: both, seed: 9 });
  withDice(life);
  ownerWatches(life, true);
  for (let i = 0; i < 2000; i++) {
    run(life, 3 * SECOND);
    const holders = life.world.things.flatMap((t) => t.heldBy ?? []);
    assert.equal(new Set(holders).size, holders.length);
    for (const t of life.world.things) assert.ok([t.at, t.heldBy, t.in].filter(Boolean).length === 1 && (!t.at || canStand(life.world.place, t.at)));
  }
});

// ---- habits ----------------------------------------------------------------------------------------------------------

test('one creature alone does different things in ten minutes, and stays a while with each', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const life = make({ seed });
    ownerWatches(life, true);
    const ideas = new Set<string>();
    let still = 0;
    for (let s = 0; s < 600; s++) {
      run(life, SECOND);
      const c = life.world.creatures[0];
      if (c.plan) ideas.add(c.plan.idea);
      if (!c.act || c.act.ends < life.world.now || c.act.do === 'busy') still++; // staying, whether it is busy meanwhile or not
    }
    assert.ok(ideas.size >= 2, `seed ${seed}: only ${[...ideas]}`);
    assert.ok(still > 90 && still < 580, `seed ${seed}: still for ${still} of 600 seconds`);
  }
});
test('two creatures meet, look, follow and play side by side', () => {
  const seen = new Set<string>(), done = new Set<string>();
  let met = false;
  const answers = ['attend', 'receive', 'run-away', 'dance-along', 'hugged'];
  // Several homes: a chase needs room to run, and in one day of one home there may be none.
  for (let seed = 7; seed < 15 && !(seed > 9 && answers.every((a) => done.has(a))); seed++) {
    const life = make({ creatures: both, seed });
    ownerWatches(life, true);
    for (let i = 0; i < 8 * 1200; i++) { // eight hours: they do one thing for a good while
      run(life, 3 * SECOND);
      for (const c of life.world.creatures) if (c.plan) seen.add(c.plan.idea);
    }
    met ||= life.events.some((e) => e.kind === 'met');
    for (const a of acts(life)) done.add(a.do);
  }
  for (const idea of ['meet', 'watch them', 'follow', 'play beside', 'sit together', 'tag', 'gift', 'dance together']) assert.ok(seen.has(idea), idea);
  assert.ok(met);
  for (const answer of answers) assert.ok(done.has(answer), answer);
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

// ---- small visitors, places to play, and hiding --------------------------------------------------------------------------

const GLADE = 'home/places/glade.json';
test('butterflies come by day and fireflies in the evening, and creatures have something to do with them', () => {
  const kinds = (hour: number, month = 5) => {
    const life = make({ place: GLADE, now: Date.UTC(2027, month, 1, hour) });
    ownerWatches(life, true);
    const first = { ...welcome(life, 'page-1', 'act'), number: ++life.world.count.news };
    life.news = [];
    run(life, 2 * HOUR);
    must(Recording, { about: 'a test', news: [first, ...life.news] }, `from ${hour} o'clock`);
    assert.ok(life.world.visitors.length <= 4);
    assert.ok(life.events.some((e) => e.kind === 'did' && visitorKind(e.thing)), 'somebody went to see one');
    assert.ok(linesFor(life.events, (id) => life.nameOf(id)).some((l) => /the (butterfly|firefly|frog|ladybird|dragonfly)/.test(l)), 'and it can be told');
    return new Set(life.news.flatMap((n) => (n.kind === 'visitor' ? [n.visitor.kind] : [])));
  };
  const day = kinds(11), evening = kinds(20);
  assert.ok(day.has('butterfly') && !day.has('firefly') && day.size >= 3, [...day].join(' '));
  assert.deepEqual([...evening], ['firefly']);
  assert.deepEqual([...kinds(11, 0)].sort(), ['bubble', 'butterfly', 'leaf'], 'in the snow: and a clump of it may fall off a branch');
});
test('visitors come only while somebody looks, and somebody comes soon after the page opens', () => {
  const life = make({ place: GLADE });
  run(life, 5 * HOUR);
  assert.ok(!life.news.some((n) => n.kind === 'visitor'));
  ownerWatches(life, true);
  run(life, MINUTE);
  assert.ok(life.world.visitors.length > 0);
  ownerWatches(life, false);
  run(life, HOUR);
  assert.equal(life.world.visitors.length, 0);
});
test('a butterfly lands on somebody who keeps still, is noticed, and flies up when it moves', () => {
  let landed = 0;
  for (let seed = 1; seed < 9; seed++) {
    const life = make({ place: GLADE, seed }), c = life.world.creatures[0];
    ownerWatches(life, true);
    for (let i = 0; i < 1800; i++) {
      run(life, SECOND);
      const v = life.world.visitors.find((x) => x.sits);
      if (!v) continue;
      landed++;
      assert.ok(!c.act!.path.length || c.act!.arrives <= life.world.now, 'it does not ride along');
      pickUp(life, c.id);
      assert.ok(!v.on && !v.sits);
      break;
    }
  }
  assert.ok(landed >= 3, `${landed} of 8`);
});
test('they use every place to play, and hop there', () => {
  const life = make({ place: GLADE, seed: 2 });
  ownerWatches(life, true);
  run(life, 10 * HOUR);
  const played = new Set(life.events.flatMap((e) => (e.kind === 'did' && e.verb === 'hop' && e.point ? [e.point] : [])));
  assert.deepEqual([...played].sort(), life.world.place.points.filter((p) => p.gives).map((p) => p.id).sort());
});
test('a thing can be picked up again wherever it lies: in the hollow, on the jetty, on a stone in the pond', () => {
  const { place } = make({ place: GLADE }).world;
  for (const at of [...place.points.map((p) => p.at), ...place.joins.map((j) => j.to)]) {
    const life = make({ place: GLADE }), c = life.world.creatures[0];
    moveThing(life, 'plum', at);
    for (let i = 0; i < 30 && c.act?.do !== 'take'; i++) {
      c.plan = { idea: 'a test', steps: [{ do: 'take', to: 'plum' }] };
      run(life, 2 * SECOND);
    }
    assert.equal(c.act?.do, 'take', JSON.stringify(at));
  }
});
test('nobody stays behind the bush for long', () => {
  let long = 0, times = 0;
  for (let seed = 1; seed < 11; seed++) {
    const life = make({ place: GLADE, seed }), c = life.world.creatures[0];
    ownerWatches(life, true);
    for (let s = 0, since = 0; s < 2 * 3600; s++) {
      run(life, SECOND);
      if (behindCover(life.world.place, whereNow(c, life.world.now).at)) since++;
      else {
        if (since) times++;
        if (since > 12) long++;
        assert.ok(since < 45, `seed ${seed}: hidden for ${since} seconds`); // two things done back there in a row take up to 35
        since = 0;
      }
    }
  }
  // Ten homes: in six, how often anybody goes behind it at all came to just under the thirty that a share needs.
  assert.ok(times > 30 && long < times * 0.08, `${long} of ${times}`);
});

// ---- a world that was saved by older code --------------------------------------------------------------------------------

test('a saved world without visitors and with a smaller glade goes on in the new one, and keeps its story', () => {
  const life = make({ place: GLADE, creatures: both });
  ownerWatches(life, true);
  run(life, 40 * MINUTE);
  const old = JSON.parse(JSON.stringify(life.world)), place = structuredClone(life.world.place);
  delete old.visitors;
  delete old.count.visitor;
  old.later = old.later.filter((l: { kind: string }) => !['visitors', 'visitor', 'startle'].includes(l.kind));
  old.place.points = old.place.points.filter((p: { id: string }) => !['puddle', 'leaf-pile'].includes(p.id));
  for (const c of old.creatures) Object.assign(c, { plan: null, act: null, at: { patch: 'glade', x: 1.5, z: 0.4 } });
  Object.assign(old.creatures[0], { project: { kind: 'gather', point: 'flowers', done: 3, since: old.now }, dear: { thing: 'rock', point: 'bush' } });
  const w = fillIn(old), at = w.things.map((t) => t.at);
  moveInto(w, place);
  assert.deepEqual([w.creatures[0].project?.done, w.creatures[0].at, w.things.map((t) => t.at)], [3, { patch: 'glade', x: 1.5, z: 0.4 }, at]);
  assert.notEqual(w.creatures[0].dear.point, 'bush'); // nobody has its favourite seat where it cannot be seen
  const later = new Life(w);
  run(later, 30 * MINUTE);
  assert.ok(w.count.visitor > 0 && acts(later).length > 30);
});
test('settings that nobody has touched follow the starting values, and the others stay', () => {
  const start = startingSettings(), was = structuredClone(start);
  Object.assign(was.feel, { blur: 0.5, volume: 0.6, speed: 0.9 });
  const now = followDefaults(was, new Set(['feel.speed', 'feel.volume']));
  assert.deepEqual([now.feel.blur, now.feel.volume, now.feel.speed], [start.feel.blur, 0.6, 0.9]);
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
  const came = life.events.find((e) => e.kind === 'owner-came')!;
  // Not every greeting leaves an event behind, so their plans are watched as well.
  let greeted = false;
  for (let t = 0; t < 5 * MINUTE; t += SECOND) {
    run(life, SECOND);
    greeted ||= life.world.creatures.some((c) => c.plan?.because === came.number);
  }
  assert.ok(life.world.creatures.every((c) => !asleep(c)));
  assert.ok(greeted, 'somebody does something because you came');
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
  run(life, MINUTE); // taken out of its hands: it minds for a moment, and does not run after it
  life.events = [];
  // Near it and with nothing on its mind: across the place, or in the middle of something, it may not get round to it in time.
  Object.assign(c, { at: { patch: 'path', x: 1.5, z: 0 }, act: null, plan: null, owed: null, stance: 'stand', freeAt: life.world.now + 500 });
  assert.ok(moveThing(life, 'boat', { patch: 'path', x: 0, z: 0 }).ok);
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
    const first = { ...welcome(life, 'page-1', 'act'), number: ++world.count.news };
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

test('two fit into the tree house, however large they are, and the second one can get up there', () => {
  const life = make({ place: GLADE, creatures: ['steepwell', 'beware'] }), [a, b] = life.world.creatures;
  a.record.body.size = b.record.body.size = 1.3;
  const loft = life.world.place.points.find((p) => p.id === 'loft')!.at;
  a.at = loft;
  a.act = null;
  const round = { ...loft, r: 0.6 * 1.3, flat: 2 };
  const beside = freeSpot(life.world.place, { ...loft, x: loft.x + 0.9 }, [round]);
  assert.equal(beside.patch, 'loft');
  assert.ok(apart(beside, loft, 2) >= round.r);
  assert.ok(findPath(life.world.place, { patch: 'glade', x: 3, z: 0.4 }, beside, [round]));
});
test('in the deep glade they use all of the room and nobody gets stuck', () => {
  const ends: { patch: string; z: number }[] = [];
  // Three homes: where one of them spends its six hours is a matter of the dice.
  for (const seed of [5, 6, 7]) {
    const life = make({ place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge', 'beware'], seed });
    withDice(life);
    ownerWatches(life, true);
    const first = { ...welcome(life, 'page-1', 'act'), number: ++life.world.count.news };
    life.news = [];
    run(life, 6 * HOUR); // part of the time they are in the cave, and they do not walk about all the time
    must(Recording, { about: 'a test', news: [first, ...life.news] }, 'the deep glade');
    ends.push(...acts(life).flatMap((a) => (a.path.length ? [a.path.at(-1)!] : [])));
  }
  assert.ok(ends.filter((s) => s.patch === 'bank').length > 45 && ends.filter((s) => s.patch === 'glade' && s.z < -1.4).length > 15);
});

test('they swim because they want to: nobody takes the pond as a short cut, and all of them come out again', () => {
  const place = loadPlace('home/places/glade-deep.json');
  const way = findPath(place, { patch: 'jetty', x: -6.75, z: -1.5 }, { patch: 'bank', x: -3.9, z: -4 })!;
  assert.ok(way && way.every((s) => s.patch !== 'pond'));
  let swims = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const life = make({ place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge', 'beware'], seed }), { world } = life;
    ownerWatches(life, true);
    const since = new Map<string, number>();
    for (let t = 0; t < 1.5 * HOUR; t += SECOND) {
      run(life, SECOND);
      for (const c of world.creatures) {
        if (whereNow(c, world.now).at.patch !== 'pond') { since.delete(c.id); continue; }
        if (!since.has(c.id)) { since.set(c.id, world.now); swims++; }
        assert.ok(world.now - since.get(c.id)! < 8 * MINUTE, `${c.id} never comes out`);
      }
      for (const t of world.things) assert.notEqual(t.at?.patch, 'pond', 'nothing is left on the water');
    }
    assert.ok(life.events.every((e) => check(WorldEvent, e).ok));
  }
  assert.ok(swims > 8, `${swims}`);
});
test('dropped into the pond it swims out, and a thing is washed up on the bank', () => {
  const life = make({ place: 'home/places/glade-deep.json' }), pond = { patch: 'pond', x: -6, z: -3 };
  pickUp(life, 'steepwell');
  drop(life, 'steepwell', pond);
  assert.equal(life.world.creatures[0].at.patch, 'pond');
  moveThing(life, 'boat', pond);
  assert.equal(life.thing('boat')!.at!.patch, 'glade');
  for (let s = 0; s < 120; s++) run(life, SECOND);
  assert.notEqual(whereNow(life.world.creatures[0], life.world.now).at.patch, 'pond');
});
test('every level of the old tree can be reached, by large ones too', () => {
  const place = loadPlace('home/places/glade-deep.json');
  for (const id of ['low-branch', 'long-branch', 'high-branch', 'tree-top']) assert.ok(findPath(place, { patch: 'glade', x: 3, z: 0.4 }, place.points.find((p) => p.id === id)!.at), id);
});

// ---- the name they have for the owner -----------------------------------------------------------------------------------

test('with a name for the owner they use it now and then, never to each other, and without one all is as before', () => {
  const said = (name: string) => {
    const life = make({ creatures: both, seed: 4 });
    life.world.settings.world.callsYou = name;
    life.world.settings.pace.talk = 1;
    for (let day = 0; day < 3; day++) {
      ownerWatches(life, true);
      run(life, 2 * HOUR);
      ownerWatches(life, false);
      run(life, 22 * HOUR);
    }
    return acts(life).filter((a) => a.words);
  };
  const lines = said('Quillon'), named = lines.filter((a) => a.words!.includes('¤'));
  assert.ok(named.length >= 3 && named.length < lines.length * 0.2, `${named.length} of ${lines.length}`);
  assert.ok(named.every((a) => !a.to));
  assert.ok(lines.every((a) => a.words!.length <= 60 && !/[§{}]|Quillon/.test(a.words!)), 'the name itself is nowhere in the world\'s news');
  assert.ok(said('').every((a) => !/[§¤{}]|Quillon/.test(a.words!)));
});
