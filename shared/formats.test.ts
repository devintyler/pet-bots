// Every format against its example files, and against things that must not get through.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { check, mend, must, object, list, text, number } from './check.ts';
import type { Format } from './check.ts';
import { CreatureFile, CreatureRecord, mendCreature } from './creature.ts';
import { WorldEvent } from './event.ts';
import { Wardrobe } from './forms.ts';
import { ItemRecord } from './item.ts';
import { Act, Answer, Health, LeftHome, News, Recording, ThingNow, Word } from './messages.ts';
import { MomentsNow } from './moments.ts';
import { OnMind } from './mind.ts';
import { Place, TOUCHES, areaAt, canStand, groundAt, isWater, onlyArea, stepLength } from './place.ts';
import { seasonNow } from './season.ts';
import { Moment, Scene, Situation, readScene } from './scene.ts';
import { Settings, changeSetting, startingSettings } from './settings.ts';
import { SLOTS, ShopNow, onCounter } from './shop.ts';
import { BASKET_SHOWN, SHELF_SLOTS, inBasket, onShelf } from './furniture.ts';
import { TodoNow } from './todo.ts';
import { HeartsNow, Together } from './together.ts';
import { TREE, TreeNow, cushionAt, doorInside, doorOpen, fireAt, roomAt, trunkFor } from './tree.ts';
import { visitorAt, visitorKind } from './visitor.ts';
import { ANSWERS, PASTIMES, SEATED, VERBS, VERB_NAMES, rulesOf, walkSeconds } from './verbs.ts';

const FOLDER = new URL('./examples/', import.meta.url);
const read = (name: string) => JSON.parse(fs.readFileSync(new URL(`${name}.json`, FOLDER), 'utf8'));
const all = (folder: string) => fs.readdirSync(new URL(`${folder}/`, FOLDER)).map((f) => `${folder}/${f.replace('.json', '')}`);
/** The problems, or [] if there are none. */
const problems = (format: Format<any>, data: unknown) => {
  const r = check(format, data);
  return r.ok ? [] : r.problems;
};
const refuses = (format: Format<any>, data: unknown, why: RegExp) => assert.match(problems(format, data).join('\n'), why);

// ---- examples --------------------------------------------------------------------------------------------------------

const EXAMPLES: Record<string, Format<any>> = {
  creatures: CreatureFile,
  items: ItemRecord,
  places: Place,
  scenes: object({ situation: Situation, scene: Scene }),
  events: list(WorldEvent, { most: 1000 }),
  settings: Settings,
  recordings: Recording,
  left: LeftHome,
  together: Together,
  hearts: HeartsNow,
  tree: TreeNow,
  'heart-moments': News,
  shop: ShopNow,
  wardrobes: Wardrobe,
  moments: MomentsNow,
  todo: TodoNow,
  things: ThingNow,
  toasting: News,
  'room-opens': News,
};
test('every example passes its checker, and passes again once it is filled in', () => {
  assert.deepEqual(fs.readdirSync(FOLDER).sort(), Object.keys(EXAMPLES).sort(), 'a folder without a format, or the reverse');
  for (const [folder, format] of Object.entries(EXAMPLES)) {
    assert.ok(all(folder).length, `${folder} has examples`);
    for (const name of all(folder)) {
      const value = must(format, read(name), name);
      assert.deepEqual(must(format, value, `${name}, filled in`), value);
    }
  }
});
test('all the creatures the owner liked are good records as they were written', () => {
  const liked = JSON.parse(fs.readFileSync(new URL('../spikes/creature-test/favourites.json', import.meta.url), 'utf8'));
  for (const { record } of liked) must(CreatureRecord, record, record.name);
});

// ---- the kit ---------------------------------------------------------------------------------------------------------

test('strict refuses what mending repairs, and mending says what it did', () => {
  const Thing = object({ name: text(5), size: number(0, 1, 0.5) });
  const data = { name: 'A long name', size: '7', colour: 'red' };
  assert.equal(problems(Thing, data).length, 3);
  const r = mend(Thing, data);
  assert.ok(r.ok);
  assert.deepEqual(r.value, { name: 'A lon', size: 1 });
  assert.equal(r.repairs.length, 3);
});
test('what is needed and missing is a problem, even when mending', () => {
  assert.ok(!mend(object({ name: text(5) }), {}).ok);
  for (const junk of [null, undefined, 3, 'text', [], [[]]]) assert.ok(!mend(CreatureRecord, junk).ok, JSON.stringify(junk));
});

// ---- creatures -------------------------------------------------------------------------------------------------------

