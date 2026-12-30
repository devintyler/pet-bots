// What a creature at nine hearts has on its mind (mind.ts): true, only for those at nine, only for the owner, and steady enough to see.
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { News } from '../shared/messages.ts';
import { DREAM } from '../shared/together.ts';
import { setHearts } from './bonds.ts';
import { makeLife } from './begin.ts';
import { newsFor } from './called.ts';
import { HOLD, Minds, mindOf } from './mind.ts';
import { MOMENT, tryHeart } from './moment.ts';
import { ownerWatches, pickUp } from './owner.ts';
import { advance } from './run.ts';
import { SECOND } from './state.ts';
import type { Life } from './life.ts';
import { welcome } from './welcome.ts';

const GLADE = path.resolve(import.meta.dirname, '../home/places/glade-deep.json');
const MORNING = Date.UTC(2027, 0, 1, 9);
const make = (seed = 7) => makeLife({ now: MORNING, seed, place: GLADE, creatures: ['steepwell', 'selvedge'] });
const minds = (life: Life) => life.news.filter((n) => n.kind === 'mind');
/** The world runs on, and the server's `Minds` is asked four times a second, as in server.ts. */
function run(life: Life, keeper: Minds, ms: number): void {
  for (let t = 0; t < ms; t += 250) {
    advance(life, life.world.now + 250);
    keeper.update(life);
  }
}

test('only one with nine hearts has thoughts to show: nobody else, and nothing is told of the others', () => {
  const life = make(), keeper = new Minds();
  ownerWatches(life, true);
  setHearts(life, life.creature('steepwell')!, 8.9);
  setHearts(life, life.creature('selvedge')!, 9);
  run(life, keeper, 20 * SECOND);
  const told = minds(life);
  assert.ok(told.length > 0, 'the one at nine has something on its mind');
  assert.ok(told.every((n) => n.kind === 'mind' && n.who === 'selvedge'));
});

test('the moment of the ninth heart ends with its first thought: you', () => {
  const life = make(), keeper = new Minds(), c = life.creature('selvedge')!;
  ownerWatches(life, true);
  setHearts(life, c, 9);
  run(life, keeper, 2 * SECOND);
  life.news.length = 0;
  assert.ok(tryHeart(life, 'selvedge', 9).ok);
  assert.equal(c.plan?.idea, MOMENT);
  let first: Extract<News, { kind: 'mind' }> | undefined;
  for (let t = 0; t < 40 && !first; t++) {
    run(life, keeper, SECOND / 2);
    first = minds(life).find((n): n is Extract<News, { kind: 'mind' }> => n.kind === 'mind' && !!n.mind?.moment);
  }
  assert.ok(first, 'a first thought comes at the end of the moment');
  assert.deepEqual(first.mind, { kind: 'you', mark: 'love', moment: true });
  assert.equal(c.plan?.idea, MOMENT, 'while it still looks at you');
});

test('what it is about is read from the game itself: your hand, its jealousy, its quarrel, its wish, its sleep', () => {
  const life = make(), c = life.creature('selvedge')!, o = life.creature('steepwell')!;
  ownerWatches(life, true);
  setHearts(life, c, 9);
  advance(life, life.world.now + SECOND);
  c.upset = { why: 'jealous', of: o.id, since: life.world.now };
  assert.deepEqual(mindOf(life, c), { kind: 'jealous', of: o.id });
  c.upset = { why: 'fell out', of: o.id, since: life.world.now };
  assert.deepEqual(mindOf(life, c), { kind: 'cross', of: o.id, mark: 'no' });
  delete c.upset;
  // A wish, with nothing else to do: and besides, it has not forgotten the quarrel.
  const plum = life.world.things.find((t) => !t.in && !t.heldBy)!;
  plum.in = DREAM;
  delete plum.at;
  c.wish = { thing: plum.id, since: life.world.now };
  c.sore = { who: o.id, until: life.world.now + 60 * SECOND };
  c.plan = null;
  c.act = null;
  assert.deepEqual(mindOf(life, c), { kind: 'wish', of: plum.id, cross: o.id });
  pickUp(life, c.id);
  assert.deepEqual(mindOf(life, c), { kind: 'you', mark: 'love', cross: o.id }, 'in your hand');
  c.carried = false;
  c.stance = 'sleep';
  assert.equal(mindOf(life, c), undefined, 'asleep it dreams instead');
});

