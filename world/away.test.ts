// What happens while you are away, and saying goodbye.
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { check, must } from '../shared/check.ts';
import { WorldEvent } from '../shared/event.ts';
import { LeftHome, Recording } from '../shared/messages.ts';
import type { News } from '../shared/messages.ts';
import { startingSettings } from '../shared/settings.ts';
import { long } from '../tools/long.ts';
import { happeningDue, isTrace, storiesToTell, storyLine } from './away.ts';
import { fillIn, followDefaults, loadCreature, makeLife } from './begin.ts';
import { openEgg, tendNest } from './eggs.ts';
import { farewellGoesOn, sayGoodbye, whoLeft } from './farewell.ts';
import { missing } from './habits.ts';
import { Life, asleep, whereNow } from './life.ts';
import { drop, moveThing, ownerWatches, pickUp, poke } from './owner.ts';
import { advance } from './run.ts';
import { situationNow, startScene } from './scenes.ts';
import { DAY, HOUR, MINUTE, SECOND } from './state.ts';
import { linesFor } from './tell.ts';
import { welcome } from './welcome.ts';

const GLADE = path.resolve(import.meta.dirname, '../home/places/glade.json');
const MORNING = Date.UTC(2027, 0, 1, 9);
const three = ['steepwell', 'selvedge', 'beware'];
const make = (creatures = three, place = GLADE, seed = 7) => makeLife({ now: MORNING, seed, place, creatures });
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
/** Until this is so, or time is up. */
const until = (life: Life, done: () => boolean, most = 12 * MINUTE) => {
  const end = life.world.now + most;
  while (!done() && life.world.now < end) run(life, SECOND);
  assert.ok(done(), 'it took too long');
};
const beats = (...lines: string[]) => lines.map((l) => { const [who, verb, to] = l.split(' '); return { who, do: verb, ...(to && { to }) }; });
const carried = { why: 'Selvedge took the rock to the flowers and stood there for an hour.', beats: beats('selvedge look rock', 'selvedge take rock', 'selvedge go flowers', 'selvedge put flowers', 'selvedge nod', 'selvedge sit'), leaves: [] };

/** The morning goes by. Then all hands are empty, the rock lies in the middle, and nobody stands in a doorway. */
function atNoon(life: Life): void {
  run(life, 4 * HOUR);
  for (const t of life.world.things) if (t.heldBy) Object.assign(t, { heldBy: undefined, at: { ...whereNow(life.creature(t.heldBy)!, life.world.now).at } });
  const rock = life.thing('rock')!;
  delete rock.in; // in the four hours somebody may have put it into its basket
  delete rock.wrapped;
  rock.at = { patch: 'glade', x: 0, z: 0.5 };
  life.world.creatures.forEach((c, i) => Object.assign(c, { at: { patch: 'glade', x: 1.5 + 2 * i, z: 0.2 }, act: null, plan: null, stance: 'stand', freeAt: life.world.now + 500 }));
  // The other two do nothing of their own while a story plays: one of them may else walk off with the rock.
  for (const c of life.world.creatures) if (c.id !== 'selvedge') c.freeAt = life.world.now + 3 * MINUTE;
}

// ---- away ------------------------------------------------------------------------------------------------------------

