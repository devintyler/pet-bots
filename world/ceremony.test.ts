// The opening of a room in the old tree: where everybody stands to watch (shared/ceremony.ts), and the world's half of it
// (ceremony.ts), through the scene of a test home.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GATHERS, STEPS, boardTimes, endOf, watchSpots } from '../shared/ceremony.ts';
import { TREE, cushionAt, fireAt, flamesFor, roomAt, trunkFor } from '../shared/tree.ts';
import { makeLife } from './begin.ts';
import { setHearts, yourHearts } from './bonds.ts';
import { asleep, whereNow } from './life.ts';
import { ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { stage } from './staged.ts';
import { SECOND } from './state.ts';
import { roundFire } from './ceremony.ts';
import { roomOf, tendTree } from './tree.ts';

const make = () => {
  const life = makeLife({ now: Date.UTC(2027, 0, 1, 10), seed: 2, place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge', 'beware'] });
  ownerWatches(life, true, 'glade');
  return life;
};

test('whatever the ring and the room, there is a place for everybody, and nobody hides the room or stands in the fire', () => {
  for (let rooms = 1; rooms <= 12; rooms++)
    for (let k = 0; k < rooms; k++) {
      const m = roomAt(k, rooms), f = fireAt(rooms), seats = watchSpots(k, rooms, rooms);
      assert.equal(seats.length, rooms, `${k} of ${rooms}`);
      for (const [i, s] of seats.entries()) {
        const at = `${k} of ${rooms}, place ${i}`;
        assert.ok(Math.hypot(s.x - f.x, s.z - f.z) > flamesFor(rooms) + 0.5, `${at}: in the fire`);
        assert.ok(Math.hypot(s.x - f.x, s.z - f.z) < trunkFor(rooms) * TREE.room - 0.5, `${at}: in the wall`);
        for (let j = 0; j < rooms; j++) assert.ok(Math.hypot(s.x - roomAt(j, rooms).x, s.z - roomAt(j, rooms).z) > TREE.room, `${at}: in room ${j}`);
        assert.ok(!(Math.abs(s.x - m.x) < TREE.room && s.z > m.z - TREE.room && s.z < m.z + TREE.room + 2), `${at}: hides the room`);
        for (const o of seats.slice(0, i)) assert.ok(Math.hypot(s.x - o.x, s.z - o.z) > 0.3, `${at}: on somebody`);
      }
    }
});

test('the boards come slowly first and then in a run, all before the last one slips', () => {
  const times = boardTimes(13), gaps = times.slice(1).map((t, i) => t - times[i]);
  assert.ok(gaps[0] > 1 && gaps.at(-1)! < 0.4 && STEPS.boards + times.at(-1)! < STEPS.slips);
  const steps = Object.values(STEPS);
  assert.deepEqual(steps, [...steps].sort((a, b) => a - b));
});

test('a room is opened: all come in from wherever they are, it is built only when it pops, its creature goes in', () => {
  const life = make(), w = life.world, [a, b, c] = w.creatures;
  // one asleep in the glade, one in the cave, one with no room of its own
  setHearts(life, b, 1);
  Object.assign(b, { stance: 'sleep' });
  const cave = w.place.patches.find((p) => p.id === 'cave')!;
  c.at = { patch: 'cave', x: 95, z: cave.corners[0].z + 0.8 };
  setHearts(life, a, 5);
  tendTree(life);
  assert.ok(roomOf(w, a.id)!.built);
  for (let again = 0; again < 2; again++) {
    assert.ok(stage(life, { name: 'ceremony-before', who: a.id }).ok);
    assert.equal(roomOf(w, a.id)!.built, false, 'its room is being built again');
    advance(life, w.now + 2 * SECOND);
    const answer = stage(life, { name: 'ceremony', who: a.id });
    assert.ok(answer.ok && answer.ceremony);
    const n = answer.ceremony, gathers = (n.builds - n.starts) / SECOND;
    assert.ok(gathers >= GATHERS.least && gathers <= GATHERS.most);
    // as the server does it: a little at a time
    const until = (end: number) => { while (w.now < end) advance(life, Math.min(end, w.now + 200)); };
    until(n.builds);
    for (const s of n.cast) {
      const at = whereNow(life.creature(s.who)!, w.now).at;
      assert.ok(at.patch === TREE.area && Math.hypot(at.x - s.x, at.z - s.z) < 0.15, `${s.who} is at its place when the building begins`);
    }
    assert.ok(!w.creatures.some(asleep));
    until(n.builds + (STEPS.pop - 0.5) * SECOND);
    assert.equal(roomOf(w, a.id)!.built, false);
    until(n.builds + (STEPS.pop + 0.5) * SECOND);
    assert.ok(roomOf(w, a.id)!.built);
    until(n.builds + STEPS.chooses * SECOND);
    const home = cushionAt(n.room, w.tree!.rooms.length), at = whereNow(a, w.now).at;
    assert.ok(Math.hypot(at.x - home.x, at.z - home.z) < 0.15, 'on its cushion for the choosing');
    assert.equal(w.creatures.filter((o) => o.plan).length, 0, 'nobody thinks of anything else meanwhile');
    until(endOf(n) + 60 * SECOND);
    assert.ok(w.creatures.some((o) => o.plan || o.act!.starts > endOf(n)), 'and then they go about their business');
  }
  assert.equal(Math.floor(yourHearts(a)), 5, 'no hearts are taken for it');
});

test('begun in the middle, it is as if it had been played up to there: the room, who stands where, and how it ends', () => {
  const begun = (from?: number) => {
    const life = make(), w = life.world, a = w.creatures[0];
    setHearts(life, a, 5);
    Object.assign(w.creatures[1], { stance: 'sleep' });
    assert.ok(stage(life, { name: 'ceremony-before', who: a.id }).ok);
    const answer = stage(life, { name: 'ceremony', who: a.id, from });
    assert.ok(answer.ok && answer.ceremony);
    const n = answer.ceremony, to = (second: number) => { const end = n.builds + second * SECOND; while (w.now < end) advance(life, Math.min(end, w.now + 200)); };
    return { life, n, to, looks: () => ({
      built: roomOf(w, a.id)!.built, awake: !w.creatures.some(asleep), plans: w.creatures.filter((c) => c.plan).length,
      stand: Object.fromEntries(w.creatures.map((c) => [c.id, whereNow(c, w.now).at])),
    }) };
  };
  for (const second of [1, 12, STEPS.pop - 0.2, STEPS.pop + 0.2, 21.5, STEPS.chooses + 0.1, STEPS.party + 1, STEPS.ends - 0.5]) {
    const played = begun(), jumped = begun(second - 0.5);
    played.to(second);
    jumped.to(Math.max(second, STEPS.enters < second && second < STEPS.chooses ? STEPS.chooses : 0));
    if (second > STEPS.enters && second < STEPS.chooses) played.to(STEPS.chooses); // on its way, each a little in its own time: compared when it is there
    const a = played.looks(), b = jumped.looks();
    assert.deepEqual({ ...b, stand: 0 }, { ...a, stand: 0 }, `at ${second}`);
    // Who of the watchers takes which place follows from where they come from; that is the same here. How exactly they stand: within a hand.
    for (const [id, at] of Object.entries(a.stand)) assert.ok(Math.hypot(at.x - b.stand[id].x, at.z - b.stand[id].z) < 0.15 && at.patch === b.stand[id].patch, `${id} at ${second}`);
    assert.deepEqual(new Set(jumped.n.cast.map((s) => s.who)), new Set(played.n.cast.map((s) => s.who)));
  }
});

test('the way to one\'s place goes round the flames, from anywhere to anywhere', () => {
  for (const rooms of [1, 4, 12]) {
    const f = fireAt(rooms), around = (r: number, a: number) => ({ x: f.x + Math.cos(a) * r, z: f.z + Math.sin(a) * r });
    for (let a = 0; a < 6.3; a += 0.37)
      for (let b = 0; b < 6.3; b += 0.41)
        for (const [r, q] of [[1.05, 1], [2.5, 1.4], [1, 3]]) {
          const way = [around(flamesFor(rooms) + r, a), ...roundFire(rooms, around(flamesFor(rooms) + r, a), around(flamesFor(rooms) + q, b)), around(flamesFor(rooms) + q, b)];
          for (let i = 1; i < way.length; i++)
            for (let t = 0; t <= 1; t += 0.05) assert.ok(Math.hypot(way[i - 1].x + (way[i].x - way[i - 1].x) * t - f.x, way[i - 1].z + (way[i].z - way[i - 1].z) * t - f.z) > flamesFor(rooms) + 0.2);
        }
  }
});