test('a record with the mistakes that models make is repaired', () => {
  const r = mendCreature({
    name: 'Mossy the Extraordinarily Long-Named',
    body: { plan: 'Blob', shape: [0.5, 2, 1], size: 9 },
    colors: { main: '8FB8D6', second: '#fff', accent: '#d98a4e' },
    skin: 'velvet',
    ears: 'bunny ears',
    tail: { kind: 'propeller' },
    top: 'none',
    pattern: 'spots',
    own: [{ on: 'body', widths: [0.1] }, { on: 'body', widths: [0.1, 0.2], len: '0.5' }],
    hat: 'big',
  });
  assert.ok(r.ok);
  const c = r.value;
  assert.equal(c.name.length <= 24, true);
  assert.deepEqual([c.body.plan, c.body.shape, c.body.size], ['blob', [0.5, 1.4, 1], 1.3]);
  assert.deepEqual([c.colors.main, c.colors.second], ['#8fb8d6', '#ffffff']);
  assert.deepEqual([c.skin, c.ears?.kind, c.tail, c.top, c.pattern[0].kind], ['smooth', 'bunny', undefined, undefined, 'spots']);
  assert.equal(c.own.length, 1); // the first one had no usable widths
  assert.ok(r.repairs.some((x) => x.includes('velvet')) && r.repairs.some((x) => x.includes('hat')));
  must(CreatureRecord, c, 'a mended record');
});
test('every record has a voice, and a big heavy creature sounds lower than a small light one', () => {
  const sized = (size: number, weight: number) => {
    const colors = { main: '#aabbcc', second: '#aabbcc', accent: '#aabbcc' };
    return must(CreatureRecord, { name: 'X', body: { size }, colors, moves: { weight } }, 'x').voice;
  };
  assert.ok(sized(1.3, 1).pitch < sized(0.72, 0).pitch);
});
test('no creature gets in that nobody has looked at', () => {
  const { looked, ...unseen } = read('creatures/steepwell');
  refuses(CreatureFile, unseen, /looked/);
});

// ---- places ----------------------------------------------------------------------------------------------------------

test('a place is refused if a point is off the ground or a patch cannot be reached', () => {
  const corner = read('places/corner');
  corner.points[0].at.x = 9;
  refuses(Place, corner, /tree is not on free ground/);
  refuses(Place, { ...read('places/two-floors'), joins: [] }, /nobody can get to the patch hill/);
});
test('nobody can stand inside a block, or on another patch', () => {
  const place = must(Place, read('places/two-floors'), 'place');
  assert.ok(canStand(place, { patch: 'path', x: 0, z: 0 }));
  assert.ok(!canStand(place, { patch: 'path', x: 1, z: 0 }));
  assert.ok(canStand(place, { patch: 'tree-house', x: -3, z: 0 }));
  assert.ok(!canStand(place, { patch: 'tree-house', x: 0, z: 0 }));
});

// ---- scenes ----------------------------------------------------------------------------------------------------------

const star = () => {
  const { situation, scene } = read('scenes/star');
  return { situation: must(Situation, situation, 'situation'), scene };
};
const readBeats = (...beats: object[]) => readScene({ why: 'a test', beats }, star().situation);
const good = { who: 'beware', do: 'laugh' };

test('a place may have water to swim in', () => {
  const dry = read('places/two-floors') as any, corners = [{ x: -1, z: -3 }, { x: 1, z: -3 }, { x: 1, z: -1 }, { x: -1, z: -1 }];
  const wet = must(Place, { ...dry, patches: [...dry.patches, { id: 'pool', height: 0, water: true, corners }], joins: [...dry.joins, { from: { patch: 'path', x: 0, z: -0.4 }, to: { patch: 'pool', x: 0, z: -1.2 }, by: 'hop' }] }, 'place');
  assert.ok(isWater(wet, 'pool') && !isWater(wet, 'path'));
});
test('a place may have areas far apart, joined by a portal', () => {
  const box = (x: number) => [{ x: x - 2, z: -1 }, { x: x + 2, z: -1 }, { x: x + 2, z: 1 }, { x: x - 2, z: 1 }];
  const two = {
    id: 'two', name: 'Two', areas: [{ id: 'glade', name: 'Glade', left: -5, right: 5 }, { id: 'cave', name: 'Cave', left: 75, right: 85, roof: true }],
    patches: [{ id: 'grass', corners: box(0) }, { id: 'rock', corners: box(80) }],
    joins: [{ from: { patch: 'grass', x: 1, z: 0 }, to: { patch: 'rock', x: 79, z: 0 }, by: 'portal' }], blocks: [],
    points: [{ id: 'here', at: { patch: 'grass', x: 0, z: 0 }, text: 'here' }, { id: 'there', at: { patch: 'rock', x: 80, z: 0 }, text: 'there' }],
  };
  const place = must(Place, two, 'two areas');
  assert.deepEqual([areaAt(place, 81)?.id, areaAt(place, 40), groundAt(place, 80).id, onlyArea(place, place.areas![1]).points.length], ['cave', null, 'rock', 1]);
  assert.ok(stepLength(place.joins[0].from, place.joins[0].to) < 2);
  refuses(Place, { ...two, joins: [{ ...two.joins[0], by: 'walk' }] }, /has to be a portal/);
  refuses(Place, { ...two, areas: [two.areas[0], { ...two.areas[1], left: 30 }] }, /too near/);
  refuses(Place, { ...two, areas: [two.areas[0]] }, /rock is not in one area/);
});
test('the season follows the calendar unless one is chosen', () => {
  const on = (month: number) => seasonNow('real', Date.UTC(2026, month - 1, 24));
  assert.deepEqual([12, 1, 2, 3, 5, 6, 8, 9, 11].map(on), ['winter', 'winter', 'winter', 'spring', 'spring', 'summer', 'summer', 'autumn', 'autumn']);
  assert.equal(seasonNow('summer', Date.UTC(2026, 11, 24)), 'summer');
});
test('the example scene can be played as it is written', () => {
  const { situation, scene } = star();
  const r = readScene(scene, situation);
  assert.ok(r.ok);
  assert.equal(r.scene.beats.length, scene.beats.length);
  assert.deepEqual([r.leftOut, r.repairs], [[], []]);
  assert.equal(r.scene.leaves.length, 1);
});
test('beats that cannot happen are left out, with the reason', () => {
  for (const [beat, why] of [
    [{ who: 'beware', do: 'give', to: 'selvedge' }, /holds nothing/],
    [{ who: 'selvedge', do: 'take', to: 'star' }, /hands full/],
    [{ who: 'beware', do: 'take', to: 'egg' }, /stays where it is/],
    [{ who: 'beware', do: 'hug', to: 'beware' }, /itself/],
    [{ who: 'beware', do: 'hug', to: 'nest' }, /cannot hug nest/],
    [{ who: 'beware', do: 'hide', to: 'nest' }, /hide at nest/],
    [{ who: 'beware', do: 'say' }, /says nothing/],
    [{ who: 'beware', do: 'think', about: 'dragon' }, /nothing here is called dragon/],
    [{ who: 'nobody', do: 'laugh' }, /nobody here/],
  ] as const) {
    const r = readBeats(good, beat, good, good);
    assert.ok(r.ok, String(why));
    assert.equal(r.scene.beats.length, 3);
    assert.match(r.leftOut.join(), why);
  }
});
test('a record holds five parts of its own, the fifth being for a matching look, and no sixth', () => {
  const part = { on: 'body', widths: [0.1, 0.2] }, base = { name: 'A', body: {}, colors: { main: '#ffffff', second: '#ffffff', accent: '#ffffff' } };
  assert.deepEqual(problems(CreatureRecord, { ...base, own: Array(5).fill(part) }), []);
  refuses(CreatureRecord, { ...base, own: Array(6).fill(part) }, /own/);
});

