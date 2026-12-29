// Stroked or brushed it holds still, and afterwards goes on with what it was doing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Act } from '../shared/messages.ts';
import { makeLife } from './begin.ts';
import { brush, dirtSeen } from './care.ts';
import { rollScene } from './dice/roll.ts';
import { whereNow, walking } from './life.ts';
import type { Life } from './life.ts';
import { letGoOf, ownerWatches, pet } from './owner.ts';
import { advance } from './run.ts';
import { startScene } from './scenes.ts';
import { MINUTE, SECOND } from './state.ts';
import type { Creature } from './state.ts';

/** `hearts`: a creature with fewer than three is shy of you (shy.ts), and the others with three are jealous when you stroke somebody. */
const make = (seed = 1, creatures = ['steepwell', 'selvedge', 'beware'], hearts = 3) => makeLife({ hearts, now: Date.UTC(2027, 0, 1, 9), seed, place: 'home/places/glade-deep.json', creatures });
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
const acts = (life: Life, who: string): Act[] => life.news.flatMap((n) => (n.kind === 'act' && n.act.who === who ? [n.act] : []));
/** On its way to a spot far off, where it wants to sit down. */
function setsOff(life: Life, c: Creature): void {
  c.at = { patch: 'glade', x: -1, z: 0.6 };
  Object.assign(c, { act: null, stance: 'stand', owed: null, plan: { idea: 'stroll', steps: [{ do: 'go', at: { patch: 'glade', x: 6, z: 0.9 } }, { do: 'sit', stay: 5 }] }, freeAt: life.world.now });
  run(life, 1500);
  assert.ok(walking(c, life.world.now));
}
/** As the page does it: again and again, for so long. Gives how far it was from where it stood. */
function strokes(life: Life, c: Creature, how: 'pet' | 'brush', seconds: number): number {
  let from: { x: number; z: number } | null = null, far = 0;
  const every = how === 'pet' ? 2500 : 550;
  for (let t = 0; t < seconds * SECOND; t += every) {
    how === 'pet' ? pet(life, c.id) : brush(life, c.id);
    for (let k = 0; k < 5; k++) {
      const { at } = whereNow(c, life.world.now);
      from ??= at;
      far = Math.max(far, Math.hypot(at.x - from.x, at.z - from.z));
      run(life, every / 5);
    }
  }
  return far;
}

test('it walks nowhere while it is stroked or brushed, however long, and then gets to where it was going', () => {
  for (const how of ['pet', 'brush'] as const) {
    const life = make(3, ['steepwell']), [c] = life.world.creatures;
    run(life, 5 * SECOND);
    setsOff(life, c);
    c.dirt = how === 'brush' ? 1 : 0;
    assert.equal(strokes(life, c, how, how === 'pet' ? 25 : 3), 0, how);
    life.news = [];
    assert.ok(letGoOf(life, c.id).ok);
    run(life, 25 * SECOND);
    const did = acts(life, c.id);
    assert.equal(did[0].do, 'look', 'one more look at you');
    const way = did.find((a) => a.path.length);
    assert.ok(way && Math.abs(way.path.at(-1)!.x - 6) < 0.3, `${how}: it goes on to where it wanted`);
    assert.ok(did.some((a) => a.do === 'sit'));
  }
});
test('if nobody says that the hand is gone, a few seconds are enough', () => {
  const life = make(3, ['steepwell']), [c] = life.world.creatures;
  run(life, 5 * SECOND);
  setsOff(life, c);
  pet(life, c.id);
  run(life, 3 * SECOND);
  assert.ok(!walking(c, life.world.now) && c.act!.do === 'patted');
  run(life, 4 * SECOND);
  assert.ok(!c.enjoys && c.act!.do !== 'patted');
});
test('one long act instead of many short ones, so that it does not start anew with every stroke', () => {
  const life = make(3, ['steepwell']), [c] = life.world.creatures;
  run(life, 5 * SECOND);
  c.dirt = 1;
  life.news = [];
  strokes(life, c, 'brush', 3);
  assert.equal(acts(life, c.id).filter((a) => a.do === 'patted').length, 1);
});
test('in a scene the others wait for it, and the scene is still played to its end', () => {
  let held = 0, dawdled = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const life = make(seed, undefined, 0), { world: w } = life;
    life.onScene = (s) => void startScene(life, rollScene(s, seed));
    ownerWatches(life, true);
    for (let i = 0; i < 6000 && !(w.playing && w.playing.cast.some((id) => walking(life.creature(id)!, w.now))); i++) run(life, 100);
    const c = w.playing!.cast.map((id) => life.creature(id)!).find((x) => walking(x, w.now))!, { number } = w.playing!;
    life.onScene = null;
    c.fond.points = 40; // the one that is stroked holds still for it; the others, who have no hearts, are not jealous and stay in the scene
    if (strokes(life, c, 'pet', 10) === 0) held++;
    letGoOf(life, c.id);
    const { next } = w.playing!;
    run(life, 5 * SECOND);
    if (w.playing?.next === next) dawdled++;
    life.events = [];
    run(life, 5 * MINUTE); // the longest of them take about four
    assert.ok(life.events.some((e) => e.kind === 'scene-ended' && e.scene === number && e.works), `seed ${seed}`);
  }
  // About one in six takes a long walk just then, whatever the dice: so three of these twelve may.
  assert.ok(dawdled <= 3, `${dawdled} of 12 went on only much later`);
  assert.ok(held >= 11, `${held} of 12 held still`);
});
test('when the last speck is off it shows that at once, also if one goes on brushing, and then goes on with its plan', () => {
  const life = make(3, ['steepwell']), [c] = life.world.creatures;
  run(life, 5 * SECOND);
  setsOff(life, c);
  c.dirt = 0.5;
  life.news = [];
  strokes(life, c, 'brush', 9);
  assert.equal(dirtSeen(c), 0);
  const did = acts(life, c.id);
  assert.ok(did.some((a) => a.do === 'hop') && did.some((a) => a.do === 'say'), did.map((a) => a.do).join());
  letGoOf(life, c.id);
  run(life, 40 * SECOND);
  assert.ok(acts(life, c.id).some((a) => a.path.length && Math.abs(a.path.at(-1)!.x - 6) < 0.3));
});
test('somebody who cannot stop stroking does not hold up a scene for ever', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const life = make(seed), { world: w } = life;
    let scenes = 0;
    life.onScene = (s) => void startScene(life, rollScene(s, ++scenes));
    w.settings.pace.sceneMinutes = 0.5;
    ownerWatches(life, true);
    for (let i = 0; i < 20 * 60; i++) {
      if (i % 7 === 0) pet(life, 'beware');
      run(life, SECOND);
    }
    // After each one its cast keeps the end for a minute or so (pace.ts), and only then is the next counted.
    assert.ok(scenes >= 3, `seed ${seed}: ${scenes} scenes in twenty minutes`);
  }
});
