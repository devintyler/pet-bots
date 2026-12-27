// Renaming a creature and tuning its voice: every record of it gets the change, and nothing brings the old one back.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { CreatureRecord } from '../shared/creature.ts';
import { News } from '../shared/messages.ts';
import { gone } from '../shared/own-voice.ts';
import { renamed } from '../shared/rename.ts';
import { startingSettings } from '../shared/settings.ts';
import { Mind } from '../mind/mind.ts';
import { headOf } from '../mind/memory.ts';
import { makeLife } from './begin.ts';
import { keepsItsOwn, rename, tuneVoice } from './own.ts';

const NOW = Date.UTC(2027, 0, 1, 10);
/** A home of two, the first with a wardrobe, a life behind it, and a drawing of it lying about. */
function home() {
  const life = makeLife({ now: NOW, creatures: ['steepwell', 'beware'] });
  const [c, other] = life.world.creatures as [NonNullable<ReturnType<typeof life.creature>>, NonNullable<ReturnType<typeof life.creature>>];
  const old = c.record.name;
  c.growth = { born: structuredClone(c.record), nights: 3, traits: { bold: 0, cheer: 0, curious: 0, bounce: 0, tempo: 0, awake: 0 }, counted: 0 };
  c.wardrobe = {
    original: structuredClone(c.record), liking: 1, wears: 'original', before: 'original',
    forms: [{ id: 'form-a', kind: 'second-egg', record: structuredClone(c.record), looked: { by: 'opus', at: NOW }, since: NOW, liking: 1 }],
  };
  other.opinions = [{ text: `${old} snores, and ${old}'s hat is silly.`, since: NOW }];
  life.world.things[0]!.record.name = `${old}, asleep`;
  life.world.names['gone-thing'] = `Drawing of ${old}`;
  life.world.stories = [{ scene: 1, began: NOW, ended: NOW, who: [c.id], text: `${old} went for a walk.`, left: [] }];
  return { life, c, other, old };
}

test('a name is changed only where the whole of it stands', () => {
  assert.equal(renamed("Moss and Mossy sat on the moss by Moss's hat", 'Moss', 'Pim'), "Pim and Mossy sat on the moss by Pim's hat");
  assert.equal(renamed('Moss and me', 'Moss', 'Bartholomew the Great', 24).length, 24, 'a longer name does not break a format');
});

test('a new name reaches every record and every sentence, and every open page hears of it', () => {
  const { life, c, other, old } = home();
  assert.deepEqual(rename(life, c.id, '  Pim  ').answer, { ok: true, lines: [] });
  const w = life.world, left = [...w.creatures, ...w.things, w.names, w.stories];
  assert.ok(!JSON.stringify(left).includes(old), JSON.stringify(left).match(new RegExp(`.{40}${old}.{20}`))?.[0]);
  assert.deepEqual([c.record.name, c.growth!.born.name, c.wardrobe!.original.name, c.wardrobe!.forms[0]!.record.name], ['Pim', 'Pim', 'Pim', 'Pim']);
  assert.equal(other.opinions[0]!.text, "Pim snores, and Pim's hat is silly.");
  assert.equal(life.nameOf(c.id), 'Pim');
  assert.equal(c.id, 'steepwell', 'who it is stays');
  assert.ok(life.news.some((n) => n.kind === 'creature' && n.creature.record.name === 'Pim'));
  assert.ok(life.news.some((n) => n.kind === 'wardrobe') && life.news.some((n) => n.kind === 'thing' && n.thing.record.name === 'Pim, asleep'));
  for (const n of life.news) must(News, n, n.kind);
});