test('a page that only looks never hears a thought, not in the welcome either', () => {
  const life = make(), keeper = new Minds(), c = life.creature('selvedge')!;
  ownerWatches(life, true);
  setHearts(life, c, 9);
  run(life, keeper, 5 * SECOND);
  const one = minds(life)[0];
  assert.ok(one);
  assert.equal(newsFor(one, '', [], [], false), null);
  assert.deepEqual(newsFor(one, 'Boomi', [], [], true), one);
  const hello = welcome(life, 'p', 'act', life.world.now, keeper.now(life));
  assert.ok(hello.minds?.length, 'the owner is told everybody\'s thoughts as they stand');
  const looker = newsFor(hello, '', [], [], false) as Extract<News, { kind: 'welcome' }>;
  assert.equal(looker.minds, undefined);
});

test('a busy one does not flicker: a new thought waits until the last has been there a while, and every one is a good format', () => {
  const life = make(3), keeper = new Minds();
  ownerWatches(life, true);
  for (const c of life.world.creatures) setHearts(life, c, 9);
  run(life, keeper, 20 * 60 * SECOND);
  const told = minds(life) as Extract<News, { kind: 'mind' }>[];
  assert.ok(told.length > 10, `${told.length} thoughts in twenty minutes`);
  for (const n of told) must(News, n, 'a thought');
  const calm = (n: Extract<News, { kind: 'mind' }>) => !!n.mind && !['you', 'missed you', 'jealous', 'cross', 'throw'].includes(n.mind.kind);
  for (const who of ['selvedge', 'steepwell']) {
    const theirs = told.filter((n) => n.who === who);
    theirs.forEach((n, i) => i && calm(n) && assert.ok(n.when - theirs[i - 1].when >= HOLD - 1, `${who} changed its mind too soon`));
  }
  const kinds = new Set(told.map((n) => n.mind?.kind ?? 'nothing'));
  assert.ok(kinds.size >= 3, `more than one kind of thought: ${[...kinds].join(', ')}`);
});

test('with nothing else on its mind, now and then it thinks of what you told it, a spell at a time (I44)', () => {
  const life = make(), c = life.creature('selvedge')!, w = life.world;
  ownerWatches(life, true);
  setHearts(life, c, 9);
  const rock = w.things.find((t) => t.at)!;
  c.answers = [{ q: 'like', pick: { id: rock.id }, of: [{ id: rock.id }, { id: 'selvedge' }], at: w.now, wrong: 0 }, { q: 'do', pick: { sign: 'dance' }, of: [{ sign: 'dance' }, { sign: 'bath' }], at: w.now, wrong: 0 }];
  const seen: string[] = [];
  for (let i = 0; i < 60; i++) {
    Object.assign(c, { plan: null, act: null, wish: undefined, low: undefined });
    c.mood.energy = 1;
    const m = mindOf(life, c)!, again = mindOf(life, c)!;
    assert.deepEqual(m, again, 'the same all through a spell');
    seen.push(m.kind === 'told' ? (m.of ?? m.sign)! : m.kind);
    w.now += 45 * SECOND;
  }
  assert.ok(seen.includes('you') && seen.includes(rock.id) && seen.includes('dance'), seen.join(' '));
  assert.ok(seen.filter((x) => x === 'you').length > seen.length / 2, 'you most of all');
  // Nothing told yet: only you.
  c.answers = [];
  assert.deepEqual(mindOf(life, c), { kind: 'you', mark: 'love' });
});
