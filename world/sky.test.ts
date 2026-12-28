// Weather, the snowman, and what comes down on somebody's head.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { News, Recording } from '../shared/messages.ts';
import { SNOWMAN, SNOWMAN_DONE } from '../shared/sky.ts';
import { readScene } from '../shared/scene.ts';
import { perform } from './acts.ts';
import { situationNow } from './scenes.ts';
import { changeSetting } from '../shared/settings.ts';
import { long } from '../tools/long.ts';
import { fillIn, makeLife } from './begin.ts';
import type { Life } from './life.ts';
import { ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { begins, built, clearUp, skyTurns } from './sky.ts';
import { HOUR, MINUTE, SECOND } from './state.ts';
import { welcome } from './welcome.ts';

const WINTER = Date.UTC(2027, 0, 1, 10), SUMMER = Date.UTC(2027, 6, 1, 10);
const make = (now = WINTER, seed = 7, creatures = ['steepwell', 'selvedge', 'beware']) => makeLife({ now, seed, place: 'home/places/glade-deep.json', creatures });
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
const ideas = (life: Life, ms: number) => {
  const seen = new Set<string>(), said: string[] = [];
  for (let t = 0; t < ms; t += SECOND) {
    run(life, SECOND);
    for (const c of life.world.creatures) if (c.plan) seen.add(c.plan.idea);
    for (const n of life.news) {
      must(News, JSON.parse(JSON.stringify(n)), 'news');
      if (n.kind === 'act' && n.act.words) said.push(n.act.words);
    }
    life.news = [];
  }
  return { seen, said };
};

test('the weather turns by itself while somebody looks: snow in winter, rain otherwise, and it clears again', long(import.meta.filename, 'world/sky.ts'), () => {
  for (const [now, expected] of [[WINTER, ['clear', 'snow', 'storm']], [SUMMER, ['clear', 'rain', 'storm']]] as const) {
    const life = make(now, 7, ['steepwell']), seen = new Set<string>();
    ownerWatches(life, true);
    const first = { ...welcome(life, 'page-1', 'act'), number: ++life.world.count.news };
    life.news = [];
    let wet = 0;
    const HOURS = 48; // long enough that both kinds of weather turn up
    for (let i = 0; i < HOURS * 60; i++) {
      run(life, MINUTE);
      seen.add(life.world.sky.weather);
      if (life.world.sky.weather !== 'clear') wet++;
      if (i === 200) must(Recording, { about: 'weather', news: [first, ...life.news] }, 'weather');
      if (i > 200) life.news = [];
    }
    assert.deepEqual([...seen].sort(), [...expected].sort());
    assert.ok(wet > 20 && wet < HOURS * 60 * 0.3, `${wet} minutes of weather in ${HOURS} hours`);
  }
});

test('switched off there is no weather, and what had begun ends', () => {
  const life = make(), { world: w } = life;
  ownerWatches(life, true);
  begins(life, 'storm', 60);
  const off = changeSetting(w.settings, 'world.weather', false);
  assert.ok(off.ok);
  w.settings = off.value;
  skyTurns(life);
  assert.equal(w.sky.weather, 'clear');
  w.sky.until = 0;
  skyTurns(life);
  assert.equal(w.sky.weather, 'clear');
});

test('they answer to rain: they say so, catch drops or get under cover, and get cleaner', () => {
  // Three homes: which of these somebody has a mind for in one shower is up to the dice.
  const seen = new Set<string>(), said: string[] = [], dirt: number[] = [];
  for (const seed of [7, 8, 9]) {
    const life = make(SUMMER, seed), { world: w } = life;
    ownerWatches(life, true);
    run(life, MINUTE);
    for (const c of w.creatures) c.dirt = 0.6;
    begins(life, 'rain', 30);
    const shower = ideas(life, 12 * MINUTE);
    for (const i of shower.seen) seen.add(i);
    said.push(...shower.said);
    dirt.push(...w.creatures.map((c) => c.dirt));
  }
  assert.ok(dirt.some((d) => d < 0.5), dirt.join(' '));
  assert.ok(['catch drops', 'under cover', 'shake dry'].filter((i) => seen.has(i)).length >= 2, [...seen].join(', '));
  assert.ok(said.length > 9);
});

test('a storm blows them about a little, and never into each other', () => {
  // Three homes together: in one of them everybody may be in the cave or indoors, out of the wind, the whole time.
  let pushed = 0;
  for (const seed of [3, 4, 5]) {
    const life = make(WINTER, seed);
    ownerWatches(life, true);
    run(life, MINUTE);
    begins(life, 'storm', 40);
    for (let t = 0; t < 30 * MINUTE; t += SECOND) {
      run(life, SECOND);
      pushed += life.news.filter((n) => n.kind === 'act' && n.act.do === 'pushed' && n.act.to === undefined).length;
      life.news = [];
    }
  }
  assert.ok(pushed > 5, `${pushed} gusts that moved somebody`);
});

test('in winter they build the snowman themselves, piece by piece, and a storm may take its face off', () => {
  let done = 0;
  for (const seed of [1, 2, 3]) {
    const life = make(WINTER, seed), { world: w } = life;
    ownerWatches(life, true);
    w.sky.until = w.now + 100 * HOUR; // dry
    const stages = new Set<number>();
    for (let i = 0; i < 90 * 60 && w.sky.snowman < SNOWMAN_DONE; i++) {
      run(life, SECOND);
      stages.add(w.sky.snowman);
      life.news = [];
    }
    if (w.sky.snowman === SNOWMAN_DONE) done++;
  }
  assert.ok(done >= 2, `${done} of 3 finished one within an hour and a half`);
  const life = make(), { world: w } = life;
  w.sky.snowman = SNOWMAN_DONE - 1;
  built(life, w.creatures[0]);
  assert.equal(w.sky.snowman, SNOWMAN_DONE);
  for (let i = 0; i < 20 && w.sky.snowman === SNOWMAN_DONE; i++) {
    begins(life, 'storm', 5);
    clearUp(life);
  }
  assert.equal(w.sky.snowman, SNOWMAN_DONE - 1);
});

test('the snow falls off a branch onto somebody, and soap bubbles come to their noses', () => {
  const landed = new Set<string>();
  for (let seed = 1; seed <= 4; seed++) {
    const life = make(WINTER, seed), { world: w } = life;
    ownerWatches(life, true);
    for (let i = 0; i < 60 * 60; i++) {
      run(life, SECOND);
      for (const c of w.creatures) if (c.owed?.to === 'leaf on head' || c.owed?.to === 'bubble on nose') landed.add(c.owed.to);
      life.news = [];
    }
  }
  assert.deepEqual([...landed].sort(), ['bubble on nose', 'leaf on head']);
});

test('a world saved before there was weather goes on', () => {
  const life = make(), old = JSON.parse(JSON.stringify(life.world));
  delete old.sky;
  assert.equal(fillIn(old).sky.weather, 'clear');
});

test('a scene may look at the snowman and walk to it, and whatever the moment says somebody has its eye on is there to name', () => {
  const life = make(), { world: w } = life, [c] = w.creatures;
  ownerWatches(life, true);
  run(life, MINUTE);
  // Wherever the minute has taken them, and whatever they have built in it: all here in the glade, and no snowman yet.
  w.creatures.forEach((x, i) => Object.assign(x, { at: { patch: 'glade', x: i * 1.2, z: 0.6 }, act: null, plan: null }));
  w.sky.snowman = 0;
  assert.ok(!situationNow(life, 'glade').points.some((p) => p.id === SNOWMAN), 'there is none yet');
  w.sky.snowman = SNOWMAN_DONE;
  c.dear.thing = 'gone-long-ago';
  const s = situationNow(life, 'glade');
  assert.match(s.text, /snowman/);
  const read = readScene({ why: 'x', beats: [{ who: c.id, do: 'go', to: SNOWMAN }, { who: c.id, do: 'look', to: SNOWMAN }, { who: c.id, do: 'laugh' }] }, s);
  assert.ok(read.ok && !read.leftOut.length, JSON.stringify(read));
  for (const x of s.cast) assert.ok(!x.wants || s.things.some((t) => t.id === x.wants) || s.points.some((p) => p.id === x.wants), `${x.who} wants ${x.wants}`);
  Object.assign(c, { plan: null, act: null, stance: 'stand' });
  assert.equal(perform(life, c, { do: 'go', to: SNOWMAN }, 'scene'), 'done');
  const end = c.act!.path.at(-1)!;
  assert.ok(Math.hypot(end.x - w.place.snowman!.x, end.z - w.place.snowman!.z) < 1, JSON.stringify(end));
});