test('something may happen after three hours, by day, until everybody sleeps, and never while you watch', () => {
  const life = make(), at = (ms: number) => { life.world.now = MORNING + ms; return happeningDue(life); };
  life.world.owner.since = MORNING;
  const { creatures } = life.world;
  assert.deepEqual([at(2 * HOUR), at(3.1 * HOUR), at(16 * HOUR), at(DAY + HOUR), at(3 * DAY + HOUR)], [false, true, false, true, false]);
  life.world.nextHappening = MORNING + 5 * HOUR;
  assert.deepEqual([at(4 * HOUR), at(5.1 * HOUR)], [false, true]);
  for (const c of creatures) c.stance = 'nap';
  assert.equal(at(6 * HOUR), false);
  for (const c of creatures) c.stance = 'stand';
  life.world.owner.watching = true;
  assert.equal(at(6 * HOUR), false);
  Object.assign(life.world.owner, { watching: false });
  life.world.settings.world.awayDays = 0;
  assert.equal(at(6 * HOUR), false);
});
test('a story leaves a trace that habits leave alone, somebody leads you to it, and it can be read for a day', () => {
  const life = make(), w = life.world;
  w.settings.world.weather = false; // a storm would rightly send the timid one indoors in the middle of its greeting
  atNoon(life);
  assert.ok(startScene(life, carried, { away: true }).ok);
  until(life, () => !w.playing);
  const [story] = w.stories, lies = life.thing('rock')!.at!;
  assert.deepEqual([story.who, story.left.map((l) => l.thing), story.text], [['selvedge'], ['rock'], carried.why]);
  run(life, 5 * HOUR); // the rest of the day, with everything they do in it
  assert.deepEqual(life.thing('rock')!.at, lies);
  assert.ok(isTrace(life, 'rock') && !isTrace(life, 'plum'));
  assert.match(storyLine(life, story), /^Today, around noon: Selvedge took the rock .* The Very good rock still lies near the flowers\.$/);
  life.news = [];
  ownerWatches(life, true);
  run(life, 4 * MINUTE);
  assert.ok(life.news.some((n) => n.kind === 'act' && n.act.who === 'selvedge' && ['go', 'look'].includes(n.act.do) && n.act.to === 'rock'), 'it goes there with you, or is there already and shows it');
  assert.ok(w.stories[0].shown);
  assert.deepEqual([storiesToTell(w).length, storiesToTell(w, 'selvedge').length, storiesToTell(w, 'beware').length], [1, 1, 0]);
  run(life, 12 * MINUTE);
  assert.equal(isTrace(life, 'rock'), false, 'then it is a rock like any other');
  run(life, DAY);
  assert.equal(storiesToTell(w).length, 0);
});
test('if you move the thing, the trace is over; and a story that broke off is none', () => {
  const life = make(), w = life.world;
  atNoon(life);
  startScene(life, carried, { away: true });
  until(life, () => !w.playing);
  moveThing(life, 'rock', { patch: 'glade', x: -3, z: 0.5 });
  assert.equal(isTrace(life, 'rock'), false);
  assert.doesNotMatch(storyLine(life, w.stories[0]), /still lies/);
  startScene(life, carried, { away: true });
  run(life, 3 * SECOND);
  pickUp(life, 'selvedge');
  assert.equal(w.stories.length, 1);
});
test('a story in which the main thing did not work out is not told, and what others carry about is no trace', () => {
  const life = make(), w = life.world;
  atNoon(life);
  const { rock, plum } = Object.fromEntries(w.things.map((t) => [t.id, t]));
  Object.assign(rock, { at: undefined, heldBy: 'beware' });
  life.creature('beware')!.record.mind.bold = 1;
  assert.ok(startScene(life, { ...carried, beats: [...carried.beats, ...beats('selvedge wait', 'selvedge look plum')] }, { away: true }).ok);
  plum.at = { patch: 'glade', x: 3, z: 0.9 }; // somebody else has put it there
  until(life, () => !w.playing);
  assert.equal(w.stories.length, 0);
});
test('whoever was robbed is still cross when you come, and it passes', () => {
  const life = make(), w = life.world;
  atNoon(life);
  life.creature('selvedge')!.record.mind.bold = 0.1;
  startScene(life, { why: 'Beware took the rock away from Selvedge.', beats: beats('selvedge take rock', 'beware take rock', 'beware put flowers', 'selvedge sulk'), leaves: [] }, { away: true });
  until(life, () => !w.playing);
  const { sore } = life.creature('selvedge')!;
  assert.ok(sore && sore.who === 'beware' && sore.until > w.now + 9 * HOUR);
  assert.match(storyLine(life, w.stories[0]), /Selvedge is still cross with Beware\.$/);
  run(life, DAY);
  assert.notEqual(life.creature('selvedge')!.sore, sore, 'this one is over; a new quarrel may have come since');
});

// ---- goodbye ---------------------------------------------------------------------------------------------------------

