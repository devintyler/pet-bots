// The opening of a room in the old tree: where everybody stands to watch (shared/ceremony.ts), and the world's half of it
// (ceremony.ts), through the scene of a test home.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GATHERS, SAYS, STEPS, boardTimes, endOf, watchSpots } from '../shared/ceremony.ts';
import { must } from '../shared/check.ts';
import { News } from '../shared/messages.ts';
import { TREE, cushionAt, fireAt, flamesFor, roomAt, trunkFor } from '../shared/tree.ts';
import { ROOM, roomThings } from './baskets.ts';
import { fillIn, makeLife } from './begin.ts';
import { setHearts, yourHearts } from './bonds.ts';
import { AWAY, RESTS, SETTLES, openRoom, roundFire } from './ceremony.ts';
import { CUSHIONS, OFFERS, PAINTS, RUGS, asksWhy, heardWhy, offersFor, paintMeant, toldWhy, wantsWhy } from './choosing.ts';
import { openEgg } from './eggs.ts';
import { sayGoodbye } from './farewell.ts';
import { Life, asleep, whereNow } from './life.ts';
import { drop, ownerWatches, pickUp, poke } from './owner.ts';
import { advance } from './run.ts';
import { stage } from './staged.ts';
import { SECOND } from './state.ts';
import type { World } from './state.ts';
import { mayGoIn, openAtOnce, roomOf, tendTree, treeNow } from './tree.ts';
import { welcome } from './welcome.ts';

