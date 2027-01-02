// Heart 8 (I46): first to you when you come, with something it brought; and the rhythm game it teaches (you.ts, rhythm.ts).
// Played through the world as the page would: you come, you take what it brought, you tap its rhythm back.
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { OWNER } from '../shared/together.ts';
import { Act, CreatureNow } from '../shared/messages.ts';
import { must } from '../shared/check.ts';
import { setHearts } from './bonds.ts';
import { makeLife } from './begin.ts';
import { IDEAS, View } from './ideas.ts';
import type { Life } from './life.ts';
import { MOMENT, tryHeart } from './moment.ts';
import { ownerWatches } from './owner.ts';
import { keepThing } from './baskets.ts';
import { advance } from './run.ts';
import { HOUR, MINUTE, SECOND } from './state.ts';
import type { Creature } from './state.ts';
import { BROUGHT_YOU } from './you.ts';
import { LISTENS, RHYTHM, matches, tapped } from './rhythm.ts';
import { perform } from './acts.ts';

const GLADE = path.resolve(import.meta.dirname, '../home/places/glade-deep.json');
const MORNING = Date.UTC(2027, 0, 1, 9);
const make = (seed = 7) => makeLife({ now: MORNING, seed, place: GLADE, creatures: ['steepwell', 'selvedge', 'beware'], things: ['bouncing-plum', 'very-good-rock', 'paper-boat'] });
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
const acts = (life: Life, who: string): Act[] => life.news.flatMap((n) => (n.kind === 'act' && n.act.who === who ? [n.act] : []));
/** What the page hears of its `rhythm`, news after news (undefined: it is not waiting for your taps). */
const told = (life: Life, c: Creature) => life.news.flatMap((n) => (n.kind === 'creature' && n.creature.id === c.id ? [n.creature.rhythm] : []));

/** You were away so many hours, and come back. */
function comeBack(life: Life, hours: number): void {
  ownerWatches(life, true);
  run(life, 5 * MINUTE);
  ownerWatches(life, false);
  life.world.now += hours * HOUR;
  for (const c of life.world.creatures) Object.assign(c, { stance: 'stand', plan: null, freeAt: life.world.now + 60 * SECOND });
  life.news = [];
  ownerWatches(life, true);
}

test('at eight, back after hours, it runs to you first with something in its hands, says it waited, and sets it down before you', () => {
  const life = make(), [a, b, c] = ['steepwell', 'selvedge', 'beware'].map((id) => life.creature(id)!);
  setHearts(life, a, 5);
  setHearts(life, b, 8);
  setHearts(life, c, 3);
  life.world.sky.until = Infinity; // no storm, which would be looked at first
  comeBack(life, 5);
  assert.equal(b.plan?.idea, BROUGHT_YOU);
  const held = life.held(b)!;
  assert.ok(held && held.for === OWNER && held.from === b.id, 'it holds something for you');
  assert.ok(b.freeAt < Math.min(a.freeAt, c.freeAt) - 2 * SECOND, 'it sets off well before the others');
  run(life, 25 * SECOND);
  const said = acts(life, b.id).find((x) => x.do === 'say' && x.about === held.id);
  assert.ok(said?.words && said.mark === 'love', 'it says it waited, with a picture of what it brought');
  const go = acts(life, b.id).find((x) => x.do === 'go')!, others = [a, c].flatMap((o) => acts(life, o.id).filter((x) => x.do === 'go'));
  assert.ok(others.every((x) => x.starts > go.starts + 2 * SECOND), 'the others come a good moment later');
  const t = life.thing(held.id)!;
  assert.ok(t.at && !t.heldBy, 'it lies before you');
  // Nobody else takes it meanwhile.
  assert.equal(perform(life, a, { do: 'take', to: t.id }, 'habit'), 'cannot');
  // You take it: it is so glad.
  assert.ok(keepThing(life, t.id).ok);
  assert.equal(t.in, OWNER);
  assert.equal(b.owed?.to, 'opened');
});

test('back from the long sleep of a whole day away, it wakes first and brings you something; the others wake later', () => {
  const life = make(), [a, b] = ['steepwell', 'selvedge'].map((id) => life.creature(id)!);
  setHearts(life, a, 5);
  setHearts(life, b, 8);
  ownerWatches(life, true);
  run(life, 5 * MINUTE);
  ownerWatches(life, false);
  run(life, 26 * HOUR); // through a night and a day
  for (const c of life.world.creatures) Object.assign(c, { stance: 'sleep', plan: null, freeAt: life.world.now + 100 * HOUR }); // asleep, as when nobody comes (habits.ts)
  life.news = [];
  ownerWatches(life, true);
  assert.equal(b.plan?.idea, BROUGHT_YOU);
  run(life, 25 * SECOND);
  const goes = (c: Creature) => acts(life, c.id).find((x) => x.do === 'go' && x.path.length)?.starts ?? Infinity;
  assert.ok(goes(b) + 2 * SECOND < goes(a), 'it is on its way well before the other');
  assert.ok(acts(life, b.id).some((x) => x.do === 'put'), 'and sets it down before you');
});

test('back after a short while it is only first; not at night, and not with fewer than eight hearts', () => {
  const life = make(), b = life.creature('selvedge')!;
  setHearts(life, b, 8);
  comeBack(life, 0.5);
  assert.notEqual(b.plan?.idea, BROUGHT_YOU, 'half an hour: no present');
  setHearts(life, b, 7);
  comeBack(life, 5);
  assert.notEqual(b.plan?.idea, BROUGHT_YOU, 'seven hearts: no present');
});

