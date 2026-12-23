import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { must } from '../../shared/check.ts';
import { Act, Recording } from '../../shared/messages.ts';
import { Place, canStand } from '../../shared/place.ts';
import { MODELS, Settings, changeSetting, startingSettings } from '../../shared/settings.ts';
import { FEELS } from '../../shared/verbs.ts';
import { babble, heardWith, syllables } from '../babble.ts';
import { Clock } from '../clock.ts';
import { Eye } from '../eye.ts';
import { spotBelow } from '../ground.ts';
import { Pace } from '../pace.ts';
import { changeRole, roleInWords, rounded, stepFor } from '../settings-form.ts';
import { ago, howItIs } from '../status/words.ts';

const read = (file: string) => JSON.parse(fs.readFileSync(new URL(`../../shared/examples/${file}`, import.meta.url), 'utf8'));
const corner = must(Place, read('places/corner.json'), 'corner');
const floors = must(Place, read('places/two-floors.json'), 'two floors');
const voice = { kind: 'coo', pitch: 0.5, speed: 0.5, wobble: 0.3 } as const;

test('the clock follows the server and carries the hour past midnight', () => {
  let watch = 5000;
  const clock = new Clock(() => watch);
  clock.set(1_000_000, 23.5);
  watch += 3_600_000;
  assert.equal(clock.now(), 4_600_000);
  assert.equal(clock.hour(), 0.5);
});

test('whatever is dropped, wherever: it lands where one can stand', () => {
  for (const place of [corner, floors])
    for (let x = -12; x <= 12; x += 0.37)
      for (let z = -5; z <= 5; z += 0.53)
        for (const y of [-1, 0, 0.8, 3]) assert.ok(canStand(place, spotBelow(place, { x, y, z })), `${place.id} ${x} ${y} ${z}`);
});
test('something let go of above a floor lands on that floor, and below it on the ground', () => {
  const [low, high] = [...floors.patches].sort((a, b) => a.height - b.height);
  const up = floors.points.find((p) => p.at.patch === high.id)!.at;
  assert.equal(spotBelow(floors, { ...up, y: high.height + 0.5 }).patch, high.id);
  assert.equal(spotBelow(floors, { ...up, y: high.height - 0.5 }).patch, low.id);
});
test('let go of high above a bush, it lands beside the bush and not on something high farther away', () => {
  const glade = must(Place, JSON.parse(fs.readFileSync(new URL('../places/glade.json', import.meta.url), 'utf8')), 'glade');
  const spot = spotBelow(glade, { x: 1.25, y: 0.9, z: -0.58 });
  assert.equal(spot.patch, 'glade');
  assert.ok(Math.hypot(spot.x - 1.25, spot.z + 0.58) < 0.15);
});

test('the camera never leaves the place, however it is pushed', () => {
  for (const [w, h] of [[1920, 1080], [390, 844], [844, 390]]) {
    const eye = new Eye();
    eye.shape(w, h);
    eye.place(floors);
    for (const [dx, dy, by] of [[99, 99, 0.01], [-99, -99, 100], [99, -99, 1]]) {
      eye.pan(dx, dy);
      eye.zoom(by, { x: 0.5, y: 0.5 });
      for (let i = 0; i < 300; i++) eye.update(1 / 60, null);
      const xs = floors.patches.flatMap((p) => p.corners.map((c) => c.x));
      assert.ok(eye.is.x >= Math.min(...xs) - 1 && eye.is.x <= Math.max(...xs) + 1);
      assert.ok(eye.is.far >= 3 && eye.is.far <= 13);
    }
  }
});
test('following keeps somebody in the middle and comes nearer; panning lets go', () => {
  const eye = new Eye();
  eye.place({ ...corner, patches: [{ ...corner.patches[0], corners: [{ x: -9, z: 0 }, { x: 9, z: 0 }, { x: 9, z: 1 }] }] });
  eye.zoom(10);
  eye.follow('steepwell');
  for (let i = 0; i < 300; i++) eye.update(1 / 60, { x: 4, y: 0.5, z: 0, height: 1 });
  assert.ok(Math.abs(eye.is.x - 4) < 0.05 && eye.is.far < 6);
  eye.pan(0.1, 0);
  assert.equal(eye.following, null);
  // on a phone also at the very end of the place
  eye.shape(390, 844);
  eye.follow('steepwell');
  for (let i = 0; i < 300; i++) eye.update(1 / 60, { x: 8.8, y: 0.5, z: 0, height: 1 });
  assert.ok(Math.abs(eye.is.x - 8.8) < 0.05);
});

