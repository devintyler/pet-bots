import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { Raycaster, Vector3 } from 'three';
import { must } from '../shared/check.ts';
import * as W from '../shared/creature.ts';
import { CreatureFile, CreatureRecord } from '../shared/creature.ts';
import type { Heard } from '../shared/drawing.ts';
import { FORMS as FORM_WORDS, ItemRecord } from '../shared/item.ts';
import { BASKET_SHOWN, FITS, SHELF } from '../shared/furniture.ts';
import { Place } from '../shared/place.ts';
import { Act, CreatureNow, Recording } from '../shared/messages.ts';
import { build } from './body/build.ts';
import { Course } from './motion/course.ts';
import { Signs } from './motion/signs.ts';
import { Turn } from './motion/turn.ts';
import { Walk } from './motion/walk.ts';
import { png } from './paint/portrait.ts';
import { createStage } from './stage.ts';
import { eggSize, eggState } from './things/egg.ts';
import { FORMS } from './things/forms.ts';
import { ItemDrawing } from './things/item.ts';

const T = 1_800_000_000_000;
const json = (name: string) => JSON.parse(fs.readFileSync(new URL(`../shared/examples/${name}.json`, import.meta.url), 'utf8'));
const beware = must(CreatureFile, json('creatures/beware'), 'beware').record;
const spot = (x: number, z = 0) => ({ patch: 'path', x, z });
const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

/** Plays the recording as `home/` would, and calls `look` for every picture. */
function play(frame: number, look: (stage: ReturnType<typeof createStage>, now: number) => void, sounds?: Heard[], ahead = 0, name = 'star') {
  const { news } = must(Recording, json(`recordings/${name}`), name);
  const stage = createStage();
  if (sounds) stage.onSound = (s) => sounds.push(s);
  const [first] = news;
  assert.ok(first.kind === 'welcome');
  stage.place(first.place);
  stage.feel(first.feel);
  first.creatures.forEach((c) => stage.creature(c));
  first.things.forEach((t) => stage.thing(t));
  first.eggs.forEach((e) => stage.egg(e));
  let i = 1;
  for (let now = first.when; now < news.at(-1)!.when + 4000; now += frame) {
    for (; news[i]?.when <= now + ahead; i++) {
      const n = news[i];
      if (n.kind === 'act') stage.act(n.act);
      if (n.kind === 'thing') stage.thing(n.thing);
      if (n.kind === 'creature') stage.creature(n.creature);
    }
    stage.update(now);
    look(stage, now);
  }
  return { stage, news };
}

test('in the recording everybody is at the right spot at the right time, and the star changes hands', () => {
  const sounds: Heard[] = [];
  const { news } = must(Recording, json('recordings/star'), 'star');
  const acts = news.flatMap((n) => (n.kind === 'act' && n.act.path.length ? [n.act] : []));
  let checked = 0;
  const { stage } = play(
    20,
    (s, now) => {
      for (const a of acts)
        for (const [time, at] of [[a.arrives, a.path.at(-1)!], [a.ends, a.path.at(-1)!]] as const) {
          if (now < time || now >= time + 20) continue;
          const { middle } = s.where(a.who)!;
          near(Math.hypot(middle.x - at.x, middle.z - at.z), 0, 0.03);
          checked++;
        }
    },
    sounds,
  );
  assert.equal(checked, acts.length * 2);
  const star = stage.where('star')!.middle,
    selvedge = stage.where('selvedge')!.middle;
  assert.ok(star.distanceTo(selvedge) < 0.6, 'the star is with Selvedge again');
  // every walk in this one is sneaky, so it is tiptoes that are heard
  for (const what of ['tiptoe', 'hop', 'land', 'turn', 'thing-taken']) assert.ok(sounds.some((s) => s.what === what), what);
});
for (const name of ['steepwell-alone', 'two-together'])
  test(`the recording ${name}, as the world made it: everybody arrives in time`, () => {
    const { news } = must(Recording, json(`recordings/${name}`), name);
    const acts = news.flatMap((n) => (n.kind === 'act' && n.act.path.length ? [n.act] : []));
    // one that was broken off by a newer act never arrives
    const whole = acts.filter((a) => !news.some((n) => n.kind === 'act' && n.act.who === a.who && n.act.act !== a.act && n.act.starts >= a.starts && n.act.starts < a.arrives + 40));
    let late = 0,
      checked = 0;
    play(
      40,
      (s, now) => {
        for (const a of whole) {
          if (now < a.arrives || now >= a.arrives + 40) continue;
          const { middle } = s.where(a.who)!,
            at = a.path.at(-1)!;
          checked++;
          if (Math.hypot(middle.x - at.x, middle.z - at.z) > 0.05) late++;
        }
      },
      undefined, 0, name,
    );
    assert.ok(checked > 3);
    assert.equal(late, 0);
  });
test('the same news gives the same picture, on a fast screen and on a slow one', () => {
  // told a little ahead, as an act may be; up to just before the first thing changes hands, which is told on the moment
  const at = T_OF_RECORDING + 10_800;
  const seen = [10, 40].map((frame) => {
    let picture = '';
    play(frame, (s, now) => {
      if (now === at) picture = JSON.stringify(s.parts().actors.map((a) => Array.from(a.view.drawing.positions.slice(0, 600))));
    }, undefined, 200);
    return picture;
  });
  assert.ok(seen[0].length > 1000);
  assert.ok(seen[0] === seen[1], 'the pictures differ');
});
const T_OF_RECORDING = json('recordings/star').news[0].when as number;

