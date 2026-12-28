import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { must } from '../../shared/check.ts';
import { Act, Recording } from '../../shared/messages.ts';
import { Place, canStand } from '../../shared/place.ts';
import { MODELS, Settings, changeSetting, startingSettings } from '../../shared/settings.ts';
import { FEELS } from '../../shared/verbs.ts';
import { babble, heardWith, mannerOf, syllables } from '../babble.ts';
import { blurFor } from '../lens.ts';
import { VOICES } from '../../shared/creature.ts';
import { Clock } from '../clock.ts';
import { Eye, sharpNear, sharpOn } from '../eye.ts';
import { spotBelow, spotSeen } from '../ground.ts';
import { howFar, nextLine } from '../loading.ts';
import { farewellNotes } from '../music.ts';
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

test('the clock keeps in step with the server, little by little, and late news do not fool it', () => {
  let watch = 0;
  const clock = new Clock(() => watch), server = () => 1_000_000 + watch * 1.0; // the page thinks it is later than it is
  clock.set(1_002_000, 12);
  for (let i = 0; i < 400; i++) {
    watch += 200;
    const before = clock.now();
    clock.heard(server() + 250 - (i % 3) * 40 - (i % 17 === 0 ? 900 : 0));
    assert.ok(Math.abs(clock.now() - before) < 250, 'no jumps');
  }
  assert.ok(Math.abs(clock.now() - server()) < 200, `${clock.now() - server()}`);
});
test('the loading screen speaks of the place and of who is at home, and its bar never lies about being done', () => {
  const lines = Array.from({ length: 60 }, (_, i) => nextLine(['Pim'], i, () => (i * 0.137) % 1));
  assert.ok(lines.some((l) => l.startsWith('Pim ')) && lines.some((l) => !l.includes('Pim')));
  assert.ok(lines.every((l) => !/egg|hatch|shell/i.test(l)));
  assert.ok(!Array.from({ length: 20 }, (_, i) => nextLine([], i, () => 0.5)).some((l) => /undefined/.test(l)));
  assert.ok(howFar(999, 100, 'files') < howFar(0, 100, 'answered') && howFar(0, 100, 'answered') < 1 && howFar(0, 0, 'ready') === 1);
});
test('the farewell music lasts about half a minute, and its last note is its highest', () => {
  const notes = farewellNotes(), tune = notes.filter((n) => n.kind === 'bell'), end = Math.max(...notes.map((n) => n.at + n.long));
  assert.ok(end > 24 && end < 36, `${end}`);
  assert.ok(tune.every((n) => n.hz <= tune.at(-1)!.hz && n.hz > 200 && n.loud < 0.5));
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

test('held up, somebody is over the ground that is seen under its feet: the bank, a branch, the pond', () => {
  const deep = must(Place, JSON.parse(fs.readFileSync(new URL('../places/glade-deep.json', import.meta.url), 'utf8')), 'the deep glade');
  for (const [x, y, far] of [[0, 1.8, 8.2], [-2, 4, 14], [2, 3, 22]]) {
    const eye = { x, y: y + 0.1 * far, z: far };
    for (const { patch, ...at } of [{ patch: 'glade', x: 1, z: 1 }, { patch: 'bank', x: 2.2, z: -3.8 }, { patch: 'branch-long', x: 0, z: -1.84 }, { patch: 'loft', x: -1.2, z: -0.8 }, { patch: 'tree-top', x: -2.8, z: -1.84 }]) {
      const ground = deep.patches.find((p) => p.id === patch)!.height;
      // the hand holds it nearer to the watcher, at the same spot of the screen
      const k = 0.85, feet = { x: eye.x + (at.x - eye.x) * k, y: eye.y + (ground + 0.03 - eye.y) * k, z: eye.z + (at.z - eye.z) * k };
      const seen = spotSeen(deep, eye, feet);
      assert.equal(seen?.patch, patch, `${patch} from ${far}`);
      assert.ok(Math.abs(seen!.x - at.x) < 0.5);
    }
  }
  const over = { x: -6, y: 1.8 + 0.82 - (2.62 * 10.9) / 10.9, z: -2.7 }, eye = { x: -6, y: 2.62, z: 8.2 };
  assert.equal(spotSeen(deep, eye, { ...over, y: 0.01 })?.patch, 'pond');
  assert.notEqual(spotSeen(deep, eye, { ...over, y: 0.01 }, false)?.patch, 'pond', 'a thing would float away');
  assert.notEqual(spotBelow(deep, { x: -6, y: 1, z: -3 }).patch, 'pond');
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
      assert.ok(eye.is.far >= 3 && eye.is.far <= 22);
    }
  }
});
test('from far away most of the glade is in the picture, on a phone too', () => {
  const glade = must(Place, JSON.parse(fs.readFileSync(new URL('../places/glade.json', import.meta.url), 'utf8')), 'glade');
  for (const [w, h, least] of [[1920, 1080, 16], [390, 844, 5.5]]) {
    const eye = new Eye();
    eye.shape(w, h);
    eye.place(glade);
    eye.zoom(100);
    for (let i = 0; i < 300; i++) eye.update(1 / 60, null);
    assert.ok((eye.tall() * w) / h > least, `${w}: ${(eye.tall() * w) / h}`);
  }
});
test('following keeps somebody in the middle and comes nearer; panning lets go', () => {
  const eye = new Eye();
  eye.place({ ...corner, patches: [{ ...corner.patches[0], corners: [{ x: -9, z: 0 }, { x: 9, z: 0 }, { x: 9, z: 1 }] }] });
  eye.zoom(10);
  eye.follow('steepwell');
  for (let i = 0; i < 300; i++) eye.update(1 / 60, { x: 4, y: 0.5, z: 0, height: 1 });
  assert.ok(Math.abs(eye.is.x - 4) < 0.05 && Math.abs(eye.is.far - eye.near) < 0.05);
  eye.pan(0.1, 0);
  assert.equal(eye.following, null);
  // on a phone also at the very end of the place
  eye.shape(390, 844);
  eye.follow('steepwell');
  for (let i = 0; i < 300; i++) eye.update(1 / 60, { x: 8.8, y: 0.5, z: 0, height: 1 });
  assert.ok(Math.abs(eye.is.x - 8.8) < 0.05);
});

