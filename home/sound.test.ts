import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SILENT, mixFor } from './ambience.ts';
import type { Where } from './ambience.ts';
import { DEFAULTS, asText, readLevels } from './mixer.ts';
import { heightOf } from './move-sounds.ts';
import { DAYTIMES, TAKES, daytime, roundSeconds, tuneNotes } from './tunes.ts';

test('every hour has one of the four tunes', () => {
  assert.deepEqual([3, 8, 14, 19, 23].map(daytime), ['night', 'morning', 'afternoon', 'evening', 'night']);
});
test('the tunes are sparse, stay in a middle register, and end within their time', () => {
  for (const time of DAYTIMES)
    for (const take of TAKES)
      for (const round of [0, 1]) {
        const notes = tuneNotes(time, take, round);
        assert.ok(notes.every((n) => n.key >= 46 && n.key <= 81), `${time} ${take}`);
        assert.ok(notes.every((n) => n.at >= 0 && n.at < roundSeconds(time) && n.long > 0 && n.loud > 0 && n.loud <= 0.65));
        assert.ok(notes.length / roundSeconds(time) < 2, `${time} ${take} is busy`);
      }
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
test('the copied text has the form of the defaults', () => {
  assert.equal(asText({ overall: 1, music: 0.4, around: 0.85, voices: 1, things: 0 }), '{ overall: 100, music: 40, around: 85, voices: 100, things: 0 }');
  assert.equal(asText({ overall: 1, music: 1, around: 1, voices: 1, things: 1 }), `{ ${Object.entries(DEFAULTS).map(([k, v]) => `${k}: ${v}`).join(', ')} }`);
});
