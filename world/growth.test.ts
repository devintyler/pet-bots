// Growing up: that it is on unless the owner switches it off, slow, bounded, and can be taken back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, must } from '../shared/check.ts';
import { CreatureRecord } from '../shared/creature.ts';
import { WorldEvent } from '../shared/event.ts';
import { changeSetting } from '../shared/settings.ts';
import { changes } from '../shared/grown.ts';
import { Together } from '../shared/together.ts';
import { OWNER } from '../shared/together.ts';
import { soak } from '../draw/soak/soak.ts';
import { long } from '../tools/long.ts';
import { followDefaults, loadCreature, makeLife } from './begin.ts';
import { grow, seen, setBond, togetherNow } from './bonds.ts';
import { grownRecord, habitOf, oneNight, showGrowth } from './growth.ts';
import type { Growth, Lived } from './growth.ts';
import type { Life } from './life.ts';
import { ownerWatches, pet } from './owner.ts';
import { advance } from './run.ts';
import { DAY, HOUR, MINUTE } from './state.ts';
import { sentence } from './tell.ts';

// The small corner: a day there is worked out much faster than one in the glade.
const make = (creatures = ['steepwell', 'selvedge']) => makeLife({ now: Date.UTC(2027, 0, 1, 9), seed: 7, creatures });
const turn = (life: Life, on: boolean) => {
  const r = changeSetting(life.world.settings, 'world.growing', on);
  assert.ok(r.ok);
  life.world.settings = r.value;
  showGrowth(life);
};
/** Days with you: a few minutes of watching, some strokes for the first, and the rest alone. */
function days(life: Life, many: number): void {
  for (let i = 0; i < many; i++) {
    ownerWatches(life, true);
    for (let k = 0; k < 6; k++) pet(life, life.world.creatures[0].id);
    advance(life, life.world.now + 5 * MINUTE);
    ownerWatches(life, false);
    advance(life, life.world.now + DAY - 5 * MINUTE);
  }
}
const born = (name: string) => loadCreature(name).record;
const fresh = (name: string): Growth => ({ born: born(name), nights: 0, traits: { bold: 0, cheer: 0, curious: 0, bounce: 0, tempo: 0, awake: 0 }, counted: 0 });
const NONE = { strokes: 0, games: 0, presents: 0, teasing: 0 };
const nights = (g: Growth, many: number, lived: Lived) => Array.from({ length: many }).reduce<Growth>((x) => oneNight(x, lived), g);

