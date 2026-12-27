// The pages for choosing (home/choose/): the versions of a voice stay within what can be heard, and new pictures are for signs there are.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AIMS } from '../../shared/messages.ts';
import { DESIGNS } from '../choose/designs.ts';
import { varied, VERSIONS } from '../choose/vary.ts';

const voice = { kind: 'coo', pitch: 0.5, speed: 0.5, wobble: 0.3 } as const;

test('every version says every sound in order of time, the same each time', () => {
  const words = 'me find rock! is good rock? me keep it for you.';
  for (const v of VERSIONS) {
    const said = varied(words, voice, 'happy', 'pim', v);
    assert.deepEqual(varied(words, voice, 'happy', 'pim', v), said);
    said.forEach((s, i) => assert.ok(s.long > 0 && s.high >= 66 && s.high <= 2600 && s.at >= (said[i - 1]?.at ?? 0), `${v.id} ${i}`));
  }
});

test('new pictures are for signs that exist, three or four each', () => {
  for (const [sign, designs] of Object.entries(DESIGNS)) {
    assert.ok([...AIMS, 'empty-nest'].includes(sign), sign);
    assert.ok(designs.length >= 3 && designs.length <= 4, sign);
  }
});
