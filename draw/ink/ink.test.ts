import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHAPES, SURFACES } from '../../shared/creature.ts';
import { LIGHT, bakeLamps, SURFACE_LOOK, Sharpness, Still, area, closedCurve, colourOf, house, hourLook, inside, inStudioLight, lch, lightHour, lightLamps, oval, roughen, sketch, star, strip, toLch } from './index.ts';
import { Ribbon } from './ribbon.ts';
import { toSurface } from './surface.ts';

const near = (a: number, b: number, by = 1e-3) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const finite = (list: ArrayLike<number>) => assert.ok(Array.from(list).every(Number.isFinite));

test('every surface that a record may name has a look', () => {
  assert.deepEqual(Object.keys(SURFACE_LOOK).sort(), [...SURFACES].sort());
  assert.ok(SHAPES.length); // the other lists are checked where they are drawn
});
test('outlines go round against the clock, also when their edge is rough', () => {
  const leaf = strip([0.05, 0.2, 0], 0.8, { tip: 'point' });
  for (const o of [leaf, star(0, 0, 1), closedCurve([[0, 1], [1, 0], [0, -1], [-1, 0]]), ...(['tufts', 'billows', 'facets'] as const).map((e) => roughen(oval(0, 0, 0.5, 0.4), e, 0.04, 3))]) {
    assert.ok(area(o) > 0);
    finite(o.flat());
  }
});
test('a surface covers its outline and leans outwards at the edge', () => {
  const o = oval(0, 0, 0.5, 0.3);
  const s = toSurface(o);
  let covered = 0;
  for (let i = 0; i < s.triangles.length; i += 3) covered += Math.abs(area([0, 1, 2].map((k) => s.points[s.triangles[i + k]])));
  near(covered, area(o), 0.01);
  s.points.slice(0, s.rim).forEach(([x], i) => Math.abs(x) > 0.3 && assert.equal(Math.sign(s.slope[i][0]), Math.sign(x)));
  assert.ok(s.points.slice(s.rim).every(([x, y]) => inside(o, x, y)));
});
test('a ribbon takes what hangs on it along', () => {
  const r = new Ribbon(1, 2).lay(1, 1, 90); // lies on its side, to the right
  const p = r.at(0.2, 0.5);
  near(p.x, 1.5);
  near(p.y, 0.8);
  near(p.angle, Math.PI / 2);
});
test('colours stay in the house style', () => {
  for (const c of ['#000000', '#ffffff', '#ff0000', '#0000ff']) {
    const [L, C] = toLch(house(colourOf(c)));
    assert.ok(L > 0.4 && L < 0.94 && C < 0.17, c);
  }
  near(toLch(lch(0.6, 0.1, 140))[2], 140, 0.5);
});
test('the day goes round without a jump, and can light everything', () => {
  for (let h = 0; h < 24; h += 0.05) {
    const [a, b] = [hourLook(h), hourLook(h + 0.05)];
    near(a.fill, b.fill, 0.02);
    a.sunColor.forEach((v, i) => near(v, b.sunColor[i], 0.06));
  }
  assert.deepEqual(hourLook(0), hourLook(24));
  lightHour(12);
  lightLamps([{ x: 1, y: 2, z: 3, reach: 4, color: [1, 1, 1] }]);
  const before = JSON.stringify(LIGHT);
  inStudioLight(() => assert.equal(LIGHT.uLampColor.value[0].x, 0));
  assert.equal(JSON.stringify(LIGHT), before);
});
test('many still drawings become one mesh', () => {
  const stone = sketch([{ outline: oval(0, 0.1, 0.2, 0.1), color: [0.5, 0.5, 0.5], surface: 'stone' }]);
  finite(stone.positions);
  const one = stone.positions.length / 3;
  const { attributes, index } = new Still().add(stone, { x: 0, y: 0, z: 0 }).add(stone, { x: 1, y: 0, z: 1, flip: true, size: 2 }).mesh().geometry;
  assert.equal(attributes.position.count, one * 2);
  assert.ok(Math.max(...index!.array) < one * 2);
  assert.ok(index!.array[0] >= one, 'the nearest comes first');
});
test('a slow machine gets fewer pixels, but never too few', () => {
  const s = new Sharpness(2);
  let changes = 0;
  for (let i = 0; i < 3000; i++) if (s.watch(1 / 20)) changes++;
  assert.ok(changes > 2);
  assert.equal(s.now, 0.75);
  const quick = new Sharpness(2);
  for (let i = 0; i < 3000; i++) assert.ok(!quick.watch(1 / 60));
});

test('lamps that stand still: any number of them, bright near by and dark far away', () => {
  bakeLamps(Array.from({ length: 20 }, (_, i) => ({ x: -9.5 + i, y: 2, z: 0, reach: 3, color: [1, 0.5, 0.2] })));
  const { data, width, height } = LIGHT.uGlowMap.value!.image as { data: Uint16Array; width: number; height: number };
  const red = (x: number, y: number, z: number) => data[4 * (Math.floor(((x + 17) / 34) * width) + width * (Math.floor(((y + 0.5) / 9) * height) + height * Math.floor(((z + 6.5) / 11) * 40)))];
  assert.ok(red(0, 2, 0) > red(0, 0.4, 0) && red(0, 0.4, 0) > 0 && red(16, 2, 0) === 0);
  bakeLamps([]);
  assert.equal(LIGHT.uGlowMap.value, null);
});
