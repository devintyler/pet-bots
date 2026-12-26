// A visit is short and a model is slow: asking when you come, the guard on that, keeping an answer, the thought
// meanwhile, and what "Just before" holds.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { WorldEvent } from '../shared/event.ts';
import type { Scene, Situation } from '../shared/scene.ts';
import { KEEP_FOR, answered, ponder, questionOut, tendKept } from './answers.ts';
import { makeLife } from './begin.ts';
import { rollScene } from './dice/roll.ts';
import { Life } from './life.ts';
import { ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { ARRIVALS_A_DAY, justBefore, situationNow } from './scenes.ts';
import { DAY, MINUTE, SECOND } from './state.ts';

const MORNING = Date.UTC(2027, 0, 1, 9);
/** A home whose questions are noted and not answered. */
function home() {
  const life = new Life(makeLife({ now: MORNING, seed: 3 }).world), asked: Situation[] = [];
  life.onScene = (s) => void asked.push(s);
  const pass = (ms: number) => advance(life, life.world.now + ms);
  return { life, asked, pass };
}
const look = (life: Life, watching: boolean) => ownerWatches(life, watching);

test('a scene is asked for a few seconds after you come, and the round begins anew from there', () => {
  const { life, asked, pass } = home();
  pass(SECOND);
  look(life, true);
  pass(4 * SECOND);
  assert.equal(asked.length, 0);
  pass(2 * SECOND);
  assert.equal(asked.length, 1);
  pass(life.world.settings.pace.sceneMinutes * MINUTE - 3 * SECOND);
  assert.equal(asked.length, 1, 'no second one right after it');
  pass(5 * SECOND);
  assert.equal(asked.length, 2);
});
test('a glance costs nothing, and coming again soon after a question asks nothing new', () => {
  const { life, asked, pass } = home();
  pass(SECOND);
  look(life, true);
  pass(2 * SECOND);
  look(life, false);
  pass(MINUTE / 2);
  assert.equal(asked.length, 0);
  // Reloading, or flicking between apps: seven times within three minutes, before the next round is due.
  for (let i = 0; i < 7; i++) {
    look(life, true);
    pass(20 * SECOND);
    look(life, false);
    pass(2 * SECOND);
  }
  assert.equal(asked.length, 1);
});
test('there are only so many of these questions in a day', () => {
  const { life, asked, pass } = home();
  const visit = (times: number) => {
    for (let i = 0; i < times; i++) {
      pass(6 * MINUTE);
      look(life, true);
      pass(10 * SECOND);
      look(life, false);
    }
  };
  visit(ARRIVALS_A_DAY + 10);
  assert.equal(asked.length, ARRIVALS_A_DAY);
  pass(DAY);
  visit(1);
  assert.equal(asked.length, ARRIVALS_A_DAY + 1);
});

/** A visit in which the question went out, and you left before the answer. */
function gone() {
  const h = home(), { life, asked, pass } = h;
  pass(SECOND);
  look(life, true);
  pass(6 * SECOND);
  const scene = rollScene(asked[0], 1) as Scene;
  look(life, false);
  pass(20 * SECOND);
  answered(life, scene, asked[0]);
  const played = () => life.events.filter((e) => e.kind === 'scene-began').length;
  /** Time passes as in the running game, where the kept answer is looked after at every tick. */
  const wait = (ms: number) => {
    for (const end = life.world.now + ms; life.world.now < end;) {
      pass(Math.min(SECOND, end - life.world.now));
      tendKept(life);
    }
  };
  return { ...h, played, wait };
}
test('an answer that finds you gone is played at your next visit, after the greeting, and nothing new is asked', () => {
  const { life, asked, played, wait } = gone();
  assert.ok(life.kept);
  wait(2 * MINUTE);
  assert.equal(played(), 0);
  look(life, true);
  wait(2 * SECOND);
  assert.equal(played(), 0);
  wait(5 * SECOND);
  assert.equal(played(), 1);
  assert.equal(life.kept, null);
  assert.equal(asked.length, 1);
});
test('if you do not come, it is played without you', () => {
  const { life, played, wait } = gone();
  wait(KEEP_FOR - MINUTE);
  assert.equal(played(), 0);
  wait(2 * MINUTE);
  assert.equal(played(), 1);
  assert.ok(life.world.playing?.away || life.events.some((e) => e.kind === 'scene-ended'), 'as something that happened while you were away');
  assert.equal(life.kept, null);
});
test('an answer that does not fit any more is dropped', () => {
  const { life, played, wait } = gone();
  life.kept!.scene = { why: 'x', beats: [{ who: 'nobody-of-that-name', do: 'laugh', with: false }], leaves: [] };
  look(life, true);
  wait(10 * SECOND);
  assert.equal(played(), 0);
  assert.equal(life.kept, null);
});
test('and then your visit gets a new question, if the last one is long enough ago', () => {
  const { life, asked, wait } = gone();
  life.kept!.scene = { why: 'x', beats: [{ who: 'nobody-of-that-name', do: 'laugh', with: false }], leaves: [] };
  wait(6 * MINUTE);
  look(life, true);
  wait(10 * SECOND);
  assert.equal(asked.length, 2);
});
test('while a question is out, the one it is about stops to think, now and then', () => {
  const { life, pass } = home();
  look(life, true);
  pass(SECOND);
  questionOut(life, situationNow(life));
  const thoughts = () => life.news.filter((n) => n.kind === 'act' && n.act.do === 'think' && n.act.words === '…').length;
  for (let i = 0; i < 300; i++) {
    pass(100);
    ponder(life);
  }
  assert.ok(thoughts() >= 1 && thoughts() <= 3, `${thoughts()} thoughts in half a minute`);
  life.question = null;
  const had = thoughts();
  for (let i = 0; i < 300; i++) {
    pass(100);
    ponder(life);
  }
  assert.equal(thoughts(), had);
});

test('"Just before" leaves out bare feelings, tells a thing once, and keeps what you did', () => {
  let number = 0;
  const event = (e: Partial<WorldEvent>): WorldEvent => ({ number: ++number, when: MORNING, from: 'habit', who: 'mim', ...e }) as WorldEvent;
  const stroked = event({ kind: 'owner-petted', from: 'owner' });
  const fillers = ['pond', 'bush', 'nest', 'log', 'tub', 'stall', 'stone', 'gate', 'hill', 'tree', 'swing', 'lamp', 'bank'].map((point) => event({ kind: 'did', verb: 'look', point }));
  const lines = justBefore([stroked, event({ kind: 'felt', feel: 'happy' }), event({ kind: 'slept' }), ...fillers, event({ kind: 'slept' })], (id) => (id ? 'Mim' : undefined), MORNING + MINUTE);
  assert.equal(lines.length, 12);
  assert.equal(lines[0], 'You stroked Mim.');
  assert.ok(!lines.some((l) => l.includes('happy')));
  assert.deepEqual(lines.filter((l) => l === 'Mim fell asleep.'), ['Mim fell asleep.']);
  assert.equal(lines.at(-1), 'Mim fell asleep.');
  assert.ok(!justBefore([stroked, ...fillers], (id) => (id ? 'Mim' : undefined), MORNING + DAY).includes('You stroked Mim.'), 'not for ever');
});
