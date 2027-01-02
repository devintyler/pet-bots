// The scenes to watch in a test home (world/staged.ts): each one sets the stage without trouble, and leaves nobody in the hand.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STAGED } from '../shared/staged.ts';
import { inTree } from '../shared/tree.ts';
import { makeLife } from './begin.ts';
import { whereNow } from './life.ts';
import { ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { SECOND } from './state.ts';
import { stage } from './staged.ts';
import { SCORCHED, VISIT, whereInTree } from './tree.ts';

const make = () => {
  const life = makeLife({ now: Date.UTC(2027, 0, 1, 10), seed: 2, place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge', 'beware'] });
  ownerWatches(life, true, 'glade');
  return life;
};

test('every scene stages, one after the other, and nobody is left carried', () => {
  const life = make(), w = life.world;
  for (const name of STAGED.filter((n) => n !== 'sixth')) { // the sixth needs a look drawn first: below
    let a = stage(life, { name, hearts: 6, ...(name === 'ceremony' && { who: w.tree!.next!.who }) }); // the one whose room was made ready just before
    // Your throw waits until it has brought the thing and asked (the page asks again, as here).
    for (let i = 0; !a.ok && name === 'throw' && i < 30; i++) (advance(life, w.now + SECOND), (a = stage(life, { name, hearts: 6 })));
    assert.ok(a.ok, `${name}: ${a.ok ? '' : a.why}`);
    advance(life, w.now + 6 * SECOND);
    assert.ok(w.creatures.every((c) => !c.carried), name);
  }
});

test('the tree scenes: scorched out of the fire, a visit to one at home, a seat by the fire', () => {
  const life = make(), w = life.world, [a, b] = w.creatures;
  assert.ok(stage(life, { name: 'scorch' }).ok);
  assert.equal(a.plan?.idea, SCORCHED);
  assert.ok(stage(life, { name: 'visit' }).ok);
  assert.equal(b.plan?.idea, VISIT);
  advance(life, w.now + 10 * SECOND);
  assert.equal(whereInTree(w, a), 'home');
  assert.equal(whereInTree(w, b), 'visit');
  assert.ok(stage(life, { name: 'fire' }).ok);
  advance(life, w.now + 8 * SECOND);
  assert.ok(inTree(whereNow(a, w.now).at.x));
  assert.equal(whereInTree(w, a), 'fire');
});

test('a heart moment only plays while you are looking', () => {
  const life = make();
  ownerWatches(life, false);
  assert.equal(stage(life, { name: 'heart', hearts: 4 }).ok, false);
});

test('a scene in the glade fetches its creature out of the tree', () => {
  const life = make(), c = life.world.creatures[0];
  assert.ok(stage(life, { name: 'fire' }).ok);
  assert.ok(stage(life, { name: 'heart', hearts: 10 }).ok);
  assert.ok(!inTree(c.at.x));
});

test('heart 6 in a test home: the look is ordered from the pretend model first, then the scene plays the moment and the wrapping up', () => {
  const life = make(), w = life.world, c = w.creatures[0];
  assert.match((stage(life, { name: 'sixth' }) as { why: string }).why, /--practice-forms/);
  assert.match((stage(life, { name: 'sixth' }, true) as { why: string }).why, /being drawn/);
  assert.ok(w.forms?.order?.sixth);
  // What the tailor would bring back: a look, looked at.
  w.forms!.order = null;
  w.forms!.sixth![c.id] = 'ready';
  w.forms!.waiting = { [c.id]: { id: 'look-6', record: c.record, looked: { by: 'opus', at: 1 } } };
  assert.ok(stage(life, { name: 'sixth' }, true).ok);
  assert.equal(c.plan?.idea, 'its heart filled');
  assert.equal(w.forms!.turning?.who, c.id);
});

test('the thought scenes at nine hearts: going to the water, a wish with a quarrel', async () => {
  const { mindOf } = await import('./mind.ts');
  const life = make(), w = life.world, c = w.creatures[0];
  assert.ok(stage(life, { name: 'thought-going' }).ok);
  advance(life, w.now + SECOND);
  assert.deepEqual([mindOf(life, c)?.kind, mindOf(life, c)?.sign], ['go', 'water']);
  assert.ok(stage(life, { name: 'thought-wish' }).ok);
  advance(life, w.now + 2 * SECOND);
  const m = mindOf(life, c);
  assert.equal(m?.kind, 'wish');
  assert.equal(m?.of, c.wish?.thing);
  assert.equal(m?.cross, w.creatures[1].id);
});

test('the scenes of seven hearts start in a home played in for a while, where nothing lies about any more (B29)', () => {
  const life = make(), w = life.world;
  for (const t of w.things) if (t.at) (delete t.at, (t.in = 'owner')); // eaten, kept in rooms, in your basket
  for (const name of ['forgets', 'right-at-last', 'remembers', 'tells'] as const) {
    const a = stage(life, { name });
    assert.ok(a.ok, `${name}: ${a.ok ? '' : a.why}`);
  }
  // And the old answer comes right at last: it says so, and is proud.
  stage(life, { name: 'right-at-last' });
  const c = w.creatures[0], did = new Set<string>();
  for (let i = 0; i < 50; i++) (advance(life, w.now + SECOND / 2), c.act && did.add(c.act.do));
  assert.ok(did.has('think') && did.has('say') && did.has('dance'), [...did].join(','));
});
