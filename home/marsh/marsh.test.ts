// The marshmallow samples without a picture: every ending plays to its end in order, with and without a friend and for
// every version picked; the owner's tap ends it as saved; picks go to the server in the one shape it keeps.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acceptable } from '../tools/choose-server.ts';
import { Marks, TOPICS } from './choices.ts';
import { toastColour } from '../toasting/stick.ts';
import { ENDINGS, FIRST, MOVES, PICKED, lengthOf, plan, rescue } from '../../shared/toasting.ts';
import type { Choices, Step } from '../../shared/toasting.ts';

/** Every combination of versions, one topic at a time against the first versions, and all the last ones together. */
const variants: Choices[] = [FIRST, ...TOPICS.flatMap((t) => t.versions.map((v) => ({ ...FIRST, [t.id]: v.id }) as Choices)), Object.fromEntries(TOPICS.map((t) => [t.id, t.versions.at(-1)!.id])) as Choices];
const kinds = (steps: Step[]) => steps.map((s) => s.do);

test('every ending, with and without a friend, in every version: in order of time, and over at its end', () => {
  for (const ending of ENDINGS)
    for (const friend of [true, false])
      for (const c of variants) {
        const steps = plan(ending, friend, c), name = `${ending} ${friend ? 'with' : 'without'} a friend ${JSON.stringify(c)}`;
        steps.forEach((s, i) => i && assert.ok(s.at >= steps[i - 1].at, name));
        assert.equal(steps.at(-1)!.do, 'end', name);
        assert.equal(kinds(steps).filter((k) => k === 'end').length, 1, name);
        assert.ok(lengthOf(steps) > 12 && lengthOf(steps) < 24, `${name}: about 18 seconds`);
        assert.equal(steps[0].do, 'appear', name);
        for (const s of steps) if (s.do === 'move') assert.ok(MOVES.includes(s.move), s.move);
        if (!friend) assert.ok(!steps.some((s) => 'who' in s && s.who === 'friend'), `${name}: nobody else`);
        // what each ending is (docs/notes/marshmallow.md)
        const bites = steps.filter((s) => s.do === 'bite');
        if (ending === 'golden') {
          assert.ok(!kinds(steps).includes('catch'), name);
          assert.deepEqual(bites.map((b) => b.left), [0.62, 0.28, 0], `${name}: eaten in three bites`);
          assert.ok(steps.some((s) => s.do === 'move' && s.move === 'wiggle'), `${name}: a happy wiggle`);
        }
        if (ending === 'saved') {
          assert.ok(kinds(steps).indexOf('catch') < kinds(steps).indexOf('out'), name);
          assert.equal(bites.at(-1)!.left, 0, `${name}: the black one is eaten`);
          assert.ok(steps.some((s) => s.do === 'move' && s.move === 'yuck'), `${name}: and a face pulled`);
          if (friend) assert.ok(steps.some((s) => s.do === 'move' && s.who === 'friend' && s.move === 'help'), `${name}: the friend helps`);
        }
        if (ending === 'lost') {
          assert.ok(kinds(steps).includes('drop') && !bites.length, `${name}: into the fire, nothing eaten`);
          assert.ok(steps.some((s) => s.do === 'move' && s.move === 'sad'), `${name}: a sad look`);
        }
        // alone, the owner may tap the flame while it burns, and only then
        const taps = steps.filter((s): s is Extract<Step, { do: 'tap-help' }> => s.do === 'tap-help');
        if (ending === 'golden' || friend) assert.ok(!taps.some((s) => s.on), `${name}: no tap asked for`);
        else assert.deepEqual(taps.map((s) => s.on), [true, false], name);
      }
});

test('a tap on the flame puts it out at once, and it ends as saved, with a thank you', () => {
  const steps = rescue(12.5);
  assert.equal(steps[0].at, 12.5);
  assert.ok(steps[0].do === 'flame' && steps[0].to === 0);
  assert.ok(steps.some((s) => s.do === 'move' && s.move === 'thanks'));
  assert.equal(steps.filter((s) => s.do === 'bite').at(-1)!.do === 'bite' && (steps.filter((s) => s.do === 'bite').at(-1) as { left: number }).left, 0);
  assert.equal(steps.at(-1)!.do, 'end');
});

test('two or three versions of each matter of taste, one for each part of the choices', () => {
  assert.deepEqual(TOPICS.map((t) => t.id).sort(), Object.keys(FIRST).sort());
  for (const t of TOPICS) {
    assert.ok(t.versions.length >= 2 && t.versions.length <= 3, t.id);
    assert.deepEqual(t.versions.map((v) => v.id), ['A', 'B', 'C'].slice(0, t.versions.length), t.id);
  }
});

test('the picks: what the owner picked where nothing is picked here; sent with their names, in the shape the server keeps', () => {
  const marks = new Marks(); // no localStorage here: it keeps them in memory only
  assert.deepEqual(marks.choices(), PICKED);
  marks.pick('help', 'B');
  marks.text('sound', 'quieter please');
  marks.text('overall', 'lovely');
  assert.equal(marks.choices().help, 'B');
  const sent = marks.sending();
  assert.deepEqual(sent.help, { name: 'How the friend helps', pick: 'B. One big puff' });
  assert.deepEqual(sent.sound, { name: 'The sounds', text: 'quieter please' });
  assert.ok(acceptable({ page: 'marsh', marks: sent }));
  assert.ok(!acceptable({ page: 'signs', marks: sent }), 'another page');
  assert.ok(!acceptable({ page: 'marsh', marks: { a: { b: { c: 'deep' } } } }), 'nothing nested');
  assert.ok(!acceptable({ page: 'marsh', marks: ['a'] }));
});

test('a marshmallow gets darker all the way from white to burnt', () => {
  const light = (l: number) => {
    const [r, g, b] = toastColour(l);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (let l = 0.05; l <= 1; l += 0.05) assert.ok(light(l) < light(l - 0.05) + 1e-9, String(l));
});