test('words become syllables with one vowel each', () => {
  assert.deepEqual(syllables('banana').map((s) => s.vowel), ['a', 'a', 'a']);
  assert.deepEqual(syllables('mine').map((s) => s.text), ['min']);
  assert.equal(syllables('hmph').length, 1);
});
test('babble is the same every time, and safe for any words and feeling', () => {
  assert.deepEqual(babble('mine mine!', voice, 'cross'), babble('mine mine!', voice, 'cross'));
  for (const words of ['', '…', '?!', '7 stars', 'ö', '<b>no</b>', 'a'.repeat(60), 'la '.repeat(20)])
    for (const feel of FEELS)
      for (const s of babble(words, voice, feel)) {
        for (const n of [s.at, s.long, s.high, s.bend, s.loud]) assert.ok(Number.isFinite(n), `${words} ${feel}`);
        assert.ok(s.high > 60 && s.high < 4000 && s.long > 0 && s.loud > 0 && s.loud <= 1);
      }
});
test('a question goes up at the end, and trailing off goes down', () => {
  const end = (words: string) => babble(words, voice).at(-1)!;
  assert.ok(end('you go?').high > end('you go.').high && end('you go?').bend > 0);
  assert.ok(end('you go...').high < end('you go.').high && end('you go...').bend < 0);
});
test('somebody who talks in pictures is heard too, and walking is silent', () => {
  const act = (more: object) => must(Act, { act: 1, who: 'steepwell', starts: 1, arrives: 1, ends: 2, ...more }, 'act');
  assert.equal(heardWith(act({ do: 'say', words: 'my rock' })), 'my rock');
  assert.match(heardWith(act({ do: 'say', about: 'rock', mark: 'ask' }))!, /\?$/);
  assert.equal(heardWith(act({ do: 'go' })), null);
});

test('slow frames lower the sharpness, and it is not raised again and again in vain', () => {
  const pace = new Pace(2);
  const run = (seconds: number, each: number) => {
    let changes = 0;
    for (let t = 0; t < seconds; t += each) if (pace.frame(each)) changes++;
    return changes;
  };
  let extras = 1;
  pace.giveUpFirst = () => extras-- > 0;
  run(1.6, 1 / 30);
  assert.equal(pace.sharpness, 2); // first the extras
  run(3, 1 / 30);
  assert.ok(pace.sharpness < 2);
  const low = pace.sharpness;
  run(30, 1 / 60);
  assert.ok(pace.sharpness > low);
  run(30, 1 / 20);
  assert.equal(pace.sharpness, 0.75);
  assert.equal(pace.frame(5), false); // a hidden page is not slow
});

test('every step of a slider is allowed, and every starting value can be reached', () => {
  const start = startingSettings() as Record<string, any>;
  for (const [group, format] of Object.entries((Settings.is as any).fields) as [string, any][])
    for (const [key, field] of Object.entries(format.is.fields) as [string, any][]) {
      if (field.is.kind !== 'number') continue;
      const { least, most, whole } = field.is;
      const step = stepFor(least, most, whole);
      assert.equal(rounded(start[group][key], least, most, step), start[group][key], `${group}.${key}`);
      for (let i = 0; i <= 200; i++) {
        const n = rounded(least + ((most - least) * i) / 200, least, most, step);
        assert.ok(n >= least && n <= most && (!whole || Number.isInteger(n)));
      }
    }
});
test('any model can be chosen for any role: each single step is allowed', () => {
  for (const job of ['scenes', 'nights', 'creatures'] as const)
    for (const key of ['use', 'backup'])
      for (const to of MODELS) {
        let s = startingSettings();
        if (key === 'backup' && s.models[job].use === to && s.models[job].backup === 'nobody') continue; // the only one there is
        for (const [k, v] of changeRole(s.models[job], key, to)) {
          const next = changeSetting(s, `models.${job}.${k}`, v);
          assert.ok(next.ok, `${job}.${key} = ${to}`);
          s = next.value;
        }
        assert.equal((s.models[job] as any)[key], to);
      }
});
test('the panel says in plain words who is the backup', () => {
  const { scenes, creatures } = startingSettings().models;
  assert.match(roleInWords(scenes), /^Haiku is asked first\. After 2 bad answers, DeepSeek takes over/);
  assert.match(roleInWords(creatures), /^Opus is asked\..*no backup/);
});
test('the status page speaks up about an old backup and a resting model', () => {
  const h = { now: 1e12, lastBackup: 1e12 - 3_600_000, spentThisMonth: 0, spentToday: 0, modelErrorsToday: 0, resting: [], eggsInReserve: 0 };
  assert.equal(howItIs(h), 'All is well.');
  assert.match(howItIs({ ...h, lastBackup: 1e12 - 72 * 3_600_000, resting: ['haiku'] }), /3 days ago.*Haiku/);
  assert.equal(ago(1000), 'just now');
});

test('our places and the recording are right', () => {
  must(Recording, read('recordings/star.json'), 'star');
  const dir = new URL('../places/', import.meta.url);
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) must(Place, JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8')), file);
});
