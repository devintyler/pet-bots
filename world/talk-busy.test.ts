// I47: you type to one at nine hearts while it is busy with something else. The answer is said out loud in every case where it
// can be: it stops, turns to you, thinks a moment if you did not see it think, and says it; a scene waits for it and goes on.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { News } from '../shared/messages.ts';
import { TREE, fireAt } from '../shared/tree.ts';
import { makeLife } from './begin.ts';
import { setHearts } from './bonds.ts';
import type { Life } from './life.ts';
import { drop, ownerWatches, pickUp } from './owner.ts';
import { advance } from './run.ts';
import { startScene } from './scenes.ts';
import { MINUTE, SECOND } from './state.ts';
import type { Creature, Step } from './state.ts';
import { OWES_FOR, TALKS, answered, talk } from './talk.ts';
import { openAtOnce } from './tree.ts';

const GLADE = 'home/places/glade-deep.json';
function make(): { life: Life; c: Creature } {
  const life = makeLife({ now: Date.UTC(2027, 0, 1, 10), seed: 5, place: GLADE, creatures: ['steepwell', 'selvedge', 'beware'] });
  for (const c of life.world.creatures) setHearts(life, c, 4);
  setHearts(life, life.creature('selvedge')!, 9);
  openAtOnce(life);
  ownerWatches(life, true, 'glade');
  advance(life, life.world.now + 2 * MINUTE);
  return { life, c: life.creature('selvedge')! };
}
const acts = (life: Life, who: string) => life.news.flatMap((n) => (n.kind === 'act' && n.act.who === who ? [(n as Extract<News, { kind: 'act' }>).act] : []));
/** Its answer as it stands on the card. */
const answer = (c: Creature) => c.talk!.lines.filter((l) => !l.you).at(-1)!.words;
/** Its first bubble was said out loud. */
const first = (life: Life, c: Creature) => acts(life, c.id).findIndex((a) => a.do === 'say' && !!a.words && answer(c).startsWith(a.words));
const said = (life: Life, c: Creature) => first(life, c) >= 0;
/** Types a line, lets `meanwhile` happen while it thinks, and the answer comes. */
function ask(life: Life, c: Creature, meanwhile: () => void = () => {}): void {
  const { answer: a } = talk(life, c.id, 'what is your favourite colour?');
  assert.ok(a.ok, a.why);
  advance(life, life.world.now + 1500);
  meanwhile();
  advance(life, life.world.now + 500);
  life.news.length = 0;
  answered(life, c.id, c.talk!.waits!, { answer: { says: 'Green! Like leaf. And the sky when it is very quiet, and the moss on the old log.', feel: 'happy', does: 'nothing', keep: '', madeUp: false } });
}
const beats = (...b: string[]) => b.map((s) => { const [who, does, to] = s.split(' '); return { who, do: does, ...(to && { to }) } as never; });

test('thinking where you see it: when the answer comes it says it at once, in two bubbles, and nothing else breaks in', () => {
  const { life, c } = make();
  ask(life, c);
  assert.equal(c.plan?.idea, TALKS);
  advance(life, life.world.now + 12 * SECOND);
  const says = acts(life, c.id).filter((a) => a.do === 'say');
  assert.equal(says.length, 2, 'both bubbles');
  assert.ok(said(life, c));
  assert.ok(!acts(life, c.id).some((a) => a.do === 'think'), 'no second thinking look: you saw it think');
});

test('off on a walk or carrying a thing home: it stops, turns to you, thinks a moment, and says it; then it is free again', () => {
  for (const carrying of [false, true]) {
    const { life, c } = make();
    const t = life.world.things.find((x) => x.at && !x.wrapped && !x.in)!;
    if (carrying) Object.assign(t, { at: undefined, heldBy: c.id });
    // Typed while it had just set off somewhere: it did not stop then (it was busy).
    ask(life, c, () => Object.assign(c, { plan: { idea: 'wanders', steps: [{ do: 'go', at: { patch: 'glade', x: carrying ? -10 : 10, z: 0 } }, ...(carrying ? [{ do: 'put' } as Step] : [])] }, freeAt: life.world.now }));
    advance(life, life.world.now + 12 * SECOND);
    const did = acts(life, c.id).map((a) => a.do);
    assert.deepEqual(did.slice(0, 2), ['look', 'think'], `${carrying ? 'carrying' : 'walking'}: it turns to you and thinks first (${did})`);
    assert.ok(said(life, c), carrying ? 'carrying' : 'walking');
    assert.notEqual(c.plan?.idea, 'wanders', 'what it was doing is dropped');
    if (carrying) assert.ok(t.heldBy === c.id || t.at, 'the thing is in its hands or set down, never in the air');
  }
});

