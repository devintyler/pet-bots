// Your finger and your word: scenery that answers a touch, jealousy, names, and a line said to them.
import { OWNER } from '../shared/together.ts';
import { setBond } from './bonds.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import type { Act, News } from '../shared/messages.ts';
import { DatabaseSync } from 'node:sqlite';
import { Mind } from '../mind/mind.ts';
import { APPROVED } from '../mind/prompts/approved.ts';
import { moment } from '../mind/prompts/scene.ts';
import { makeLife } from './begin.ts';
import { hide, hushName, newsFor } from './called.ts';
import { rollScene } from './dice/roll.ts';
import { asleep, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { giveName, halfHeard, namesSaid, saysName } from './names.ts';
import { ownerWatches, pet } from './owner.ts';
import { advance } from './run.ts';
import { situationNow, startScene } from './scenes.ts';
import { say } from './saying.ts';
import { DAY, HOUR, MINUTE, SECOND } from './state.ts';
import type { Creature } from './state.ts';
import { gust as stormGust } from './sky.ts';
import { gust, touch } from './touched.ts';
import { lookedAt } from './looked.ts';
import { BEHIND, behind } from './room.ts';
import { welcome } from './welcome.ts';
import { apart } from './walk.ts';

const make = (seed = 1, creatures = ['steepwell', 'selvedge', 'beware']) => {
  const life = makeLife({ hearts: 3, now: Date.UTC(2027, 0, 1, 9), seed, place: 'home/places/glade-deep.json', creatures });
  ownerWatches(life, true);
  advance(life, life.world.now + 30 * SECOND);
  life.news = [];
  return life;
};
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
const of = <K extends News['kind']>(life: Life, kind: K) => life.news.filter((n) => n.kind === kind) as Extract<News, { kind: K }>[];
const acts = (life: Life, who: string): Act[] => of(life, 'act').flatMap((n) => (n.act.who === who ? [n.act] : []));
const point = (life: Life, id: string) => life.world.place.points.find((p) => p.id === id)!;
/** Puts somebody there with nothing on its mind. */
function stand(life: Life, c: Creature, x: number, z = 0.6, patch = 'glade'): void {
  Object.assign(c, { at: { patch, x, z }, act: null, plan: null, owed: null, stance: 'stand', freeAt: life.world.now + 60 * SECOND });
}
/** Everybody far from everything, so that only the one that is meant is near. */
function apartFromAll(life: Life): Creature[] {
  const all = life.world.creatures;
  all.forEach((c, i) => stand(life, c, 9 + i));
  return all;
}

// ---- touch -----------------------------------------------------------------------------------------------------------

test('a touched branch is shown to every page, and the nearest one that is awake answers', () => {
  const life = make(), [a, b] = apartFromAll(life), at = point(life, 'willow').at;
  stand(life, a, at.x + 0.6);
  stand(life, b, at.x + 2);
  life.news = [];
  assert.ok(touch(life, 'willow').ok);
  assert.deepEqual(of(life, 'touched').map((n) => [n.point, n.how, n.by]), [['willow', 'shake', 'owner']]);
  assert.ok(life.events.some((e) => e.kind === 'owner-touched' && e.point === 'willow'));
  assert.equal(a.plan?.idea, 'answers: touched');
  assert.equal(b.plan, null);
  run(life, 6 * SECOND);
  assert.ok(acts(life, a.id).length);
  assert.equal(touch(life, 'middle').ok, false, 'nothing there answers');
});

test('the same point answers again only after twenty seconds, and shows its effect all the same', () => {
  const life = make(), [a] = apartFromAll(life);
  stand(life, a, point(life, 'willow').at.x + 0.6);
  touch(life, 'willow');
  run(life, 5 * SECOND);
  const times = () => life.events.filter((e) => e.kind === 'owner-touched').length;
  const before = times();
  life.news = [];
  touch(life, 'willow');
  assert.equal(of(life, 'touched').length, 1);
  assert.equal(times(), before);
  run(life, 20 * SECOND);
  touch(life, 'willow');
  assert.equal(times(), before + 1);
});

test('whoever is busy only glances, and keeps its plan; whoever plays in a scene is left alone', () => {
  const life = make(), [a] = apartFromAll(life);
  stand(life, a, point(life, 'willow').at.x + 0.6);
  a.plan = { idea: 'stroll', steps: [{ do: 'sit', stay: 30 }] };
  touch(life, 'willow');
  assert.equal(a.plan?.idea, 'stroll');
  assert.ok(a.plan!.steps.length > 1 && a.plan!.steps.at(-1)!.do === 'sit');

  const other = make(), [c] = apartFromAll(other);
  stand(other, c, point(other, 'willow').at.x + 0.6);
  other.world.playing = { number: 1, scene: { why: 'x', beats: [], leaves: [] }, next: 0, cast: [c.id], tries: 0 };
  touch(other, 'willow');
  assert.equal(c.plan, null);
});

test('a lamp goes dark, and lights itself after two minutes; a second tap lights it at once', () => {
  const life = make();
  apartFromAll(life);
  touch(life, 'lamp-post');
  assert.equal(of(life, 'touched')[0].until, life.world.now + 2 * MINUTE);
  assert.equal(welcome(life, 'p', 'look').dark?.[0].point, 'lamp-post');
  life.news = [];
  run(life, 2 * MINUTE + SECOND);
  assert.deepEqual(of(life, 'touched').map((n) => [n.point, n.until]), [['lamp-post', undefined]]);
  assert.equal(welcome(life, 'p', 'act').dark, undefined);
  touch(life, 'lamp-post');
  life.news = [];
  touch(life, 'lamp-post');
  assert.equal(of(life, 'touched')[0].until, undefined);
});

test('a ripple makes the frog jump, and a gust takes a light thing along and somebody goes after it', () => {
  const life = make(), [a] = apartFromAll(life), plum = life.thing('plum')!;
  plum.at = { patch: 'glade', x: 2, z: 0.8 };
  delete plum.heldBy;
  stand(life, a, 0.5);
  life.news = [];
  assert.ok(gust(life, 1, 3).ok);
  assert.equal(of(life, 'gusted').length, 1);
  assert.ok(plum.at.x > 2.5, 'the plum rolled on the way of the finger');
  run(life, 8 * SECOND);
  assert.ok(acts(life, a.id).some((x) => x.to === 'plum'));

  life.world.visitors.push({ id: 'frog-9', kind: 'frog', path: [{ ...point(life, 'jetty-end').at, y: 0.1 }], starts: life.world.now, arrives: life.world.now, leaves: life.world.now + HOUR });
  life.news = [];
  touch(life, 'jetty-end');
  assert.ok(of(life, 'visitor').some((n) => n.visitor.id === 'frog-9'));
});

// ---- jealous ---------------------------------------------------------------------------------------------------------

/** As the page strokes: every couple of seconds. */
function stroke(life: Life, c: Creature, seconds: number): void {
  for (let t = 0; t < seconds; t += 2.5) {
    pet(life, c.id);
    run(life, 2.5 * SECOND);
  }
}
function threeClose(seed = 1) {
  const life = make(seed), all = life.world.creatures;
  all.forEach((c, i) => {
    stand(life, c, -1 + i * 1.6);
    setBond(life.world, c, OWNER, 0.4);
  });
  return { life, all };
}

test('a long stroke makes the others jealous, once in ten minutes, and it changes no bond', () => {
  const { life, all } = threeClose(), [a, b, c] = all;
  stroke(life, a, 2.5);
  assert.ok(![b, c].some((o) => o.upset), 'a few seconds first');
  const pairs = structuredClone(life.world.pairs), points = [b, c].map((o) => o.fond.points);
  stroke(life, a, 6);
  assert.ok([b, c].every((o) => o.upset?.of === a.id && o.plan?.idea === 'upset'), 'both');
  run(life, 40 * SECOND);
  assert.deepEqual(life.world.pairs, pairs, 'no bond between them changed');
  assert.deepEqual([b, c].map((o) => o.fond.points), points, 'nor any with you');
  run(life, 4 * MINUTE);
  assert.ok(![b, c].some((o) => o.upset), 'it wears off');
  assert.ok(![b, c].some((o) => o.plan?.idea === 'upset'));
  for (const o of [b, c]) stand(life, o, 1);
  stroke(life, a, 12);
  assert.ok(![b, c].some((o) => o.upset), 'not twice in ten minutes');
});

test('a stroke for the jealous one within a minute ends it with joy', () => {
  const { life, all } = threeClose(), [a, b] = all;
  stroke(life, a, 12);
  assert.ok(b.upset);
  pet(life, b.id);
  assert.equal(b.upset, undefined);
  assert.equal(b.plan?.idea, 'made up');
});

test('who has no heart for you yet is not jealous', () => {
  const { life, all } = threeClose(), [a, b] = all;
  setBond(life.world, b, OWNER, 0.1);
  stroke(life, a, 12);
  assert.equal(b.upset, undefined);
});

test('every way of being jealous can be played', () => {
  const kinds = new Set<string>();
  for (let seed = 1; seed < 40; seed++) {
    const { life, all } = threeClose(seed), [a, b] = all;
    stroke(life, a, 12);
    if (b.upset) kinds.add(b.upset.way!);
    life.news = [];
    run(life, 30 * SECOND);
    assert.ok(acts(life, b.id).length, `${b.upset?.way} does something`);
  }
  assert.deepEqual([...kinds].sort(), ['brings', 'pushes', 'shows-off', 'sulks']);
});

test('the jealous ones come between you and the stroked one, try to be seen, and turn their backs between the tries', () => {
  const { life, all } = threeClose(), [a, b, c] = all;
  stroke(life, a, 12);
  const told = of(life, 'creature').map((n) => n.creature);
  assert.deepEqual(told.filter((x) => x.upset).map((x) => [x.id, x.upset!.of]).sort(), [[b.id, a.id], [c.id, a.id]].sort());
  assert.equal(welcome(life, 'p', 'act').creatures.filter((x) => x.upset).length, 2);
  for (const o of [b, c]) assert.equal(o.plan?.idea, 'upset');
  const front = whereNow(a, life.world.now).at.z;
  stroke(life, a, 60);
  run(life, 20 * SECOND);
  for (const o of [b, c]) {
    const its = acts(life, o.id), ways = its.filter((x) => x.do === 'go');
    assert.ok(ways.length && ways.every((x) => x.path.length === 0 || x.path.at(-1)!.z > front), `${o.id} comes to the front`);
    assert.ok(its.some((x) => x.do === 'sulk' && x.to === a.id), `${o.id} turns its back`);
  }
  life.news = [];
  pet(life, b.id);
  assert.ok(of(life, 'creature').some((n) => n.creature.id === b.id && !n.creature.upset), 'the page is told');
  run(life, 4 * MINUTE);
  assert.equal(welcome(life, 'p', 'act').creatures.some((x) => x.upset), false);
});

// ---- names -----------------------------------------------------------------------------------------------------------

test('a thing, a point and a kind of visitor can be named, and the name taken away again', () => {
  const life = make();
  for (const what of ['plum', 'willow', 'frog']) assert.ok(giveName(life, what, 'Gustav').ok, what);
  assert.equal(life.nameOf('plum'), 'Gustav');
  assert.equal(life.nameOf('frog-3'), 'Gustav');
  assert.equal(life.nameOf('plum', false), 'Bouncing plum');
  assert.equal(of(life, 'named').length, 3);
  assert.equal(welcome(life, 'p', 'act').names?.length, 3);
  assert.equal(giveName(life, 'steepwell', 'Bob').ok, false, 'a creature has its name');
  assert.equal(giveName(life, 'nothing-here', 'Bob').ok, false);
  assert.ok(giveName(life, 'plum', '').ok);
  assert.equal(life.nameOf('plum'), 'Bouncing plum');
});

test('the snowman can be named too, where one is built', () => {
  const life = make(), at = life.world.place.snowman;
  life.world.place.snowman = { x: -3.1, z: 1.82 };
  assert.ok(giveName(life, 'snowman', 'Gustav').ok);
  assert.equal(life.nameOf('snowman'), 'Gustav');
  assert.ok(welcome(life, 'p', 'act').names?.some((n) => n.what === 'snowman'));
  delete life.world.place.snowman;
  assert.equal(giveName(life, 'snowman', 'Bob').ok, false);
  life.world.place.snowman = at;
});

test('a new name comes out half heard, the same way each time by the same one, and after three days right', () => {
  const life = make(), [a, b] = life.world.creatures;
  giveName(life, 'plum', 'Gustavo');
  const first = saysName(life, a, 'plum')!;
  assert.notEqual(first, 'Gustavo');
  assert.equal(saysName(life, a, 'plum'), first);
  assert.ok(saysName(life, b, 'plum'));
  life.world.now += 3 * DAY + SECOND;
  assert.equal(saysName(life, a, 'plum'), 'Gustavo');
  for (const name of ['Bo', 'Pim', 'the table', 'Old Nob', 'Banana']) for (let seed = 0; seed < 4; seed++) assert.notEqual(halfHeard(name, seed).toLowerCase(), name.toLowerCase(), `${name} ${seed}`);
});

test('a page that only looks gets no name, no news of one, and no words that hold one', () => {
  const life = make();
  giveName(life, 'plum', 'Gustav');
  const hello = welcome(life, 'p', 'look'), own = ['Gustav'];
  const seen = newsFor(hello, '', [], own) as Extract<News, { kind: 'welcome' }>;
  assert.equal(seen.names, undefined);
  assert.equal(seen.saying, undefined);
  for (const n of of(life, 'named')) assert.equal(newsFor(n, '', [], own), null);
  const said: News = { kind: 'act', number: 1, when: 1, act: { act: 1, who: 'beware', do: 'say', words: 'oh. gustav', path: [], starts: 1, arrives: 1, ends: 2, works: true } };
  assert.equal((newsFor(said, '', [], own) as Extract<News, { kind: 'act' }>).act.words, undefined);
  assert.equal((newsFor(said, hide('x', []), [], own, true) as Extract<News, { kind: 'act' }>).act.words, 'oh. gustav');
});

test('now and then somebody asks you for a name, once a day at most, and names it itself at night if you say nothing', () => {
  const life = make(), [a, b] = apartFromAll(life), plum = life.thing('plum')!;
  Object.assign(plum, { heldBy: a.id, at: undefined });
  life.world.toName = { who: a.id, thing: 'plum', at: life.world.now };
  a.freeAt = life.world.now;
  run(life, 2 * SECOND);
  assert.deepEqual(of(life, 'name-wanted').map((n) => [n.what, n.who]), [['plum', a.id]]);
  run(life, MINUTE);
  Object.assign(b, { plan: null, freeAt: life.world.now });
  const rock = life.thing('rock')!;
  Object.assign(rock, { heldBy: b.id, at: undefined });
  life.world.toName = { who: b.id, thing: 'rock', at: life.world.now };
  run(life, 2 * SECOND);
  assert.equal(of(life, 'name-wanted').length, 1, 'not twice a day');
  life.news = [];
  run(life, 16 * HOUR);
  const named = of(life, 'named');
  assert.deepEqual(named.map((n) => [n.what, n.by]), [['plum', a.id]]);
  assert.ok(named[0].name);
});

// ---- a said line -----------------------------------------------------------------------------------------------------

function asked(life: Life) {
  const got: ReturnType<typeof situationNow>[] = [];
  life.onScene = (s) => void got.push(s);
  return got;
}

test('a line makes the one spoken to look up at once, and a scene is asked for that hears it', () => {
  const life = make(), [a] = life.world.creatures, got = asked(life);
  const before = life.world.settings.world.saying;
  assert.ok(say(life, 'go and find the frog', a.id).ok);
  assert.equal(a.plan?.idea, 'answers: said');
  assert.deepEqual(got[0]?.said, { to: a.id, words: 'go and find the frog' });
  assert.deepEqual(of(life, 'saying').at(-1) && [of(life, 'saying').at(-1)!.left, of(life, 'saying').at(-1)!.perDay], [before - 1, before]);
  const event = life.events.find((e) => e.kind === 'owner-said')!;
  assert.equal(event.whom, a.id);
  assert.ok(!JSON.stringify(life.events).includes('frog'), 'the log holds no words');
  startScene(life, rollScene(got[0], 1));
  assert.equal(situationNow(life).said, undefined, 'heard once');
});

test('to one: it turns to you at once and comes a step nearer', () => {
  const life = make(), [a] = apartFromAll(life);
  stand(life, a, 0, 0);
  asked(life);
  say(life, 'come here', a.id);
  run(life, 3 * SECOND);
  const [first, second] = acts(life, a.id);
  assert.deepEqual([first.do, first.to], ['look', undefined]);
  assert.ok(second.do === 'go' && second.path.at(-1)!.z > 0.1, JSON.stringify(second));
});

test('to all: everybody on your screen who is awake reacts, each in its own way and one after the other', () => {
  const life = make(), all = life.world.creatures, [a, b, c] = all;
  all.forEach((o, i) => stand(life, o, -1.5 + i * 1.5, 0));
  const got = asked(life), from = life.world.now;
  assert.ok(say(life, 'hello all', undefined, [a.id, b.id]).ok);
  assert.deepEqual(of(life, 'heard').map((n) => [[...n.who].sort(), n.to]), [[[a.id, b.id].sort(), undefined]]);
  assert.deepEqual([...got[0].said!.heard!].sort(), [a.id, b.id].sort());
  assert.ok(got[0].cast.some((x) => x.who === c.id), 'the others may be in the scene too');
  run(life, 3 * SECOND);
  const firsts = [a, b].map((o) => acts(life, o.id)[0]);
  assert.notDeepEqual(firsts[0].do, firsts[1].do, 'not the same by both');
  assert.ok(firsts[0].starts !== firsts[1].starts && firsts.every((x) => x.starts - from < SECOND), 'at once, and not in unison');
  assert.equal(acts(life, c.id).filter((x) => x.do !== 'attend' && x.do !== 'busy').length, 0, 'the one off the screen did not hear');
});

test('to nobody who is awake is refused, and a page that cannot say who it shows means where you look', () => {
  const life = make(), all = life.world.creatures;
  asked(life);
  assert.equal(say(life, 'hello', undefined, []).ok, false);
  apartFromAll(life);
  assert.ok(say(life, 'hello').ok);
  assert.ok(of(life, 'heard')[0].who.length >= 1);
});

test('a scene that answers at once waits until they have been seen to hear the line', () => {
  const life = make(), [a] = apartFromAll(life);
  stand(life, a, 0, 0);
  life.onScene = (s) => void startScene(life, rollScene(s, 1));
  const from = life.world.now;
  assert.ok(say(life, 'sing', a.id).ok);
  assert.ok(life.world.playing?.begins);
  run(life, 3.5 * SECOND);
  assert.deepEqual(acts(life, a.id).slice(0, 2).map((x) => x.do), ['look', 'go'], 'its own answer first');
  run(life, 8 * SECOND);
  assert.ok(life.world.playing === null || !life.world.playing.begins);
  assert.ok(of(life, 'scene').length === 1 && acts(life, a.id).some((x) => x.starts >= from + 4 * SECOND));
});

test('whoever is in a scene still glances up, and the story is not broken off', () => {
  const life = make(), [a] = apartFromAll(life);
  stand(life, a, 0, 0);
  life.world.playing = { number: 1, scene: { why: 'x', beats: [], leaves: [] }, next: 0, cast: [a.id], tries: 0 };
  asked(life);
  assert.ok(say(life, 'psst', a.id).ok);
  assert.deepEqual(of(life, 'heard')[0], { ...of(life, 'heard')[0], who: [a.id], to: a.id });
  assert.deepEqual(acts(life, a.id).map((x) => x.do), ['look']);
  assert.ok(life.world.playing);
});

test('so many lines a day, none while calls are paused, and a line waits for the one that is out', () => {
  const life = make(), got = asked(life);
  life.world.settings.world.saying = 2;
  assert.ok(say(life, 'one').ok);
  life.question = { who: 'beware', next: Infinity };
  assert.ok(say(life, 'two').ok);
  assert.equal(say(life, 'three').ok, false);
  assert.equal(got.length, 1);
  life.question = null;
  run(life, 10 * SECOND);
  assert.equal(got.length, 2, 'the second one is asked about when the first is done');
  assert.equal(got[1].said?.words, 'two');
  run(life, DAY);
  assert.ok(say(life, 'again').ok);
  life.world.settings.money.paused = true;
  assert.equal(say(life, 'now').ok, false);
  life.world.settings.money.paused = false;
  life.world.settings.world.saying = 0;
  assert.equal(say(life, 'now').ok, false);
});

test('the made-up scene goes to what the line names', () => {
  let went = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const life = make(seed);
    life.thing('plum')!.at = { patch: 'glade', x: 2, z: 0.8 };
    delete life.thing('plum')!.heldBy;
    stand(life, life.creature('beware')!, 0); // on this side of the portal, where the plum is
    const got = asked(life);
    say(life, 'find the plum', 'beware');
    const scene = rollScene(got[0], seed);
    assert.ok(scene.beats.length >= 6);
    assert.ok(!JSON.stringify(scene).includes('find the plum'), 'the line is not quoted');
    if (scene.beats.some((b) => b.who === 'beware' && b.to === 'plum')) went++;
    const played = startScene(life, scene);
    assert.ok(played.ok, JSON.stringify([seed, played]));
  }
  assert.equal(went, 6);
});

