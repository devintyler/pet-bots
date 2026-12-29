// An egg that opens: everybody comes, it hatches, and they all say hello. And it never waits for ever.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { Recording } from '../shared/messages.ts';
import type { Act, News } from '../shared/messages.ts';
import { fillIn, loadCreature, loadPlace, makeLife, moveInto } from './begin.ts';
import type { Choice } from './begin.ts';
import { rollScene } from './dice/roll.ts';
import { WAITS, nestOf, openEgg, tendNest } from './eggs.ts';
import { asleep, hatching, walking, whereNow } from './life.ts';
import { Life } from './life.ts';
import { drop, ownerWatches, pickUp, poke } from './owner.ts';
import { advance } from './run.ts';
import { startScene } from './scenes.ts';
import { HOUR, MINUTE, SECOND } from './state.ts';
import { apart } from './walk.ts';
import { welcome } from './welcome.ts';

const GLADE = 'home/places/glade.json';
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
const acts = (life: Life): Act[] => life.news.flatMap((n) => (n.kind === 'act' ? [n.act] : []));
const nest = (life: Life) => life.world.place.points.find((p) => p.kind === 'nest')!.at;
const far = (life: Life, id: string) => apart(whereNow(life.creature(id)!, life.world.now).at, nest(life));

/** A home with somebody in it, some minutes into the day, and thunderpuff's egg in the nest. */
function withEgg({ hour = 10, ...choice }: Partial<Choice> & { hour?: number } = {}): Life {
  const life = makeLife({ hearts: 3, now: Date.UTC(2027, 0, 1, hour), seed: 5, place: GLADE, creatures: ['steepwell', 'selvedge', 'beware'], ...choice });
  life.world.settings.world.creatures = 8;
  life.world.nest = { egg: { id: 'egg-1', creature: loadCreature('thunderpuff') }, given: ['thunderpuff'], foundAt: life.world.now, hatchedAt: null, stretch: 1 };
  ownerWatches(life, true);
  run(life, 5 * MINUTE);
  tendNest(life, () => []);
  return life;
}
/** Lets time pass until it hatches; gives the seconds it took. */
function untilItHatches(life: Life): number {
  const from = life.world.now;
  while (!life.news.some((n) => n.kind === 'hatch')) {
    run(life, 200);
    assert.ok(life.world.now - from < 2 * MINUTE, 'it never hatches');
  }
  return (life.world.now - from) / SECOND;
}