test('in a scene with others: the scene waits while it says it, the others look at it, and then the scene goes on to its end', () => {
  const { life, c } = make(), w = life.world;
  assert.ok(startScene(life, { why: 'They dance.', beats: beats('selvedge look beware', 'beware wave selvedge', 'selvedge dance', 'beware dance', 'beware wave selvedge', 'selvedge nod'), leaves: [] }).ok);
  const scene = w.playing!.number;
  for (let i = 0; i < 60 && (w.playing?.next ?? 0) < 2; i++) advance(life, w.now + 500);
  assert.ok(w.playing && w.playing.next >= 2, 'the scene is under way');
  ask(life, c);
  const next = w.playing!.next;
  advance(life, w.now + 3 * SECOND);
  assert.equal(w.playing!.next, next, 'the scene waits');
  assert.deepEqual(acts(life, c.id).slice(0, 2).map((a) => a.do), ['look', 'think'], 'it turns to you and thinks first: you did not see it think');
  assert.ok(acts(life, 'beware').some((a) => a.do === 'attend' && a.to === c.id), 'the others look at it while it speaks');
  advance(life, w.now + 10 * SECOND);
  assert.ok(said(life, c), 'it said it out loud');
  for (let i = 0; i < 120 && w.playing; i++) advance(life, w.now + SECOND);
  const over = life.news.find((n) => n.kind === 'scene-over');
  assert.ok(over && 'scene' in over && over.scene === scene, 'the scene went on and ended');
  assert.ok(acts(life, c.id).some((a) => a.do === 'nod'), 'with its own last beat');
});

test('in your hand: it says it there, without walking about', () => {
  const { life, c } = make();
  ask(life, c, () => assert.ok(pickUp(life, c.id).ok));
  advance(life, life.world.now + 10 * SECOND);
  assert.ok(said(life, c), 'said in your hand');
  assert.ok(acts(life, c.id).every((a) => ['think', 'say'].includes(a.do)), `nothing but thinking and saying (${acts(life, c.id).map((a) => a.do)})`);
  assert.ok(c.carried);
});

test('asleep it is let sleep; awake again within three minutes it tells you then, later only the card has it', () => {
  for (const after of [1, 4]) {
    const { life, c } = make();
    const sleeps = () => Object.assign(c, { stance: 'nap', act: null, plan: null, freeAt: life.world.now + 20 * SECOND });
    ask(life, c, sleeps);
    for (let s = 0; s < after * 60; s += 10) (sleeps(), advance(life, life.world.now + 10 * SECOND));
    assert.ok(!said(life, c), 'not while it sleeps');
    Object.assign(c, { stance: 'stand', freeAt: life.world.now });
    advance(life, life.world.now + 12 * SECOND);
    assert.equal(said(life, c), after * MINUTE < OWES_FOR, `woken after ${after} minutes`);
    assert.ok(answer(c), 'the card has it either way');
  }
});

test('while it changes it waits, and says it as soon as that is over', () => {
  const { life, c } = make();
  ask(life, c, () => Object.assign(c, { whirls: life.world.now + 20 * SECOND }));
  advance(life, life.world.now + 10 * SECOND);
  assert.ok(!said(life, c), 'not in the middle of changing');
  advance(life, life.world.now + 25 * SECOND);
  assert.ok(said(life, c), 'afterwards');
});

test('inside the tree it says it there', () => {
  const { life, c } = make();
  pickUp(life, c.id);
  const f = fireAt(life.world.tree!.rooms.length);
  drop(life, c.id, { patch: TREE.area, x: f.x + 1.6, z: f.z });
  advance(life, life.world.now + 5 * SECOND);
  ask(life, c);
  advance(life, life.world.now + 12 * SECOND);
  assert.ok(said(life, c));
});

test('something it sees through (its heart moment, a game with you) goes on after the answer', () => {
  const { life, c } = make();
  ask(life, c, () => Object.assign(c, { plan: { idea: 'its heart filled', steps: [{ do: 'go', at: { patch: 'glade', x: 4, z: 0.5 } }, { do: 'hop' }, { do: 'look', stay: 2 }] }, freeAt: life.world.now }));
  assert.equal(c.plan?.idea, 'its heart filled', 'the moment is kept');
  advance(life, life.world.now + 30 * SECOND);
  const did = acts(life, c.id).map((a) => a.do);
  assert.ok(said(life, c));
  assert.ok(did.lastIndexOf('hop') > first(life, c), `then it goes on with its moment (${did})`);
});
