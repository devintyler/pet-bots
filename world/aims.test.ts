// What somebody has in mind when it sets off: true, and not so often that nobody looks any more.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { Act } from '../shared/messages.ts';
import { makeLife } from './begin.ts';
import { rollScene } from './dice/roll.ts';
import type { Life } from './life.ts';
import { ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { startScene } from './scenes.ts';
import { MINUTE, SECOND } from './state.ts';
import type { Step } from './state.ts';

const make = (seed = 3, scenes = false): Life => {
  const life = makeLife({ now: Date.UTC(2027, 0, 1, 10), seed, place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge', 'beware'] });
  let n = 0;
  if (scenes) life.onScene = (s) => void startScene(life, rollScene(s, ++n));
  ownerWatches(life, true, 'glade');
  return life;
};
const acts = (life: Life): Act[] => life.news.flatMap((n) => (n.kind === 'act' ? [n.act] : []));
/** Sends steepwell from the pond on a way of its own, and gives the act of the first long walk. */
function sets(steps: Step[]): Act | undefined {
  const life = make(), [c, ...others] = life.world.creatures;
  // The others stand about in the glade, not wherever the dice have put them: in the cave they are nobody to walk to.
  others.forEach((o, i) => Object.assign(o, { at: { patch: 'glade', x: i * 1.5, z: 0.6 }, act: null, plan: null, freeAt: life.world.now + 60 * SECOND }));
  Object.assign(c, { at: { patch: 'glade', x: -7.5, z: 0.4 }, act: null, plan: { idea: 'x', steps }, freeAt: life.world.now });
  advance(life, life.world.now + 2 * SECOND);
  return acts(life).find((a) => a.who === c.id && a.path.length);
}

test('it thinks of what it is going to do, or to whom, or where', () => {
  const thing = make().world.things[0].id;
  assert.deepEqual(sets([{ do: 'go', to: 'middle' }, { do: 'dance' }])?.aim, { sign: 'dance' });
  assert.deepEqual(sets([{ do: 'go', to: 'nest' }, { do: 'look' }])?.aim, { sign: 'nest' });
  assert.deepEqual(sets([{ do: 'go', to: 'moss-bed' }, { do: 'sit' }])?.aim, { sign: 'bed' });
  assert.deepEqual(sets([{ do: 'go', to: 'middle' }, { do: 'look' }, { do: 'go', to: 'gate' }, { do: 'nap' }])?.aim, { sign: 'stroll' }, 'one way at a time');
  assert.equal(sets([{ do: 'hug', to: 'beware' }])?.aim?.to, 'beware');
  assert.equal(sets([{ do: 'hug', to: 'beware' }])?.aim?.sign, 'love');
  const take = sets([{ do: 'take', to: thing }]);
  assert.ok(!take || take.aim === undefined || take.aim.to === thing);
});
test('only on long ways, and not all the time', () => {
  let said = 0, ways = 0; // of the very long ways, over the three homes: in one home there are too few to judge by
  for (const seed of [1, 2, 3]) {
    const life = make(seed, true), minutes = 30;
    advance(life, life.world.now + minutes * MINUTE);
    const all = acts(life), aims = all.filter((a) => a.aim), long = all.filter((a) => a.arrives - a.starts > 9000);
    for (const a of aims) must(Act, JSON.parse(JSON.stringify(a)), 'act');
    assert.ok(aims.every((a) => a.path.length > 1));
    const rate = aims.length / minutes / 3;
    assert.ok(rate > 0.1 && rate < 2.2, `${rate.toFixed(2)} a minute for each of them`);
    said += long.filter((a) => a.aim).length;
    ways += long.length;
    for (const id of life.world.creatures.map((c) => c.id)) {
      const mine = aims.filter((a) => a.who === id);
      mine.forEach((a, i) => i && assert.ok(a.starts - mine[i - 1].starts >= 18 * SECOND));
    }
  }
  assert.ok(said > ways * 0.6, `most of the very long ways say what they are for: ${said} of ${ways}`);
});
