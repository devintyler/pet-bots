import assert from 'node:assert/strict';
import { test } from 'node:test';
import { babble, mannerOf } from '../../babble.ts';
import { VOICES } from '../../../shared/creature.ts';
import { FEELS } from '../../../shared/verbs.ts';
import { KNOBS, SLIDERS, babbleWith, rest } from './knobs.ts';
import { understood } from './saved.ts';
import { CLEANED } from './voice.ts';

const LINES = ['Good morning! I found a shiny thing.', 'me find rock! is good rock?', 'so sleepy... one more story.', 'NO~ that is my spot, banana banana banana and more and more of it'];
const voice = (kind: (typeof VOICES)[number]) => ({ kind, pitch: 0.4, speed: 0.6, wobble: 0.3 });

test('with every slider at rest the babble is exactly the game’s', () => {
  const tails = new Set<string>();
  for (const who of ['pim', 'oda', 'rufus', 'steepwell', 'selvedge', 'beware', 'thunderpuff', 'ada', 'bo', 'cy', 'di', 'eb'])
    for (const kind of VOICES)
      for (const feel of FEELS)
        for (const words of LINES) {
          tails.add(mannerOf(who).tail);
          assert.deepEqual(babbleWith(rest(), words, voice(kind), feel, who), babble(words, voice(kind), feel, who));
        }
  assert.equal(tails.size, 4, 'every way of ending a sentence was tried');
});

test('the sliders do what their names say', () => {
  const said = (knobs: Partial<ReturnType<typeof rest>>, words = LINES[0]!) => babbleWith({ ...rest(), ...knobs }, words, voice('coo'), 'calm', 'pim');
  const plain = said({});
  const end = (s: typeof plain) => s.at(-1)!.at + s.at(-1)!.long;
  assert.ok(said({ pitch: 4 }).every((s, i) => s.high > plain[i]!.high));
  assert.ok(end(said({ speed: 1.4 })) < end(plain));
  assert.ok(end(said({ speed: 0.6 })) > end(plain));
  assert.ok(end(said({ gaps: 0 })) < end(plain));
  const spread = (s: typeof plain) => Math.max(...s.map((x) => x.high)) / Math.min(...s.map((x) => x.high));
  assert.ok(spread(said({ tune: 2 })) > spread(plain));
  assert.ok(spread(said({ tune: 0 })) < spread(plain));
  assert.deepEqual(said({ variety: 1 }), said({ variety: 1 }), 'the same line goes the same way');
  const firsts = new Set(['one two.', 'two three.', 'three four.', 'four five.'].map((w) => Math.round(said({ variety: 1 }, w)[0]!.long * 1000)));
  assert.ok(firsts.size > 1);
});

test('only known names with numbers in their bounds are kept', () => {
  const good = { gone: CLEANED, smooth: 2, creatures: { 'game:pim': rest() } };
  const { smooth: _, ...older } = good;
  assert.deepEqual(understood(older), { ...older, smooth: 0 }, 'what was saved before there was a smooth is kept');
  assert.equal(understood({ ...good, smooth: 4 }), null);
  assert.deepEqual(understood(good), good);
  for (const k of KNOBS) assert.equal(understood({ ...good, creatures: { 'game:pim': { ...rest(), [k]: SLIDERS[k].max + 1 } } }), null);
  assert.equal(understood({ ...good, creatures: { '../x': rest() } }), null);
  assert.equal(understood({ ...good, gone: {} }), null);
  assert.equal(understood(null), null);
  assert.deepEqual(understood({ ...good, more: 'text' }), good);
});
