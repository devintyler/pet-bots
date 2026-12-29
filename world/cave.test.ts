// The cave behind the stone ring: they go there and come back, nothing gets lost on the way, and an older world finds it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { Recording } from '../shared/messages.ts';
import { areaAt, canStand, isLeap } from '../shared/place.ts';
import type { Place } from '../shared/place.ts';
import { fillIn, loadPlace, makeLife, moveInto } from './begin.ts';
import { tendNest, openEgg } from './eggs.ts';
import { loadCreature } from './begin.ts';
import { sayGoodbye } from './farewell.ts';
import { whereNow } from './life.ts';
import type { Life } from './life.ts';
import { drop, giveThing, moveThing, ownerWatches, pickUp } from './owner.ts';
import { advance } from './run.ts';
import { situationNow, startScene } from './scenes.ts';
import { HOUR, MINUTE, SECOND } from './state.ts';
import { findPath, pathLength } from './walk.ts';
import { welcome } from './welcome.ts';

const DEEP = 'home/places/glade-deep.json', all = ['steepwell', 'selvedge', 'beware'];
const make = (seed = 1, creatures = all, hour = 10) => makeLife({ hearts: 3, now: Date.UTC(2027, 0, 1, hour), seed, place: DEEP, creatures });
const areaOf = (life: Life, id: string) => areaAt(life.world.place, life.spotOf(id)!.x)!.id;
const inCave = { patch: 'cave', x: 98, z: 0 }, inGlade = { patch: 'glade', x: 1, z: 0.8 };