/** The words are switched on now; what holds without them is still tried, for this one test. */
function wordsOff(t: TestContext) {
  const was = APPROVED.yourWord;
  APPROVED.yourWord = false;
  t.after(() => void (APPROVED.yourWord = was));
}

test('without the owner\'s yes to the words, a model gets no name, no line and no word of the touches', (t) => {
  wordsOff(t);
  const life = make(), got = asked(life);
  giveName(life, 'plum', 'Gustav');
  touch(life, 'willow');
  say(life, 'sing for me');
  const s = got[0], ask = (approved: typeof APPROVED) => moment({ situation: s, heads: [], games: [], played: [], spark: 'show', talk: 0.5, names: (id) => id, approved });
  const off = ask({ ...APPROVED, yourWord: false });
  assert.ok(!/Gustav|sing for me|touched the|said something/.test(off), off);
  const on = ask({ ...APPROVED, yourWord: true });
  assert.match(on, /\*\*Names the one who watches has given\*\*\n- `plum`: "Gustav"/);
  assert.match(on, /\*\*The one who watches has just said something\*\*\nTo all of them: "sing for me"/);
});

test('round 2 leaves round 1 as it was: somebody asleep is not woken by any of it', () => {
  const life = make(), [a] = apartFromAll(life);
  Object.assign(a, { stance: 'sleep', freeAt: life.world.now + HOUR });
  stand(life, life.world.creatures[1], 12);
  stand(life, life.world.creatures[2], 13);
  a.at = { patch: 'glade', x: point(life, 'willow').at.x + 0.3, z: 0.6 };
  touch(life, 'willow');
  assert.ok(asleep(a) && !a.plan);
  assert.equal(say(life, 'wake up', a.id).ok, false);
  assert.ok(apart(whereNow(a, life.world.now).at, point(life, 'willow').at) < 2);
});