test('no way of going to somebody comes nearer than following, which is from nine', () => {
  const eye = new Eye();
  eye.place({ ...corner, patches: [{ ...corner.patches[0], corners: [{ x: -15, z: 0 }, { x: 15, z: 0 }, { x: 15, z: 1 }] }] });
  assert.equal(eye.near, 9);
  assert.equal(eye.close, eye.near); // the big moments
  assert.ok(eye.is.far >= eye.near, 'and the first view is not nearer either');
  eye.zoom(0.5); // nearer by hand, and then a tap on somebody
  eye.follow('steepwell');
  assert.equal(eye.wants.far, eye.near);
  eye.follow(null);
  eye.zoom(2); // from far away it comes in to there
  eye.follow('steepwell');
  assert.equal(eye.wants.far, eye.near);
});
test('the focus lies on whoever is looked at, and on several all are sharp enough', () => {
  const base = 1.4;
  assert.deepEqual(sharpOn([], 9, base), { focus: 9, range: base });
  assert.deepEqual(sharpOn([11.5], 9, base), { focus: 11.5, range: base }); // somebody at the back
  const two = sharpOn([8, 12], 9, base);
  assert.equal(two.focus, 10);
  assert.ok(two.range >= 2, 'both are within the sharp part');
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
  for (const who of ['steepwell', 'selvedge', 'beware', 'thunderpuff', 'pim', 'oda', 'rufus']) {
    const heard = (words: string) => babble(words, voice, 'calm', who);
    const [first, asked, trailed] = [heard('you go?')[0], heard('you go?').at(-1)!, heard('you go...').at(-1)!];
    assert.ok(asked.bend > 0 && trailed.bend < 0 && asked.high / trailed.high > 1.5 && first.high < asked.high * 1.6, who);
  }
});
/** The middle pitch and the length of what is said, for comparing. */
const inShort = (words: string, v: Parameters<typeof babble>[1], feel: (typeof FEELS)[number], who: string) => {
  const sounds = babble(words, v, feel, who), highs = sounds.map((s) => s.high).sort((a, b) => a - b);
  return { high: highs[highs.length >> 1], long: sounds.at(-1)!.at + sounds.at(-1)!.long };
};
test('a mood changes the whole voice: high and quick for joy, low and slow for sadness', () => {
  for (const kind of VOICES)
    for (const who of ['steepwell', 'pim', 'oda']) {
      const say = (feel: (typeof FEELS)[number]) => inShort('it sits on me and I am a flower', { kind, pitch: 0.5, speed: 0.5, wobble: 0.3 }, feel, who);
      const [joy, calm, sad, cross] = [say('joy'), say('calm'), say('sad'), say('cross')];
      assert.ok(joy.high > calm.high * 1.25 && sad.high < calm.high * 0.85 && joy.high > sad.high * 1.6, `${kind} ${who}`);
      assert.ok(sad.long > calm.long * 1.6 && joy.long < calm.long * 0.85, `${kind} ${who}`);
      assert.ok(cross.long < sad.long * 0.7);
    }
});
test('two creatures with the same kind of voice can still be told apart, and each is always itself', () => {
  const names = Array.from({ length: 40 }, (_, i) => `creature-${i}`);
  const manners = new Set(names.map((n) => JSON.stringify([mannerOf(n).tune, mannerOf(n).rhythm, mannerOf(n).tail, mannerOf(n).scale])));
  assert.ok(manners.size > 34, `${manners.size} of 40`);
  assert.deepEqual(mannerOf('beware'), mannerOf('beware'));
  assert.notDeepEqual(babble('good rock', voice, 'calm', 'pim'), babble('good rock', voice, 'calm', 'oda'));
});
test('the blur grows as the camera comes nearer, and can be switched off', () => {
  assert.equal(blurFor(0.5, 8.2), 1);
  const steps = [11.5, 8.2, 6, 4.5, 3.2].map((far) => blurFor(0.15, far));
  assert.ok(steps.every((b, i) => !i || b > steps[i - 1]) && steps.at(-1)! < steps[1] * 2);
  assert.equal(blurFor(0, 3.2), 0);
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
  assert.match(roleInWords(scenes), /^DeepSeek is asked first\. After 2 bad answers, Haiku takes over/);
  assert.match(roleInWords(creatures), /^Opus is asked\..*no backup/);
});
test('the status page speaks up about an old backup and a resting model', () => {
  const h = { now: 1e12, lastBackup: 1e12 - 3_600_000, spentThisMonth: 0, spentToday: 0, modelErrorsToday: 0, resting: [], eggsInReserve: 0 };
  assert.equal(howItIs(h), 'All is well.');
  assert.match(howItIs({ ...h, lastBackup: 1e12 - 72 * 3_600_000, resting: ['haiku'] }), /3 days ago.*Haiku/);
  assert.match(howItIs({ ...h, notSaved: { since: 1e12 - 20 * 60_000, why: 'the disk is full' } }), /NOTHING IS BEING SAVED \(since 20 minutes ago\): the disk is full/);
  assert.equal(ago(1000), 'just now');
});