test('a goodbye: everybody comes, a party, it leaves by the gate, and is kept', () => {
  for (const place of [GLADE, 'corner', 'two-floors'])
    for (const seed of [1, 2, 3]) {
      const life = make(three, place, seed), w = life.world;
      ownerWatches(life, true);
      run(life, 20 * MINUTE);
      const news: News[] = [{ ...welcome(life, 'page-1', 'act'), number: ++w.count.news }];
      life.news = [];
      life.events = [];
      assert.ok(sayGoodbye(life, 'beware').ok);
      assert.ok(sayGoodbye(life, 'beware').ok, 'twice is once');
      assert.equal(sayGoodbye(life, 'selvedge').ok, false);
      until(life, () => !w.farewell);
      const began = life.events.find((e) => e.kind === 'scene-began')!, ended = life.events.find((e) => e.kind === 'scene-ended')!, left = life.events.find((e) => e.kind === 'left')!;
      assert.ok(began && ended.works && left.who === 'beware' && ended.when < left.when);
      assert.ok(life.events.filter((e) => e.scene === began.scene && e.verb === 'dance').length >= 2, 'they danced');
      assert.ok(life.events.some((e) => e.whom === 'beware' && ['hug', 'comfort', 'bow'].includes(e.verb!)), `${place} ${seed}: nobody held it`);
      run(life, 10 * MINUTE);
      assert.deepEqual(w.creatures.map((c) => c.id), ['steepwell', 'selvedge']);
      const [kept] = w.left;
      assert.deepEqual([kept.creature.id, kept.creature.record.name, kept.when], ['beware', 'Beware', left.when]);
      assert.equal(must(LeftHome, whoLeft(life, () => MORNING), 'who left').who[0].words, kept.words);
      assert.ok(life.events.some((e) => e.kind === 'felt' && e.feel === 'sad' && e.when >= began.when));
      assert.ok(w.creatures.every((c) => !c.act || c.act.to !== 'beware' || c.act.starts < left.when));
      must(Recording, { about: 'a test', news: [...news, ...life.news] }, `${place} ${seed}`);
      for (const e of life.events) assert.ok(check(WorldEvent, e).ok);
      assert.ok(linesFor(life.events, (id) => life.nameOf(id)).includes('Beware said goodbye and left.'));
      assert.ok(w.things.every((t) => t.at || w.creatures.some((c) => c.id === (t.heldBy ?? t.in))));
    }
});
test('they miss it for a day or more, say so, and it passes', long(import.meta.filename, 'world/farewell.ts'), () => {
  const life = make(), w = life.world;
  ownerWatches(life, true);
  sayGoodbye(life, 'beware');
  until(life, () => !w.farewell);
  const [a] = w.creatures;
  assert.ok(missing(a, w.now) > 0.4); // they hardly knew each other
  assert.match(situationNow(life).text, /misses Beware, who said goodbye/);
  life.events = [];
  run(life, 8 * HOUR);
  const sad = life.events.filter((e) => e.kind === 'felt' && e.feel === 'sad').length;
  assert.ok(sad >= 4, `sad ${sad} times`);
  run(life, 3 * DAY);
  assert.ok(w.creatures.every((c) => !c.misses.length && missing(c, w.now) === 0));
  assert.equal(w.left.length, 1);
});
test('whatever you do meanwhile, it finds its end: carrying, poking, closing the page, a restart, the night', long(import.meta.filename, 'world/farewell.ts'), () => {
  for (let seed = 1; seed < 9; seed++) {
    let life = make(three, GLADE, seed);
    ownerWatches(life, true);
    run(life, seed % 2 ? 15 * HOUR : 5 * MINUTE); // midnight for some of them
    sayGoodbye(life, 'steepwell');
    for (let i = 0; i < 40 && life.world.farewell; i++) {
      run(life, (3 + seed) * SECOND);
      const who = ['steepwell', 'selvedge'][i % 2];
      if (i % 3 === 0) poke(life, who);
      if (i % 7 === 2 && pickUp(life, who).ok) {
        run(life, 2 * SECOND);
        drop(life, who, { patch: 'glade', x: -6 + i, z: 0.4 });
      }
      if (i === 9) life = new Life(JSON.parse(JSON.stringify(life.world)));
      if (i === 12) ownerWatches(life, false);
    }
    until(life, () => !life.world.farewell, 15 * MINUTE);
    assert.deepEqual([life.world.creatures.length, life.world.left.length], [2, 1]);
    run(life, seed > 6 ? DAY : 2 * HOUR); // a whole day for two of them: all eight took a minute
  }
});
test('the last one may leave too, and an empty home goes on; in a crowd nobody is forgotten', () => {
  const alone = make(['steepwell']);
  ownerWatches(alone, true);
  assert.ok(sayGoodbye(alone, 'steepwell').ok);
  until(alone, () => !alone.world.farewell);
  run(alone, 2 * DAY);
  assert.equal(happeningDue(alone), false);
  ownerWatches(alone, false);
  ownerWatches(alone, true);
  const crowd = make(['steepwell', 'selvedge', 'beware', 'thunderpuff']);
  for (const n of [1, 2, 3, 4]) crowd.world.creatures.push({ ...structuredClone(crowd.world.creatures[0]), id: `more-${n}`, at: { patch: 'glade', x: -10 + n, z: 0.8 } });
  ownerWatches(crowd, true);
  sayGoodbye(crowd, 'more-4');
  until(crowd, () => !crowd.world.farewell);
  assert.equal(crowd.world.creatures.length, 7);
  assert.ok(crowd.world.creatures.every((c) => c.misses.length === 1));
});
test('it takes nothing along, and is not where it was any more', () => {
  const life = make(), w = life.world, c = life.creature('beware')!;
  ownerWatches(life, true);
  sayGoodbye(life, 'beware');
  until(life, () => w.farewell?.stage === 'go');
  Object.assign(life.thing('plum')!, { heldBy: 'beware', at: undefined });
  const from = whereNow(c, w.now).at;
  until(life, () => !w.farewell);
  assert.ok(life.thing('plum')!.at && !life.thing('plum')!.heldBy);
  assert.ok(w.left[0].creature.at.x > 12.5 && w.left[0].creature.at.x >= from.x - 0.05);
  farewellGoesOn(life); // a late reminder does no harm
  assert.equal(asleep(w.creatures[0]), false);
});