test('before the yes, a said line asks no model, and leaves nothing that a later question would hold', async (t) => {
  wordsOff(t);
  const life = make(), got = asked(life);
  giveName(life, 'plum', 'Gustav');
  say(life, 'find gustav', 'beware');
  let calls = 0;
  const model = async () => (calls++, { text: '', finished: true, usage: { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 } });
  const mind = new Mind({ db: new DatabaseSync(':memory:'), settings: () => life.world.settings, clock: () => life.world.now, offset: () => 0, models: { haiku: model, deepseek: model } });
  const scene = await mind.scene(got[0]);
  assert.ok(scene?.beats.length);
  assert.equal(calls, 0);
  assert.ok(startScene(life, scene).ok);
  mind.hear(life.events);
  assert.deepEqual(mind.state.played, []);
});

test('a name that was changed or taken away is still kept from a page that only looks', () => {
  const life = make(), [a] = life.world.creatures;
  giveName(life, 'plum', 'Gustavo');
  const half = saysName(life, a, 'plum')!;
  giveName(life, 'plum', 'Pomona');
  giveName(life, 'plum', '');
  const own = namesSaid(life);
  for (const name of ['Gustavo', 'Pomona', half]) assert.ok(own.includes(name), name);
});

test('a page that only looks gets a plain name for a thing that is called like a name you gave', () => {
  const life = make(), plum = life.thing('plum')!;
  giveName(life, 'willow', 'Gustav');
  const thing: News = { kind: 'thing', number: 1, when: 1, thing: { ...plum, record: { ...plum.record, name: 'Hat for Gustav' } } };
  const seen = newsFor(thing, '', [], namesSaid(life)) as Extract<News, { kind: 'thing' }>;
  assert.equal(seen.thing.record.name, 'Something');
  plum.record = { ...plum.record, name: 'Gustav cup' };
  const hello = newsFor(welcome(life, 'p', 'look'), '', [], namesSaid(life)) as Extract<News, { kind: 'welcome' }>;
  assert.equal(hello.things.find((t) => t.id === 'plum')!.record.name, 'Something');
  const own = newsFor(thing, 'Sam', [], [], true) as Extract<News, { kind: 'thing' }>;
  assert.equal(own.thing.record.name, 'Hat for Gustav');
});