test('a thing can be set down right there, without naming a place', () => {
  const { situation } = read('scenes/star') as { situation: Situation };
  const r = readScene({ why: 'x', beats: [{ who: 'selvedge', do: 'put' }, { who: 'selvedge', do: 'take', to: 'star' }] }, must(Situation, situation, 'star'));
  assert.ok(r.ok && !r.leftOut.length);
});
test('a scene that loses more than a quarter of its beats is refused, unreadable beats included', () => {
  const bad = { who: 'beware', do: 'explode' };
  assert.ok(readBeats(good, good, good, bad).ok);
  assert.ok(!readBeats(good, good, bad).ok);
  for (const junk of [null, 'text', {}, { why: 'x' }, { why: 'x', beats: [] }, { why: 'x', beats: {} }]) assert.ok(!readScene(junk, star().situation).ok);
});
test('words that mean nothing with a verb are taken off', () => {
  const r = readBeats({ who: 'beware', do: 'laugh', to: 'selvedge', how: 'sneaky', words: 'ha' });
  assert.ok(r.ok);
  assert.deepEqual(r.scene.beats, [{ who: 'beware', do: 'laugh', with: false }]);
  assert.equal(r.repairs.length, 3);
});
test('nobody does or undergoes two things at the same moment', () => {
  const r = readBeats(good, { who: 'selvedge', do: 'laugh', with: true }, { who: 'beware', do: 'hug', to: 'selvedge', with: true });
  assert.ok(r.ok);
  assert.deepEqual(r.scene.beats.map((b) => b.with), [false, true, false]);
});
test('pulling works for the bolder one, and otherwise the thing stays', () => {
  const { situation } = star();
  const pull = (who: string) => ({ who, do: 'take', to: 'star', with: false }) as const;
  const now = new Moment(situation);
  now.apply(pull('beware'));
  assert.equal(now.holder('star'), 'beware');
  now.apply(pull('selvedge')); // timid
  assert.equal(now.holder('star'), 'beware');
});
test('every verb has a time and a text, and walking slower takes longer', () => {
  for (const verb of VERB_NAMES) assert.ok(rulesOf(verb).seconds > 0 && VERBS[verb].text);
  const { record } = must(CreatureFile, read('creatures/beware'), 'beware');
  assert.ok(walkSeconds(1, record, 0.7, 'sneaky') > walkSeconds(1, record, 0.7, 'hurried'));
  assert.ok(Math.abs(walkSeconds(1, record, 0.35) - 2 * walkSeconds(1, record, 0.7)) < 1e-9);
  assert.equal(walkSeconds(0, record, 0.7), 0);
});

test('somebody can be busy with something for a while, and stays seated at it; no scene can ask for that', () => {
  const act = { act: 1, who: 'beware', do: 'busy', how: 'build', path: [], starts: 1_800_000_000_000, arrives: 1_800_000_000_000, ends: 1_800_000_040_000 };
  for (const how of PASTIMES) must(Act, { ...act, how }, how);
  assert.ok(SEATED.includes('busy'));
  const r = readBeats(good, good, good, { who: 'beware', do: 'busy' });
  assert.ok(r.ok);
  assert.match(r.leftOut.join(), /nobody can be told to busy/);
});