test('turning from left to right is the mirror image of turning from right to left', () => {
  const [a, b] = [new Turn(1), new Turn(-1)];
  a.to(-1);
  b.to(1);
  let first = 0;
  for (let i = 0; i < 60; i++) {
    a.step(1 / 120, 0.4);
    b.step(1 / 120, 0.4);
    near(a.angle(), -b.angle());
    if (a.busy) {
      // the side with the face, at x = facing, is nearer to the watcher (z > 0) all the time
      first ||= a.angle();
      for (const t of [a, b]) assert.ok(-t.facing * Math.sin(t.angle()) >= -1e-9);
    }
  }
  assert.ok(first !== 0 && !a.busy && a.facing === -1 && b.facing === 1);
});
test('whoever changes its mind in the middle of a turn turns back without a jump', () => {
  const t = new Turn(1);
  t.to(-1);
  for (let i = 0; i < 15; i++) t.step(1 / 120, 0.4);
  const before = [t.angle(), t.facing];
  assert.ok(t.to(1));
  near(t.angle(), before[0] as number);
  t.step(1e-9, 0.4);
  assert.equal(t.facing, before[1]);
  for (let i = 0; i < 30; i++) t.step(1 / 120, 0.4);
  assert.equal(t.facing, 1);
});
test('a course keeps an even pace, and hops end on the ground', () => {
  const corners = [{ x: 0, z: 0, ground: 0 }, { x: 2, z: 0, ground: 0 }, { x: 2, z: 1, ground: 0.8, hop: true }];
  const walk = new Course(corners, 0, 3000, { kind: 'walk' });
  near(walk.at(0).x, 0);
  near(walk.at(1500).x, 1.5, 0.02);
  assert.ok(walk.at(2500).lift > 0.1 && walk.at(2500).flying);
  assert.deepEqual([walk.at(3000).x, walk.at(3000).z, walk.at(3000).ground, walk.at(3000).lift], [2, 1, 0.8, 0]);
  const hops = new Course(corners.slice(0, 2), 0, 3000, { kind: 'hops', count: 4, height: 0.2 });
  assert.ok(Array.from({ length: 300 }, (_, i) => hops.at(i * 10)).every((w) => w.lift >= 0 && w.lift <= 0.2001));
  near(hops.at(3000).x, 2);
});
test('a puff past the end of its life can still be drawn', () => {
  const signs = new Signs();
  signs.add('puff', { x: 0, y: 0, z: 0 }, { life: 0.1 });
  const look = Signs.look({ ...signs.list[0], age: 0.13 });
  assert.ok(look && look.opacity >= 0 && look.opacity <= 1);
});
test('every word that a record may use can be drawn', () => {
  const lists = { ears: W.EARS, top: W.TOPS, back: W.BACKS, tail: W.TAILS, neck: W.NECKS, heart: W.HEARTS };
  const colors = { main: '#88aacc', second: '#ccaa88', accent: '#aacc88' };
  const longest = Math.max(...Object.values(lists).map((l) => l.length));
  const seen = new Set<string>();
  for (let i = 0; i < longest; i++) {
    const words = Object.fromEntries(Object.entries(lists).map(([k, l]) => [k, l[i % l.length]]));
    for (const w of Object.values(words)) seen.add(w);
    const plan = W.PLANS[i % W.PLANS.length];
    const { pieces, bones } = build(must(CreatureRecord, { name: `n${i}`, body: { plan, shape: W.SHAPES[i % W.SHAPES.length] }, head: {}, skin: W.SKINS[i % W.SKINS.length], colors, eyes: {}, moves: {}, mind: {}, arms: W.ARMS[i % W.ARMS.length], legs: W.LEGS[i % W.LEGS.length], ...words, heart: { kind: words.heart } }, 'a record'));
    assert.equal(new Set(pieces.map((p) => p.ribbon)).size, pieces.length, 'each piece has a ribbon of its own');
    assert.ok(bones.trails.length > 3);
  }
  for (const l of Object.values(lists)) for (const w of l) assert.ok(seen.has(w), w);
  assert.deepEqual(Object.keys(FORMS).sort(), [...FORM_WORDS].sort());
});
test('a finger finds the creature, the thing in its hands, and nobody beside them', () => {
  const stage = createStage();
  stage.creature(must(CreatureNow, { id: 'beware', record: beware, at: spot(1) }, 'beware'));
  stage.update(T);
  const ray = (x: number, y: number) => new Raycaster(new Vector3(x, y, 5), new Vector3(0, 0, -1));
  const { middle } = stage.where('beware')!;
  assert.equal(stage.under(ray(middle.x, 0.35)), 'beware');
  assert.equal(stage.under(ray(-1, 0.35)), null);
  assert.equal(stage.portrait('beware', 32), null, 'no portrait without a renderer');
});
test('the owner drops it, and it waits on the ground until the server says where it belongs', () => {
  const stage = createStage();
  stage.creature(must(CreatureNow, { id: 'beware', record: beware, at: spot(0) }, 'beware'));
  let now = T;
  const run = (ms: number) => {
    for (const end = now + ms; now < end; now += 16) stage.update(now);
  };
  run(200);
  stage.carry('beware', new Vector3(1.2, 1.8, 0.4));
  run(1200);
  near(stage.where('beware')!.middle.x, 1.2, 0.05);
  stage.carry('beware', null);
  run(1500);
  near(stage.where('beware')!.middle.x, 1.2, 0.05);
  stage.act(must(Act, { act: 1, who: 'beware', do: 'land', path: [spot(1.2, 0.4), spot(1, 0.2)], starts: now + 10, arrives: now + 400, ends: now + 1500 }, 'land'));
  run(1600);
  near(stage.where('beware')!.middle.x, 1, 0.02);
});
test('a butterfly follows its line, sits on a head wherever that is, and goes when it is told', () => {
  const stage = createStage();
  stage.creature(must(CreatureNow, { id: 'beware', record: beware, at: spot(1) }, 'beware'));
  stage.update(T);
  const path = [{ x: -1, y: 1, z: 0 }, { x: 1, y: 0.8, z: 0 }];
  stage.visitor({ id: 'butterfly-3', kind: 'butterfly', path, starts: T, arrives: T + 2000, on: 'beware' });
  const run = (from: number, to: number) => {
    for (let now = from; now <= to; now += 20) stage.update(now);
  };
  run(T, T + 1000);
  near(stage.where('butterfly-3')!.middle.x, 0, 0.25);
  run(T + 1000, T + 3500);
  const head = stage.parts().actors[0].mover.topPoint();
  near(stage.where('butterfly-3')!.middle.distanceTo(new Vector3(head.x, head.y, head.z)), 0, 0.12);
  stage.gone('butterfly-3');
  assert.equal(stage.where('butterfly-3'), null);
});
test('hopping on something springy goes higher than on the ground', () => {
  const highest = (gives?: 'spring') => {
    const stage = createStage();
    stage.place({ id: 'p', name: 'p', patches: [{ id: 'path', height: 0, corners: [{ x: -2, z: -1 }, { x: 2, z: -1 }, { x: 2, z: 1 }] }], joins: [], blocks: [], points: [{ id: 'here', kind: 'play', at: spot(0), text: 'here', gives }] });
    stage.creature(must(CreatureNow, { id: 'beware', record: beware, at: spot(0) }, 'beware'));
    stage.act(must(Act, { act: 1, who: 'beware', do: 'hop', to: 'here', starts: T + 100, arrives: T + 100, ends: T + 6400 }, 'hop'));
    let high = 0;
    for (let now = T; now < T + 6500; now += 20) (stage.update(now), (high = Math.max(high, stage.where('beware')!.middle.y)));
    return high;
  };
  assert.ok(highest('spring') > highest() + 0.15);
});
test('a rhythm (heart 8): it lands on every beat, and each landing is heard as a beat', () => {
  const stage = createStage(), heard: number[] = [];
  stage.place({ id: 'p', name: 'p', patches: [{ id: 'path', height: 0, corners: [{ x: -2, z: -1 }, { x: 2, z: -1 }, { x: 2, z: 1 }] }], joins: [], blocks: [], points: [{ id: 'here', kind: 'open', at: spot(0), text: 'here' }] });
  stage.creature(must(CreatureNow, { id: 'beware', record: beware, at: spot(0) }, 'beware'));
  const beats = [650, 1130, 1610, 2570];
  let now = T;
  stage.onSound = (s) => void (s.what === 'beat' && heard.push(now - T - 100));
  stage.act(must(Act, { act: 1, who: 'beware', do: 'hop', path: [], starts: T + 100, arrives: T + 100, ends: T + 3400, beats }, 'hop'));
  for (; now < T + 3600; now += 10) stage.update(now);
  assert.equal(heard.length, beats.length, `heard ${heard}`);
  heard.forEach((h, i) => assert.ok(Math.abs(h - beats[i]) < 60, `beat ${i}: ${h} for ${beats[i]}`));
});
test('light ones, floaters and quick rhythms: no beat is left out, however high it likes to hop (B59)', () => {
  const body = (plan: string) => must(CreatureFile, json(`creatures/${plan}`), plan).record;
  const missed: string[] = [];
  const all = fs.readdirSync(new URL('../shared/examples/creatures/', import.meta.url)).map((f) => f.replace('.json', '')).map((name) => [name, body(name)] as const);
  for (const [name, record] of all)
    for (const [weight, bounce] of [[0, 1], [0.35, 0.7]])
      for (const tempo of [0, 1])
        for (const pattern of [[0, 1, 2, 3], [0, 0.5, 1, 2, 3]])
          for (const frame of [16, 33]) {
            const unit = 560 - 140 * tempo, beats = pattern.map((b) => Math.round(650 + b * unit)), stage = createStage(), heard: number[] = [];
            stage.place({ id: 'p', name: 'p', patches: [{ id: 'path', height: 0, corners: [{ x: -2, z: -1 }, { x: 2, z: -1 }, { x: 2, z: 1 }] }], joins: [], blocks: [], points: [{ id: 'here', kind: 'open', at: spot(0), text: 'here' }] });
            stage.creature(must(CreatureNow, { id: 'one', record: { ...record, moves: { ...record.moves, weight, bounce, tempo } }, at: spot(0) }, name));
            let now = T;
            stage.onSound = (s) => void (s.what === 'beat' && heard.push(now - T - 100));
            stage.act(must(Act, { act: 1, who: 'one', do: 'hop', path: [], starts: T + 100, arrives: T + 100, ends: T + 800 + beats.at(-1)!, beats }, 'hop'));
            for (; now < T + 1000 + beats.at(-1)!; now += frame) stage.update(now);
            if (heard.length !== beats.length || heard.some((h, i) => Math.abs(h - beats[i]) > 60)) missed.push(`${name} ${weight} ${bounce} ${tempo} at ${frame} ms: ${heard.map(Math.round)} for ${beats}`);
          }
  assert.deepEqual(missed, []);
});
test('the picture file that is put together by hand is a real one', async () => {
  const { inflateSync } = await import('node:zlib');
  const size = 40,
    rgba = Uint8Array.from({ length: size * size * 4 }, (_, i) => i % 251);
  const file = Buffer.from(png(rgba, size));
  assert.equal(file.toString('latin1', 1, 4), 'PNG');
  const at = file.indexOf('IDAT'),
    raw = inflateSync(file.subarray(at + 4, at + 4 + file.readUInt32BE(at - 4)));
  assert.equal(raw.length, (size * 4 + 1) * size);
  assert.deepEqual(raw.subarray(1, 1 + size * 4), Buffer.from(rgba.subarray((size - 1) * size * 4)), 'the last row comes first');
});