test('a scene that may repeat your line: a page that only looks gets no words of it, and a plain name for what is made', () => {
  const life = make(), w = life.world, [a] = w.creatures;
  w.creatures.forEach((c, i) => stand(life, c, -1 + i * 1.6));
  asked(life);
  say(life, 'purple soup please', a.id);
  run(life, 5 * SECOND);
  const hand = life.held(a);
  if (hand) delete hand.heldBy, (hand.at = { patch: 'glade', x: 3, z: 0.9 });
  life.news = [];
  const written = { why: 'x', upto: 'Somebody heard purple soup.', beats: [{ who: a.id, do: 'say', words: 'purple soup' }, { who: a.id, do: 'make', words: 'Purple soup' }, { who: a.id, do: 'laugh' }, { who: a.id, do: 'nod' }], leaves: [] };
  assert.ok(startScene(life, written).ok);
  run(life, 40 * SECOND);
  const seen = (owner: boolean) => life.news.flatMap((n) => newsFor(n, '', [], owner ? [] : namesSaid(life), owner, w.hush) ?? []);
  assert.match(JSON.stringify(seen(true)), /heard purple soup[\s\S]*Purple soup/);
  assert.doesNotMatch(JSON.stringify(seen(false)), /purple|soup/i);
  assert.ok(life.world.things.some((t) => t.record.name === 'Purple soup'), 'it was made');
  const hello = newsFor(welcome(life, 'p', 'look'), '', [], namesSaid(life), false, w.hush);
  assert.doesNotMatch(JSON.stringify(hello), /purple|soup/i);
});

