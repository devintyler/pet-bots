import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { MATERIALS, PLACES, THINGS, WORDS, rollStart } from '../dice.ts';
import type { Start } from '../dice.ts';
import { GUIDE, draftMessage, lastMessage, lookMessage } from '../prompts.ts';
import { promptsPage } from '../tools/prompts-page.ts';

test('PROMPTS.md shows exactly what is sent (if not: node studio/tools/prompts-page.ts)', () => {
  assert.equal(fs.readFileSync(new URL('../PROMPTS.md', import.meta.url), 'utf8'), promptsPage());
});
test('the same seed gives the same egg, and eggs in a row have nothing in common', () => {
  assert.deepEqual(rollStart(7), rollStart(7));
  const eggs: Start[] = [];
  for (let i = 0; i < 200; i++) eggs.push(rollStart(i * 31, eggs));
  eggs.forEach((e, i) => {
    for (const o of eggs.slice(Math.max(0, i - 10), i)) for (const key of ['place', 'thing', 'material', 'word'] as const) assert.notEqual(e[key], o[key]);
  });
  for (const list of [PLACES, THINGS, MATERIALS, WORDS]) assert.equal(new Set(list).size, list.length);
});
test('nothing is passed on about the owner, their taste, or creatures they liked', () => {
  const start = rollStart(3);
  const sent = [GUIDE, draftMessage(start, []), lookMessage(1), lastMessage(4, { able: [1] })].join('\n').toLowerCase();
  const liked = JSON.parse(fs.readFileSync(new URL('../../draw/look/favourites.json', import.meta.url), 'utf8')) as { record: { name: string } }[];
  for (const word of ['owner', 'favourite', 'liked', 'devin', ...liked.map((f) => f.record.name.toLowerCase())]) assert.ok(!sent.includes(word), word);
});
test('a picture with a problem cannot be approved', () => {
  assert.ok(!lookMessage(1, { problems: ['walking: broken'] }).includes('"done"'));
  assert.ok(lookMessage(1).includes('"done"'));
});
