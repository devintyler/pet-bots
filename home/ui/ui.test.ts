// What can be said of the interface without a page: which look it wears, how things grow, and that secondary sounds go by one level.
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { pop, push, sprigs, swing, way } from './paint.ts';
import { opens } from './pieces.ts';
import { SECONDARY, UiSounds, pitch, trimOf } from './sound.ts';
import { LOOKS, lookAt } from './themes.ts';
import { arch, boardShape, widened } from './tree-wood.ts';

test('the look goes by the hour, and in the cave it is always the cave', () => {
  assert.deepEqual([3, 6, 12, 19.4, 19.5, 23.9].map((h) => lookAt(h, false)), ['night', 'day', 'day', 'day', 'night', 'night']);
  assert.equal(lookAt(12, true), 'cave');
});
test('a vine goes through its points and keeps its leaves when it is laid out again', () => {
  const steps = way([[0, 0], [60, 20], [90, 80]]);
  assert.deepEqual([steps[0].slice(0, 2), steps.at(-1)!.slice(0, 2)], [[0, 0], [90, 80]]);
  assert.ok(steps.some(([x, y]) => Math.hypot(x - 60, y - 20) < 0.01));
  assert.deepEqual(sprigs(steps, 3, 8), sprigs(steps, 3, 8));
});
test('what grows ends at its full size; a pushed leaf comes to rest, so that nothing has to be drawn any more', () => {
  assert.deepEqual([pop(0), pop(1), pop(9)], [0, 1, 1]);
  const leaf = { x: 10, y: 10, ang: 0, vel: 0 };
  assert.equal(push([leaf], 200, 10, 48, 1), 0);
  assert.equal(push([leaf], 5, 10, 48, 1), 1);
  let frames = 0;
  while (swing(leaf, 1 / 60)) assert.ok(++frames < 600);
  assert.ok(frames > 10);
});
test('the bud opens slowly and arrives', () => {
  let open = 0, seconds = 0;
  for (; open < 1; seconds += 1 / 60) open = opens(open, 1, 1 / 60);
  assert.ok(seconds > 1.5 && seconds < 1.9);
});
test('neighbours on the scale sound different, and every secondary sound carries the one level', () => {
  assert.equal(pitch(330, 5), 660);
  assert.ok(pitch(330, -1) < 330);
  assert.equal(trimOf('night', 'hover'), 0.5 + SECONDARY);
  assert.equal(trimOf('night', 'press'), 0.9);
  for (const look of LOOKS) assert.ok(Number.isFinite(trimOf(look, 'leaves')));
});
test('outlines in wood stay about as large as they are meant to be, and grow on every side', () => {
  for (const outline of [arch(476, 750), boardShape(0, 0, 400, 206)]) {
    const across = (o: typeof outline) => Math.max(...o.map(([x]) => x)) - Math.min(...o.map(([x]) => x)), w = across(outline);
    assert.ok(outline.length > 40 && outline.every((p) => p.every(Number.isFinite)));
    assert.ok(Math.abs(w - (outline.some(([, y]) => y > 300) ? 476 : 400)) < 12, String(w));
    assert.ok(across(widened(outline, 20)) > w + 30);
  }
});
test('sand has a long, uneven rest, leaves a shorter one, and a leaf on a button does not sound with the leaves around it', () => {
  let now = 10_000;
  const clock = mock.method(performance, 'now', () => now);
  /** When something sounds while a hand passes for so long: the way out is asked for only then. */
  const heard = (seconds: number, passes: (ui: UiSounds) => void): number[] => {
    const at: number[] = [], ui = new UiSounds(() => (at.push(now), null));
    for (const end = now + seconds * 1000; now < end; now += 20) passes(ui);
    return at;
  };
  const rests = (at: number[]) => at.slice(1).map((t, i) => t - at[i]);
  const sand = rests(heard(60, (ui) => ui.leaves('cave'))), leaves = rests(heard(60, (ui) => ui.leaves('day')));
  assert.ok(Math.min(...sand) >= 1000 && Math.max(...sand) <= 1720 && new Set(sand).size > 5, String(sand));
  assert.ok(leaves.every((ms) => ms === 420), String(leaves));
  assert.equal(heard(0.4, (ui) => (ui.leaves('day'), ui.hover('day', 1))).length, 1);
  assert.equal(new Set(heard(0.4, (ui) => (ui.hover('night', 1), ui.leaves('night')))).size, 3); // the button again and again, never the leaves
  assert.equal(heard(0.3, (ui) => (ui.leaves('cave'), ui.hover('cave', 1))).length, 2); // the sand's long rest does not hush the buttons
  clock.mock.restore();
});