test('after a line, however long ago, a page that only looks gets no model words, not even those said in a sleep', () => {
  const life = make(), w = life.world, [a] = w.creatures;
  asked(life);
  say(life, 'purple soup', a.id);
  w.now += 30 * DAY;
  stand(life, a, 0);
  delete w.said;
  life.news = [];
  assert.ok(startScene(life, { why: 'x', upto: 'Purple soup again.', beats: [{ who: a.id, do: 'say', words: 'purple soup' }, { who: a.id, do: 'laugh' }, { who: a.id, do: 'nod' }], leaves: [] }).ok);
  run(life, 10 * SECOND);
  life.tell({ kind: 'dream', who: a.id, pictures: [a.id], feel: 'calm', words: 'purple soup', until: w.now + MINUTE });
  const seen = life.news.flatMap((n) => newsFor(n, '', [], namesSaid(life), false, w.hush) ?? []);
  assert.ok(seen.some((n) => n.kind === 'scene') && seen.some((n) => n.kind === 'dream'));
  assert.doesNotMatch(JSON.stringify(seen), /purple|soup/i);
});

test('a name that a model has given may hold anything, and nothing falls over it', () => {
  const life = make(), plum = life.thing('plum')!;
  for (const odd of ['Soup (for nobody', 'What? [*]', 'a+b|c\\', '^$.{2}']) {
    hushName(life.world, odd);
    const news: News = { kind: 'thing', number: 1, when: 1, thing: { ...plum, record: { ...plum.record, name: odd } } };
    assert.equal((newsFor(news, '', [], namesSaid(life)) as Extract<News, { kind: 'thing' }>).thing.record.name, 'Something', odd);
  }
});

