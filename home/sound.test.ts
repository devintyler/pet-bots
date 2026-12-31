import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SILENT, mixFor } from './ambience.ts';
import type { Where } from './ambience.ts';
import { DEFAULTS, asText, kindOf, readLevels } from './mixer.ts';
import { heightOf } from './move-sounds.ts';
import { loudOf, panOf, wantsWaking } from './sounds.ts';
import { DAYTIMES, TAKES, TUNES, bigEvent, daytime, programme, roundSeconds, tuneNotes } from './tunes.ts';
import type { Happening } from './tunes.ts';
import { shift, versions } from './vary.ts';

test('every hour has its tunes', () => {
  assert.deepEqual([3, 8, 14, 19, 23].map(daytime), ['night', 'morning', 'afternoon', 'evening', 'night']);
});
test('the tunes are sparse, stay in a middle register, and end within their time', () => {
  for (const time of DAYTIMES)
    for (const melody of [0, 1, 2])
      for (const take of TAKES)
        for (const round of [0, 1, 2, 7]) {
          const notes = tuneNotes(time, take, round, melody), where = `${time} ${melody} ${take} ${round}`;
          assert.ok(notes.every((n) => n.key >= 46 && n.key <= 81), where);
          assert.ok(notes.every((n) => n.at >= 0 && n.at < roundSeconds(time, melody) && n.long > 0 && n.loud > 0 && n.loud <= 0.65), where);
          assert.ok(notes.length / roundSeconds(time, melody) < 2, `${where} is busy`);
        }
});
test('each time of day has three melodies of its own, and they take turns with both ways of playing', () => {
  const melodies = DAYTIMES.flatMap((time) => TUNES[time].map((t) => JSON.stringify(t.bars.map((b) => b.tune))));
  assert.equal(new Set(melodies).size, 12);
  const six = Array.from({ length: 6 }, (_, n) => `${programme(n).melody} ${programme(n).take}`);
  assert.equal(new Set(six).size, 6);
  for (let n = 1; n < 8; n++) assert.notEqual(programme(n).melody, programme(n - 1).melody);
  assert.deepEqual([...new Set(six.map((x) => x.split(' ')[1]))].sort(), ['both', 'turns']);
});
test('no repeat is like the one before', () => {
  for (const time of DAYTIMES) assert.notDeepEqual(tuneNotes(time, 'both', 1), tuneNotes(time, 'both', 2));
});
test('the music fades out for what is big, and only then', () => {
  const quiet: Happening = { now: 100_000, watching: false, called: false, openedAt: null, ceremony: null, goodbye: false };
  assert.ok(!bigEvent(quiet));
  for (const big of [{ watching: true }, { called: true }, { goodbye: true }, { openedAt: 90_000 }, { ceremony: { begins: 99_000, until: 120_000 } }]) assert.ok(bigEvent({ ...quiet, ...big }), JSON.stringify(big));
  assert.ok(!bigEvent({ ...quiet, openedAt: 60_000 }) && !bigEvent({ ...quiet, ceremony: { begins: 10_000, until: 40_000 } }));
});
test('a repeated sound shifts only a little, and no version comes twice running', () => {
  for (const r of [0, 0.5, 0.999]) {
    const v = shift(() => r);
    assert.ok(v.pitch > 0.83 && v.pitch < 1.2 && v.loud >= 0.8 && v.loud <= 1.2 && v.long >= 0.85 && v.long <= 1.15, JSON.stringify(v));
  }
  const next = versions(), got = Array.from({ length: 60 }, () => next('step', 3));
  assert.ok(got.every((x, i) => x >= 0 && x < 3 && x !== got[i - 1]));
  assert.equal(new Set(got).size, 3);
});
test('each take is played by who it says', () => {
  const by = (take: (typeof TAKES)[number]) => [...new Set(tuneNotes('afternoon', take).map((n) => n.by))].sort();
  assert.deepEqual(TAKES.map(by), [['piano'], ['flute'], ['flute', 'piano'], ['flute', 'piano']]);
});