test('the way to the cave leads through the ring, and is no longer than it looks', () => {
  const place = loadPlace(DEEP), way = findPath(place, inGlade, inCave)!;
  assert.equal(way.filter((p, i) => i && isLeap(p, way[i - 1])).length, 1);
  assert.ok(pathLength(way) < 20, `${pathLength(way)}`);
  assert.ok(way.every((p) => canStand(place, p)));
  for (const p of place.points) assert.ok(findPath(place, inCave, p.at) && findPath(place, inGlade, p.at), p.id);
});
test('they go through by themselves, are found on both sides, and lose nothing', () => {
  let caveAll = 0, looksAll = 0;
  for (const seed of [1, 2, 3]) {
    const life = make(seed), { world: w } = life, first = welcome(life, 'page-1', 'act'), things = w.things.map((t) => t.id);
    w.count.news = first.number;
    ownerWatches(life, true, 'glade');
    let cave = 0, looks = 0;
    for (let t = 0; t < 180; t++) {
      advance(life, w.now + MINUTE);
      for (const c of w.creatures) {
        looks++;
        const at = whereNow(c, w.now).at;
        assert.ok(areaAt(w.place, at.x), `${c.id} is between the areas`);
        if (areaOf(life, c.id) === 'cave') cave++;
      }
      for (const id of things) assert.ok(life.spotOf(id), `${id} is lost`);
    }
    assert.ok(cave > 0 && cave / looks < 0.8, `seed ${seed}: ${((100 * cave) / looks).toFixed(0)}% of the time in the cave`);
    caveAll += cave;
    looksAll += looks;
    must(Recording, JSON.parse(JSON.stringify({ about: 'a test', news: [first, ...life.news] })), 'three hours'); // follows every path
    for (const n of life.news) {
      if (n.kind !== 'act') continue;
      const { path } = n.act;
      for (let i = 1; i < path.length; i++)
        if (isLeap(path[i], path[i - 1])) assert.ok(w.place.joins.some((j) => j.by === 'portal' && [j.from, j.to].some((s) => s.patch === path[i].patch && s.x === path[i].x)), 'only through the portal');
    }
  }
  assert.ok(caveAll / looksAll > 0.15 && caveAll / looksAll < 0.65, `${((100 * caveAll) / looksAll).toFixed(0)}% of the time in the cave`); // one afternoon can be very different from another
});
test('in the cave they stay a good while, play its crystals, call into its hole, and meet bats and frogs', () => {
  const stays: number[] = [], did = new Set<string>(), met = new Set<string>();
  for (const seed of [1, 2, 3, 4]) {
    const life = make(seed), { world: w } = life, came = new Map<string, number>();
    ownerWatches(life, true, 'cave');
    for (let t = 0; t < 4 * 360; t++) {
      advance(life, w.now + 10 * SECOND);
      for (const c of w.creatures) {
        const there = areaOf(life, c.id) === 'cave';
        if (there && !came.has(c.id)) came.set(c.id, w.now);
        if (!there && came.has(c.id)) (stays.push((w.now - came.get(c.id)!) / MINUTE), came.delete(c.id));
      }
    }
    for (const e of life.events) if (e.kind === 'did' && e.point) did.add(e.point);
    for (const n of life.news) if (n.kind === 'visitor' && n.visitor.path[0].x > 50) met.add(n.visitor.kind);
  }
  stays.sort((a, b) => a - b);
  assert.ok(stays[stays.length >> 1] > 12, `${stays[stays.length >> 1]} minutes`);
  assert.ok(did.has('singing-crystals') && did.has('echo-stone'), [...did].join(' '));
  assert.ok(['bat', 'frog', 'firefly'].every((k) => met.has(k)) && !met.has('ladybird'), [...met].join(' '));
});
test('whoever wants to go there may ask somebody along, and they go together', () => {
  let asked = 0, together = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const life = make(seed, ['steepwell', 'selvedge']), w = life.world;
    ownerWatches(life, true, 'glade');
    for (let t = 0; t < 1800 && !asked; t++) {
      life.news = [];
      advance(life, w.now + 2 * SECOND);
      const wave = life.news.find((n) => n.kind === 'act' && n.act.do === 'wave' && ['through the ring', 'come along'].includes(life.creature(n.act.who)?.plan?.idea ?? ''));
      if (wave?.kind !== 'act' || !wave.act.to) continue;
      asked++;
      for (let s = 0; s < 120; s++) {
        advance(life, w.now + SECOND);
        if (['steepwell', 'selvedge'].every((id) => areaOf(life, id) === 'cave')) { together++; break; }
      }
    }
    if (together) break;
    asked = 0;
  }
  assert.ok(together, 'nobody ever went along');
});
test('you can carry somebody there, and a thing too', () => {
  const life = make(), w = life.world;
  ownerWatches(life, true, 'glade');
  pickUp(life, 'beware');
  drop(life, 'beware', inCave);
  moveThing(life, 'plum', { ...inCave, x: 103 });
  assert.deepEqual([areaOf(life, 'beware'), areaOf(life, 'plum')], ['cave', 'cave']);
  moveThing(life, 'plum', { patch: 'cave-pool', x: 102.6, z: 1.8 });
  assert.equal(life.thing('plum')!.at!.patch, 'cave', 'washed up on this side, and not in the glade');
  assert.ok(giveThing(life, 'rock', 'beware').ok);
  advance(life, w.now + MINUTE);
  assert.ok(life.spotOf('rock'));
});
test('a scene is only written for those who are together, where you look', () => {
  const life = make();
  ownerWatches(life, true, 'cave');
  pickUp(life, 'beware');
  drop(life, 'beware', inCave);
  const s = situationNow(life);
  assert.deepEqual(s.cast.map((c) => c.who), ['beware']);
  assert.match(s.text, /in the crystal cave/);
  assert.ok(s.points.some((p) => p.id === 'great-crystal') && !s.points.some((p) => p.id === 'jetty-end'));
  assert.equal(situationNow(life, 'glade').cast.length, 2);
  // It was written for the glade, and you have looked away meanwhile: it is played all the same.
  assert.ok(startScene(life, { why: 'a test', beats: [{ who: 'steepwell', do: 'wave', to: 'selvedge' }], leaves: [] }, { area: 'glade' }).ok);
});
test('whoever writes a scene knows the season outside, and in the cave there is none', () => {
  const life = make(), pile = () => situationNow(life, 'glade').points.find((p) => p.id === 'leaf-pile')!.text;
  assert.match(situationNow(life, 'glade').text, /winter/);
  assert.match(pile(), /snow/);
  life.world.settings.feel.season = 'autumn';
  assert.match(pile(), /leaves/);
  pickUp(life, 'beware');
  drop(life, 'beware', inCave);
  assert.ok(!/winter|autumn/.test(situationNow(life, 'cave').text));
});
test('a tapped egg and a goodbye bring everybody back from the cave', () => {
  const life = make(4, all), w = life.world;
  ownerWatches(life, true, 'glade');
  const creature = loadCreature('thunderpuff');
  w.settings.world.creatures = 4;
  w.nest = { egg: { id: 'egg-1', creature }, given: [creature.id], foundAt: w.now, hatchedAt: null, stretch: 1 };
  tendNest(life, () => []);
  const bring = () => { for (const id of ['steepwell', 'beware']) { pickUp(life, id); drop(life, id, { ...inCave, x: id === 'beware' ? 104 : 107 }); } };
  bring();
  advance(life, w.now + 2 * SECOND);
  assert.ok(openEgg(life, 'egg-1').ok);
  while (w.opening?.stage === 'coming') advance(life, w.now + SECOND);
  assert.deepEqual(all.map((id) => areaOf(life, id)), ['glade', 'glade', 'glade']);
  while (w.opening) advance(life, w.now + SECOND);
  bring();
  assert.ok(sayGoodbye(life, 'beware').ok);
  advance(life, w.now + 9 * MINUTE);
  assert.deepEqual([w.left.length, w.farewell], [1, null]);
});
test('a day without you is worked out quickly, for three creatures in the largest place', () => {
  const life = make(5, all), before = process.cpuUsage();
  advance(life, life.world.now + 14 * HOUR);
  const { user } = process.cpuUsage(before);
  assert.ok(user < 9e6, `${(user / 1e6).toFixed(1)} seconds of computing; it was 1.6 on 2026-12-24, and over 20 when finding the way was slow`);
});
test('a way does not depend on what was asked before: people come and go, and the place remembers only itself', () => {
  const place = loadPlace(DEEP), to = place.points.find((p) => p.id === 'tree-top')!.at, free = findPath(place, inGlade, to)!;
  const wall = { ...inGlade, x: (free[0].x + free[1].x) / 2, z: (free[0].z + free[1].z) / 2, r: 0.4, flat: 2 }; // in the middle of the first stretch
  const around = findPath(place, inGlade, to, [wall]);
  assert.notDeepEqual(around, free);
  assert.deepEqual([findPath(place, inGlade, to), findPath(place, inGlade, to, [wall])], [free, around]);
  assert.deepEqual([findPath(loadPlace(DEEP), inGlade, to, [wall])], [around]);
});
test('a world from before the cave loads, and everybody stays where they were', () => {
  const life = make(2, all), w = life.world, whole = w.place;
  const old: Place = { ...whole, points: whole.points.filter((p) => p.at.x < 50), patches: whole.patches.filter((p) => p.corners[0].x < 50), joins: whole.joins.filter((j) => j.to.x < 50), blocks: whole.blocks.filter((b) => b.x < 50) };
  delete old.areas;
  w.place = old;
  for (const c of w.creatures) c.dear.point = 'middle';
  advance(life, w.now + 20 * MINUTE);
  const saved = fillIn(JSON.parse(JSON.stringify(w))), before = saved.creatures.map((c) => whereNow(c, saved.now).at), things = saved.things.map((t) => t.at ?? t.heldBy ?? t.in);
  moveInto(saved, whole);
  assert.deepEqual([saved.creatures.map((c) => c.at), saved.things.map((t) => t.at ?? t.heldBy ?? t.in), saved.place.areas?.length], [before, things, 3]);
});

