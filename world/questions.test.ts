// Hearts 4, 5, 7 and 8 with you: the game it starts, its questions, what it keeps of your answers, and being first at the front
// (you.ts, questions.ts, ideas/you.ts). Played through the world as the page would: an act with pictures, and your tap.
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { Together, OWNER } from '../shared/together.ts';
import type { Act } from '../shared/messages.ts';
import { grow, setHearts, togetherNow } from './bonds.ts';
import { makeLife } from './begin.ts';
import { IDEAS, View } from './ideas.ts';
import type { Life } from './life.ts';
import { MOMENT, tryHeart } from './moment.ts';
import { moveThing, ownerWatches } from './owner.ts';
import { answer, askSteps, asksOn, inMind, knowsNow, mayAsk, QUESTIONS, rightAtLast, tryingSteps } from './questions.ts';
import type { Kept } from './questions.ts';
import { advance } from './run.ts';
import { DAY, HOUR, MINUTE, SECOND, dayOf } from './state.ts';
import type { Creature } from './state.ts';
import { FETCH, yourHour } from './you.ts';
import { perform } from './acts.ts';

const GLADE = path.resolve(import.meta.dirname, '../home/places/glade-deep.json');
const MORNING = Date.UTC(2027, 0, 1, 9);
const make = (seed = 7) => makeLife({ now: MORNING, seed, place: GLADE, creatures: ['steepwell', 'selvedge', 'beware'], things: ['bouncing-plum', 'very-good-rock', 'paper-boat'] });
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
const acts = (life: Life, who: string): Act[] => life.news.flatMap((n) => (n.kind === 'act' && n.act.who === who ? [n.act] : []));
const asking = (life: Life, who: string) => acts(life, who).filter((a) => a.asks);
/** On to the next day it may ask you something (at the same hour). */
function toAskingDay(life: Life, c: Creature): void {
  while (!asksOn(c, dayOf(life.world.now, life.world.offset))) life.world.now += DAY;
}

/** It asks this question now: the act with the pictures begins, as the world would play it. */
function ask(life: Life, c: Creature, id = 'like'): Act {
  const question = QUESTIONS.find((x) => x.id === id)!, v = new View(life, c);
  const options = id === 'like' ? ['bouncing-plum', 'very-good-rock', 'paper-boat'].map((t) => ({ id: t })) : [{ sign: 'dance' as const }, { sign: 'bath' as const }];
  const step = askSteps(v, question, options).find((s) => s.asks)!;
  c.plan = null;
  assert.equal(perform(life, c, step, 'habit'), 'done');
  return c.act!;
}

test('at five hearts it asks you: pictures to tap over its head, and your tap is kept and counts once a day', () => {
  const life = make(), c = life.creature('steepwell')!;
  ownerWatches(life, true);
  setHearts(life, c, 4);
  toAskingDay(life, c);
  assert.ok(!mayAsk(life, c), 'four hearts: no questions yet');
  setHearts(life, c, 5);
  assert.ok(mayAsk(life, c));
  const act = ask(life, c);
  assert.equal(act.asks!.options.length, 3);
  assert.ok(act.words && act.ends - act.starts >= 20 * SECOND, 'the pictures stay a while');
  assert.equal(c.asking?.asked, act.act);
  assert.equal(answer(life, c.id, act.act + 1, 0).ok, false, 'another question');
  assert.equal(answer(life, c.id, act.act, 3).ok, false, 'not one of its pictures');
  const before = c.fond.points;
  assert.ok(answer(life, c.id, act.act, 0).ok);
  assert.equal(c.fond.points, before + 2, 'answering its question: two points');
  assert.equal(c.answers?.[0].pick.id, 'bouncing-plum');
  assert.equal(c.plan?.idea, 'heard your answer');
  assert.ok(c.plan!.steps.some((s) => s.do === 'say'));
  assert.equal(answer(life, c.id, act.act, 1).ok, false, 'answered already');
  // The card shows a question that was not answered, until an hour has gone by.
  const next = ask(life, c, 'do');
  assert.equal(togetherNow(life).each.find((e) => e.who === c.id)?.asks?.asked, next.act);
  life.world.now += 61 * MINUTE;
  assert.equal(togetherNow(life).each.find((e) => e.who === c.id)?.asks, undefined);
  assert.equal(answer(life, c.id, next.act, 0).ok, false, 'too late');
  must(Together, togetherNow(life), 'together');
});