const noon: Where = { hour: 12, season: 'summer', weather: 'clear', cave: false, x: 12 };
test('birds by day and crickets by night, and neither in the rain', () => {
  const day = mixFor(noon), night = mixFor({ ...noon, hour: 23 }), rain = mixFor({ ...noon, weather: 'rain' });
  assert.ok(day.birds > 0.5 && day.crickets === 0);
  assert.ok(night.crickets > 0.5 && night.birds === 0);
  assert.equal(rain.birds + rain.crickets, 0);
});
test('water by the pond, drips in the cave, and no crickets in winter', () => {
  assert.ok(mixFor({ ...noon, x: -7 }).water > 0.9);
  assert.equal(mixFor(noon).water, 0);
  assert.deepEqual(mixFor({ ...noon, cave: true }), { ...SILENT, drips: 1 });
  assert.equal(mixFor({ ...noon, hour: 23, season: 'winter' }).crickets, 0);
});
test('each creature has its own height, always the same', () => {
  assert.equal(heightOf('beware'), heightOf('beware'));
  assert.notEqual(heightOf('beware'), heightOf('selvedge'));
});

test('the mixer keeps only levels that make sense', () => {
  assert.deepEqual(readLevels('{"music":0.3,"voices":7,"overall":"loud","nothing":1}'), { music: 0.3 });
  assert.deepEqual(readLevels('rubbish'), {});
  assert.deepEqual(readLevels(null), {});
});
test('the copied text has the form of the defaults, and says which kind of device it is from', () => {
  assert.equal(asText('iPhone', { overall: 1, music: 0.4, around: 0.85, voices: 1, things: 0, ui: 0.9, hints: 0.5 }), 'iPhone: { overall: 100, music: 40, around: 85, voices: 100, things: 0, ui: 90, hints: 50 },');
  for (const [kind, mix] of Object.entries(DEFAULTS)) { // whatever they are just now
    const levels = Object.fromEntries(Object.entries(mix).map(([k, v]) => [k, v / 100])) as typeof mix;
    assert.equal(asText(kind as keyof typeof DEFAULTS, levels), `${kind}: { ${Object.entries(mix).map(([k, v]) => `${k}: ${v}`).join(', ')} },`);
  }
});
test('iPhones and iPads start from one mix, everything else from the other, whatever the browser', () => {
  const agent = (os: string, browser: string) => `Mozilla/5.0 (${os}) ${browser}`;
  const safari = 'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1', chrome = 'AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1';
  assert.equal(kindOf(agent('iPhone; CPU iPhone OS 19_0 like Mac OS X', safari), 5), 'iPhone');
  assert.equal(kindOf(agent('iPhone; CPU iPhone OS 19_0 like Mac OS X', chrome), 5), 'iPhone');
  assert.equal(kindOf(agent('iPad; CPU OS 19_0 like Mac OS X', safari), 5), 'iPhone');
  assert.equal(kindOf(agent('Macintosh; Intel Mac OS X 10_15_7', safari), 5), 'iPhone'); // an iPad as it usually calls itself
  assert.equal(kindOf(agent('Macintosh; Intel Mac OS X 10_15_7', safari), 0), 'desktop');
  assert.equal(kindOf(agent('X11; Linux x86_64', 'Gecko/20100101 Firefox/140.0'), 0), 'desktop');
  assert.equal(kindOf(agent('Windows NT 10.0; Win64; x64', 'Chrome/140.0'), 10), 'desktop'); // a touch screen changes nothing
  assert.equal(kindOf(agent('Linux; Android 16', 'Chrome/140.0 Mobile'), 5), 'desktop');
});
test('a sound comes from its side of the screen, clearly so half way to the edge, and a little quieter out there', () => {
  assert.equal(panOf(0), 0);
  assert.ok(panOf(0.5) > 0.55 && panOf(0.25) > 0.3, `${panOf(0.5)} ${panOf(0.25)}`);
  assert.equal(panOf(-0.5), -panOf(0.5));
  assert.ok(panOf(3) <= 0.85 && panOf(1) > 0.8);
  assert.ok(loudOf({ side: 1, near: 0.6 }) < loudOf({ side: 0, near: 0.6 }) && loudOf({ side: 1, near: 0.6 }) > 0.8 * loudOf({ side: 0, near: 0.6 }));
});

test('a sound that iOS has interrupted is woken as a suspended one is', () => {
  assert.deepEqual(['running', 'suspended', 'interrupted', 'closed'].map(wantsWaking), [false, true, true, false]);
});

test('the night plays the owl C or D, one or the other at random (I40)', async () => {
  const { nightOwl, OWLS_IN_GAME } = await import('./owl.ts');
  assert.deepEqual([...OWLS_IN_GAME].sort(), ['copy', 'long']);
  assert.equal(nightOwl(0), 'long');
  assert.equal(nightOwl(0.99), 'copy');
  const seen = new Set(Array.from({ length: 200 }, () => nightOwl()));
  assert.deepEqual([...seen].sort(), ['copy', 'long']);
});