const make = (seed = 2, hour = 10) => {
  const life = makeLife({ now: Date.UTC(2027, 0, 1, hour), seed, place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge', 'beware'] });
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

/** As the server does it: a little at a time. */
const until = (life: Life, end: number) => { while (life.world.now < end) advance(life, Math.min(end, life.world.now + 200)); };
const on = (life: Life) => life.world.tree!.opening!.now;
const step = (life: Life, s: number) => on(life).builds + s * SECOND;
const nextOf = (life: Life) => life.world.tree!.next?.who;
/** Your page shows the tree. */
const look = (life: Life, sees = true) => void (life.treeSeen = sees);
/** One with a room that waits for your tap, and your page in the tree. */
function waiting(seed = 2, hour = 10) {
  const life = make(seed, hour), w = life.world, c = w.creatures[0];
  setHearts(life, c, 3);
  until(life, w.now + SETTLES + SECOND);
  assert.equal(w.tree!.next?.who, c.id);
  look(life);
  return { life, w, c, room: roomOf(w, c.id)! };
}

test('a room is opened: all come in from wherever they are, it is built only when it pops, its creature goes in and says why', () => {
  const life = make(), w = life.world, [a, b, c] = w.creatures;
  // one asleep in the glade, one in the cave, one with no room of its own
  setHearts(life, b, 1);
  Object.assign(b, { stance: 'sleep' });
  const cave = w.place.patches.find((p) => p.id === 'cave')!;
  c.at = { patch: 'cave', x: 95, z: cave.corners[0].z + 0.8 };
  setHearts(life, a, 5);
  openAtOnce(life);
  assert.ok(roomOf(w, a.id)!.built);
  look(life);
  for (let again = 0; again < 2; again++) {
    assert.ok(stage(life, { name: 'ceremony-before', who: a.id }).ok);
    assert.equal(roomOf(w, a.id)!.built, false, 'its room is being built again');
    advance(life, w.now + 2 * SECOND);
    life.news = [];
    assert.ok(stage(life, { name: 'ceremony', who: a.id }).ok);
    const n = on(life), gathers = (n.builds - n.starts) / SECOND, { look: chosen, says, tries } = roomOf(w, a.id)!.choice!;
    assert.deepEqual(life.news.findLast((x) => x.kind === 'room-opens'), { ...life.news.at(-1)!, opens: n }, 'the page is told, last of all');
    assert.ok(gathers >= GATHERS.least && gathers <= GATHERS.most);
    until(life, n.builds);
    for (const s of n.cast) {
      const at = whereNow(life.creature(s.who)!, w.now).at;
      assert.ok(at.patch === TREE.area && Math.hypot(at.x - s.x, at.z - s.z) < 0.15, `${s.who} is at its place when the building begins`);
    }
    assert.ok(!w.creatures.some(asleep));
    until(life, step(life, STEPS.pop - 0.5));
    assert.equal(roomOf(w, a.id)!.built, false);
    until(life, step(life, STEPS.pop + 0.5));
    assert.ok(roomOf(w, a.id)!.built);
    until(life, step(life, STEPS.chooses));
    const home = cushionAt(n.room, w.tree!.rooms.length), at = whereNow(a, w.now).at;
    assert.ok(Math.hypot(at.x - home.x, at.z - home.z) < 0.15, 'on its cushion for the choosing');
    assert.equal(w.creatures.filter((o) => o.plan).length, 0, 'nobody thinks of anything else meanwhile');
    until(life, step(life, STEPS.chooses + SAYS + 0.3));
    assert.deepEqual([a.act!.do, a.act!.words], ['say', says], 'it says why');
    assert.ok(a.act!.ends <= step(life, STEPS.colours) + 1, 'and is done before the colours spread');
    assert.ok(tries.length === 3 && tries.at(-1) === chosen.wall && new Set(tries).size === 3);
    until(life, endOf(n) + 60 * SECOND);
    assert.ok(w.creatures.some((o) => o.plan || o.act!.starts > endOf(n)), 'and then they go about their business');
    const { wall, rug, cushion, opened, earned, choice } = roomOf(w, a.id)!;
    assert.deepEqual([wall, rug, cushion, opened, earned, choice], [chosen.wall, chosen.rug, chosen.cushion, true, undefined, undefined]);
  }
  assert.equal(Math.floor(yourHearts(a)), 5, 'no hearts are taken for it');
});

test('begun in the middle, it is as if it had been played up to there: the room, who stands where, and how it ends', () => {
  const begun = (from?: number) => {
    const life = make(), w = life.world, a = w.creatures[0];
    setHearts(life, a, 5);
    Object.assign(w.creatures[1], { stance: 'sleep' });
    tendTree(life);
    assert.ok(stage(life, { name: 'ceremony-before', who: a.id }).ok);
    look(life);
    assert.ok(stage(life, { name: 'ceremony', who: a.id, from }).ok);
    const n = on(life), to = (second: number) => until(life, n.builds + second * SECOND);
    return { life, n, to, looks: () => ({
      built: roomOf(w, a.id)!.built, opened: !!roomOf(w, a.id)!.opened, said: !!w.tree!.opening!.said, says: a.act?.do === 'say' && a.act.ends > w.now, awake: !w.creatures.some(asleep), plans: w.creatures.filter((c) => c.plan).length,
      stand: Object.fromEntries(w.creatures.map((c) => [c.id, whereNow(c, w.now).at])),
    }) };
  };
  for (const second of [1, 12, STEPS.pop - 0.2, STEPS.pop + 0.2, 21.5, STEPS.chooses + 0.1, STEPS.chooses + SAYS + 1, STEPS.party + 1, STEPS.ends - 0.5]) {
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

test('at three hearts its room waits for your tap: nobody is told before the moment has passed, and nothing treats it as a room', () => {
  const life = make(), w = life.world, [a, b] = w.creatures;
  tendTree(life);
  assert.equal(openRoom(life, a.id).ok, false, 'not before it has earned it');
  setHearts(life, a, 3);
  until(life, w.now + SETTLES - SECOND);
  assert.ok(!treeNow(life)!.rooms.some((r) => r.ready !== undefined));
  until(life, w.now + 2 * SECOND);
  setHearts(life, b, 3);
  until(life, w.now + 2 * SETTLES);
  const rooms = treeNow(life)!.rooms, mine = rooms.find((r) => r.who === a.id)!;
  assert.deepEqual(rooms.filter((r) => r.ready !== undefined).map((r) => r.who), [a.id], 'one at a time');
  assert.ok(!mine.built && !mayGoIn(w, a));
  const news = welcome(life, 'p', 'act');
  must(News, news, 'the welcome');
  assert.ok(!JSON.stringify(news).includes('choice') && !JSON.stringify(news.tree).includes(roomOf(w, a.id)!.choice!.look.wall), 'what it will choose is not given away');
  assert.match(openRoom(life, b.id).why!, /not ready/);
  // It waits, a day and a night if need be, and never begins by itself.
  until(life, w.now + 3 * 60 * SECOND);
  for (let i = 0; i < 24; i++) advance(life, w.now + 3600 * SECOND);
  assert.ok(!w.tree!.opening && !roomOf(w, a.id)!.built);
  assert.equal(w.tree!.next?.who, a.id);
  // Seen, it is the next one's turn, a while later.
  look(life);
  assert.ok(openRoom(life, a.id).ok && openRoom(life, a.id).ok, 'tapped on two pages');
  assert.match(openRoom(life, b.id).why!, /one room at a time/);
  until(life, endOf(on(life)) + SECOND);
  assert.ok(roomOf(w, a.id)!.opened && !w.tree!.next);
  until(life, w.now + RESTS + SECOND);
  assert.equal(nextOf(life), b.id);
});

test('a world from before there were ceremonies: each room waits for its own, and comes back as it was with all that is in it', () => {
  const life = make(), w = life.world, [a, b] = w.creatures;
  setHearts(life, a, 5);
  setHearts(life, b, 4);
  openAtOnce(life);
  // As it was saved then: built rooms, and nothing else known of them. More presents than a basket holds.
  const looks: Record<string, object> = {};
  for (const r of w.tree!.rooms) {
    delete r.opened;
    if (r.built) r.lit = w.now - (r.who === b.id ? 9 : 5) * 86_400_000;
    looks[r.who] = { wall: r.wall, rug: r.rug, cushion: r.cushion, pattern: r.pattern, cushionKind: r.cushionKind };
  }
  const gifts = Array.from({ length: ROOM + 7 }, (_, i) => ({ id: `gift-${i}`, record: w.things[0].record, in: a.id, from: 'owner', for: a.id, room: true as const }));
  w.things.push(...gifts);
  const saved = JSON.parse(JSON.stringify(w)) as World, before = JSON.stringify(saved.things);
  const world = fillIn(JSON.parse(JSON.stringify(saved))), again = new Life(world);
  assert.equal(JSON.stringify(world.things), before);
  assert.ok(world.tree!.rooms.every((r) => !r.built && !r.opened));
  assert.deepEqual(JSON.parse(JSON.stringify(fillIn(JSON.parse(JSON.stringify(world))).tree)), JSON.parse(JSON.stringify(world.tree)), 'loading it once more changes nothing');
  ownerWatches(again, true, 'glade');
  until(again, world.now + 10 * 60 * SECOND);
  const inside = () => world.things.filter((t) => t.id.startsWith('gift-') && t.in === a.id && t.room).length + world.things.filter((t) => t.id.startsWith('gift-') && t.heldBy === a.id).length;
  assert.ok(world.things.filter((t) => t.id.startsWith('gift-')).length === ROOM + 7 && inside() === ROOM + 7, 'its things stay with it');
  // What you give it meanwhile goes there too, however full.
  world.things.push({ id: 'gift-new', record: w.things[0].record, in: a.id, from: 'owner', for: a.id });
  until(again, world.now + SECOND);
  assert.ok(again.thing('gift-new')!.room);
  // The one that had its room first comes first.
  for (const who of [b.id, a.id]) {
    assert.equal(world.tree!.next?.who, who);
    look(again);
    assert.ok(openRoom(again, who).ok);
    assert.equal(on(again).tries.at(-1), (looks[who] as { wall: string }).wall);
    until(again, endOf(on(again)) + SECOND);
    const { wall, rug, cushion, pattern, cushionKind, opened, was } = roomOf(world, who)!;
    assert.deepEqual({ wall, rug, cushion, pattern, cushionKind }, looks[who], 'the very room it had');
    assert.ok(opened && !was);
    until(again, world.now + RESTS + SECOND);
  }
  assert.ok(roomThings(world, a.id).length >= ROOM + 7);
  assert.deepEqual(world.tree!.next, undefined);
});

test('nobody sees it: called off, everything as before your tap, and it waits again; once the party is on, you have seen it', () => {
  for (const at of [-2, STEPS.boards, STEPS.pop + 1, STEPS.chooses + SAYS + 0.2]) {
    const { life, w, c, room } = waiting(), first = w.tree!.next!.since;
    w.things.push({ id: 'gift', record: w.things[0].record, in: c.id, from: 'owner', for: c.id });
    const settled = structuredClone(room.choice);
    assert.ok(openRoom(life, c.id).ok);
    until(life, step(life, at));
    look(life, false);
    until(life, w.now + AWAY - SECOND);
    assert.ok(w.tree!.opening, 'a page that loads again is back by now');
    life.news = [];
    until(life, w.now + 2 * SECOND);
    assert.ok(!w.tree!.opening && !room.built && !room.opened, `left at ${at}`);
    assert.ok(life.news.some((n) => n.kind === 'room-opens' && !n.opens), 'the page is told');
    assert.ok(w.tree!.next!.who === c.id && w.tree!.next!.since > first, 'a new notice');
    assert.deepEqual(room.choice, settled, 'what it will say is not asked for again');
    assert.ok(life.thing('gift')!.in === c.id);
    until(life, w.now + 90 * SECOND);
    assert.ok(w.creatures.every((o) => whereNow(o, w.now).at.patch !== TREE.area), 'out they go');
    look(life);
    assert.ok(openRoom(life, c.id).ok);
    until(life, step(life, STEPS.party) + 2 * SECOND);
    look(life, false);
    until(life, endOf(on(life)) + AWAY + SECOND);
    assert.ok(room.built && room.opened && !w.tree!.next);
  }
});

test('a restart in the middle: with a page back in time it goes on where it is, otherwise it waits for you again', () => {
  for (const gone of [5, 300]) {
    const { life, w, c } = waiting();
    assert.ok(openRoom(life, c.id).ok);
    until(life, step(life, STEPS.chooses + 1));
    const again = new Life(fillIn(JSON.parse(JSON.stringify(w)))), v = again.world, ends = endOf(on(again));
    ownerWatches(again, false); // as the server begins
    advance(again, v.now + gone * SECOND);
    ownerWatches(again, true, TREE.area);
    look(again);
    advance(again, v.now + 100);
    if (gone > 12) {
      assert.ok(!v.tree!.opening && !roomOf(v, c.id)!.built);
      assert.equal(v.tree!.next?.who, c.id);
      continue;
    }
    must(News, welcome(again, 'p', 'act'), 'a page that comes in the middle');
    assert.equal(endOf(welcome(again, 'p', 'act').opens!), ends);
    until(again, ends + SECOND);
    assert.ok(roomOf(v, c.id)!.opened);
  }
});

test('what comes in between: a goodbye, an egg, a hand, a night, and one that is an egg itself', () => {
  const { life, w, c } = waiting(2, 23), [, b, d] = w.creatures;
  assert.ok(life.night);
  assert.ok(pickUp(life, b.id).ok); // in your hand as you tap
  assert.ok(openRoom(life, c.id).ok);
  assert.ok(!b.carried);
  assert.match(sayGoodbye(life, d.id).why!, /first the room/);
  assert.match(openEgg(life, 'egg').why!, /first the room/);
  assert.ok(!pickUp(life, c.id).ok, 'its own creature is not taken away from it');
  until(life, step(life, STEPS.boards + 2));
  assert.ok(!w.creatures.some(asleep), 'also at night');
  // Another one is carried out into the glade and let go of: back it comes.
  setHearts(life, b, 3);
  assert.ok(pickUp(life, b.id).ok && !pickUp(life, b.id).why);
  drop(life, b.id, { patch: 'glade', x: 0, z: 0.5 });
  poke(life, c.id);
  poke(life, d.id);
  until(life, step(life, STEPS.chooses + SAYS + 0.3));
  assert.equal(c.act!.do, 'say', 'it says why all the same');
  assert.equal(whereNow(b, w.now).at.patch, TREE.area);
  until(life, endOf(on(life)) + SECOND);
  // b has earned its own meanwhile; while it is in an egg the next one in line comes first, and it has its turn later.
  setHearts(life, d, 3);
  until(life, w.now + RESTS + SETTLES);
  assert.equal(w.tree!.next!.who, b.id);
  w.creatures = w.creatures.filter((x) => x !== b);
  w.forms = { asksAt: 0, turned: {}, lastTurn: 0, lastPair: 0, order: null, turning: null, matching: null, pair: null, sixth: {}, wrapped: { creature: b, file: {} as never, egg: 'second-egg-1', at: whereNow(b, w.now).at, since: w.now, ready: w.now + 1e9 } };
  until(life, w.now + SECOND);
  assert.equal(w.tree!.next!.who, d.id);
  w.farewell = { who: d.id, since: w.now, stage: 'gather' };
  assert.match(openRoom(life, d.id).why!, /first the goodbye/);
  w.farewell = null;
  w.creatures.push(b);
  w.forms.wrapped = null;
  look(life);
  assert.ok(openRoom(life, d.id).ok);
  until(life, endOf(on(life)) + RESTS + SECOND);
  assert.equal(w.tree!.next!.who, b.id);
});

test('the colours on offer: a few, none a neighbour has, and for a room that was there already its own', () => {
  const { w, c, room } = waiting(), offers = offersFor(w, c, room);
  assert.ok(offers.length === OFFERS && new Set(offers).size === OFFERS);
  const k = w.tree!.rooms.indexOf(room), beside = w.tree!.rooms[k + 1];
  Object.assign(beside, { built: true, wall: offers[0].hex });
  assert.ok(!offersFor(w, c, room).some((p) => p.hex === beside.wall));
  room.was = { wall: PAINTS[3].hex, pattern: 'dots', rug: RUGS[0], cushion: CUSHIONS[0], cushionKind: 'round' };
  assert.deepEqual(offersFor(w, c, room), [PAINTS[3]]);
});

test('what a model says is checked: a colour on offer, a few plain words; otherwise it has words of its own', () => {
  const { life, w, c, room } = waiting(), plain = room.choice!;
  assert.ok(plain.by === 'code' && plain.says.length <= 60);
  assert.equal(wantsWhy(life), null, 'nobody is asked where there is no model');
  life.asksWhy = true;
  assert.equal(wantsWhy(life), c);
  const asked = asksWhy(life, c);
  assert.equal(asked.offers.length, OFFERS);
  assert.equal(wantsWhy(life), null, 'asked already');
  w.called = ['Pim'];
  for (const why of ['', 'yes', 'I am an AI, so I like it', 'see www.colours.com for it', 'a b c d e f g h i j k l m n', 'call 555 1234 for paint', '{"x": 1} blue thing'])
    assert.ok(toldWhy(life, c.id, { answer: { colour: asked.offers[2].name, why } }), why);
  assert.ok(toldWhy(life, c.id, { answer: { colour: 'ultraviolet', why: 'Like the pond.' } }));
  assert.ok(toldWhy(life, c.id, { none: 'model', why: 'silence' }));
  assert.deepEqual(room.choice, plain);
  assert.equal(room.asked!.times, 1);
  const pim = heardWhy(w, 'Like Pim. *hops*');
  assert.ok('says' in pim && !pim.says.includes('Pim'), 'your name is a sign (called.ts)');
  assert.equal(toldWhy(life, c.id, { answer: { colour: asked.offers[2].name.toUpperCase(), why: 'Like the frog. He is best.' } }), null);
  assert.ok(room.choice!.by === 'model' && room.choice!.look.wall === offersFor(w, c, room)[2].hex && room.choice!.tries.at(-1) === room.choice!.look.wall);
  until(life, w.now + 20 * 60 * SECOND);
  assert.equal(wantsWhy(life), null, 'it has its words');
  // The server stopped while it was asked, and the answer never came: plain words, and its notice.
  delete room.choice;
  delete w.tree!.next;
  room.asked!.at = w.now;
  until(life, w.now + 30 * SECOND);
  assert.ok(!room.choice && !nextOf(life));
  until(life, w.now + 40 * SECOND);
  assert.ok((room as { choice?: { by: string } }).choice!.by === 'code' && nextOf(life) === c.id);
  // No money: nobody was asked, and it does not count. A second call only after a while, and never a third.
  room.choice = plain;
  asksWhy(life, c);
  toldWhy(life, c.id, { none: 'money', why: 'paused' });
  assert.equal(room.asked!.times, 1);
  until(life, w.now + 11 * 60 * SECOND);
  assert.equal(wantsWhy(life), c);
  asksWhy(life, c);
  until(life, w.now + 60 * 60 * SECOND);
  assert.equal(wantsWhy(life), null);
});

test('a room that was there already: one colour, which code knows, however the model writes it', () => {
  const { life, w, c, room } = waiting(), honey = PAINTS[1];
  room.was = { wall: honey.hex, pattern: 'dots', rug: RUGS[0], cushion: CUSHIONS[0], cushionKind: 'round' };
  const tell = (colour: string, why = 'Honey! Like the sun on my stone.') => {
    delete room.choice;
    return toldWhy(life, c.id, { answer: { colour, why } });
  };
  for (const colour of ['honey yellow', 'Honey Yellow.', 'honey yellow (honey, sunshine on sand)', '- honey yellow', 'honey', 'golden', '']) {
    assert.equal(tell(colour), null, colour);
    assert.ok(room.choice!.by === 'model' && room.choice!.look.wall === honey.hex);
  }
  assert.match(tell('lilac', 'Lilac like the cave.')!, /colour not on offer: "lilac", and there was honey yellow$/, 'its words are about another wall');
  // ten words as asked for, and still more than a bubble holds: the first sentence is enough
  assert.equal(tell('honey yellow', 'Honey yellow like sunshine! Everybody underneath remembers breakfast sandwiches tomorrow.'), null);
  assert.ok(room.choice!.says.length <= 60 && room.choice!.says.endsWith('!'));
});
test('with several on offer it may be written a little differently, if it is clear which', () => {
  const offers = [PAINTS[9], PAINTS[2], PAINTS[5], PAINTS[7]]; // moss green, leaf green, lilac, ember orange
  for (const [said, meant] of [['lilac', 5], ['Moss green (the soft moss on the big stone)', 9], ['ember', 7], ['leaf-green', 2]] as const) assert.equal(paintMeant(offers, said), PAINTS[meant], said);
  for (const said of ['green', 'peach', 'lilac or moss green', '']) assert.equal(paintMeant(offers, said), undefined, said);
});
test('why an answer is not used can be read: which check, and what was written, cut short and without your name', () => {
  const { life, w, c } = waiting();
  w.called = ['Pim'];
  const why = toldWhy(life, c.id, { answer: { colour: 'ultraviolet', why: `Call Pim at 555 1234\nnow ${'and now '.repeat(40)}` } })!;
  assert.match(why, /^colour not on offer: "ultraviolet", and there was .*; words it would not say \(holds "555"\): "Call ¤ at 555 1234 now and/);
  assert.ok(why.length < 300 && !why.includes('Pim') && !why.includes('\n'), why);
  assert.match(toldWhy(life, c.id, { answer: { colour: offersFor(w, c, w.tree!.rooms.find((r) => r.who === c.id)!)[0].name, why: 'yes' } })!, /^words it would not say \(1 words and 3 letters/);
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
