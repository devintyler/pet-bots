// The places as drawings, without a graphics card: everything that stands there can be built, in the right colours.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import type { Mesh } from 'three';
import { must } from '../../shared/check.ts';
import { Place, areasOf, onlyArea } from '../../shared/place.ts';
import { buildCave } from '../scenery/cave.ts';
import { buildGlade } from '../scenery/glade.ts';
import type { Built } from '../scenery/glade.ts';
import { GREEN, inSeason, now, paintFor } from '../scenery/season.ts';
import { hourLook } from '../../draw/ink/index.ts';

const place = must(Place, JSON.parse(fs.readFileSync(new URL('../places/glade-deep.json', import.meta.url), 'utf8')), 'the deep glade');
const [glade, cave] = areasOf(place).map((a) => onlyArea(place, a));
const whole = (steps: Generator<void, Built>): Built => {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
};
const numbers = (meshes: Mesh[]) => meshes.flatMap((m) => [...m.geometry.getAttribute('position').array]);

test('the cave stands where creatures walk in it, and has a light of its own at every hour', () => {
  paintFor('summer');
  const built = whole(buildCave(cave)), all = numbers(built.still);
  assert.ok(all.length > 100_000 && all.every(Number.isFinite));
  const { left, right } = place.areas![1];
  for (const l of [...built.lamps, ...built.lanterns]) assert.ok(l.x > left && l.x < right);
  for (let hour = 0; hour <= 24; hour += 3) assert.ok(built.look!(hour).lamps > 1, 'the lanterns burn by day too');
});
test('the glade in winter: white moss, a cooler light, and everything still in its place', () => {
  const summer = [...GREEN.moss];
  paintFor('winter');
  assert.equal(now.season, 'winter');
  assert.ok(Math.min(...GREEN.moss) > 0.75 && Math.min(...summer) < 0.3);
  assert.ok(numbers(whole(buildGlade(glade)).still).every(Number.isFinite));
  const [a, b] = [hourLook(12), inSeason(hourLook(12), 'winter')];
  assert.ok(b.sky[2] / b.sky[0] > a.sky[2] / a.sky[0]);
  paintFor('summer');
});
