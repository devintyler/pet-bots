// Waiting for the view (arrive.ts): a gift that was wished for is given when one can see it, and given in any case.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOST, arrived } from './arrive.ts';

/** A clock of its own: how long it waited, in ms. */
async function waits(there: (t: number) => boolean, busy: (t: number) => boolean): Promise<number> {
  let t = 0;
  await arrived(() => there(t), () => busy(t), { now: () => t, wait: async (ms) => void (t += ms) });
  return t;
}
test('it waits for the view, and for another part of the home as long as that takes', async () => {
  assert.equal(await waits(() => true, () => false), 0);
  const glide = await waits((t) => t >= 700, () => false);
  assert.ok(glide >= 700 && glide < 800);
  const far = await waits((t) => t >= 9500, (t) => t < 9000);
  assert.ok(far >= 9500 && far < 9600, 'the cave had to be built first');
});
test('a view that never gets there does not keep the gift', async () => {
  const held = await waits(() => false, () => false), stuck = await waits(() => false, () => true);
  assert.ok(held >= MOST.glide && held < MOST.glide + 200 && stuck >= MOST.all && stuck < MOST.all + 200);
});