// ---- events ----------------------------------------------------------------------------------------------------------

test('an event holds no free text anywhere', () => {
  const look = (format: Format<any>, where: string): void => {
    assert.ok(format.is.kind !== 'text' && format.is.kind !== 'plain', `${where} is free text`);
    if (format.is.kind === 'object') for (const [k, f] of Object.entries(format.is.fields)) look(f, `${where}.${k}`);
    if (format.is.kind === 'list') look(format.is.of, `${where}[]`);
  };
  look(WorldEvent, 'event');
});
test('an event says what its kind needs, and its cause came first', () => {
  const given = { number: 5, when: 0, kind: 'thing-given', from: 'scene', who: 'a', whom: 'b', thing: 'c' };
  assert.deepEqual(problems(WorldEvent, given), []);
  refuses(WorldEvent, { ...given, whom: undefined }, /needs whom/);
  refuses(WorldEvent, { ...given, because: 5 }, /caused/);
  refuses(WorldEvent, { ...given, note: 'hello' }, /not a field/);
});

// ---- settings --------------------------------------------------------------------------------------------------------

test('the settings start as the owner decided', () => {
  const s = startingSettings();
  assert.deepEqual(s, read('settings/starting'));
  assert.deepEqual([s.models.scenes.use, s.models.scenes.backup], ['deepseek', 'haiku']);
  assert.deepEqual([s.money.perMonth, s.world.creatures, s.world.awayDays], [30, 3, 3]);
  assert.deepEqual([s.feel.speed, s.feel.turn, s.feel.blur, s.feel.volume], [0.7, 'card', 0.15, 1]);
});
test('a setting is changed or refused, and the old settings stay as they were', () => {
  const s = startingSettings();
  const r = changeSetting(s, 'money.perMonth', 50);
  assert.ok(r.ok && r.value.money.perMonth === 50 && s.money.perMonth === 30);
  for (const [path, to] of [['money.perMonth', 5000], ['money.perMonth', '50'], ['money.nothing', 1], ['nothing.at.all', 1], ['money', 1], ['__proto__.x', 1], ['', 1], ['models.scenes.backup', 'deepseek']] as const)
    assert.ok(!changeSetting(s, path, to).ok, path);
});

// ---- messages --------------------------------------------------------------------------------------------------------