// ---- wind ------------------------------------------------------------------------------------------------------------

test('a gust gets to everything in its way, one after the other; sleepers sleep on, and nobody ends inside anybody', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const life = make(seed), w = life.world, [a, b, c] = w.creatures;
    stand(life, a, 0);
    stand(life, b, 1.5);
    stand(life, c, 3);
    Object.assign(c, { stance: 'sleep', freeAt: w.now + HOUR });
    const before = new Map(w.things.filter((t) => t.at && t.at.x >= -1 && t.at.x <= 5).map((t) => [t.id, t.at!.x]));
    life.news = [];
    gust(life, -0.5, 4);
    const [news] = of(life, 'gusted'), hits = news.hits!;
    assert.deepEqual(hits.map((h) => h.who).sort(), [a.id, b.id, c.id].sort());
    assert.equal(hits.find((h) => h.who === c.id)!.how, 'stirs');
    assert.ok(new Set(hits.map((h) => h.when)).size > 1, 'not all at once');
    for (const t of w.things) if (before.has(t.id) && t.at) assert.ok(t.at.x >= before.get(t.id)!, `${t.id} went against the wind`);
    run(life, 2.5 * SECOND);
    assert.equal(c.stance, 'sleep');
    for (const h of hits) if (h.how === 'pushed') assert.ok(acts(life, h.who).some((x) => x.do === 'pushed' && x.path.at(-1)!.x > x.path[0].x), `seed ${seed}: ${h.who} is pushed`);
    const up = [a, b].map((o) => whereNow(o, w.now).at);
    assert.ok(apart(up[0], up[1], 2) > 0.3, `seed ${seed}: inside each other`);
  }
});