/** A path with a pool behind it and a high branch, and beware on the path. */
function byThePool() {
  const square = (x: number, z: number) => [{ x: x - 2, z: z - 1 }, { x: x + 2, z: z - 1 }, { x: x + 2, z: z + 1 }, { x: x - 2, z: z + 1 }];
  const place = { id: 'pool', name: 'A pool', patches: [{ id: 'path', height: 0, corners: square(0, 0) }, { id: 'pool', height: 0, water: true, corners: square(0, -2.2) }, { id: 'branch', height: 3, corners: square(0, -2) }], joins: [{ from: spot(0, -0.9), to: { patch: 'pool', x: 0, z: -1.4 }, by: 'hop' as const }], blocks: [], points: [{ id: 'middle', kind: 'open' as const, at: spot(0), text: 'the middle' }] };
  const stage = createStage(), sounds: Heard[] = [], me = must(CreatureNow, { id: 'beware', record: beware, at: spot(0) }, 'beware');
  stage.onSound = (s) => sounds.push(s);
  stage.place(place);
  stage.creature(me);
  let now = T;
  const run = (ms: number) => { for (const end = now + ms; now < end; now += 16) stage.update(now); };
  run(100);
  return { stage, sounds, me, run, now: () => now };
}
test('whoever jumps into the water splashes, sinks in a little and keeps its head above', () => {
  const { stage, sounds, run, now } = byThePool(), dry = stage.where('beware')!.middle.y;
  stage.act(must(Act, { act: 1, who: 'beware', do: 'go', path: [spot(0), spot(0, -0.9), { patch: 'pool', x: 0, z: -1.4 }, { patch: 'pool', x: 0, z: -2 }], starts: now(), arrives: now() + 2500, ends: now() + 2600 }, 'act'));
  run(5000);
  const { middle, height } = stage.where('beware')!;
  assert.equal(sounds.filter((s) => s.what === 'splash').length, 1);
  assert.ok(middle.y < dry - 0.1 && middle.y + height / 2 > height * 0.55, `${middle.y} of ${height}`);
});
test('whoever leaves walks on and fades, and is out of the lists at once', () => {
  const { stage, run } = byThePool(), group = stage.parts().actors[0].view.group, look = stage.parts().actors[0].view.look;
  stage.gone('beware');
  assert.equal(stage.where('beware'), null);
  assert.ok(group.parent);
  const x = group.position.x;
  run(2400);
  assert.ok(look.uFade.value < 0.9 && look.uFade.value > 0 && Math.abs(group.position.x - x) > 0.3);
  run(3000);
  assert.equal(group.parent, null);
});
test('after a break everybody is where the news say, at once, and nobody hurries there', () => {
  const { stage, me, run, now } = byThePool();
  for (let i = 0; i < 40; i++) stage.act(must(Act, { act: i + 1, who: 'beware', do: 'go', path: [spot(i % 2), spot((i + 1) % 2)], starts: now() + i * 2000, arrives: now() + i * 2000 + 1500, ends: now() + i * 2000 + 1600 }, 'act'));
  stage.afresh();
  assert.equal(stage.parts().actors.length, 0);
  stage.creature({ ...me, at: spot(-1.5) });
  run(3000);
  near(stage.where('beware')!.middle.x, -1.5, 0.05);
});
test('picked up from a branch, it can be carried down, and it falls from where it is let go', () => {
  const { stage, me, run } = byThePool();
  stage.creature({ ...me, at: { patch: 'branch', x: 0, z: -2 } });
  run(1500);
  assert.ok(stage.where('beware')!.middle.y > 3);
  stage.carry('beware', new Vector3(0, 1.5, 0));
  run(1500);
  const held = stage.where('beware')!.middle.y;
  assert.ok(held < 1.6, `${held}`);
  stage.carry('beware', null);
  run(48);
  assert.ok(stage.where('beware')!.middle.y < held + 0.05);
});
test('an act that comes late: it runs after it at a natural pace, and is not pulled there', () => {
  const { stage, run, now } = byThePool();
  run(4000); // it has been seen for a while
  stage.act(must(Act, { act: 1, who: 'beware', do: 'go', path: [spot(0), spot(1.8)], starts: now() - 2500, arrives: now() + 300, ends: now() + 400 }, 'act'));
  let before = stage.where('beware')!.middle.x, fastest = 0;
  for (let i = 0; i < 250; i++) {
    run(16);
    const { x } = stage.where('beware')!.middle;
    fastest = Math.max(fastest, Math.abs(x - before) / 0.016);
    before = x;
  }
  assert.ok(fastest < 2.6, `${fastest} a second`);
  near(before, 1.8, 0.1);
});
test('a slow one waits at the edge and jumps in its own time, and in the water nobody hops', () => {
  const corners = [{ x: 0, z: 0, ground: 0 }, { x: 1, z: 0, ground: 1, hop: true }];
  const slow = new Course(corners, 0, 6000, { kind: 'walk' });
  const air = Array.from({ length: 600 }, (_, i) => slow.at(i * 10)).filter((w) => w.flying).length * 10;
  assert.ok(air > 400 && air < 1300, `${air} ms in the air`);
  const wet = new Course([{ x: 0, z: 0, ground: -0.3, wet: true }, { x: 2, z: 0, ground: -0.3, wet: true }], 0, 3000, { kind: 'hops', count: 5, height: 0.2 });
  assert.ok(Array.from({ length: 300 }, (_, i) => wet.at(i * 10)).every((w) => !w.lift));
});
test('a mark says where what is in the hand will land, on the ground as well as high up, and goes when it is let go of', () => {
  const { stage, run } = byThePool(), mark = () => stage.parts().landing;
  run(100);
  assert.equal(mark().visible, false);
  for (const [at, high] of [[spot(1), 0], [{ patch: 'branch', x: 0, z: -2 }, 3]] as const) {
    stage.carry('beware', new Vector3(at.x, high + 2, at.z + 0.25), at);
    run(300);
    assert.ok(mark().visible);
    const { x, y, z } = mark().at;
    assert.ok(Math.abs(x - at.x) < 0.01 && Math.abs(z - at.z) < 0.01 && y >= high - 0.5, `${x} ${y} ${z}`);
  }
  stage.carry('beware', null);
  run(100);
  assert.equal(mark().visible, false);
});
const twoAreas = () => {
  const box = (x: number) => [{ x: x - 3, z: -1 }, { x: x + 3, z: -1 }, { x: x + 3, z: 1 }, { x: x - 3, z: 1 }];
  const stage = createStage(), sounds: Heard[] = [];
  stage.onSound = (s) => sounds.push(s);
  stage.place({ id: 'p', name: 'p', areas: [{ id: 'a', name: 'a', left: -4, right: 4 }, { id: 'b', name: 'b', left: 96, right: 104 }], patches: [{ id: 'path', height: 0, corners: box(0) }, { id: 'rock', height: 0.5, corners: box(100) }], joins: [{ from: spot(2), to: { patch: 'rock', x: 98, z: 0 }, by: 'portal' }], blocks: [], points: [] });
  let now = T;
  const run = (ms: number, look = () => {}) => { for (const end = now + ms; now < end; now += 20) (stage.update(now), look()); };
  stage.creature(must(CreatureNow, { id: 'beware', record: beware, at: spot(0) }, 'creature'));
  run(200);
  return { stage, sounds, run, now: () => now };
};
test('through a portal somebody fades on one side and comes out on the other, and is never seen in between', () => {
  const { stage, sounds, run, now } = twoAreas(), { mover, view } = stage.parts().actors[0];
  stage.act(must(Act, { act: 1, who: 'beware', do: 'go', path: [spot(0), spot(2), { patch: 'rock', x: 98, z: 0 }, { patch: 'rock', x: 100, z: 0 }], starts: now(), arrives: now() + 6000, ends: now() + 6200 }, 'act'));
  let faint = 1;
  run(9000, () => {
    const { x } = stage.where('beware')!.middle;
    assert.ok(x < 3 || x > 97, `${x}`);
    assert.ok(Math.abs(mover.root.x - mover.before.x) < 1);
    faint = Math.min(faint, view.look.uFade.value);
  });
  near(stage.where('beware')!.middle.x, 100, 0.05);
  assert.ok(faint < 0.1 && view.look.uFade.value === 1);
  assert.equal(sounds.filter((s) => s.what === 'portal').length, 1);
});
test('carried through a portal it is at once on the other side, and lands there', () => {
  const { stage, run, now } = twoAreas();
  stage.carry('beware', new Vector3(2, 1.4, 0));
  run(500);
  stage.carry('beware', new Vector3(98, 1.9, 0));
  run(100);
  near(stage.where('beware')!.middle.x, 98, 0.3);
  stage.carry('beware', null);
  run(100);
  stage.creature(must(CreatureNow, { id: 'beware', record: beware, at: { patch: 'rock', x: 98.2, z: 0 } }, 'creature'));
  stage.act(must(Act, { act: 2, who: 'beware', do: 'land', path: [], starts: now(), arrives: now(), ends: now() + 1400 }, 'act'));
  run(3000);
  near(stage.where('beware')!.middle.x, 98.2, 0.2);
});