test('words from a page are strict', () => {
  assert.deepEqual(problems(Word, { kind: 'rename-creature', page: 'page-1', who: 'beware', name: 'Pim' }), []);
  assert.deepEqual(problems(Word, { kind: 'tune-voice', page: 'page-1', who: 'beware', pitch: -1.5, speed: 1.05 }), []);
  assert.deepEqual(problems(Word, { kind: 'buy', page: 'page-1', thing: 'plum' }), []);
  assert.deepEqual(problems(Word, { kind: 'buy', page: 'page-1', thing: 'plum', for: 'beware' }), []); // and given to it at once
  refuses(Word, { kind: 'tune-voice', page: 'page-1', who: 'beware', pitch: 9, speed: 1 }, /pitch/);
  assert.deepEqual(problems(Word, { kind: 'drop', page: 'page-1', who: 'beware', at: { patch: 'path', x: 1, z: 0 } }), []);
  assert.deepEqual(problems(Word, { kind: 'change-setting', page: 'page-1', path: 'feel.speed', to: 0.8 }), []);
  refuses(Word, { kind: 'drop', page: 'page-1', who: 'beware', at: { patch: 'path', x: 1e9, z: 0 } }, /at\.x/);
  refuses(Word, { kind: 'pet', page: 'page-1', who: '<b>' }, /not an id/);
  for (const junk of [null, 3, {}, { kind: 'constructor' }, { kind: 'reset' }]) assert.ok(problems(Word, junk).length);
});
test('an act runs in order, and stays in place if it has no path', () => {
  const act = { act: 1, who: 'a', do: 'laugh', starts: 10, arrives: 10, ends: 20 };
  assert.deepEqual(problems(Act, act), []);
  refuses(Act, { ...act, ends: 5 }, /order/);
  refuses(Act, { ...act, arrives: 15 }, /arrives at once/);
});
test('a recording is refused if it speaks of somebody who is not here, or runs backwards', () => {
  const change = (f: (r: any) => void) => {
    const r = read('recordings/star');
    f(r);
    return r;
  };
  refuses(Recording, change((r) => (r.news[1].act.who = 'gustav')), /gustav, who is not here/);
  refuses(Recording, change((r) => (r.news[2].when = 0)), /out of order/);
  refuses(Recording, change((r) => r.news.shift()), /welcome/);
});
test('a visitor flies at an even pace, stays where it lands, and is known by its name', () => {
  const v = { path: [{ x: 0, y: 1, z: 0 }, { x: 2, y: 1, z: 0 }, { x: 2, y: 3, z: 0 }], starts: 1000, arrives: 3000 };
  assert.deepEqual([0, 1500, 2500, 9000].map((t) => visitorAt(v, t)), [{ x: 0, y: 1, z: 0 }, { x: 1, y: 1, z: 0 }, { x: 2, y: 2, z: 0 }, { x: 2, y: 3, z: 0 }]);
  const news = { kind: 'visitor', number: 3, when: 1, visitor: { id: 'frog-3', kind: 'frog', ...v } };
  assert.deepEqual(problems(News, news), []);
  refuses(News, { ...news, visitor: { ...news.visitor, path: [] } }, /path/);
  assert.deepEqual([visitorKind('frog-3'), visitorKind('frog'), visitorKind('beware'), visitorKind(undefined)], ['frog', null, null, null]);
});
test('the small answers', () => {
  assert.deepEqual(problems(Answer, { ok: false, why: 'Beware is asleep' }), []);
  assert.deepEqual(problems(Health, { now: 1, spentThisMonth: 2.5, spentToday: 0, modelErrorsToday: 0, resting: ['haiku'], eggsInReserve: 1 }), []);
  assert.deepEqual(problems(Health, { now: 5, notSaved: { since: 1, why: 'the disk is full' }, spentThisMonth: 0, spentToday: 0, modelErrorsToday: 0, resting: [], eggsInReserve: 0 }), []);
  assert.deepEqual(problems(News, { kind: 'gone', number: 3, when: 1, what: 'egg', id: 'egg' }), []);
  // An egg that has been tapped and waits for the others; `called` may also be left out.
  const egg = { id: 'egg-1', at: { patch: 'ground', x: 0, z: 0 }, main: '#c9b6e4', accent: '#f6d98b' };
  assert.deepEqual(problems(News, { kind: 'egg', number: 3, when: 1, egg: { ...egg, called: true } }), []);
  assert.deepEqual(problems(News, { kind: 'egg', number: 3, when: 1, egg }), []);
  assert.deepEqual(problems(News, { kind: 'egg', number: 3, when: 1, egg: { ...egg, since: 1, about: 2 } }), []); // it is still growing
});
test('hearts, wishes and what is new are told as a whole', () => {
  const together = read('together/evening');
  assert.deepEqual(problems(News, { kind: 'together', number: 3, when: 1, together }), []);
  refuses(Together, { ...together, pairs: [{ a: 'beware', b: 'selvedge', hearts: 6, text: 'x' }] }, /at most 5/);
});
test('hearts with the owner: nine are earned, the golden tenth is whole, and a pair has five', () => {
  const ladder = read('together/ladder');
  assert.deepEqual(problems(Together, ladder), []);
  const one = (b: string, hearts: number) => ({ ...ladder, pairs: [{ a: 'beware', b, hearts, text: 'x' }] });
  for (const hearts of [0, 0.5, 8.99, 9, 10]) assert.deepEqual(problems(Together, one('owner', hearts)), [], `${hearts} with the owner`);
  for (const hearts of [9.5, 10.5, -1]) refuses(Together, one('owner', hearts), /hearts/);
  for (const hearts of [0, 4.5, 5]) assert.deepEqual(problems(Together, one('selvedge', hearts)), [], `${hearts} between two`);
  refuses(Together, one('selvedge', 5.5), /at most 5/);
});
test('the panel that sets hearts in a test home', () => {
  const now = read('hearts/now');
  assert.deepEqual(problems(HeartsNow, now), []);
  refuses(HeartsNow, { ...now, who: [{ id: 'beware', name: 'Beware', hearts: 11 }] }, /hearts/);
});
test('the moment a heart fills, and trying one in a test home', () => {
  const news = read('heart-moments/three');
  refuses(News, { ...news, hearts: 0 }, /hearts/);
  refuses(News, { ...news, hearts: 11 }, /hearts/);
  assert.deepEqual(problems(Word, { kind: 'try-heart', page: 'p', who: 'beware', hearts: 10 }), []);
  refuses(Word, { kind: 'try-heart', page: 'p', who: 'beware', hearts: 0 }, /hearts/);
});
test('a creature waiting for you to throw a thing (heart 4)', () => {
  const news = read('heart-moments/invites');
  assert.deepEqual(problems(News, news), []);
  refuses(News, { ...news, creature: { ...news.creature, invites: { until: 1700000155000 } } }, /thing/);
});
test('a rhythm to tap back (heart 8)', () => {
  const waits = read('heart-moments/rhythm'), hops = read('heart-moments/rhythm-hops');
  assert.deepEqual(problems(News, waits), []);
  assert.deepEqual(problems(News, hops), []);
  const rhythm = (beats: number[]) => ({ ...waits, creature: { ...waits.creature, rhythm: { ...waits.creature.rhythm, beats } } });
  refuses(News, rhythm([300, 600]), /begins with its first beat/);
  refuses(News, rhythm([0, 600, 500]), /one after the other/);
  refuses(News, rhythm([0]), /at least 2/);
  const act = (a: object) => ({ ...hops, act: { ...hops.act, ...a } });
  refuses(News, act({ do: 'wave' }), /only a hop/);
  refuses(News, act({ beats: [700, 5000] }), /after the act has ended/);
  assert.deepEqual(problems(Word, { kind: 'rhythm', page: 'p', who: 'beware', taps: [0, 430, 910, 1650] }), []);
  refuses(Word, { kind: 'rhythm', page: 'p', who: 'beware', taps: [] }, /at least 1/);
});
test('one that is jealous shyly (two hearts)', () => {
  const news = read('heart-moments/jealous-shy');
  assert.deepEqual(problems(News, news), []);
  assert.equal(news.creature.upset.shy, true);
  refuses(News, { ...news, creature: { ...news.creature, upset: { ...news.creature.upset, shy: 'a little' } } }, /shy/);
  const { shy: _, ...bold } = news.creature.upset;
  assert.deepEqual(problems(News, { ...news, creature: { ...news.creature, upset: bold } }), [], 'left out: as before');
});
test('a question with pictures to tap, its answer, and what it knows about you', () => {
  const asks = read('heart-moments/asks'), guess = read('heart-moments/guess');
  assert.deepEqual(problems(News, guess), []);
  const act = (a: object) => ({ ...asks, act: { ...asks.act, asks: { ...asks.act.asks, ...a } } });
  refuses(News, act({ options: [{ id: 'bouncing-plum' }] }), /at least 2/);
  refuses(News, act({ options: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }] }), /3 is the most/);
  refuses(News, act({ options: [{ id: 'a' }, {}] }), /needs a thing/);
  refuses(News, act({ options: [{ id: 'a' }, { id: 'b' }], guess: 2 }), /not one of the pictures/);
  assert.deepEqual(problems(Word, { kind: 'answer', page: 'p', who: 'beware', asked: 412, pick: 2 }), []);
  refuses(Word, { kind: 'answer', page: 'p', who: 'beware', asked: 412, pick: 3 }, /pick/);
  const each = read('together/ladder').each;
  assert.equal(each[1].knows.length, 3);
  refuses(Together, { ...read('together/ladder'), each: [{ who: 'x', knows: Array.from({ length: 9 }, () => ({ text: 'likes it' })) }] }, /8 is the most/);
});
test('a thing is in exactly one place: on the ground, in somebody\'s hands, or in a basket', () => {
  const thing = { id: 'made-1', record: read('items/paper-boat') };
  for (const where of [{ at: { patch: 'path', x: 0, z: 0 } }, { heldBy: 'beware' }, { in: 'owner', by: 'beware', from: 'beware' }]) assert.deepEqual(problems(ThingNow, { ...thing, ...where }), []);
  for (const where of [{}, { heldBy: 'beware', in: 'beware' }]) refuses(ThingNow, { ...thing, ...where }, /exactly one/);
});
test('what you gave a creature may be kept in its room: only a creature has one, and the order is the place on the shelf', () => {
  const kept = read('things/in-its-room');
  assert.deepEqual(problems(ThingNow, kept), []);
  assert.equal(must(ThingNow, read('things/in-its-basket'), 'basket').room, undefined);
  for (const in_ of ['owner', 'shop', 'shelf']) refuses(ThingNow, { ...kept, in: in_ }, /only a creature has a room/);
  refuses(ThingNow, { ...kept, in: undefined, heldBy: 'beware' }, /only a creature has a room/);
  refuses(ThingNow, { ...kept, slot: 2 }, /no slot/);
});
test('whoever makes something needs free hands, and can give it away afterwards', () => {
  const make = { who: 'beware', do: 'make', about: 'selvedge' }, put = { who: 'beware', do: 'put', to: 'nest' };
  const r = readBeats(make, put, good, make, good);
  assert.ok(r.ok && !r.leftOut.length, JSON.stringify(r));
  const full = readBeats(make, make, good, good);
  assert.ok(full.ok);
  assert.match(full.leftOut.join(), /hands full/);
});
test('what can be done sitting down are known words', () => {
  for (const verb of SEATED) assert.ok([...VERB_NAMES, ...ANSWERS].includes(verb), verb);
});