test('our places and the recording are right', () => {
  must(Recording, read('recordings/star.json'), 'star');
  const own = new URL('../recordings/', import.meta.url);
  for (const file of fs.readdirSync(own)) must(Recording, JSON.parse(fs.readFileSync(new URL(file, own), 'utf8')), file);
  const dir = new URL('../places/', import.meta.url);
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) must(Place, JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8')), file);
});
test('a kept moment watched twice as fast: the clock goes on from where it was, and at normal pace again after', () => {
  let watch = 1000;
  const clock = new Clock(() => watch);
  clock.set(50_000, 12);
  watch += 500;
  clock.speed(2);
  assert.equal(clock.now(), 50_500);
  watch += 500;
  assert.equal(clock.now(), 51_500);
  clock.speed(1);
  watch += 500;
  assert.equal(clock.now(), 52_000);
  clock.speed(2);
  clock.set(10_000, 12); // another moment begins: the speed stays
  watch += 100;
  assert.equal(clock.now(), 10_200);
});

test('brought near by hand, with nobody in particular looked at, all the ground one can stand on is sharp, also at the back', () => {
  // the camera is at 3.2; the walkable ground reaches from 1.6 in front of z = 0 to 4.7 behind it
  const usual = { focus: 2.85, range: 1.3 }, near = sharpNear(3.2, 3.2 - 1.6, 3.2 + 4.7, usual);
  assert.ok(near.focus - near.range <= 1.6 && near.focus + near.range >= 7.9, `${near.focus} ${near.range}`);
  // from the usual distance nothing changes, and in between it comes on gradually
  assert.deepEqual(sharpNear(10.5, 8.9, 15.2, usual), usual);
  const between = sharpNear(7, 5.4, 11.7, usual);
  assert.ok(between.range > usual.range && between.focus + between.range < 11.7);
});
