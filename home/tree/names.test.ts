// The names on the rooms go when one leaves the tree, however one leaves it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { NameTags } from './names.ts';

const fake = () => ({ hidden: false, textContent: '', style: { transform: '' }, append(_: unknown) {} }) as unknown as HTMLElement;
const set = () => {
  const made: HTMLElement[] = [], parent = { append: (t: HTMLElement) => made.push(t) } as unknown as HTMLElement;
  return { made, tags: new NameTags(() => parent, () => fake()) };
};

test('a name is shown where its room is, and hidden when it is not wanted', () => {
  const { made, tags } = set();
  tags.show([{ text: 'Pip', at: { x: 10.4, y: 20, above: true } }, { text: 'Moss', at: null }]);
  assert.deepEqual(made.map((t) => [t.hidden, t.textContent]), [[false, 'Pip'], [true, '']]);
  assert.match(made[0].style.transform, /translate\(10px, 20px\) translate\(-50%, -100%\)/);
});

test('outside the tree no name stays', () => {
  const { made, tags } = set();
  tags.show([{ text: 'Pip', at: { x: 1, y: 2, above: false } }, { text: 'Moss', at: { x: 3, y: 4, above: false } }]);
  assert.ok(made.every((t) => !t.hidden));
  tags.hide();
  assert.ok(made.every((t) => t.hidden), 'every name is gone');
  tags.show([{ text: 'Pip', at: { x: 1, y: 2, above: false } }]);
  assert.deepEqual(made.map((t) => t.hidden), [false, true], 'coming back, only the ones with a place return');
});
test('the names stand under every bubble: before them in the page, and lifted by nothing (B46)', () => {
  const read = (file: string) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), page = read('index.html');
  assert.ok(page.indexOf('id="tree-signs"') > 0 && page.indexOf('id="tree-signs"') < page.indexOf('id="bubbles"'));
  for (const [rule] of read('page.css').matchAll(/^\.tree-(name|zz|chest) \{[^}]*\}/gm)) assert.doesNotMatch(rule, /z-index/);
});
