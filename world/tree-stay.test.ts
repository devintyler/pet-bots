// In the tree one is in its own room, by the fire at a comfortable distance, or visiting a friend who is in; never in the
// flames, and nobody stands about anywhere else for long: not after being put down, not in a world that was saved and loaded.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TREE, TREE_FIRE, cushionAt, fireAt, inTree } from '../shared/tree.ts';
import { makeLife } from './begin.ts';
import { setHearts } from './bonds.ts';
import { Life, whereNow } from './life.ts';
import { giveName } from './names.ts';
import { drop, ownerWatches, pickUp } from './owner.ts';
import { advance } from './run.ts';
import { MINUTE, SECOND } from './state.ts';
import { SCORCHED, VISIT, roomOf, tendTree, whereInTree } from './tree.ts';

const DEEP = 'home/places/glade-deep.json', all = ['steepwell', 'selvedge', 'beware'];
function make(seed = 1) {
  const life = makeLife({ now: Date.UTC(2027, 0, 1, 10), seed, place: DEEP, creatures: all }), w = life.world;
  for (const c of w.creatures) setHearts(life, c, 4);
  tendTree(life);
  ownerWatches(life, true, 'glade');
  return life;
}
const n = (life: Life) => life.world.tree!.rooms.length;
const putIn = (life: Life, id: string, x: number, z: number) => (pickUp(life, id), drop(life, id, { patch: TREE.area, x, z }));
const middleOfNowhere = (life: Life) => ({ x: fireAt(n(life)).x + 0.4, z: TREE.door - 1.6 }); // between the door and the fire

test('put down in the flames, it is scorched, jumps out of the way, and goes on', () => {
  const life = make(), w = life.world, c = life.creature('steepwell')!, f = fireAt(n(life));
  putIn(life, c.id, f.x + 0.1, f.z);
  assert.equal(c.plan?.idea, SCORCHED);
  assert.equal(c.act?.do, 'startled');
  advance(life, w.now + 4 * SECOND);
  assert.notEqual(whereInTree(w, c), 'flames');
  advance(life, w.now + 20 * SECOND);
  assert.notEqual(c.plan?.idea, SCORCHED, 'and then it goes on');
});

test('put down on its own cushion it stays and sits; put down elsewhere inside it soon picks somewhere or goes out', () => {
  const life = make(), w = life.world, [a, b] = w.creatures, k = w.tree!.rooms.indexOf(roomOf(w, a.id)!);
  putIn(life, a.id, cushionAt(k, n(life)).x, cushionAt(k, n(life)).z);
  const m = middleOfNowhere(life);
  putIn(life, b.id, m.x, m.z);
  advance(life, w.now + 30 * SECOND);
  assert.equal(whereInTree(w, a), 'home');
  const bWhere = inTree(whereNow(b, w.now).at.x) ? whereInTree(w, b) : 'out';
  assert.ok(bWhere !== null && bWhere !== 'flames', `the other one is at home, by the fire, visiting or out (${bWhere})`);
});

test('a visit is to a friend who is in, and ends when the friend goes out', () => {
  const life = make(), w = life.world, [a, b] = w.creatures, k = w.tree!.rooms.indexOf(roomOf(w, a.id)!);
  putIn(life, a.id, cushionAt(k, n(life)).x, cushionAt(k, n(life)).z);
  advance(life, w.now + 2 * SECOND);
  const m = middleOfNowhere(life);
  putIn(life, b.id, m.x, m.z);
  b.plan = { idea: VISIT, about: a.id, steps: [{ do: 'wait', stay: 60 }] };
  advance(life, w.now + SECOND);
  assert.equal(b.plan?.about, a.id, 'a is in: the visit goes on');
  a.at = { patch: 'glade', x: 0, z: 0 }; // a goes out
  Object.assign(a, { act: null, plan: null });
  advance(life, w.now + 2 * SECOND);
  assert.ok(b.plan?.idea !== VISIT || b.plan.about !== a.id, 'nobody visits an empty room');
});

test('over hours, by day: nobody is in the flames, and nobody stands about inside for long', () => {
  for (const seed of [1, 2, 3]) {
    const life = make(seed), w = life.world, about = new Map<string, number>();
    let fire = 0, visits = 0;
    for (let t = 0; t < 4 * 60 * 6; t++) {
      advance(life, w.now + 10 * SECOND);
      for (const c of w.creatures) {
        if (!inTree(whereNow(c, w.now).at.x) || c.carried) continue;
        const where = whereInTree(w, c);
        if (c.plan?.idea !== SCORCHED) assert.notEqual(where, 'flames', `${c.id} in the flames`);
        if (where === 'fire') fire++;
        if (where === 'visit') visits++;
        const walking = c.act?.do === 'go' && c.act.ends > w.now;
        if (where || walking) about.delete(c.id);
        else {
          about.set(c.id, (about.get(c.id) ?? 0) + 10);
          assert.ok(about.get(c.id)! <= 30, `${c.id} stands about inside for ${about.get(c.id)} s`);
        }
      }
    }
    assert.ok(fire > 0, `somebody sat by the fire (seed ${seed})`);
    void visits; // visits need a friend at home just then: not every morning has one
  }
});

test('a world saved with somebody standing about in the tree: after loading, it soon picks somewhere or goes out', () => {
  const life = make(), m = middleOfNowhere(life), c = life.creature('selvedge')!;
  putIn(life, c.id, m.x, m.z);
  c.plan = { idea: 'stands there', steps: [{ do: 'wait', stay: 600 }] };
  const loaded = new Life(JSON.parse(JSON.stringify(life.world)));
  const d = loaded.creature('selvedge')!;
  advance(loaded, loaded.world.now + 25 * SECOND);
  const where = inTree(whereNow(d, loaded.world.now).at.x) ? whereInTree(loaded.world, d) : 'out';
  assert.ok(where !== null || (d.act?.do === 'go' && d.act.ends > loaded.world.now), `it is somewhere it may be (${where})`);
});

test('the fire can be named, and its name is said', () => {
  const life = make();
  assert.ok(giveName(life, TREE_FIRE, 'Ember').ok);
  assert.equal(life.nameOf(TREE_FIRE), 'Ember');
  assert.ok(life.spotOf(TREE_FIRE));
  void MINUTE;
});
