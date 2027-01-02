// You throw a thing away for good (baskets.ts, `tossThing`): from wherever it is, with nothing left that points to it, and
// whoever holds it or is busy with it goes on with something else. And what cannot be thrown away.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { SHELF } from '../shared/furniture.ts';
import { News } from '../shared/messages.ts';
import { SHOP } from '../shared/shop.ts';
import { DREAM, OWNER } from '../shared/together.ts';
import { begin, perform } from './acts.ts';
import { isYours, keepThing, shelveThing, startWish, answerWish, tossThing } from './baskets.ts';
import { fillIn, makeLife } from './begin.ts';
import { setHearts, togetherNow } from './bonds.ts';
import { Life } from './life.ts';
import { giveName, namesNow } from './names.ts';
import { giveThing, moveThing, ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { startScene } from './scenes.ts';
import { MINUTE, SECOND } from './state.ts';
import type { Creature, World } from './state.ts';
import { openAtOnce } from './tree.ts';

function make(seed = 3): Life {
  const life = makeLife({ hearts: 4, now: Date.UTC(2027, 0, 1, 10), seed, place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge'] });
  for (const c of life.world.creatures) setHearts(life, c, 4);
  openAtOnce(life);
  ownerWatches(life, true, 'glade');
  return life;
}
const still = (c: Creature) => Object.assign(c, { plan: null, act: null, owed: null, stance: 'stand' });
/** Everywhere in the saved world where the id still stands. The log and the names of what is gone may keep it: they say what was. */
function pointers(w: World, id: string): string[] {
  const found: string[] = [];
  const walk = (x: unknown, at: string) => {
    if (x === id) return void found.push(at);
    if (!x || typeof x !== 'object') return;
    for (const [k, v] of Object.entries(x)) {
      if (k === id) found.push(`${at}.${k}`);
      walk(v, `${at}.${k}`);
    }
  };
  const { recent: _, names: __, ...rest } = JSON.parse(JSON.stringify(w)) as World;
  walk(rest, 'world');
  return found.filter((at) => !/\.act\.|\.doing\.|\.record\./.test(at)); // the last act, which is over or broken off, is only what was; and a drawing may have a part called `jar`
}
const goesOn = (life: Life, ms = 2 * MINUTE) => {
  for (let gone = 0; gone < ms; gone += 500) advance(life, life.world.now + 500);
  for (const n of life.news) must(News, JSON.parse(JSON.stringify(n)), 'news');
};

test('thrown away from the ground, the basket, the shelf, a creature\'s hands, its basket and its room', () => {
  const ways: Record<string, (life: Life, id: string, c: Creature) => void> = {
    ground: (life, id) => void moveThing(life, id, { patch: 'glade', x: 0, z: 0.4 }),
    'your basket': (life, id) => void assert.ok(keepThing(life, id).ok),
    shelf: (life, id) => void (assert.ok(shelveThing(life, id).ok), assert.equal(life.thing(id)!.in, SHELF)),
    hands: (life, id, c) => void (still(c), assert.ok(giveThing(life, id, c.id, true).ok), assert.equal(life.thing(id)!.heldBy, c.id)),
    'its basket': (life, id, c) => void (delete life.thing(id)!.at, (life.thing(id)!.in = c.id)),
    'its room': (life, id, c) => void (delete life.thing(id)!.at, Object.assign(life.thing(id)!, { in: c.id, from: OWNER, for: c.id, room: true })),
  };
  for (const [where, put] of Object.entries(ways)) {
    const life = make(), c = life.creature('selvedge')!;
    put(life, 'rock', c);
    life.news = [];
    assert.deepEqual(tossThing(life, 'rock').ok, true, where);
    assert.equal(life.thing('rock'), undefined, where);
    assert.ok(life.news.some((n) => n.kind === 'gone' && n.what === 'thing' && n.id === 'rock'), `${where}: the pages are told`);
    assert.deepEqual(pointers(life.world, 'rock'), [], where);
    assert.equal(life.nameOf('rock'), 'Very good rock', 'the log can still name it');
    goesOn(life);
    assert.equal(tossThing(life, 'rock').ok, false, 'once is enough');
  }
});

test('whoever holds it is surprised, whoever comes for it stops, and both go on with something else', () => {
  const life = make(), a = life.creature('selvedge')!, b = life.creature('steepwell')!;
  still(a);
  assert.ok(giveThing(life, 'rock', a.id, true).ok);
  Object.assign(still(b), { plan: { idea: 'look at it', about: 'rock', steps: [{ do: 'look', to: 'rock' }] } });
  begin(life, b, { do: 'look', to: 'rock', takes: 20 });
  assert.ok(tossThing(life, 'rock').ok);
  assert.deepEqual([a.act!.do, b.act!.do], ['startled', 'startled']);
  assert.equal(b.plan, null);
  assert.equal(life.held(a), undefined);
  goesOn(life, 3 * MINUTE);
  for (const c of [a, b]) assert.ok(c.act!.starts > life.world.now - 3 * MINUTE && c.act!.to !== 'rock', `${c.id} does something else`);
});
test('a creature in the middle of picking it up, eating it or handing it over ends with empty hands', () => {
  for (const step of [{ do: 'take', to: 'rock' }, { do: 'put' }, { do: 'give', to: 'steepwell' }, { do: 'toss', fails: true }] as const) {
    const life = make(5), c = life.creature('selvedge')!;
    still(c);
    still(life.creature('steepwell')!);
    if (step.do === 'take') moveThing(life, 'rock', { ...c.at, x: c.at.x + 0.6 });
    else giveThing(life, 'rock', c.id, true);
    goesOn(life, 3 * SECOND);
    still(c);
    perform(life, c, step, 'habit');
    assert.ok(tossThing(life, 'rock').ok);
    assert.ok(!life.world.later.some((l) => 'thing' in l && l.thing === 'rock'), step.do);
    goesOn(life);
    assert.ok(!life.world.things.some((t) => t.id === 'rock'), step.do);
  }
});
test('someone asleep or in your hand sleeps on, and is not woken for it', () => {
  const life = make(), c = life.creature('selvedge')!;
  Object.assign(life.thing('rock')!, { in: c.id, at: undefined });
  Object.assign(still(c), { stance: 'sleep', freeAt: life.world.now + 60 * MINUTE });
  assert.ok(tossThing(life, 'rock').ok);
  assert.equal(c.stance, 'sleep');
});

test('a story that needs it ends; one that does not goes on', () => {
  for (const [needs, id] of [[true, 'rock'], [false, 'plum']] as const) {
    const life = make(), w = life.world;
    for (const c of w.creatures) still(c);
    w.owner.watching = true;
    moveThing(life, 'rock', { patch: 'glade', x: 1, z: 0.6 });
    moveThing(life, 'plum', { patch: 'glade', x: 2, z: 0.6 });
    for (const c of w.creatures) still(c);
    const began = startScene(life, { why: 'about a rock', beats: [{ who: 'selvedge', do: 'wave', to: 'steepwell' }, { who: 'selvedge', do: 'look', to: 'rock' }, { who: 'steepwell', do: 'say', about: 'rock', words: 'mine' }], leaves: [] });
    assert.ok(began.ok, JSON.stringify(began));
    assert.ok(tossThing(life, id).ok);
    assert.equal(w.playing === null, needs, id);
    goesOn(life);
    assert.deepEqual(pointers(w, id), []);
  }
});

test('nothing that knew it knows it any more: names, wishes for a name, news, answers, favourites, games, the day', () => {
  const life = make(), w = life.world, c = life.creature('selvedge')!, stone = { id: 'rock' }, plum = { id: 'plum' }, jar = { id: 'jar' };
  assert.ok(giveName(life, 'rock', 'Pobble').ok);
  Object.assign(c, {
    dear: { ...c.dear, thing: 'rock' }, noticed: 'rock', project: { kind: 'stash', thing: 'rock', point: 'view', done: 0, since: w.now },
    invites: { thing: 'rock', until: w.now + MINUTE, rounds: 1 }, got: 'rock', today: { rock: 3 },
    asking: { asked: 1, q: 'like', words: 'which?', options: [stone, plum], since: w.now },
    answers: [{ q: 'like', pick: stone, of: [stone, plum], at: w.now, wrong: 0 }, { q: 'keep', pick: plum, of: [stone, plum, jar], at: w.now, wrong: 0 }],
  });
  c.fond.given.push('rock');
  w.toName = { who: c.id, thing: 'rock', at: w.now };
  w.wanted = { who: c.id, what: 'rock' };
  w.found.push({ number: 9, kind: 'made', thing: 'rock', who: [c.id], when: w.now });
  w.stories.push({ scene: 1, began: w.now, ended: w.now, who: [c.id], text: 'x', left: [{ thing: 'rock', at: c.at }] });
  life.news = [];
  assert.ok(tossThing(life, 'rock').ok);
  assert.deepEqual(pointers(w, 'rock'), []);
  assert.deepEqual(c.answers!.map((a) => a.q), ['keep']);
  assert.ok(!namesNow(life).some((n) => n.what === 'rock') && w.everGiven!.includes('Pobble'), 'the name is still kept from a page that only looks');
  assert.ok(life.news.some((n) => n.kind === 'named' && n.what === 'rock' && n.name === ''));
  assert.ok(!togetherNow(life).found.some((f) => f.thing === 'rock'));
  goesOn(life);
});

test('what cannot be thrown away: an egg, a wish, a wrapped present, what is in the shop, somebody', () => {
  const life = make(), w = life.world, c = life.creature('selvedge')!;
  const refused = (id: string, why: RegExp) => {
    const before = JSON.stringify([w.things, w.eggs, w.creatures.map((x) => x.wish)]), answer = tossThing(life, id);
    assert.equal(answer.ok, false, id);
    assert.match(answer.why!, why);
    assert.equal(JSON.stringify([w.things, w.eggs, w.creatures.map((x) => x.wish)]), before, id);
  };
  w.eggs.push({ id: 'egg-7', at: c.at } as World['eggs'][number]);
  refused('egg-7', /somebody is in there/);
  w.eggs.pop();
  const wish = startWish(life, c);
  assert.equal(wish.in, DREAM);
  refused(wish.id, /no such thing/);
  still(c);
  assert.ok(answerWish(life, c.id, true).ok);
  refused(wish.id, /that one is for Selvedge/);
  Object.assign(life.thing('plum')!, { wrapped: true, for: OWNER, from: c.id });
  assert.ok(isYours(life.thing('plum')!));
  refused('plum', /open it first/);
  Object.assign(life.thing('rock')!, { in: SHOP, at: undefined });
  refused('rock', /in the shop/);
  refused(c.id, /no such thing/);
  refused('nobody', /no such thing/);
});

test('a world goes on after a restart, whatever was thrown away at whatever moment', () => {
  for (const seed of [1, 2, 3]) {
    let life = make(seed);
    for (let i = 0; i < 8; i++) {
      goesOn(life, 40 * SECOND);
      const t = life.world.things.find((x) => !x.wrapped && x.in !== SHOP && x.in !== DREAM && (i % 2 ? x.heldBy : true)) ?? life.world.things.find((x) => !x.wrapped && x.at);
      if (!t) continue;
      assert.ok(tossThing(life, t.id).ok);
      assert.deepEqual(pointers(life.world, t.id), [], `seed ${seed}, ${t.id}`);
      life = new Life(fillIn(JSON.parse(JSON.stringify(life.world)) as World));
    }
  }
});