test('a swipe high up blows high up: whoever stands on the ground below does not feel it', () => {
  const life = make(), w = life.world, [a, b, c] = w.creatures, long = point(life, 'long-branch').at;
  stand(life, a, long.x, long.z, long.patch);
  stand(life, b, long.x, 0.6);
  stand(life, c, 9);
  const below = () => w.things.flatMap((t) => (t.at && t.at.patch !== long.patch ? [[t.id, t.at.x]] : [])); // something may lie on the branch
  const things = below();
  const up = w.place.patches.find((p) => p.id === long.patch)!.height + 0.5;
  life.news = [];
  gust(life, long.x - 2, long.x + 2, { up, slope: 0 });
  const [news] = of(life, 'gusted');
  assert.deepEqual(news.hits!.map((h) => h.who), [a.id]);
  assert.deepEqual([news.up, news.slope], [up, 0], 'every page shows it at that height');
  assert.deepEqual(below(), things, 'nothing on the ground has shifted');
});

test('a storm blows the same way, more gently, and says so', () => {
  const life = make(), w = life.world;
  w.creatures.forEach((c, i) => stand(life, c, i * 1.5));
  w.sky.weather = 'storm';
  w.seen = true;
  life.news = [];
  stormGust(life);
  const [news] = of(life, 'gusted');
  assert.equal(news.by, 'weather');
  assert.ok(news.hits!.length && w.later.some((l) => l.kind === 'gust'));
});