test('one question a day at most, not every day, and none while your hand is busy with another one', () => {
  const life = make(), c = life.creature('steepwell')!, o = life.creature('selvedge')!;
  ownerWatches(life, true);
  setHearts(life, c, 5);
  toAskingDay(life, c);
  ask(life, c);
  assert.ok(!mayAsk(life, c), 'one today');
  life.world.now += 10 * HOUR; // late in the evening, the same day
  assert.ok(!mayAsk(life, c), 'still one today');
  // Over two months: some days a question, some days none, never two.
  let days = 0;
  for (let d = 0; d < 60; d++) {
    life.world.now = MORNING + (d + 1) * DAY;
    if (!mayAsk(life, c)) continue;
    days++;
    ask(life, c);
    assert.ok(!mayAsk(life, c), 'never two in a day');
  }
  assert.ok(days > 20 && days < 50, `asked on ${days} days of 60`);
  toAskingDay(life, c);
  life.world.now += DAY;
  toAskingDay(life, c);
  assert.ok(mayAsk(life, c));
  o.enjoys = true;
  assert.ok(!mayAsk(life, c), 'you are stroking somebody else');
});

test('at five it forgets in a day and mixes answers up about half the time; put right, it is delighted', () => {
  const life = make(), c = life.creature('steepwell')!;
  ownerWatches(life, true);
  setHearts(life, c, 5);
  const act = ask(life, c);
  answer(life, c.id, act.act, 0);
  const kept = c.answers![0];
  let wrong = 0;
  for (let i = 0; i < 200; i++) {
    const step = tryingSteps(new View(life, c), kept).find((s) => s.asks)!;
    if (step.asks!.options[step.asks!.guess!].id !== 'bouncing-plum') wrong++;
  }
  assert.ok(wrong > 60 && wrong < 140, `${wrong} of 200 wrong`);
  // It tries, gets it wrong, and is put right.
  let guess = tryingSteps(new View(life, c), kept);
  while (guess.find((s) => s.asks)!.asks!.guess === 0) guess = tryingSteps(new View(life, c), kept);
  const trying = guess.filter((s) => s.do === 'think');
  assert.ok(trying.length >= 2 && trying.at(-1)!.mark === 'ask', 'seen trying: a picture, another, a question mark');
  c.plan = null;
  perform(life, c, guess.find((s) => s.asks)!, 'habit');
  assert.ok(answer(life, c.id, c.act!.act, 0).ok);
  assert.equal(c.answers![0].wrong, 1);
  assert.ok(c.plan!.steps.some((s) => s.do === 'laugh'), 'being put right delights it');
  // A day later it has forgotten, and may ask the same again.
  life.world.now += DAY + MINUTE;
  assert.deepEqual(inMind(c, life.world.now), []);
  assert.ok(!IDEAS['tries to remember'].only!(new View(life, c)));
});

test('at seven it remembers for good and gets it right, the card lists what it knows, and its moment is an old mistake put right', () => {
  const life = make(), c = life.creature('steepwell')!;
  ownerWatches(life, true);
  setHearts(life, c, 5);
  answer(life, c.id, ask(life, c).act, 1);
  c.answers![0].wrong = 2;
  life.world.now += 3 * DAY;
  answer(life, c.id, ask(life, c, 'do').act, 0);
  assert.equal(knowsNow(life, c).length, 0, 'before seven nothing on the card');
  setHearts(life, c, 7);
  life.world.now += 30 * DAY;
  assert.equal(inMind(c, life.world.now).length, 2, 'kept for good');
  const knows = togetherNow(life).each.find((e) => e.who === c.id)!.knows;
  assert.deepEqual(knows.map((k) => k.text), ['likes dancing', 'likes the very good rock']);
  assert.ok(!IDEAS['tries to remember'].only!(new View(life, c)));
  assert.ok(IDEAS['remembers you'].only!(new View(life, c)));
  const proud = rightAtLast(life, c);
  assert.ok(proud.some((s) => s.do === 'say' && s.about === 'very-good-rock' && /ROCK/.test(s.words!)), 'the one it got wrong twice');
  assert.ok(tryHeart(life, c.id, 7).ok);
  assert.equal(c.plan?.idea, MOMENT);
  assert.ok(c.plan!.steps.some((s) => s.do === 'say' && s.about === 'very-good-rock'), 'part of the moment');
});

test('the moment of five ends with its first question, and the moment of four with its first game', () => {
  const life = make(), c = life.creature('selvedge')!;
  ownerWatches(life, true);
  setHearts(life, c, 5);
  assert.ok(tryHeart(life, c.id, 5).ok);
  assert.ok(c.plan!.steps.some((s) => s.asks), 'a question');
  run(life, 1);
  setHearts(life, c, 4);
  assert.ok(tryHeart(life, c.id, 4).ok);
  assert.ok(c.plan!.steps.some((s) => s.do === 'put') && c.invites, 'it drops something to throw');
});

