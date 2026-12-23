import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import * as W from '../shared/creature.ts';

const page = fs.readFileSync(new URL('./creature-guide.md', import.meta.url), 'utf8');
const guide = page.slice(page.indexOf('\n---\n'));
/** The right-hand side of the row that begins with these field names. */
const row = (start: string): string => {
  const line = guide.split('\n').find((l) => l.startsWith(`| ${start}`));
  assert.ok(line, `there is no row for ${start}`);
  return line.slice(line.indexOf('|', 2) + 1);
};
/** Finds the words that stand in a list: "a, b, c". */
const listed = (text: string, from: string, until: RegExp): string[] => {
  const after = text.slice(text.indexOf(from) + from.length);
  return after.slice(0, after.search(until)).split(',').map((w) => w.replace(/[`*]|\(.*?\)/g, '').trim()).filter(Boolean);
};
const same = (what: string, found: readonly string[], words: readonly string[]) => assert.deepEqual([...found].sort(), [...words].sort(), what);

test('the guide names exactly the words that can be drawn', () => {
  same('plan', listed(row('`body`'), '`plan`:', /\. /), W.PLANS);
  same('shapes', listed(guide, 'Body and head shapes:', /\./), W.SHAPES);
  same('skin', listed(row('`skin`'), ' ', /\|/), W.SKINS);
  same('pattern', listed(row('`pattern`'), 'Kinds:', /\|/), W.PATTERNS);
  const eyes = row('`eyes`');
  same('eyes', listed(eyes, '`kind`:', /\. /), W.EYES);
  same('pupil', listed(eyes, '`pupil`:', /\. /), W.PUPILS);
  same('follow', listed(eyes, '`follow`:', /\(|\|/), ['face', 'pupils']);
  same('mouth', listed(row('`mouth`'), ' ', /\|/), W.MOUTHS);
  const [noses, , cheeks] = row('`nose`').replace('|', '').split(';');
  same('nose', listed(noses, ' ', /$/), W.NOSES);
  same('cheeks', listed(cheeks, ' ', /\||$/), W.CHEEKS);
  same('ears', listed(row('`ears`'), ' ', /\|/), W.EARS);
  same('top', listed(row('`top`'), ' ', /\|/), W.TOPS);
  same('back', listed(row('`back`'), ' ', /\|/), W.BACKS);
  same('tail', listed(row('`tail`'), ' ', /\|/), W.TAILS);
  same('neck', listed(row('`neck`'), ' ', /\|/), W.NECKS);
  same('arms', listed(row('`arms`'), ' ', /;/), W.ARMS);
  same('legs', listed(row('`legs`'), ' ', /;/), W.LEGS);
  same('heart', listed(row('`heart`'), 'Kinds:', /\|/), W.HEARTS);
  same('gait', listed(row('`moves`'), '`gait`:', /\(|\|/), W.GAITS);
  same('voice', listed(row('`voice`'), '`kind`:', /;/), W.VOICES);
  // "a skin, or petal, horn, ...": the surfaces are the skins and these
  same('mat', [...W.SKINS, ...listed(row('`color`, `mat`'), 'a skin, or', /\|/)], W.SURFACES);
});
test('it explains every field of a record', () => {
  const colors = { main: '#88aacc', second: '#ccaa88', accent: '#aacc88' };
  const r = W.mendCreature({ name: 'x', colors, body: {}, own: [{ widths: [1, 1] }] });
  assert.ok(r.ok);
  for (const field of ['ears', 'top', 'back', 'tail', 'neck', 'heart', ...Object.keys(r.value)]) assert.ok(guide.includes(`\`${field}\``), `${field} is not explained`);
  for (const field of ['at', 'len', 'widths', 'curl', 'count', 'spread', 'both', 'behind', 'color', 'mat', 'tip', 'tipSize', 'tipColor', 'tipMat', 'wobble']) assert.ok(guide.includes(`\`${field}\``), `own.${field} is not explained`);
});
test('its example is an empty form: a real creature would be copied', () => {
  const form = JSON.parse(guide.match(/```json\n([^]*?)```/)![1]);
  assert.equal(form.name, 'NAME');
  assert.equal(form.note, 'NOTE');
  const texts = JSON.stringify(form).match(/"#?[A-Za-z]+"(?=[,}\]])/g)!.map((t) => t.replaceAll('"', ''));
  for (const t of texts) assert.ok(t === t.toUpperCase() || t === 'body', `${t} looks like a choice`);
  assert.ok(!/#[0-9a-f]{6}/i.test(guide), 'no real colours');
});
test('it says nothing about what the owner likes', () => {
  const names = (JSON.parse(fs.readFileSync(new URL('./look/favourites.json', import.meta.url), 'utf8')) as W.CreatureFile[]).map((f) => f.record.name);
  for (const name of [...names, 'owner', 'favourite', 'liked']) assert.ok(!guide.toLowerCase().includes(name.toLowerCase()), name);
});
