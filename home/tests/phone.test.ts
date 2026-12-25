import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import { build } from '../../draw/body/build.ts';
import { CreatureDrawing } from '../../draw/paint/creature.ts';
import { must } from '../../shared/check.ts';
import { CreatureRecord } from '../../shared/creature.ts';
import { Place, areasOf, onlyArea } from '../../shared/place.ts';
import { buildCave } from '../scenery/cave.ts';
import { buildGlade } from '../scenery/glade.ts';
import type { Built } from '../scenery/glade.ts';
import { paintFor } from '../scenery/season.ts';
import { loadPlace } from '../../world/begin.ts';
import { Eye } from '../eye.ts';
import { atMost } from '../pace.ts';

const eye = () => {
  const e = new Eye();
  e.place(loadPlace('home/places/glade-deep.json'));
  e.shape(400, 800);
  return e;
};
/** Seconds go by, in frames of a sixtieth. */
const wait = (e: Eye, seconds: number) => { for (let i = 0; i < seconds * 60; i++) e.update(1 / 60, null); };

test('a finger takes the picture with it at once; the mouse glides after as before', () => {
  const [finger, mouse] = [eye(), eye()];
  finger.pan(-0.1, 0, true);
  mouse.pan(-0.1, 0);
  assert.ok(finger.wants.x > 0);
  assert.equal(finger.is.x, finger.wants.x);
  assert.equal(mouse.is.x, 0);
});
test('a swipe carries on, slows down and stops', () => {
  const e = eye();
  e.fling(-1.5, 0);
  wait(e, 0.3);
  const early = e.is.x;
  assert.ok(early > 0);
  wait(e, 3);
  const all = e.is.x;
  assert.ok(all > early);
  wait(e, 1);
  assert.equal(e.is.x, all);
});
test('a finger on the glass, or going somewhere else, ends a swipe', () => {
  for (const end of [(e: Eye) => e.stop(), (e: Eye) => e.show(0, 0.8, 8), (e: Eye) => e.follow('somebody')]) {
    const e = eye();
    e.fling(-1.5, 0);
    wait(e, 0.1);
    end(e);
    const x = e.wants.x;
    wait(e, 1);
    assert.equal(e.wants.x, x);
  }
});

/** How many of the screen's frames are drawn in one second. */
const drawn = (screen: number, jitter = 0) => {
  const due = atMost(60);
  let n = 0;
  for (let i = 0; i < screen; i++) n += Number(due((i * 1000) / screen + (i % 2 ? jitter : -jitter)));
  return n;
};
test('at most 60 pictures a second, and none lost on a screen of 60', () => {
  assert.equal(drawn(60), 60);
  assert.equal(drawn(60, 1.5), 60);
  assert.equal(drawn(120), 60);
  assert.equal(drawn(120, 1), 60);
  assert.equal(drawn(30), 30);
});

// The page asks the graphics for `flat` values from the first corner of a triangle instead of the last (page.ts). That
// changes nothing in the picture only as long as all three corners of every triangle carry the same ones.
test('the three corners of every triangle agree about what kind of surface it is', () => {
  const read = (name: string) => JSON.parse(fs.readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8'));
  const place = must(Place, read('home/places/glade-deep.json'), 'the deep glade');
  paintFor('winter');
  const scenery = areasOf(place).flatMap((area, i) => {
    const steps = (i ? buildCave : buildGlade)(onlyArea(place, area)) as Generator<void, Built> | Built;
    if (!('next' in steps)) return steps.still;
    let step = steps.next();
    while (!step.done) step = steps.next();
    return step.value.still;
  });
  const creatures = fs.readdirSync(new URL('../../shared/examples/creatures', import.meta.url)).map((file) => {
    const built = build(must(CreatureRecord, read(`shared/examples/creatures/${file}`).record, file));
    return new CreatureDrawing(built).drawing.mesh;
  });
  let triangles = 0;
  for (const { geometry } of [...scenery, ...creatures]) {
    const index = geometry.index!.array, surface = geometry.getAttribute('aSurface').array, rest = geometry.getAttribute('aRest').array;
    for (let i = 0; i < index.length; i += 3, triangles++) {
      const [a, ...others] = [index[i], index[i + 1], index[i + 2]];
      for (const b of others) {
        for (let k = 0; k < 4; k++) assert.equal(surface[4 * b + k], surface[4 * a + k]);
        assert.equal(rest[4 * b + 3], rest[4 * a + 3]);
      }
    }
  }
  assert.ok(triangles > 100_000);
});
