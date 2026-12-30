import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import type { CreatureNow } from '../shared/messages.ts';
import { noticesNow } from './notices-words.ts';

const news = JSON.parse(fs.readFileSync(new URL('../shared/examples/heart-moments/invites.json', import.meta.url), 'utf8'));
const room = (c: CreatureNow) => ({ ceremony: null, creatures: new Map([[c.id, c]]), eggs: new Map(), opened: null, place: null }) as unknown as Parameters<typeof noticesNow>[0];

test('somebody asking you to throw a thing gets a notice, shown also while it is on the screen; only to you, and only while it asks', () => {
  const c: CreatureNow = news.creature, now = c.invites!.until - 10_000;
  const [n] = noticesNow(room(c), now, true);
  assert.equal(n.text, 'Beware wants you to throw!');
  assert.ok(n.seen && n.pictures.includes('beware'));
  assert.equal(noticesNow(room(c), now, false).length, 0, 'a visitor cannot throw it');
  assert.equal(noticesNow(room(c), c.invites!.until + 1, true).length, 0, 'it has given up');
  const { invites, ...fetching } = c;
  void invites;
  assert.equal(noticesNow(room(fetching), now, true).length, 0, 'thrown: it runs after it, and the notice goes');
});

test('somebody hopping you a rhythm, or waiting for your taps, gets a notice; only to you, and only while it plays', () => {
  const waits = JSON.parse(fs.readFileSync(new URL('../shared/examples/heart-moments/rhythm.json', import.meta.url), 'utf8')).creature as CreatureNow;
  const hop = JSON.parse(fs.readFileSync(new URL('../shared/examples/heart-moments/rhythm-hops.json', import.meta.url), 'utf8')).act;
  const now = waits.rhythm!.until - 10_000;
  const [n] = noticesNow(room(waits), now, true);
  assert.equal(n.text, 'Beware wants you to copy its hops!');
  assert.ok(n.seen && n.pictures.includes('beware'));
  assert.equal(noticesNow(room(waits), now, false).length, 0, 'only you can tap');
  assert.equal(noticesNow(room(waits), waits.rhythm!.until + 1, true).length, 0, 'it has given up');
  const { rhythm, ...hopping } = waits;
  void rhythm;
  const withHop = { ...room(hopping), acts: new Map([['beware', hop]]) } as Parameters<typeof noticesNow>[0];
  assert.equal(noticesNow(withHop, hop.arrives + 500, true).length, 1, 'already while it hops it the first time');
  assert.equal(noticesNow(withHop, hop.ends + 5000, true).length, 0);
});