test('a thing the owner lets go of falls at an even gain, bounces as much as it is bouncy, and rests at its spot', () => {
  const fall = (name: string, answers: boolean) => {
    const stage = createStage(), record = must(ItemRecord, json(`items/${name}`), name), at = { patch: 'path', x: 0.6, z: 0.2 };
    stage.place(must(Place, json('places/corner'), 'corner'));
    stage.thing({ id: 'it', record, at: { patch: 'path', x: 0, z: 0 } });
    stage.update(1_000_000);
    for (let t = 1; t < 40; t++) (stage.carry('it', new Vector3(0.6, 1.8, 0.2)), stage.update(1_000_000 + t * 16));
    stage.release('it', new Vector3(), at);
    const ys: number[] = [];
    for (let t = 40; t < 400; t++) {
      if (answers && t === 46) stage.thing({ id: 'it', record, at: { ...at, x: 0.61 } }); // the server, a moment later
      stage.update(1_000_000 + t * 16);
      ys.push(stage.where('it')!.middle.y);
    }
    const low = ys.at(-1)!, hit = ys.findIndex((y) => y < low + 0.03), far = (i: number) => ys[i] - ys[i + 6]; // over six frames, because frames and ticks do not match
    for (let i = 1; i + 12 < hit; i++) assert.ok(far(i + 6) > far(i), `${name} slows down before it lands`);
    assert.ok(Math.abs(stage.where('it')!.middle.x - 0.6) < 0.03);
    return { up: Math.max(...ys.slice(hit)) - low, high: ys[0] - low };
  };
  for (const answers of [false, true]) {
    const plum = fall('bouncing-plum', answers), rock = fall('very-good-rock', answers);
    assert.ok(plum.up > plum.high * 0.3, `the plum: ${plum.up} of ${plum.high}`);
    assert.ok(rock.up < rock.high * 0.08, `the rock: ${rock.up} of ${rock.high}`);
  }
});

test('the picture of a thing holds all of it, also the parts that stick out', () => {
  for (const name of fs.readdirSync(new URL('../shared/examples/items/', import.meta.url))) {
    const record = must(ItemRecord, json(`items/${name.replace('.json', '')}`), name);
    for (const r of [record, { ...record, layers: [...record.layers, { ...record.layers[0], w: 0.4, x: 1.4, y: 1.2 }] }]) {
      const { frame } = new ItemDrawing(r);
      assert.ok(frame.half >= r.size * 0.5 && (r === record || frame.x + frame.half > r.size * 1.7), name);
    }
  }
});

// ---- shop, sparks and care -------------------------------------------------------------------------------------------

