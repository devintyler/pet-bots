// A wave at somebody who is busy (acts.ts): it must not cost them what they were doing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { perform } from './acts.ts';
import { makeLife } from './begin.ts';
import { ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { SECOND } from './state.ts';

function two(seed = 1) {
  const life = makeLife({ now: Date.UTC(2027, 0, 1, 9), seed, place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge', 'beware'] });
  ownerWatches(life, true);
  advance(life, life.world.now + 30 * SECOND);
  const [a, b] = life.world.creatures;
  life.world.creatures.forEach((c, i) => Object.assign(c, { at: { patch: 'glade', x: -2 + i * 1.2, z: 0.6 }, act: null, plan: null, owed: null, stance: 'stand', freeAt: life.world.now + 600 * SECOND }));
  return { life, a, b };
}

test('a wave from habit does not break off what the other is making', () => {
  const { life, a, b } = two();
  assert.equal(perform(life, b, { do: 'make', words: 'a small boat', about: 'boat' }, 'habit'), 'done');
  const mine = b.act!;
  assert.equal(mine.do, 'make');
  const waves = perform(life, a, { do: 'wave', to: b.id }, 'habit');
  assert.ok(waves === 'done' || waves === 'cannot');
  assert.equal(b.act, mine, 'it is still making');
  assert.ok(life.world.later.some((l) => l.kind === 'made' && l.who === b.id), 'and what it makes is still to come');
});