test('nobody stays behind the others: two who each cover a part of a third leave it hidden, and somebody steps aside', () => {
  const life = make(), w = life.world, [a, b, c] = w.creatures, cave = (x: number, z: number, o: Creature) => stand(life, o, x, z, 'cave');
  const wide = (o: Creature) => 0.3 * o.record.body.size;
  cave(96, -0.6, a);
  cave(96 - (wide(a) + wide(b)) * 0.55, 0.2, b);
  cave(96 + (wide(a) + wide(c)) * 0.55, 0.2, c);
  assert.ok(behind(w, a) >= BEHIND, `${behind(w, a)}`);
  w.later = w.later.filter((l) => l.kind !== 'room' && l.kind !== 'ask-scene');
  life.later({ when: w.now + SECOND, kind: 'room' });
  run(life, 6 * SECOND);
  assert.ok(behind(w, a) < BEHIND, `still ${behind(w, a)}`);
});

test('looked at closely, it looks back out of the picture at you, and again the next time you do', () => {
  const life = make(), [a] = apartFromAll(life);
  life.news = [];
  assert.ok(lookedAt(life, a.id).ok);
  run(life, 2 * SECOND);
  const first = acts(life, a.id)[0];
  assert.deepEqual([first?.do, first?.to], ['look', undefined], 'without `to` it looks at the watcher');
  run(life, MINUTE);
  Object.assign(a, { plan: null, act: null });
  assert.ok(lookedAt(life, a.id).ok);
  assert.ok(a.plan, 'every time');
});