const glade = must(Place, JSON.parse(fs.readFileSync(new URL('../home/places/glade-deep.json', import.meta.url), 'utf8')), 'the deep glade');
function inGlade(at = { patch: 'glade', x: 0.2, z: 0.35 }, dirt?: number) {
  const stage = createStage(), sounds: Heard[] = [];
  stage.onSound = (s) => sounds.push(s);
  stage.place(glade);
  stage.creature(must(CreatureNow, { id: 'beware', record: beware, at, ...(dirt && { dirt }) }, 'creature'));
  let time = T;
  stage.update(time);
  const run = (ms: number, look = () => {}) => {
    for (const end = time + ms; time < end; ) (stage.update((time += 16)), look());
  };
  return { stage, sounds, run, now: () => time, actor: () => stage.parts().actors[0] };
}
test('what is for sale lies on the counter, side by side, and leaves it when it is bought', () => {
  const { stage, run } = inGlade(), record = must(ItemRecord, json('items/moon-biscuit'), 'biscuit'), { counter } = glade;
  for (const slot of [0, 1, 2, 3]) stage.thing({ id: `good-${slot}`, record, in: 'shop', slot });
  run(300);
  const at = [0, 1, 2, 3].map((i) => stage.where(`good-${i}`)!.middle);
  assert.ok(at.every((p, i) => p.y > counter!.height && p.y < counter!.height + 0.4 && (!i || p.x > at[i - 1].x + record.size)));
  const ray = new Raycaster(new Vector3(at[2].x, at[2].y, 6), new Vector3(0, 0, -1));
  assert.equal(stage.under(ray), 'good-2');
  stage.thing({ id: 'good-2', record, in: 'owner' });
  run(1500);
  near(stage.where('good-2')!.middle.x, glade.basket!.x); // it has flown into your basket
});
test('the newest of your basket peek out of it, and the shelf holds what it is given, drawn so that it fits', () => {
  const { stage, run } = inGlade(), record = must(ItemRecord, { ...(json('items/moon-biscuit') as object), size: 0.2 }, 'big'), { basket, shelf } = glade;
  const ids = Array.from({ length: BASKET_SHOWN + 2 }, (_, i) => `mine-${i}`);
  for (const id of ids) stage.thing({ id, record, in: 'owner' });
  run(100);
  assert.deepEqual(ids.map((id) => !!stage.where(id)), ids.map((_, i) => i >= 2), 'the two oldest are under the others');
  assert.ok(Math.abs(stage.where(ids.at(-1)!)!.middle.x - basket!.x) < 0.01 && stage.where(ids.at(-1)!)!.height <= FITS.basket * 2);
  stage.gone(ids.at(-1)!);
  run(100);
  assert.ok(stage.where('mine-1'), 'the next one comes up');
  stage.thing({ id: 'up', record, in: SHELF, slot: 4 });
  run(100);
  assert.ok(stage.where('up')!.middle.y > 0.76 && Math.abs(stage.where('up')!.middle.x - shelf!.x) < 0.01);
  assert.equal(stage.where('up')!.height, FITS.shelf * 2);
});
test('a spark hangs over the ground where it was left, can be tapped, and rings when it is taken', () => {
  const { stage, run, sounds } = inGlade();
  stage.spark({ id: 'spark-1', at: { patch: 'glade', x: 2, z: 0.6 } });
  run(1500);
  const { middle } = stage.where('spark-1')!;
  assert.ok(middle.y > 0.1 && middle.y < 0.5);
  near(middle.x, 2);
  assert.equal(stage.under(new Raycaster(new Vector3(2.1, middle.y, 6), new Vector3(0, 0, -1))), 'spark-1');
  stage.gone('spark-1');
  assert.equal(stage.where('spark-1'), null);
  assert.deepEqual(sounds.map((s) => s.what).filter((w) => w === 'spark'), ['spark']);
});
test('dirt comes and goes softly, and a brush brings off mud from the dirty and stars from the clean', () => {
  const { stage, run, actor } = inGlade(undefined, 0.8), { id, record, at } = { id: 'beware', record: beware, at: { patch: 'glade', x: 0.2, z: 0.35 } };
  near(actor().mover.dirt, 0.8, 0.01);
  stage.creature(must(CreatureNow, { id, record, at, dirt: 0.3 }, 'washed a bit'));
  run(50);
  assert.ok(actor().mover.dirt > 0.5, 'not all at once');
  run(6000);
  near(actor().mover.dirt, 0.3, 0.02);
  // counted as clean: the card says so at once, so not one speck may be left
  stage.creature(must(CreatureNow, { id, record, at }, 'clean'));
  run(50);
  assert.equal(actor().mover.dirt, 0);
  assert.equal(actor().view.look.uDirt.value, 0);
});
test('it eats bite by bite until the thing is gone, and in the tub there are bubbles', () => {
  const { stage, run, now, sounds } = inGlade(), record = must(ItemRecord, json('items/moon-biscuit'), 'biscuit');
  stage.thing({ id: 'biscuit', record, heldBy: 'beware' });
  run(500);
  const start = now();
  stage.act(must(Act, { act: 1, who: 'beware', do: 'eat', about: 'biscuit', path: [], starts: start, arrives: start, ends: start + 5000 }, 'eat'));
  run(3300);
  const { bitten } = stage.parts().props[0].thing;
  assert.ok(bitten > 0.4 && bitten < 1, `${bitten}`);
  stage.gone('biscuit');
  run(2000);
  assert.ok(sounds.filter((s) => s.what === 'munch').length >= 2);

  const tub = inGlade({ patch: 'tub', x: -10.6, z: -0.7 }), begins = tub.now();
  tub.stage.act(must(Act, { act: 1, who: 'beware', do: 'hop', to: 'tub', path: [], starts: begins, arrives: begins, ends: begins + 4400 }, 'hop'));
  tub.run(4000);
  assert.ok(tub.sounds.some((s) => s.what === 'foam'));
});
test('somebody wraps itself up: it shrinks away, the egg grows in its place, and it can hatch out of it again', () => {
  const stage = createStage(), sounds: Heard[] = [];
  stage.onSound = (s) => sounds.push(s);
  stage.place(must(Place, json('places/corner'), 'corner'));
  const me = must(CreatureNow, { id: 'beware', record: beware, at: spot(0.4) }, 'beware');
  const egg = { id: 'second', at: spot(0.4), main: '#aabbcc', accent: '#ffcc00', ready: false };
  let now = T;
  const run = (ms: number, look = () => {}) => { for (const end = now + ms; now < end; look()) stage.update((now += 20)); };
  stage.creature(me);
  run(1000);
  stage.wrap('beware', egg, now);
  const sizes: number[] = [];
  run(6000, () => {
    const { actors, eggs } = stage.parts();
    assert.equal(actors.length, 0, 'it is one of them no more');
    sizes.push(eggs[0].size);
    assert.ok(stage.where('second') && !stage.where('beware'));
  });
  assert.equal(sizes[0], 0);
  assert.equal(sizes.at(-1), 1);
  assert.ok(sizes.every((s) => Number.isFinite(s) && s >= 0 && s < 1.5));
  assert.ok(sounds.some((s) => s.what === 'egg-moves'));
  stage.hatch('second', me, now);
  run(16_000);
  assert.ok(stage.where('beware') && !stage.where('second'));
  near(stage.parts().actors[0].mover.growth, 1, 0.01);
  // Told late, for instance to a page that has just come back: no show, and the egg is simply there.
  stage.wrap('beware', egg, now - 60_000);
  run(40);
  assert.equal(stage.parts().eggs[0].size, 1);
  stage.afresh();
  stage.dispose();
});
test('two whirl round each other: off the ground, new looks in the middle of it, and back on their own spots', () => {
  for (const frame of [16, 47]) {
    const stage = createStage();
    stage.place(must(Place, json('places/corner'), 'corner'));
    const [a, b] = [spot(-0.6), spot(0.6)], me = (id: string, at: object, record: object) => must(CreatureNow, { id, record, at, facing: at === a ? 'right' : 'left' }, id);
    const other = must(CreatureFile, json('creatures/steepwell'), 'steepwell').record, changed = { ...beware, neck: { kind: 'bow', size: 1 } };
    let now = T;
    stage.creature(me('one', a, beware));
    stage.creature(me('two', b, other));
    stage.update(now);
    const times = { starts: T + 500, swaps: T + 10_500, ends: T + 14_500 };
    stage.whirl(['one', 'two'], times);
    stage.whirl(['one', 'two'], times); // told twice after a new connection
    let high = 0, crossed = 0, side = 0, swapped = false, before: { x: number; y: number } | null = null;
    while (now < times.ends + 1500) {
      now += frame;
      // As the page does it: first the news, then the picture.
      if (!swapped && now >= times.swaps) {
        stage.creature(me('one', a, changed));
        swapped = true;
      }
      stage.update(now);
      const { actors } = stage.parts(), one = actors.find((x) => x.id === 'one')!.mover;
      assert.ok(Object.values(one.root).every(Number.isFinite), `${now - T}`);
      if (before) assert.ok(Math.hypot(one.root.x - before.x, one.root.y - before.y) < 0.03 * frame, `it jumps at ${now - T}`);
      before = { ...one.root };
      high = Math.max(high, one.root.y);
      if (Math.abs(one.root.x) > 0.1 && Math.sign(one.root.x) !== side) [side, crossed] = [Math.sign(one.root.x), crossed + 1];
    }
    assert.ok(high > 0.4 && crossed > 10, `${high} high, ${crossed} times past the middle`);
    for (const [id, x] of [['one', -0.6], ['two', 0.6]] as const) {
      const m = stage.parts().actors.find((y) => y.id === id)!.mover;
      near(m.root.x, x, 0.05);
      near(m.root.y, 0, 0.05);
      assert.equal(m.facing, x < 0 ? 1 : -1, 'face to face');
    }
    stage.dispose();
  }
});
test('stopped on its way it stands where it is, and does not walk on to its old goal', () => {
  const { stage, run, now } = inGlade({ patch: 'glade', x: -1, z: 0.6 }), start = now();
  const spot = (x: number) => ({ patch: 'glade', x, z: 0.6 });
  stage.act(must(Act, { act: 1, who: 'beware', do: 'go', path: [spot(-1), spot(4)], starts: start, arrives: start + 10_000, ends: start + 10_400 }, 'go'));
  run(3000);
  const at = now(), here = -1 + 5 * 0.3;
  for (const [i, act] of ['patted', 'attend'].entries()) {
    stage.act(must(Act, { act: 2 + i, who: 'beware', do: act, path: [], starts: at + i * 2000, arrives: at + i * 2000, ends: at + 2000 + i * 2000 }, act));
    let far = 0;
    run(2000, () => (far = Math.max(far, Math.abs(stage.where('beware')!.middle.x - here))));
    assert.ok(far < 0.12, `${act}: ${far}`);
  }
  // And then on from there.
  const again = now();
  stage.act(must(Act, { act: 9, who: 'beware', do: 'go', path: [spot(here), spot(4)], starts: again, arrives: again + 7000, ends: again + 7400 }, 'go'));
  run(7500);
  near(stage.where('beware')!.middle.x, 4, 0.05);
});