test('a rhythm is roughly right at any pace; another rhythm, or a missing tap, is not', () => {
  const beats = [0, 480, 960, 1920];
  assert.ok(matches(beats, [0, 480, 960, 1920]));
  assert.ok(matches(beats, [0, 400, 900, 1700]), 'a little off, a little quick');
  assert.ok(matches(beats, [0, 700, 1350, 2700]), 'slower all through');
  assert.ok(matches(beats, [0, 30, 480, 960, 1920]), 'a finger that bounced');
  assert.ok(!matches(beats, [0, 480, 960, 1440]), 'even: another rhythm');
  assert.ok(!matches(beats, [0, 480, 960]), 'one short');
  assert.ok(!matches(beats, [0, 120, 240, 480]), 'far too quick');
  assert.ok(matches([0, 500, 1000], [0, 380, 1000]), 'three even hops: a thumb is forgiven a lot');
});

/** It has begun the game, and listens now: its first rhythm has been hopped. */
function listening(life: Life, c: Creature): number[] {
  ownerWatches(life, true);
  setHearts(life, c, 8);
  life.news = [];
  c.plan = { idea: RHYTHM, steps: IDEAS[RHYTHM].steps(new View(life, c))! };
  c.freeAt = life.world.now;
  for (let i = 0; i < 60 && !c.rhythm?.listening; i++) run(life, SECOND);
  assert.ok(c.rhythm?.listening, 'it listens');
  return c.rhythm.beats;
}

test('at eight it hops a rhythm, every landing on a beat, and then waits for your taps; the page is told', () => {
  const life = make(), c = life.creature('beware')!, beats = listening(life, c);
  const hop = acts(life, c.id).find((a) => a.beats)!;
  assert.ok(hop.do === 'hop' && hop.beats!.length === beats.length);
  assert.deepEqual(hop.beats!.map((b) => b - hop.beats![0]), beats, 'the same rhythm');
  must(Act, hop, 'the act');
  const last = told(life, c).at(-1)!;
  assert.deepEqual(last.beats, beats);
  for (const n of life.news) if (n.kind === 'creature' && n.creature.rhythm) must(CreatureNow, n.creature, 'the creature');
  setHearts(life, c, 7);
  assert.ok(!IDEAS[RHYTHM].only!(new View(life, c)), 'not before eight');
  assert.ok(IDEAS[RHYTHM].rest >= 120, 'and not often');
  setHearts(life, c, 8);
  const o = life.creature('selvedge')!;
  setHearts(life, o, 8);
  c.lastTime[RHYTHM] = life.world.now;
  delete c.rhythm;
  assert.ok(!IDEAS[RHYTHM].only!(new View(life, o)), 'one game in the home at a time, and some while apart');
});

test('tapped right three times it is delighted and the game is over; wrong, it shows it again; nothing is lost', () => {
  const life = make(), c = life.creature('beware')!;
  let beats = listening(life, c);
  const points = c.fond.points;
  assert.ok(tapped(life, c.id, [0, 100]).ok, 'wrong taps are heard');
  assert.equal(told(life, c).at(-1), undefined, 'the drum waits while it answers');
  assert.equal(c.plan?.idea, RHYTHM);
  assert.ok(c.plan!.steps.some((s) => s.beats), 'it hops it again');
  assert.ok(c.fond.points >= points, 'no harm done');
  assert.ok(c.fond.points > points || c.fond.today >= 12, 'playing with you counts');
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < 60 && !c.rhythm?.listening; i++) run(life, SECOND);
    beats = c.rhythm!.beats;
    assert.ok(tapped(life, c.id, beats.map((b) => b * 1.1)).ok);
    if (round < 2) assert.ok(c.rhythm && c.rhythm.beats.length >= beats.length, `round ${round + 1}: a new rhythm, as long or longer`);
  }
  assert.equal(c.rhythm, undefined, 'three is a whole game');
  assert.ok(c.plan!.steps.some((s) => s.do === 'dance'));
  assert.equal(tapped(life, c.id, beats).ok, false, 'it is not waiting any more');
});

test('nobody taps: it asks gently for about a minute, then says later and hops alone', () => {
  const life = make(), c = life.creature('beware')!;
  listening(life, c);
  const points = c.fond.points;
  run(life, 40 * SECOND);
  assert.ok(c.rhythm?.listening, 'still waiting after 40 seconds');
  run(life, LISTENS + 30 * SECOND);
  assert.equal(c.rhythm, undefined, 'it has given up');
  assert.equal(told(life, c).at(-1), undefined, 'and the drum goes');
  assert.equal(c.fond.points, points, 'no harm, and nothing earned');
});

test('its moment at eight introduces the game', () => {
  const life = make(), c = life.creature('selvedge')!;
  ownerWatches(life, true);
  setHearts(life, c, 8);
  assert.ok(tryHeart(life, c.id, 8).ok);
  assert.equal(c.plan?.idea, MOMENT);
  assert.ok(c.plan!.steps.some((s) => s.beats) && c.plan!.steps.some((s) => s.rhythm === 'listens'));
  assert.ok(c.rhythm && !c.rhythm.listening);
});

test('if something else takes the game\'s place, it no longer waits for your taps', () => {
  const life = make(), c = life.creature('beware')!;
  listening(life, c);
  c.plan = { idea: 'goes for a walk', steps: [{ do: 'sit', stay: 5 }] };
  c.freeAt = life.world.now;
  run(life, 10 * SECOND);
  assert.equal(c.rhythm, undefined);
  assert.equal(told(life, c).at(-1), undefined);
});