/** It starts the game; the news the page gets about what it waits for (undefined: nothing). */
function startsGame(life: Life, c: Creature) {
  ownerWatches(life, true);
  setHearts(life, c, 4);
  life.news = [];
  const steps = IDEAS['throw it for me'].steps(new View(life, c))!;
  c.plan = { idea: 'throw it for me', steps };
  const told = () => life.news.flatMap((n) => (n.kind === 'creature' && n.creature.id === c.id ? [n.creature.invites?.thing] : []));
  return { thing: c.invites!.thing, told };
}

test('at four it asks you to throw a thing; thrown, it fetches it three times and then stops asking', () => {
  const life = make(), c = life.creature('beware')!, { thing, told } = startsGame(life, c);
  assert.deepEqual(told(), [], 'while it brings the thing it is not asking yet');
  run(life, 30 * SECOND);
  assert.deepEqual(told(), [thing], 'it asks: the page hears what it waits for (a notice, and letting go of it is a throw)');
  const at = life.thing(thing)!.at!;
  for (let round = 1; round <= 3; round++) {
    const games = c.past[`${OWNER} play`] ?? 0;
    moveThing(life, thing, { ...at, x: at.x + (round % 2 ? 2 : -2) });
    assert.equal(c.plan?.idea, FETCH, `round ${round}: it runs after it`);
    assert.equal(told().at(-1), undefined, 'the page hears it is not asking while it fetches');
    assert.ok((c.past[`${OWNER} play`] ?? 0) > games, 'a game with you');
    run(life, 25 * SECOND);
    assert.ok(life.thing(thing)!.at, 'and sets it down again');
    if (round < 3) assert.equal(told().at(-1), thing, 'and asks again');
  }
  assert.equal(c.invites, undefined, 'three times is enough');
  assert.equal(told().at(-1), undefined, 'and the page hears that it is over');
  assert.ok(!c.plan?.steps.some((s) => s.game), 'it does not ask for a fourth');
  setHearts(life, c, 3);
  assert.ok(!IDEAS['throw it for me'].only!(new View(life, c)), 'not before four');
});

test('nobody throws it: it asks again and again for about a minute and a half, then gives up gently', () => {
  const life = make(), c = life.creature('beware')!, { thing, told } = startsGame(life, c);
  const said = () => life.news.filter((n) => n.kind === 'act' && n.act.who === c.id && n.act.do === 'say').length;
  run(life, 30 * SECOND);
  const first = said();
  run(life, 50 * SECOND);
  assert.ok(said() >= first + 3, `it keeps asking (${said() - first} more lines)`);
  assert.equal(told().at(-1), thing, 'still waiting after 80 seconds');
  run(life, 60 * SECOND);
  assert.equal(c.invites, undefined, 'it has given up');
  assert.equal(told().at(-1), undefined, 'and the notice goes');
  assert.ok(IDEAS['throw it for me'].rest >= 90, 'and not again for an hour and a half at least');
});

test('if something else takes the game\'s place, it no longer waits for your throw', () => {
  const life = make(), c = life.creature('beware')!, { told } = startsGame(life, c);
  run(life, 30 * SECOND);
  assert.ok(c.invites?.asking);
  c.plan = { idea: 'goes for a walk', steps: [{ do: 'sit', stay: 5 }] };
  c.freeAt = life.world.now;
  run(life, 10 * SECOND);
  assert.equal(c.invites, undefined);
  assert.equal(told().at(-1), undefined);
});

test('at eight it is first at the front when you come, and waits there around the hour you usually come', () => {
  const life = make(), [a, b] = [life.creature('steepwell')!, life.creature('selvedge')!];
  setHearts(life, a, 4);
  setHearts(life, b, 8);
  for (let day = 0; day < 4; day++) {
    ownerWatches(life, true);
    run(life, 20 * MINUTE);
    ownerWatches(life, false);
    life.world.now += DAY - 20 * MINUTE;
  }
  assert.equal(Math.round(yourHour(life)!), 9);
  life.world.now -= 20 * MINUTE; // a quarter to nine and a bit
  for (const c of [a, b]) Object.assign(c, { plan: null, freeAt: life.world.now, stance: 'stand' });
  assert.ok(IDEAS['waits for you'].only!(new View(life, b)));
  assert.ok(!IDEAS['waits for you'].only!(new View(life, a)), 'only from eight');
  life.world.now += 3 * HOUR;
  assert.ok(!IDEAS['waits for you'].only!(new View(life, b)), 'not at another hour');
  life.world.now -= 3 * HOUR;
  ownerWatches(life, true);
  assert.ok(b.freeAt < a.freeAt, 'the one with eight hearts goes first');
});