test('an egg shows how it is by its size: asleep when there is no room, growing while somebody changes inside', () => {
  const stage = createStage(),
    egg = (more = {}) => ({ id: 'e', at: spot(0), main: '#3F86A0', accent: '#FFB27A', ready: false, ...more });
  const tall = (now: number) => {
    stage.update(now);
    return stage.where('e')!.height;
  };
  stage.update(T);
  stage.egg(egg());
  const asleep = tall(T + 100);
  stage.egg(egg({ ready: true }));
  const ready = tall(T + 1400);
  for (let now = T + 1500; now < T + 6000; now += 200) stage.update(now);
  const whole = tall(T + 6000);
  assert.ok(asleep < whole * 0.7 && ready > asleep, `${asleep} ${ready} ${whole}`);
  stage.gone('e');
  stage.egg(egg({ of: { who: 'x', name: 'X', since: T + 6000, about: T + 66_000 } }));
  const sizes = [10_000, 36_000, 66_000].map((t) => {
    for (let now = T + t - 3500; now < T + t; now += 100) stage.update(now);
    return tall(T + t);
  });
  assert.ok(sizes[0] < sizes[1] && sizes[1] < sizes[2], `it grows: ${sizes}`);
  assert.ok(sizes[2] > whole * 0.95);
  stage.dispose();
});

test('one that sulks turns its back and sits, and is up again when the jealousy is over', () => {
  const stage = createStage(),
    one = (id: string, x: number, more = {}) => must(CreatureNow, { id, record: beware, at: spot(x), ...more }, id);
  const run = (from: number, to: number) => {
    for (let now = from; now <= to; now += 100) stage.update(now);
  };
  stage.update(T);
  stage.creature(one('rival', -1));
  stage.creature(one('beware', 0, { facing: 'left' }));
  run(T, T + 1000);
  const before = stage.moodOf('beware');
  stage.creature(one('beware', 0, { facing: 'left', upset: { why: 'jealous', of: 'rival', since: T + 1000 } }));
  stage.act(must(Act, { act: 1, who: 'beware', do: 'sulk', to: 'rival', path: [], starts: T + 1000, arrives: T + 1000, ends: T + 4800 }, 'sulk'));
  run(T + 1000, T + 5000);
  assert.equal(before, null);
  assert.deepEqual(stage.moodOf('beware'), { as: 'sulk', stance: 'sit', facing: 1, mark: 'envy' });
  stage.creature(one('beware', 0, { facing: 'left' }));
  stage.act(must(Act, { act: 2, who: 'beware', do: 'hop', path: [], starts: T + 5000, arrives: T + 5000, ends: T + 6000 }, 'hop'));
  run(T + 5000, T + 7000);
  assert.equal(stage.moodOf('beware'), null);
  assert.equal(stage.stanceOf('beware'), 'stand');
  stage.dispose();
});

test('a foot on the ground does not slide, walking or running', () => {
  for (const speed of [0.6, 1.2, 3]) {
    const built = build(beware),
      walk = new Walk(built.bones),
      dt = 1 / 120,
      leg = built.bones.limbs.legs[0];
    let at = 0, before: number | null = null, slid = 0, gone = 0;
    for (let i = 0; i < 1200; i++) {
      walk.step(dt, speed, true, i * dt, {} as never);
      at += speed * dt;
      const foot = { x: leg.x, y: 0, angle: 0 };
      walk.foot(leg, foot, 1);
      const down = foot.y === 0;
      if (i > 240 && down && before !== null) (slid += Math.abs(at + foot.x - before), (gone += speed * dt));
      before = down ? at + foot.x : null;
    }
    assert.ok(gone > 1 && slid / gone < 0.03, `at ${speed}: ${(slid / gone).toFixed(3)} of the way slid`);
  }
});

test('a gust lifts the small and light ones, only shoves the heavy, and all of them end where they were', () => {
  const stage = createStage(),
    of = (id: string, x: number, size: number, weight: number) =>
      must(CreatureNow, { id, record: { ...beware, body: { ...beware.body, size }, moves: { ...beware.moves, weight } }, at: spot(x) }, id);
  stage.update(T);
  stage.creature(of('small', -1, 0.72, 0.1));
  stage.creature(of('big', 1, 1.3, 0.9));
  stage.thing({ id: 'plum', record: must(ItemRecord, json('items/bouncing-plum'), 'plum'), at: spot(0, 0.5), wrapped: false } as never);
  for (let now = T; now < T + 2000; now += 16) stage.update(now);
  const at = (id: string) => stage.where(id)!.middle.clone();
  const before = { small: at('small'), big: at('big'), plum: at('plum') },
    high = { small: 0, big: 0, plum: 0 }, far = { small: 0, big: 0, plum: 0 };
  stage.gust(-2, 2);
  for (let now = T + 2000; now < T + 8000; now += 16) {
    stage.update(now);
    for (const id of ['small', 'big', 'plum'] as const) {
      if (now < T + 3600) high[id] = Math.max(high[id], at(id).y - before[id].y); // later it may hop of its own accord
      if (now < T + 3600) far[id] = Math.max(far[id], at(id).x - before[id].x);
    }
  }
  assert.ok(high.small > 0.15 && high.big < 0.1, `${high.small} ${high.big}`); // (the big one may be in a little hop of its own)
  assert.ok(far.small > far.big && far.big > 0.02, `${far.small} ${far.big}`);
  assert.ok(high.plum > 0.03 && far.plum > 0.05);
  for (const id of ['small', 'big', 'plum'] as const) near(at(id).x, before[id].x, 0.03);
  stage.dispose();
});

