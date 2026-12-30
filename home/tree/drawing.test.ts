// Its drawing of you, on its wall from eight hearts (I46): every creature draws you its own way, and always the same way.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { CreatureRecord } from '../../shared/creature.ts';
import { must } from '../../shared/check.ts';
import { DRAWN_FROM, drawsYou, pictureShapes } from './hollow/drawing-of-you.ts';

const record = (name: string) => must(CreatureRecord, JSON.parse(fs.readFileSync(new URL(`../../shared/examples/creatures/${name}.json`, import.meta.url), 'utf8')).record, name);
const beware = record('beware'), steepwell = record('steepwell');

test('it hangs there from eight hearts with you, not before', () => {
  assert.equal(DRAWN_FROM, 8);
  assert.deepEqual([0, 3, 7, 7.9, 8, 8.4, 9, 10].map(drawsYou), [false, false, false, false, true, true, true, true]);
});

test('the same creature draws you the same way every time', () => {
  assert.deepEqual(pictureShapes('beware', beware), pictureShapes('beware', beware));
});

test('two creatures draw you differently, each in its own colours', () => {
  const a = JSON.stringify(pictureShapes('beware', beware)), b = JSON.stringify(pictureShapes('steepwell', steepwell));
  assert.notEqual(a, b);
  // and the same record under another id is still another drawing: the dice are its id
  assert.notEqual(a, JSON.stringify(pictureShapes('beware-2', beware)));
  // over a few dozen ids the pictures really differ in what they show, not only a little in where the lines go
  const kinds = new Set(Array.from({ length: 40 }, (_, i) => pictureShapes(`c${i}`, beware)).map((s) => `${s.length} ${s[0].over!.length}`));
  assert.ok(kinds.size >= 6, `only ${kinds.size} kinds of picture`);
});