test('played through: watched for a day at five hearts, it asks; at four it does not', () => {
  for (const [hearts, asks] of [[4, false], [5, true]] as const) {
    const life = make(3), c = life.creature('steepwell')!;
    ownerWatches(life, true);
    setHearts(life, c, hearts);
    run(life, 10 * HOUR);
    assert.equal(asking(life, c.id).length > 0, asks, `${hearts} hearts`);
    if (asks) for (const a of asking(life, c.id)) assert.ok(a.asks!.options.length >= 2);
  }
});

test('from seven what it makes for you leans to what you said you like', async () => {
  const { hasMade } = await import('./baskets.ts');
  const life = make(), c = life.creature('steepwell')!;
  ownerWatches(life, true);
  setHearts(life, c, 7);
  c.answers = [{ q: 'like', pick: { id: 'bouncing-plum' }, of: [{ id: 'bouncing-plum' }, { id: 'very-good-rock' }], at: life.world.now, wrong: 0 } satisfies Kept];
  life.world.sinceDrawing = 0; // no drawing would be due
  hasMade(life, c, 'bouncing-plum', OWNER);
  const made = life.held(c)!, plum = life.thing('bouncing-plum')!.record.layers[0].color;
  assert.match(made.record.name, /^Drawing/);
  assert.ok(made.record.layers.some((l) => l.color === plum), 'a drawing of the plum');
  grow(life, c, OWNER, 'play');
});

test('what it knows about you, and its open question, go only to your own pages', async () => {
  const { newsFor } = await import('./called.ts');
  const together = { pairs: [], found: [], each: [{ who: 'beware', lonely: false, full: false, knows: [{ text: 'likes the plum', about: 'bouncing-plum' }], asks: { asked: 4, words: 'you like which?', options: [{ id: 'a' }, { id: 'b' }] } }] };
  const news = { kind: 'together' as const, number: 1, when: 1, together };
  const looker = newsFor(news, '', [], [], false) as typeof news;
  assert.deepEqual(looker.together.each[0].knows, []);
  assert.equal('asks' in looker.together.each[0], false);
  const yours = newsFor(news, 'Sam', ['Sam'], [], true) as typeof news;
  assert.equal(yours.together.each[0].knows.length, 1);
});

test('a page that only looks sees it talk, but not the pictures of its question or its guess', async () => {
  const { newsFor } = await import('./called.ts');
  const act = { act: 9, who: 'beware', do: 'look' as const, words: 'you like which?', path: [], starts: 1, arrives: 1, ends: 2, works: true, asks: { options: [{ id: 'a' }, { id: 'b' }], guess: 1 } };
  const looker = newsFor({ kind: 'act', number: 1, when: 1, act }, '', [], [], false) as unknown as { act: typeof act };
  assert.equal('asks' in looker.act, false);
  assert.equal(looker.act.words, 'you like which?');
  const yours = newsFor({ kind: 'act', number: 1, when: 1, act }, '', [], [], true) as unknown as { act: typeof act };
  assert.equal(yours.act.asks?.guess, 1);
});

test('at seven, when it gets one right, you can say it is right with a tap, and it is pleased; that is no question of the day (I43)', () => {
  const life = make(), c = life.creature('steepwell')!;
  ownerWatches(life, true);
  setHearts(life, c, 5);
  answer(life, c.id, ask(life, c).act, 1);
  setHearts(life, c, 7);
  life.world.now += 2 * DAY;
  const asked = c.asked?.length ?? 0, kept = inMind(c, life.world.now)[0];
  for (const steps of [IDEAS['remembers you'].steps(new View(life, c))!, rightAtLast(life, c)]) {
    const right = steps.findLast((s) => s.asks)!;
    assert.ok(right, 'it asks "right?"');
    assert.equal(right.asks!.options[right.asks!.guess!].id, kept.pick.id, 'its own answer, marked');
  }
  c.plan = null;
  const step = IDEAS['remembers you'].steps(new View(life, c))!.findLast((s) => s.asks)!;
  assert.equal(perform(life, c, step, 'habit'), 'done');
  const before = c.fond.points;
  assert.ok(answer(life, c.id, c.act!.act, step.asks!.guess!).ok);
  assert.ok(c.fond.points > before, 'your yes counts');
  assert.ok(c.plan!.steps.some((s) => s.feel === 'proud') && c.plan!.steps.some((s) => s.do === 'dance'), 'pleased');
  assert.equal(c.asked?.length ?? 0, asked, 'not one of its questions');
  assert.equal(inMind(c, life.world.now)[0].pick.id, kept.pick.id);
});