test('a new egg grows until it is expected, and sleeps after that while there is no room', () => {
  const egg = { id: 'e', at: spot(0), main: '#3F86A0', accent: '#FFB27A', ready: false, since: T, about: T + 100_000 };
  assert.equal(eggState(egg, T + 50_000), 'growing');
  assert.ok(eggSize(egg, T + 10_000) < eggSize(egg, T + 90_000));
  assert.equal(eggState(egg, T + 100_001), 'resting');
  assert.equal(eggState({ ...egg, ready: true }, T + 100_001), 'ready');
  assert.equal(eggState({ ...egg, since: undefined, about: undefined }, T), 'resting');
});

test('upset: it tries for your eye while it waits and sulks while the world has it sulk, with a sign for why', () => {
  const stage = createStage(),
    one = (id: string, x: number, more = {}) => must(CreatureNow, { id, record: beware, at: spot(x), ...more }, id);
  const run = (from: number, to: number) => {
    for (let now = from; now <= to; now += 100) stage.update(now);
  };
  const act = (n: number, doing: string, at: number) => stage.act(must(Act, { act: n, who: 'beware', do: doing, path: [], starts: at, arrives: at, ends: at + 3000 }, doing));
  stage.update(T);
  stage.creature(one('rival', -1));
  stage.creature(one('beware', 0));
  for (const [i, [why, mark]] of ([['jealous', 'envy'], ['fell out', 'scribble'], ['left alone', null]] as const).entries()) {
    const at = T + i * 12_000;
    stage.creature(one('beware', 0, { upset: { why, ...(why !== 'left alone' && { of: 'rival' }), since: at } }));
    act(10 * i + 1, 'wait', at);
    run(at, at + 2000);
    assert.equal(stage.moodOf('beware')?.as, 'seek', why);
    assert.equal(stage.moodOf('beware')?.mark, mark, why);
    act(10 * i + 2, 'sulk', at + 3000);
    run(at + 2000, at + 6000);
    assert.equal(stage.moodOf('beware')?.as, 'sulk', why);
    stage.creature(one('beware', 0));
    run(at + 6000, at + 8000);
    assert.equal(stage.moodOf('beware'), null);
  }
  stage.dispose();
});

test('upset: now and then it looks over at the one it is about, side-eyed; with nobody it is about, never', () => {
  for (const [of, seen] of [['rival', true], [undefined, false]] as const) {
    const stage = createStage(),
      one = (id: string, x: number, more = {}) => must(CreatureNow, { id, record: beware, at: spot(x), ...more }, id);
    stage.update(T);
    stage.creature(one('rival', -1));
    stage.creature(one('beware', 0));
    stage.creature(one('beware', 0, { upset: { why: of ? 'jealous' : 'left alone', ...(of && { of }), since: T } }));
    const mover = stage.parts().actors.find((a) => a.id === 'beware')!.mover;
    let looked = false;
    for (let now = T; now < T + 25_000; now += 50) {
      stage.update(now);
      looked ||= mover.layers.mood.face.aside === -0.9;
    }
    assert.equal(looked, seen);
    stage.dispose();
  }
});

test('let go of after a quick drag, somebody or something comes down where the hand is, and does not catch up after', () => {
  const { stage, run } = byThePool(), to = spot(1.5);
  run(300);
  stage.carry('beware', new Vector3(-1.5, 1.6, 0));
  run(600);
  stage.carry('beware', new Vector3(to.x, 1.6, 0), to); // flicked across
  run(20);
  stage.release('beware', new Vector3(), to);
  const xs: number[] = [];
  for (let i = 0; i < 100; i++) (run(20), xs.push(stage.where('beware')!.middle.x));
  assert.ok(xs.every((x) => Math.abs(x - to.x) < 0.2), `${xs.slice(0, 8)}`);
});

