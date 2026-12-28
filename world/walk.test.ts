// Walking: nobody may be left unable to move because of where they stand.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canStand } from '../shared/place.ts';
import type { Place, Spot } from '../shared/place.ts';
import { loadPlace } from './begin.ts';
import { findPath, freeSpot } from './walk.ts';

/** A spot well inside a patch: the standable point of a coarse grid that is farthest from the edges' own points. */
function middleOf(place: Place, patchId: string): Spot | null {
  const p = place.patches.find((q) => q.id === patchId)!;
  const xs = p.corners.map((c) => c.x), zs = p.corners.map((c) => c.z);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const s = { patch: patchId, x: cx, z: cz };
  return canStand(place, s) ? s : null;
}

for (const file of ['home/places/glade-deep.json', 'home/places/glade.json']) {
  test(`a way is found from every spot on every edge of ${file}`, () => {
    const place = loadPlace(file);
    const stuck: string[] = [];
    let tried = 0;
    for (const p of place.patches) {
      const to = middleOf(place, p.id);
      if (!to) continue;
      p.corners.forEach((a, i) => {
        const b = p.corners[(i + 1) % p.corners.length];
        for (const k of [0.1, 0.25, 0.5, 0.75, 0.9]) {
          const from = { patch: p.id, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
          if (!canStand(place, from)) continue;
          if (!canStand(place, to) || !findPath(place, to, freeSpot(place, to, []))) continue;
          tried++;
          if (!findPath(place, from, to)) stuck.push(`${p.id} ${from.x.toFixed(2)},${from.z.toFixed(2)}`);
        }
      });
    }
    assert.ok(tried > 20, 'the sampling found spots');
    assert.deepEqual(stuck, [], `${stuck.length} of ${tried} edge spots have no way to the middle`);
  });
}

test('somebody dropped outside the ground lands a little inside, and can walk from there', () => {
  const place = loadPlace('home/places/glade-deep.json');
  for (const p of place.patches) {
    const to = middleOf(place, p.id);
    if (!to) continue;
    const drop = freeSpot(place, { patch: p.id, x: p.corners[0].x - 3, z: p.corners[0].z - 3 }, []);
    assert.ok(canStand(place, drop));
    assert.ok(findPath(place, drop, to), `${p.id}: no way from where a drop lands`);
  }
});
