// The pages for choosing (home/choose/): every candidate has its own number and name, and every new picture is for a sign there is.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AIMS } from '../../shared/messages.ts';
import { DESIGNS } from '../choose/designs.ts';
import { overtones, RECIPES } from '../choose/engine.ts';

test('candidate voices can be told apart by number and name', () => {
  assert.ok(RECIPES.length >= 12 && RECIPES.length <= 20);
  assert.equal(new Set(RECIPES.map((r) => r.id)).size, RECIPES.length);
  assert.equal(new Set(RECIPES.map((r) => r.name)).size, RECIPES.length);
});

test('a vowel has sound in it at every pitch', () => {
  for (const hz of [80, 440, 3200])
    for (const loud of overtones(hz, 'i', { size: 1.7, width: 100, tilt: 1 })) assert.ok(Number.isFinite(loud) && loud > 0);
});

test('new pictures are for signs that exist, three or four each when the owner is to choose among them', () => {
  for (const [sign, designs] of Object.entries(DESIGNS)) {
    assert.ok((AIMS as readonly string[]).includes(sign), sign);
    assert.ok(designs.length >= 3 && designs.length <= 4, sign);
  }
});