test('an egg and a goodbye wait for each other, and while an egg opens nothing else is asked for', () => {
  const life = make(), w = life.world;
  w.settings.world.creatures = 8;
  w.nest = { egg: { id: 'egg-1', creature: loadCreature('thunderpuff') }, given: ['thunderpuff'], foundAt: w.now, hatchedAt: null, stretch: 1 };
  ownerWatches(life, true);
  run(life, MINUTE);
  tendNest(life, () => []);
  assert.ok(sayGoodbye(life, 'beware').ok);
  assert.match(openEgg(life, 'egg-1').why!, /first the goodbye/);
  until(life, () => !w.farewell);
  assert.ok(openEgg(life, 'egg-1').ok);
  assert.match(sayGoodbye(life, 'selvedge').why!, /first the egg/);
  Object.assign(w.owner, { watching: false, since: w.now - 5 * HOUR });
  assert.equal(happeningDue(life), false);
  until(life, () => !w.opening);
  assert.equal(happeningDue(life), true);
  assert.deepEqual(w.creatures.map((c) => c.id), ['steepwell', 'selvedge', 'thunderpuff']);
  assert.equal(life.creature('thunderpuff')!.misses.length, 0, 'it never knew the one who left');
  assert.ok(sayGoodbye(life, 'thunderpuff').ok);
  until(life, () => !w.farewell);
});

// ---- a world from before ---------------------------------------------------------------------------------------------

test('a world that was saved before all this goes on', () => {
  const life = make();
  run(life, HOUR);
  const old = JSON.parse(JSON.stringify(life.world));
  for (const key of ['stories', 'nextHappening', 'farewell', 'left']) delete old[key];
  for (const c of old.creatures) delete c.misses;
  const later = new Life(fillIn(old));
  run(later, 5 * HOUR);
  assert.ok(happeningDue(later));
  assert.ok(sayGoodbye(later, 'beware').ok);
  until(later, () => !later.world.farewell);
});
test('two models that swap their jobs in the starting values swap here too, unless the owner has chosen', () => {
  const start = startingSettings(), was = structuredClone(start);
  Object.assign(was.models.scenes, { use: 'haiku', backup: 'deepseek' });
  assert.deepEqual(followDefaults(was, new Set()).models.scenes, start.models.scenes);
  // The owner has chosen the first model: the backup cannot be the same one, so it stays as it is.
  assert.deepEqual(followDefaults(was, new Set(['models.scenes.use'])).models.scenes, was.models.scenes);
  // The same with hours that depend on each other.
  const late = structuredClone(start);
  Object.assign(late.world, { nightFrom: start.world.nightTo, nightTo: 12 });
  assert.deepEqual(followDefaults(late, new Set()).world, start.world);
  assert.deepEqual(followDefaults(late, new Set(['world.nightFrom'])).world, late.world);
});
test('what may be spent never follows the code, touched or not; a limit that is new is filled in', () => {
  const start = startingSettings(), poor = structuredClone(start);
  Object.assign(poor.money, { perDay: 1, perMonth: 2, paused: true });
  assert.deepEqual(followDefaults(poor, new Set()).money, { ...start.money, perDay: 1, perMonth: 2, paused: true });
  delete (poor.money as Partial<typeof poor.money>).perCreature;
  assert.equal(followDefaults(poor, new Set()).money.perCreature, start.money.perCreature);
});