test('it hatches when everybody has come, and each of them says hello', () => {
  for (const place of [GLADE, 'corner'])
    for (let seed = 1; seed <= 12; seed++) {
      const life = withEgg({ seed, place });
      assert.ok(openEgg(life, 'egg-1').ok);
      assert.ok(openEgg(life, 'egg-1').ok, 'tapping twice does no harm');
      assert.equal(life.world.eggs[0].called, true);
      life.news = [];
      const took = untilItHatches(life);
      assert.ok(took < WAITS / 0.7 - 1, `${place} ${seed}: they were not all there after ${took} seconds`);
      for (const id of ['steepwell', 'selvedge', 'beware']) assert.ok(far(life, id) < 3.8 && !walking(life.creature(id)!, life.world.now), `${place} ${seed}: ${id} is ${far(life, id)} away`);
      const hatched = life.world.now;
      run(life, MINUTE);
      const newcomer = life.creature('thunderpuff')!;
      assert.ok(!acts(life).some((a) => a.who === 'thunderpuff' && a.starts < newcomer.hatches!), 'it comes out in peace');
      for (const id of ['steepwell', 'selvedge', 'beware']) {
        const hello = acts(life).filter((a) => a.who === id && a.to === 'thunderpuff' && a.starts >= newcomer.hatches!);
        assert.ok(hello.some((a) => a.do === 'wave') && hello.some((a) => a.do === 'say'), `${place} ${seed}: ${id} did not say hello`);
      }
      assert.ok(acts(life).filter((a) => a.to === 'thunderpuff' && ['hug', 'bow', 'dance'].includes(a.do) && a.starts > hatched).length >= 2, `${place} ${seed}: nobody came close`);
      assert.equal(life.world.opening, undefined);
      run(life, 5 * MINUTE);
      assert.ok(life.world.creatures.every((c) => c.act && (asleep(c) || life.world.now - c.act.starts < 2 * MINUTE)), 'life goes on'); // a nap is long
    }
});
test('nobody has to come: the first egg of an empty home hatches at once', () => {
  const life = withEgg({ creatures: [] });
  openEgg(life, 'egg-1');
  assert.equal(life.world.creatures.length, 1);
  assert.equal(nestOf(life.world).egg, null);
  run(life, MINUTE);
  assert.ok(acts(life).some((a) => a.who === 'thunderpuff' && a.do === 'wave' && !a.to), 'it says hello to you');
  assert.equal(life.world.opening, undefined);
});
test('somebody who dangles from your hand is waited for, but not for ever', () => {
  const life = withEgg();
  pickUp(life, 'beware');
  openEgg(life, 'egg-1');
  life.news = [];
  const took = untilItHatches(life);
  assert.ok(Math.abs(took - WAITS / 0.7) < 1.5, `${took}`);
  // Put down while they wait, it runs over as well.
  const other = withEgg();
  pickUp(other, 'beware');
  openEgg(other, 'egg-1');
  run(other, 8 * SECOND);
  drop(other, 'beware', { patch: 'glade', x: 0, z: 0.5 });
  poke(other, 'steepwell');
  other.news = [];
  assert.ok(untilItHatches(other) < 25);
  assert.ok(far(other, 'beware') < 3.8 && far(other, 'steepwell') < 3.8);
});
test('at night they wake up for it, and go to bed again', () => {
  const life = withEgg({ hour: 20 });
  run(life, 7 * HOUR);
  assert.ok(life.world.creatures.every(asleep));
  openEgg(life, 'egg-1');
  life.news = [];
  assert.ok(untilItHatches(life) < WAITS / 0.7 - 1);
  assert.ok(life.world.creatures.every((c) => !asleep(c)));
  run(life, 20 * MINUTE);
  assert.ok(life.world.creatures.filter(asleep).length >= 3);
});
test('a scene is broken off for an egg, and none begins before the newcomer has been welcomed', () => {
  const life = withEgg();
  let asked = 0;
  life.onScene = (s) => { asked++; startScene(life, rollScene(s, asked)); };
  while (!life.world.playing) run(life, SECOND);
  openEgg(life, 'egg-1');
  assert.equal(life.world.playing, null);
  asked = 0;
  life.world.settings.pace.sceneMinutes = 0.5;
  while (life.world.opening) {
    run(life, SECOND);
    assert.ok(!life.world.playing && !asked);
  }
  run(life, 10 * MINUTE); // one round may still be planned from before the setting was changed
  assert.ok(asked, 'and then there are scenes again');
});
test('what comes out passes the formats, also with a restart or a rebuilt place in the middle', () => {
  for (const again of ['no', 'restart', 'rebuilt'])
    for (const after of [3, 20, 45]) {
      let life = withEgg({ seed: 8 });
      const first = { ...welcome(life, 'page-1', 'act'), number: ++life.world.count.news };
      life.news = [];
      openEgg(life, 'egg-1');
      run(life, after * SECOND);
      const news: News[] = life.news;
      life.news = [];
      if (again !== 'no') {
        life = new Life(fillIn(JSON.parse(JSON.stringify(life.world))));
        if (again === 'rebuilt') moveInto(life.world, { ...loadPlace(GLADE), name: 'The glade, rebuilt' });
      }
      run(life, 2 * MINUTE);
      assert.equal(life.world.creatures.length, 4, `${again} ${after}`);
      assert.equal(life.world.opening, undefined);
      assert.ok(!hatching(life.creature('thunderpuff')!, life.world.now));
      if (again !== 'rebuilt') must(Recording, { about: 'an egg', news: [first, ...news, ...life.news] }, 'the egg');
    }
});
test('if the home becomes full while they come, the egg rests again', () => {
  const life = withEgg();
  openEgg(life, 'egg-1');
  life.world.settings.world.creatures = 3;
  run(life, MINUTE);
  assert.equal(life.world.creatures.length, 3);
  assert.deepEqual(life.world.eggs.map((e) => [e.ready, e.called]), [[false, undefined]]);
});

test('a new egg grows for a day before it can be opened; the first three of a home do not', () => {
  const life = withEgg(), w = life.world;
  assert.deepEqual([w.eggs[0].ready, w.eggs[0].since], [true, undefined], 'one that was there stays as it is');
  w.nest = { ...w.nest!, egg: null, given: ['a', 'b', 'c'], foundAt: w.now - 30 * 24 * HOUR, hatchedAt: w.now - 30 * 24 * HOUR };
  w.eggs = [];
  life.news = [];
  tendNest(life, () => [loadCreature('thunderpuff')]);
  const egg = w.eggs[0];
  assert.deepEqual([egg.ready, egg.since, egg.about], [false, w.now, w.now + 24 * HOUR]);
  assert.ok(life.news.some((n) => n.kind === 'egg' && n.egg.about === egg.about));
  assert.equal(openEgg(life, egg.id).ok, false);
  w.now += 24 * HOUR;
  tendNest(life, () => []);
  assert.ok(w.eggs[0].ready);
  assert.ok(openEgg(life, egg.id).ok);

  const young = withEgg(), y = young.world;
  y.nest = { ...y.nest!, egg: null, given: ['a'], foundAt: y.now - 2 * 24 * HOUR, hatchedAt: y.now - 2 * 24 * HOUR };
  y.eggs = [];
  tendNest(young, () => [loadCreature('thunderpuff')]);
  assert.deepEqual([y.eggs[0].ready, y.eggs[0].since], [true, undefined]);
});