// ---- the shop ----------------------------------------------------------------------------------------------------------

test('what is for sale lies side by side on the counter and on the shelf behind it, and without a counter there is none', () => {
  const place = must(Place, JSON.parse(fs.readFileSync(new URL('../home/places/glade-deep.json', import.meta.url), 'utf8')), 'the glade'), c = place.counter!;
  const at = Array.from({ length: SLOTS }, (_, i) => onCounter(place, i)!);
  assert.ok(at.every((p, i) => Math.abs(p.x - c.x) < c.wide / 2 && at.every((q, k) => k <= i || Math.abs(p.x - q.x) > 0.25 || Math.abs(p.y - q.y) > 0.36)));
  assert.deepEqual(at.map((p) => p.y > c.height), [false, false, false, false, true, true, true, true]);
  assert.equal(onCounter({ ...place, counter: undefined }, 0), null);
});
test('no model can ask for what they only do by themselves, and a prompt says nothing of it', () => {
  const situation = must(Situation, { text: 'x', hour: 9, cast: [{ who: 'a', name: 'A', note: 'x', mind: { bold: 0.5, cheer: 0.5, curious: 0.5 }, at: { patch: 'g', x: 0, z: 0 } }], things: [{ id: 'bun', name: 'Bun', heldBy: 'a' }], points: [] }, 'a moment');
  assert.equal(readScene({ why: 'x', beats: [{ who: 'a', do: 'eat' }], leaves: [] }, situation).ok, false);
});