test('a quick drag is over before the server says that it began: that late word does not take anybody back', () => {
  const { stage, run, me: before } = byThePool(), to = spot(1.5);
  const beware = () => stage.where('beware')!.middle.x;
  run(300);
  stage.carry('beware', new Vector3(to.x, 1.6, 0), to);
  run(40);
  stage.release('beware', new Vector3(), to);
  run(60);
  stage.creature({ ...before, carried: true }); // the answer to having picked it up, only now
  const xs: number[] = [];
  for (let i = 0; i < 40; i++) (run(20), xs.push(beware()));
  stage.creature({ ...before, at: to, carried: false }); // and to having put it down
  for (let i = 0; i < 40; i++) (run(20), xs.push(beware()));
  assert.ok(xs.every((x) => Math.abs(x - to.x) < 0.2), `${xs.slice(0, 40)}`);
});
test('let go of by your hand: it goes on to where it lands without a snap, and what it was about to do is off', () => {
  const { stage, run, now } = byThePool();
  run(1000);
  // told ahead, as the server does: a walk that has not begun yet, and one that arrives late
  stage.act(must(Act, { act: 1, who: 'beware', do: 'go', path: [spot(0), spot(-2)], starts: now() + 100, arrives: now() + 1600, ends: now() + 1700 }, 'act'));
  for (let i = 0; i < 20; i++) (stage.carry('beware', new Vector3(i * 0.03, 1.2, 0.25)), run(16));
  const seen = stage.where('beware')!.middle.x;
  stage.release('beware', new Vector3(1, 0, 0), spot(1));
  stage.act(must(Act, { act: 2, who: 'beware', do: 'go', path: [spot(0), spot(-2)], starts: now() - 100, arrives: now() + 1400, ends: now() + 1500 }, 'act'));
  let before = seen, back = 0, most = 0;
  for (let i = 0; i < 150; i++) {
    run(16);
    const { x } = stage.where('beware')!.middle;
    back = Math.max(back, before - x);
    most = Math.max(most, x - before);
    before = x;
  }
  assert.ok(back < 0.01, `went back ${back}`);
  assert.ok(most < 0.12, `snapped ${most} in one picture`);
  near(before, 1, 0.05);
});
test('busy with a thing that is not there: no patting or hugging the air', () => {
  for (const how of ['play', 'tend', 'study'] as const) {
    const { stage, run, now } = byThePool();
    run(1000);
    stage.act(must(Act, { act: 1, who: 'beware', do: 'busy', how, to: 'taken-away', path: [], starts: now(), arrives: now(), ends: now() + 60_000 }, 'act'));
    const seen = new Set<string>();
    for (let i = 0; i < 1500; i++) {
      run(40);
      for (const s of stage.parts().actors[0].mover.around.signs.list) seen.add(s.name);
    }
    assert.ok(!seen.has('heart') && !seen.has('ask') && !seen.has('bang'), `${how}: ${[...seen]}`);
  }
});
test('sparkles, question and exclamation marks are heard, as hearts are', () => {
  const { stage, run } = byThePool(), heard: string[] = [];
  run(100);
  stage.onSound = (s) => heard.push(s.what);
  const { mover } = stage.parts().actors[0];
  for (const name of ['heart', 'star', 'ask', 'bang'] as const) mover.sign(name, 3);
  assert.deepEqual(heard, ['heart', 'sparkle', 'ask', 'bang']);
});
test('what is stacked in the cave is rocks: they tumble down, and do not fade', () => {
  const stage = createStage();
  const floor = (x: number) => [{ x: x - 3, z: -1 }, { x: x + 3, z: -1 }, { x: x + 3, z: 1 }, { x: x - 3, z: 1 }];
  const place = { id: 'two', name: 'Two', patches: [{ id: 'path', height: 0, corners: floor(0) }, { id: 'deep', height: 0, corners: floor(20) }], joins: [], blocks: [], points: [], areas: [{ id: 'glade', name: 'Glade', left: -5, right: 5 }, { id: 'cave', name: 'Cave', left: 15, right: 25, roof: true }] };
  stage.place(place as unknown as Parameters<typeof stage.place>[0]);
  stage.creature({ id: 'beware', record: beware, at: { patch: 'deep', x: 20, z: 0 }, facing: 'right', stance: 'stand', feel: 'calm', carried: false } as unknown as CreatureNow);
  let now = 1_000_000;
  const run = (ms: number) => stage.update((now += ms));
  run(1000);
  stage.act(must(Act, { act: 1, who: 'beware', do: 'busy', how: 'build', path: [], starts: now, arrives: now, ends: now + 60_000 }, 'act'));
  const seen = new Set<string>();
  let lowest = Infinity, highest = 0;
  for (let i = 0; i < 1500; i++) {
    run(40);
    for (const s of stage.parts().actors[0].mover.around.signs.list) {
      seen.add(s.name);
      if (s.name !== 'rock') continue;
      assert.equal(Signs.look(s)?.opacity ?? 1, 1);
      lowest = Math.min(lowest, s.y);
      highest = Math.max(highest, s.y);
    }
  }
  assert.ok(seen.has('rock') && !seen.has('crumb'), `${[...seen]}`);
  assert.ok(highest > 0.2 && lowest < 0.14, `from ${highest} down to ${lowest}`);
});
test('the first stone of a heap rests on the floor, also when a floating one builds it (B56)', () => {
  const floats = must(CreatureFile, json('creatures/thunderpuff'), 'thunderpuff').record;
  const lowest = [beware, floats].map((record) => {
    const stage = createStage();
    let now = T;
    stage.creature(must(CreatureNow, { id: 'one', record, at: spot(0), facing: 'right' }, 'one'));
    stage.update(now);
    stage.act(must(Act, { act: 1, who: 'one', do: 'busy', how: 'build', path: [], starts: now, arrives: now, ends: now + 60_000 }, 'act'));
    let low = Infinity;
    for (let i = 0; i < 1000; i++) {
      stage.update((now += 40));
      for (const s of stage.parts().actors[0].mover.around.signs.list) if (s.name === 'crumb' && !s.fall) low = Math.min(low, s.y);
    }
    return low;
  });
  near(lowest[0], 0.05);
  near(lowest[1], 0.05);
});
test('put away, a thing is thrown up out of the hands and flies to where it belongs, and is gone there (I42)', () => {
  const { stage, run, now } = inGlade(), record = must(ItemRecord, json('items/moon-biscuit'), 'biscuit');
  stage.thing({ id: 'biscuit', record, heldBy: 'beware' });
  run(500);
  const start = now();
  stage.act(must(Act, { act: 1, who: 'beware', do: 'put', path: [], starts: start, arrives: start, ends: start + 2400 }, 'put'));
  run(600);
  const from = stage.where('biscuit')!.middle.clone(), to = { x: from.x - 2, y: from.y + 0.3, z: from.z - 1 };
  stage.awayTo = () => to;
  stage.thing({ id: 'biscuit', record, in: 'beware' });
  assert.ok(stage.flying('biscuit'), 'on its way');
  let highest = -Infinity, last = from;
  run(1600, () => {
    const w = stage.where('biscuit');
    if (w) (highest = Math.max(highest, w.middle.y)), (last = w.middle.clone());
  });
  assert.ok(highest > Math.max(from.y, to.y) + 0.5, `up into the air: ${highest} from ${from.y}`);
  assert.ok(Math.hypot(last.x - to.x, last.z - to.z) < 0.15 && Math.abs(last.y - to.y) < 0.15, `it got there: ${last.toArray()}`);
  assert.equal(stage.where('biscuit'), null, 'gone once it got there');
  assert.ok(!stage.flying('biscuit'));
});
test('set down elsewhere by the world in the middle of a walk, it is there, and not where the walk would have taken it (B27)', () => {
  const { stage, run, now, actor } = inGlade({ patch: 'glade', x: 0, z: 0.35 });
  const at = (x: number) => ({ patch: 'glade', x, z: 0.35 });
  stage.act(must(Act, { act: 1, who: 'beware', do: 'go', path: [at(0), at(4)], starts: now(), arrives: now() + 4000, ends: now() + 4100 }, 'walk'));
  run(1000);
  // A scene sets its stage: the walk is broken off and it stands two and a half steps to the other side.
  stage.creature(must(CreatureNow, { id: 'beware', record: beware, at: at(-2.5) }, 'moved'));
  run(200);
  stage.act(must(Act, { act: 2, who: 'beware', do: 'look', path: [], starts: now(), arrives: now(), ends: now() + 2000 }, 'sad look'));
  run(2500);
  near(actor().mover.root.x, -2.5, 0.05);
  // A walk told as it goes on is no move: the page goes on walking where it was.
  stage.act(must(Act, { act: 3, who: 'beware', do: 'go', path: [at(-2.5), at(1.5)], starts: now(), arrives: now() + 4000, ends: now() + 4100 }, 'walk'));
  run(1000);
  stage.creature(must(CreatureNow, { id: 'beware', record: beware, at: at(-1.5), feel: 'happy' }, 'on the way'));
  run(1000);
  assert.ok(actor().mover.root.x > -0.8, `still walking: ${actor().mover.root.x}`);
});
test('put away with nowhere to fly to, a thing is thrown up the same way and vanishes in sparkles at the top (I42)', () => {
  const { stage, run, now } = inGlade(), record = must(ItemRecord, json('items/moon-biscuit'), 'biscuit');
  stage.thing({ id: 'biscuit', record, heldBy: 'beware' });
  run(500);
  const start = now();
  stage.act(must(Act, { act: 1, who: 'beware', do: 'put', path: [], starts: start, arrives: start, ends: start + 2400 }, 'put'));
  run(600);
  const from = stage.where('biscuit')!.middle.clone();
  stage.awayTo = () => null;
  stage.thing({ id: 'biscuit', record, in: 'beware' });
  assert.ok(stage.flying('biscuit'), 'on its way');
  const ys: number[] = [];
  let goneAt = 0, signsBefore = 0, signsAfter = 0;
  run(1200, () => {
    const w = stage.where('biscuit');
    if (w) (ys.push(w.middle.y), (signsBefore = stage.parts().signsShown));
    else if (!goneAt) (goneAt = now()), (signsAfter = stage.parts().signsShown);
  });
  const top = Math.max(...ys);
  assert.ok(top > from.y + 0.6, `up into the air: ${top} from ${from.y}`);
  assert.ok(ys.every((y, i) => !i || y >= ys[i - 1] - 1e-6), 'it only rises: it is gone at the top, before it falls');
  assert.ok(goneAt && goneAt - start - 600 < 800, `gone soon: ${goneAt - start - 600} ms`);
  assert.ok(signsAfter >= signsBefore + 8, `a burst of sparkles: ${signsBefore} then ${signsAfter}`);
  assert.equal(stage.where('biscuit'), null);
});