test('on is how it starts, also for a saved home that never touched it; an owner who switched it off keeps that', () => {
  const start = make().world.settings;
  assert.equal(start.world.growing, true);
  const saved = { ...start, world: { ...start.world, growing: false } };
  assert.equal(followDefaults(saved, new Set()).world.growing, true);
  assert.equal(followDefaults(saved, new Set(['world.growing'])).world.growing, false);
});
test('switched off, nothing at all changes', () => {
  const life = make(), was = JSON.stringify(life.world.creatures.map((c) => c.record));
  turn(life, false);
  setBond(life.world, life.world.creatures[0], 'selvedge', 0.9);
  days(life, 2);
  assert.equal(JSON.stringify(life.world.creatures.map((c) => c.record)), was);
  assert.ok(life.world.creatures.every((c) => !('growth' in c)));
  assert.ok(!life.world.later.some((l) => l.kind === 'grow') && !life.events.some((e) => e.kind === 'grew'));
});
test('on, it changes a little every night, and what it was is kept', () => {
  const life = make(), [c, o] = life.world.creatures, was = structuredClone(c.record), kept: string[] = [];
  life.onGrown = (x) => kept.push(x.id);
  setBond(life.world, c, o.id, 0.9);
  turn(life, true);
  days(life, 13);
  assert.equal(c.growth!.nights, 13);
  assert.deepEqual(c.growth!.born, was);
  assert.ok(c.record.mind.cheer > was.mind.cheer && c.record.mind.cheer - was.mind.cheer < 0.14);
  assert.ok(c.record.colors.hands, 'it takes a colour from its friend');
  assert.ok(!c.record.neck, 'its head and body are one: a scarf would lie across its face');
  assert.equal(c.record.colors.main, was.colors.main);
  assert.ok(kept.includes(c.id));
  const told = life.events.filter((e) => e.kind === 'grew');
  assert.ok(told.length >= 2 && told.length < 8);
  for (const e of told) assert.ok(must(WorldEvent, e, 'grew') && sentence(e, (id) => life.nameOf(id)));
  // off again: as it hatched. On again: as far as it was
  const grown = structuredClone(c.record);
  turn(life, false);
  assert.deepEqual(c.record, was);
  turn(life, true);
  assert.deepEqual(c.record, grown);
});
test('the owner is shown that somebody has grown, once there is something to see, until it has been looked at', long(import.meta.filename, 'world/growth.ts', 'shared/grown.ts'), () => {
  const life = make(), [c, o] = life.world.creatures, signs = () => togetherNow(life).found.filter((f) => f.kind === 'grew' && f.who[0] === c.id);
  setBond(life.world, c, o.id, 0.9);
  days(life, 2);
  assert.equal(signs().length, 0, 'two nights change too little');
  days(life, 14);
  const [sign] = signs();
  assert.equal(signs().length, 1, 'one for each, however often it grew');
  assert.deepEqual(sign.grown!.was, born('steepwell'), 'from where the owner last saw it, which is as it hatched');
  assert.equal(sign.grown!.friend, o.id);
  assert.ok(changes(sign.grown!.was, sign.grown!.now).length);
  assert.ok(check(Together, togetherNow(life)).ok);
  turn(life, false);
  assert.equal(signs().length, 0, 'nothing to show while everybody is as they hatched');
  turn(life, true);
  seen(life.world, sign.number);
  assert.equal(signs().length, 0);
  days(life, 20);
  assert.deepEqual(signs()[0].grown!.was, sign.grown!.now, 'the next one goes on from what was looked at');
});
test('it makes no difference in how many steps the nights pass, or whether the world was saved', () => {
  const [whole, steps] = [make(), make()];
  for (const life of [whole, steps]) turn(life, true);
  advance(whole, whole.world.now + 2 * DAY);
  const end = steps.world.now + 2 * DAY;
  while (steps.world.now < end) {
    advance(steps, Math.min(end, steps.world.now + 1.7 * HOUR));
    steps.world = JSON.parse(JSON.stringify(steps.world));
  }
  assert.deepEqual(JSON.parse(JSON.stringify(whole.world)), steps.world);
  assert.equal(whole.world.creatures[0].growth!.nights, 2);
});
test('nobody grows up while everyone sleeps because you are away', () => {
  const life = make(['steepwell']), [c] = life.world.creatures;
  turn(life, true);
  days(life, 1);
  advance(life, life.world.now + 4 * DAY); // until the away days are over
  const { nights: had } = c.growth!;
  advance(life, life.world.now + 20 * DAY);
  assert.equal(c.growth!.nights, had);
});
test('what you do with it decides which way it goes', () => {
  const after = (shares: Partial<Lived['shares']>, you = 1) => grownRecord(nights(fresh('steepwell'), 60, { you, shares: { ...NONE, ...shares } }));
  const [stroked, played, given, stranger] = [after({ strokes: 1 }), after({ games: 1 }), after({ presents: 1 }), after({}, 0)];
  assert.ok(played.moves.bounce > stroked.moves.bounce && played.moves.tempo > stroked.moves.tempo && played.mind.bold > stroked.mind.bold);
  assert.ok(given.mind.curious > played.mind.curious);
  assert.ok(stroked.eyes.sleepy < stranger.eyes.sleepy && stroked.mind.cheer > stranger.mind.cheer);
  assert.deepEqual(stranger.mind, born('steepwell').mind);
});
test('a friend leaves one mark, which stays when the friend is gone or another comes', () => {
  const lived = (who: string): Lived => ({ you: 0.5, shares: NONE, friend: { who, record: born(who), bond: 0.9, habit: 'dance' } });
  const early = nights(fresh('beware'), 5, lived('selvedge')), late = nights(early, 40, lived('selvedge'));
  assert.ok(!grownRecord(early).neck && grownRecord(late).neck);
  assert.deepEqual(nights(late, 20, lived('steepwell')).friend, late.friend);
  assert.deepEqual(nights(late, 20, { you: 0.5, shares: NONE }).friend, late.friend);
  const life = make(), [c] = life.world.creatures;
  c.growth = late;
  turn(life, false);
  assert.equal(habitOf(life, c, 'dance'), 0, 'not while it is off');
  turn(life, true);
  assert.ok(habitOf(life, c, 'dance') > 0.5 && habitOf(life, c, 'nap') === 0);
});
test('nothing that it grows into can lie across a face', () => {
  const kinds = [...['scarf', 'bow', 'leaves'].map((kind) => ['neck', kind]), ...['sprout', 'flower', 'mushroom', 'acorn', 'tuft'].map((kind) => ['top', kind])];
  for (const plan of ['blob', 'float', 'biped', 'quad'] as const) for (const [on, kind] of kinds) {
    // With nothing on it yet, and a friend who wears this.
    const bare = { ...born('beware'), body: { ...born('beware').body, plan }, neck: undefined, top: undefined, own: [] };
    const friend = { ...born('selvedge'), neck: undefined, top: undefined, [on]: { kind, size: 1 } } as CreatureRecord;
    const { wears } = oneNight({ ...fresh('beware'), born: bare }, { you: 0.5, shares: NONE, friend: { who: 'selvedge', record: friend, bond: 0.9 } }).friend!;
    const oneHead = plan === 'blob' || plan === 'float';
    assert.ok(wears, `${plan} with a friend who wears a ${kind}`);
    if (oneHead) assert.ok(wears.on === 'top' && ['sprout', 'flower', 'tuft'].includes(wears.kind), `${plan}: ${wears.kind}`);
    else assert.notEqual(wears.kind, 'bow', plan);
  }
});
test('nobody falls apart: grown as far as it goes, with every friend, each record is proper; and one goes through every movement', () => {
  const all = ['steepwell', 'selvedge', 'beware', 'thunderpuff'];
  for (const a of all) for (const b of all.filter((x) => x !== a)) for (const shares of [{ ...NONE, games: 1 }, { ...NONE, teasing: 1 }]) {
    const g = nights(fresh(a), 400, { you: 1, shares, friend: { who: b, record: born(b), bond: 1 } });
    assert.ok(Object.values(g.traits).every((t) => Math.abs(t) <= 1));
    assert.ok(check(CreatureRecord, grownRecord(g)).ok);
  }
  const g = nights(fresh('steepwell'), 400, { you: 1, shares: { ...NONE, games: 1 }, friend: { who: 'beware', record: born('beware'), bond: 1 } });
  assert.deepEqual(soak(grownRecord(g), born('beware'), { quick: true }).problems, []);
});
test('everything that was done counts, by whomever', () => {
  const life = make(), [c, o] = life.world.creatures;
  turn(life, true);
  grow(life, c, o.id, 'hug');
  grow(life, c, OWNER, 'play');
  advance(life, life.world.now + DAY);
  assert.ok(c.growth!.counted >= 2);
});