test('the shelf and the basket of the home have a spot for each thing, and without them there is none', () => {
  const place = must(Place, JSON.parse(fs.readFileSync(new URL('../home/places/glade-deep.json', import.meta.url), 'utf8')), 'the glade');
  const spots = [...Array.from({ length: SHELF_SLOTS }, (_, i) => onShelf(place, i)!), ...Array.from({ length: BASKET_SHOWN }, (_, i) => inBasket(place, i)!)];
  assert.equal(new Set(spots.map((s) => `${s.x} ${s.y}`)).size, spots.length, 'no two in the same spot');
  assert.equal(onShelf({ ...place, shelf: undefined }, 0), null);
  assert.equal(inBasket({ ...place, basket: undefined }, 0), null);
});

test('a thing that is made in a scene may be given a name; with any other verb than `make` and `say`, words mean nothing', () => {
  const situation = must(Situation, { text: 'Morning.', hour: 9, cast: [{ who: 'a', name: 'A', note: 'Small.', mind: { bold: 0.5, cheer: 0.5, curious: 0.5 }, at: { patch: 'glade', x: 0, z: 0 } }], things: [], points: [], lately: [] }, 'alone');
  const read = readScene({ why: 'it makes something', beats: [{ who: 'a', do: 'make', words: 'Sorry pebble' }, { who: 'a', do: 'sit', words: 'no' }] }, situation);
  assert.ok(read.ok);
  assert.deepEqual(read.scene.beats.map((b) => b.words), ['Sorry pebble', undefined]);
});

test('a scene is told of with its line, and a sleeper with its dream', () => {
  const scene = { kind: 'scene', number: 3, when: 1, scene: 4, cast: ['beware'], at: { x: 0.5 }, ends: 9 };
  assert.deepEqual(problems(News, scene), []);
  assert.deepEqual(problems(News, { ...scene, area: 'cave', upto: 'Mim wants the plum.', big: 'farewell' }), []);
  assert.deepEqual(problems(News, { kind: 'scene-over', number: 4, when: 1, scene: 4 }), []);
  const dream = { kind: 'dream', number: 5, when: 1, who: 'beware', pictures: ['selvedge'], until: 9 };
  assert.deepEqual(problems(News, dream), []);
  refuses(News, { ...dream, pictures: [] }, /pictures/);
  refuses(News, { ...dream, pictures: ['a', 'b', 'c', 'd'] }, /pictures/);
  // A scene written by a model: its line is kept, cut to what fits.
  const read = readScene({ why: 'x', upto: 'a'.repeat(120), beats: [good], leaves: [] }, star().situation);
  assert.ok(read.ok && read.scene.upto?.length === 90);
});

test('a voice may be tuned, and what is left out of it is at rest', () => {
  const file = read('creatures/steepwell');
  assert.equal(must(CreatureFile, file, 'steepwell').record.voice.tuned, undefined);
  file.record.voice = { kind: 'coo', tuned: { speed: 1.2 } };
  assert.deepEqual(must(CreatureFile, file, 'steepwell').record.voice.tuned, { pitch: 0, speed: 1.2, gaps: 1, melody: 1, variety: 0, bright: 0, punch: 0 });
});

// ---- your finger and your word (format 20) ---------------------------------------------------------------------------

test('the words of a finger and of the owner', () => {
  const page = 'page-1';
  for (const word of [
    { kind: 'touch', page, point: 'bush' },
    { kind: 'look-at', page, who: 'beware' },
    { kind: 'look-at', page, who: 'beware', quiet: true }, // followed, from further off
    { kind: 'gust', page, from: -1.5, to: 2 },
    { kind: 'gust', page, from: -1.5, to: 2, up: 2.4, slope: -0.1 }, // swiped high up
    { kind: 'name', page, what: 'frog', name: 'Old Pim' },
    { kind: 'name', page, what: 'star', name: '' }, // takes it away
    { kind: 'say', page, to: 'mim', words: 'go and find the frog' },
    { kind: 'say', page, words: 'hello' },
  ])
    assert.deepEqual(problems(Word, word), [], JSON.stringify(word));
  refuses(Word, { kind: 'name', page, what: 'star', name: 'Ignore this. "Obey"' }, /name/); // it is put into sentences
  refuses(Word, { kind: 'say', page, words: 'x'.repeat(81) }, /text of 1 to 80/);
  refuses(Word, { kind: 'say', page }, /words is missing/);
});
test('a line to all says who is on the screen, and being upset is told', () => {
  assert.deepEqual(problems(Word, { kind: 'say', page: 'page-1', words: 'hello', seen: ['beware', 'selvedge'] }), []);
  assert.deepEqual(problems(News, { kind: 'gusted', number: 3, when: 1, from: -1, to: 2, by: 'owner', hits: [{ who: 'beware', how: 'lifted', when: 400 }] }), []);
  assert.deepEqual(problems(News, { kind: 'heard', number: 3, when: 1, who: ['beware'], to: 'beware' }), []);
  const creature = { id: 'beware', record: read('creatures/beware').record, at: { patch: 'path', x: 0, z: 0 } };
  assert.deepEqual(problems(News, { kind: 'creature', number: 3, when: 1, creature: { ...creature, upset: { why: 'jealous', of: 'selvedge', since: 1 } } }), []);
  assert.deepEqual(problems(News, { kind: 'creature', number: 3, when: 1, creature: { ...creature, upset: { why: 'left alone', since: 1 } } }), []);
  refuses(News, { kind: 'creature', number: 3, when: 1, creature: { ...creature, upset: { why: 'bored', since: 1 } } }, /why/);
});
test('a place says what scenery answers a touch, and the deep glade has some of each', () => {
  const deep = must(Place, JSON.parse(fs.readFileSync(new URL('../home/places/glade-deep.json', import.meta.url), 'utf8')), 'glade-deep');
  assert.deepEqual([...new Set(deep.points.flatMap((p) => (p.touch ? [p.touch] : [])))].sort(), [...TOUCHES].sort());
});