test('a name is refused with a reason, and nothing changes', () => {
  const { life, c, other, old } = home();
  life.world.called = ['Rosalind'];
  life.world.given = { nest: { name: 'Pobble', since: NOW } };
  for (const [name, why] of [['   ', /needed/], ['a'.repeat(21), /too long/], ['<b>', /letters/], [other.record.name.toUpperCase(), /called .* already/], ['pobble', /something/], ['Rosalind', /call you/], ['You', /needs/]] as const) {
    const { answer, from } = rename(life, c.id, name);
    assert.ok(!answer.ok && from === undefined, name);
    assert.match(answer.why!, why);
  }
  assert.equal(c.record.name, old);
  assert.equal(rename(life, 'nobody', 'Pim').answer.ok, false);
});

test('a voice is tuned from how it was, in every record, and goes back to just that', () => {
  const { life, c } = home();
  const all = () => [c.record, c.growth!.born, c.wardrobe!.original, c.wardrobe!.forms[0]!.record].map((r) => r.voice.tuned);
  assert.ok(tuneVoice(life, c.id, { pitch: 2, speed: 1.1 }).ok);
  assert.deepEqual(all().map((t) => [t?.pitch, t?.speed]), Array(4).fill([2, 1.1]));
  assert.ok(tuneVoice(life, c.id, { pitch: 3, speed: 1 }).ok);
  assert.equal(c.record.voice.tuned!.pitch, 3, 'not 5: it is measured from how it was');
  assert.ok(life.news.some((n) => n.kind === 'creature' && n.creature.voiceWas));
  assert.ok(tuneVoice(life, c.id, { pitch: 0, speed: 1 }).ok);
  assert.deepEqual(all(), Array(4).fill(undefined), 'it had not been tuned before');
  assert.equal(c.voiceWas, undefined);

  // One that was tuned by ear before keeps that as the way back.
  c.record.voice.tuned = { pitch: -13, speed: 1.5, gaps: 1.4, melody: 1, variety: 0.2, bright: 0, punch: 0 };
  const before = structuredClone(c.record.voice.tuned);
  tuneVoice(life, c.id, { pitch: -3, speed: 1.15 });
  assert.deepEqual([c.record.voice.tuned!.pitch, c.record.voice.tuned!.speed, c.record.voice.tuned!.gaps], [-14, 1.6, 1.4], 'inside the limits of any voice');
  assert.deepEqual(c.voiceWas, before);
  tuneVoice(life, c.id, { pitch: 0, speed: 1 });
  assert.deepEqual(c.record.voice.tuned, before);
  assert.equal(gone(before, { pitch: 0, speed: 1 }).pitch, -13);
});

test('a form that was drawn meanwhile gets the name and the voice of now', () => {
  const { life, c, old } = home();
  const drawn: CreatureRecord = { ...structuredClone(c.record), note: `${old}, with wings.` };
  rename(life, c.id, 'Pim');
  tuneVoice(life, c.id, { pitch: 1, speed: 1 });
  keepsItsOwn(c, drawn);
  assert.deepEqual([drawn.name, drawn.note, drawn.voice.tuned?.pitch], ['Pim', 'Pim, with wings.', 1]);
});

test('what a model is told is remembered under the new name, also what was saved', () => {
  const db = new DatabaseSync(':memory:');
  const mind = () => new Mind({ db, settings: startingSettings, clock: () => NOW, offset: () => 0, models: {} });
  const first = mind();
  headOf(first.state, 'steepwell', 'Steepwell').opinions.push({ number: 1, about: 'beware', text: 'Beware took Steepwell’s pebble.', because: [1], since: NOW, strength: 1 });
  db.prepare('INSERT INTO scenes VALUES (1, ?, ?, NULL, ?)').run(NOW, 'haiku', JSON.stringify({ why: 'Steepwell hides.', beats: [], leaves: [] }));
  first.renamed('Steepwell', 'Pim');
  assert.equal(first.whyOf(1), 'Pim hides.');
  const again = mind();
  assert.equal(again.head('steepwell')!.name, 'Pim');
  assert.equal(again.head('steepwell')!.opinions[0]!.text, 'Beware took Pim’s pebble.');
});
