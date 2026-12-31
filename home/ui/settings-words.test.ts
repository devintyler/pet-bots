// Every setting there is has its place in the chest of drawers, once, and is called something there.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fieldsOf, inWords } from '../kept-settings.ts';
import { Settings, changeSetting, startingSettings } from '../../shared/settings.ts';
import { DRAWERS, DRESS, ELSEWHERE } from './settings-words.ts';
import type { Block } from './settings-words.ts';

const all = Object.entries(fieldsOf(Settings)).flatMap(([group, format]) => Object.keys(fieldsOf(format)).map((key) => `${group}.${key}`));
const placed = [...(Object.values(DRAWERS) as (readonly Block[])[]).flat().flatMap((b) => ('fold' in b ? b.paths : b)), ...ELSEWHERE];

test('every setting has exactly one place, and nothing is there that is no setting', () => {
  assert.deepEqual([...placed].sort(), [...all].sort());
});
test('what is said about a setting is about one that exists, and every choice it names is one', () => {
  for (const [path, dress] of Object.entries(DRESS)) {
    const format = path.split('.').reduce((f, key) => fieldsOf(f)[key], Settings as Parameters<typeof fieldsOf>[0]);
    assert.ok(format, path);
    const { is } = format;
    if (dress.words || dress.about) assert.ok(is.kind === 'word' && Object.keys({ ...dress.words, ...dress.about }).every((w) => is.words.includes(w)), path);
    if (dress.say) for (const n of is.kind === 'number' ? [is.least, is.most] : []) assert.equal(typeof dress.say(n), 'string');
  }
});
test('a refusal speaks of the names that stand in the drawer', () => {
  const no = changeSetting(startingSettings(), 'money.perMonth', 1);
  assert.equal(no.ok ? '' : inWords(no.problems[0], DRESS), '“In a day” is more than “In a month, all models together”');
});