test('a scene before the echo stone: whoever says something gets a fright, runs off and carries on; another comes to try it', () => {
  const life = make(), w = life.world, [a, b, c] = w.creatures, stone = w.place.points.find((p) => p.id === 'echo-stone')!.at;
  ownerWatches(life, true, 'cave');
  const put = (o: typeof a, x: number) => Object.assign(o, { at: { patch: 'cave', x, z: -0.5 }, act: null, plan: null, owed: null, stance: 'stand', freeAt: w.now + HOUR });
  put(a, stone.x + 0.7);
  put(b, stone.x - 0.7);
  put(c, stone.x + 4);
  c.freeAt = w.now + SECOND;
  const from = (o: typeof a) => Math.hypot(whereNow(o, w.now).at.x - stone.x, whereNow(o, w.now).at.z - stone.z);
  life.news = [];
  const beats = [{ who: a.id, do: 'say', words: 'hallo' }, { who: b.id, do: 'nod' }, { who: a.id, do: 'say', words: 'here we go' }, { who: b.id, do: 'laugh' }, { who: a.id, do: 'wave', to: b.id }];
  assert.deepEqual(startScene(life, { why: 'x', beats, leaves: [] }, { area: 'cave' }), { ok: true });
  let tries = false;
  const lines: number[] = [];
  let seen = 0;
  for (let i = 0; i < 300 && (w.playing || i < 60); i++) {
    advance(life, w.now + 250);
    tries ||= c.plan?.idea === 'echo';
    for (const n of life.news.slice(seen)) if (n.kind === 'act' && n.act.who === a.id && n.act.words) lines.push(from(a));
    seen = life.news.length;
  }
  const scared = life.news.filter((n) => n.kind === 'act' && n.act.do === 'startled').map((n) => (n as Extract<typeof n, { kind: 'act' }>).act.who);
  assert.ok(scared.includes(a.id), 'it has a fright');
  assert.ok(lines.length === 2 && lines[1] > 1.5, `the second line is said away from the stone: ${lines}`);
  assert.ok(tries, 'who was not in it is intrigued');
});
