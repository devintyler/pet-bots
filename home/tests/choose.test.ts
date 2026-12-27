// The page for choosing little pictures (home/choose/): new pictures are for signs there are.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AIMS } from '../../shared/messages.ts';
import { DESIGNS } from '../choose/designs.ts';

test('new pictures are for signs that exist, four each', () => {
  for (const [sign, designs] of Object.entries(DESIGNS)) {
    assert.ok((AIMS as readonly string[]).includes(sign), sign);
    assert.equal(designs.length, 4, sign);
  }
});
