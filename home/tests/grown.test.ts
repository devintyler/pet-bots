import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import { changes } from '../../shared/grown.ts';
import { grownLine, grownTitle } from '../grown-words.ts';

const file = new URL('../../shared/examples/creatures/beware.json', import.meta.url);
const born = must(CreatureFile, JSON.parse(fs.readFileSync(file, 'utf8')), 'beware').record;

test('the sign has a sentence for everything that can change, and nothing to say of what has not', () => {
  assert.deepEqual(changes(born, born), []);
  const now = structuredClone(born);
  now.neck = { kind: 'leaves', size: 0.6 };
  now.colors.paws = now.colors.hands = '#ffd877';
  now.body.size += 0.05;
  now.eyes.sleepy = 0;
  now.voice = { ...now.voice, pitch: now.voice.pitch - 0.05 };
  for (const trait of ['cheer', 'bold', 'curious'] as const) now.mind[trait] += 0.1;
  now.moves.bounce += 0.1;
  now.moves.tempo -= 0.1;
  const all = changes({ ...born, eyes: { ...born.eyes, sleepy: 0.3 } }, now);
  assert.deepEqual(all.map((c) => c.what), ['wears', 'colour', 'bigger', 'awake', 'voice', 'cheer', 'bold', 'curious', 'bounce', 'tempo']);
  const lines = all.map((c) => grownLine(c, 'Mim'));
  assert.ok(lines.every((line) => /^[A-Z].*\.$/.test(line)) && new Set(lines).size === lines.length, lines.join(' '));
  assert.match(lines.join(' '), /a collar of leaves.*Mim’s colour.*takes its time/);
  assert.equal(grownLine(all[1], undefined), 'Its hands and feet are taking on a new colour.');
  assert.equal(grownTitle('Mim'), 'Mim has grown a little!');
});