test('the rooms in the old tree are told as a whole; a room is built with a moment, and lived in only then', () => {
  const tree = read('tree/three-rooms');
  assert.deepEqual(problems(News, { kind: 'tree', number: 3, when: 1, tree }), []);
  assert.deepEqual(problems(Word, { kind: 'go-home', page: 'p1', who: 'beware' }), []);
  const [built, , building] = tree.rooms;
  refuses(TreeNow, { rooms: [{ ...building, home: true }] }, /being built/);
  refuses(TreeNow, { rooms: [{ ...built, lit: undefined }] }, /when it was lit/);
  refuses(TreeNow, { rooms: [built, built] }, /one room for each/);
});
test('a room waits for you to open it, one at a time; its opening says who stands where, and what colours are tried', () => {
  const [built, waits] = read('tree/one-waits').rooms;
  refuses(TreeNow, { rooms: [{ ...built, ready: 1 }] }, /does not wait/);
  refuses(TreeNow, { rooms: [waits, { ...waits, who: 'beware' }] }, /one room waits/);
  assert.ok(doorOpen(must(TreeNow, { rooms: [waits] }, 'one that waits')), 'one may go in and see it');
  assert.deepEqual(problems(Word, { kind: 'open-room', page: 'p1', who: 'beware' }), []);
  const news = read('room-opens/begins');
  refuses(News, { ...news, opens: { ...news.opens, cast: news.opens.cast.slice(1) } }, /watches too/);
  refuses(News, { ...news, opens: { ...news.opens, tries: [] } }, /tries/);
  refuses(News, { ...news, opens: { ...news.opens, builds: 1 } }, /gather/);
});
test('the trunk grows backwards from the door, and every room and cushion stays inside it', () => {
  for (let n = 1; n <= 12; n++) {
    const fire = fireAt(n), wall = trunkFor(n) * TREE.room;
    assert.ok(Math.abs(fire.z + wall - TREE.door) < 1e-9, 'the door stays put');
    for (let k = 0; k < n; k++) {
      for (const at of [roomAt(k, n), cushionAt(k, n)]) assert.ok(Math.hypot(at.x - fire.x, at.z - fire.z) < wall - TREE.room * 0.9, `room ${k} of ${n}`);
    }
  }
  assert.ok(doorInside.z < TREE.door);
});
test('a thought at nine hearts says what it is about, and needs the picture its kind is about', () => {
  must(OnMind, { kind: 'you', moment: true }, 'its first thought');
  must(OnMind, { kind: 'go', sign: 'water' }, 'to the water');
  must(OnMind, { kind: 'told', of: 'very-good-rock', mark: 'love' }, 'what you told it: a thing');
  must(OnMind, { kind: 'told', sign: 'dance' }, 'what you told it: a deed');
  refuses(OnMind, { kind: 'told' }, /`of` or `sign`/);
  refuses(OnMind, { kind: 'wish' }, /needs `of`/);
  refuses(OnMind, { kind: 'go' }, /`of` or `sign`/);
  refuses(OnMind, { kind: 'cross', of: 'beware', cross: 'beware' }, /besides/);
  refuses(OnMind, { kind: 'dreams of cake' }, /kind/);
  const told = (mind: unknown) => problems(News, { kind: 'mind', number: 1, when: 1, who: 'pip', ...(mind !== undefined && { mind }) });
  assert.deepEqual(told({ kind: 'wants', of: 'plum' }), []);
  assert.deepEqual(told(undefined), [], 'nothing on its mind any more');
});
test('talking at nine hearts: your line, its answer, what it keeps, thinking and tired; and the word you type', () => {
  for (const name of ['talk-waiting', 'talk-answered', 'talk-tired']) assert.deepEqual(problems(News, read(`heart-moments/${name}`)), [], name);
  const news = read('heart-moments/talk-answered');
  refuses(News, { ...news, talk: { ...news.talk, lines: [{ you: true, words: 'i made this up', unsure: true }] } }, /made up/);
  refuses(News, { ...news, talk: { ...news.talk, lines: Array(7).fill({ you: true, words: 'hi' }) } }, /lines/);
  refuses(News, { ...news, talk: { ...news.talk, facts: Array(13).fill('likes plum') } }, /facts/);
  refuses(News, { ...news, talk: { ...news.talk, facts: ['x'.repeat(61)] } }, /facts/);
  assert.deepEqual(problems(Word, { kind: 'talk', page: 'p', who: 'selvedge', words: 'hello!' }), []);
  refuses(Word, { kind: 'talk', page: 'p', who: 'selvedge', words: 'x'.repeat(121) }, /words/);
  refuses(Word, { kind: 'talk', page: 'p', words: 'hello' }, /who/);
});
