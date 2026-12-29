// Second eggs, matching pairs and the wardrobe: rare, off without a tailor, and nothing is ever lost.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { CreatureFile } from '../shared/creature.ts';
import { WorldEvent } from '../shared/event.ts';
import { ORIGINAL, Wardrobe } from '../shared/forms.ts';
import type { Ceremony } from '../shared/forms.ts';
import { Recording } from '../shared/messages.ts';
import type { News } from '../shared/messages.ts';
import { OWNER } from '../shared/together.ts';
import { PretendTailor } from '../studio/pretend-forms.ts';
import { BlankStudio } from '../studio/tests/kit.ts';
import { change } from '../studio/forms.ts';
import type { FormOrder, Made } from '../studio/tailor.ts';
import { long } from '../tools/long.ts';
import { fillIn, loadCreature, makeLife, moveInto } from './begin.ts';
import { bondOf, grow, setBond, setHearts } from './bonds.ts';
import { openEgg, tendNest } from './eggs.ts';
import { AHEAD, TRIED_READY, WHIRL, formsNow, tendForms, tryForm, whirling } from './forms.ts';
import type { Drawer } from './forms.ts';
import { showGrowth } from './growth.ts';
import { hatching } from './life.ts';
import { brush } from './care.ts';
import { Life } from './life.ts';
import { lifeOf } from './lives.ts';
import { connect } from './models.ts';
import { sayGoodbye } from './farewell.ts';
import { drop, ownerWatches, pet, pickUp, poke } from './owner.ts';
import { giveAnswer } from './acts.ts';
import { advance } from './run.ts';
import { startScene } from './scenes.ts';
import { rollScene } from './dice/roll.ts';
import { WorldServer } from './server.ts';
import { DAY, HOUR, MINUTE, SECOND } from './state.ts';
import { Store } from './store.ts';
import { sentence } from './tell.ts';
import { OWNERS_CHOICE, answerForm, originalOf, wear } from './wardrobe.ts';
import { welcome } from './welcome.ts';

/** `place`: the small corner is much faster, for tests that take many days. */
const make = (creatures = ['steepwell', 'selvedge', 'beware'], seed = 5, place = 'home/places/glade.json') => {
  const life = makeLife({ hearts: 3, now: Date.UTC(2027, 0, 1, 10), seed, place, creatures });
  ownerWatches(life, true);
  return life;
};
/** Has everything ready at once, or whenever `ready` says so. */
class Quick implements Drawer {
  orders: FormOrder[] = [];
  ready = true;
  fails = false;
  tend(order: FormOrder): Made {
    if (this.orders.at(-1)?.id !== order.id) this.orders.push(structuredClone(order));
    if (this.fails) return { state: 'given-up', why: 'none of the drawings was good enough' };
    if (!this.ready) return { state: 'making' };
    const free = (r: FormOrder['records'][number]) => (r.top ? { neck: 'bow' } : { top: 'crown' });
    return { state: 'ready', forms: order.records.map((r, i) => must(CreatureFile, { id: `${order.id}-${i + 1}`, record: change(r, { ...free(r), colors: { main: '#c46a8a', hands: '#6f8fd0' } }, order.kind)!.record, looked: { by: 'opus', at: 1 } }, 'form')) };
  }
}
/** Lets time pass as the server does. */
function go(life: Life, ms: number, tailor?: Drawer, step = 2 * SECOND): void {
  const end = life.world.now + ms;
  while (life.world.now < end) {
    advance(life, Math.min(end, life.world.now + step));
    tendForms(life, tailor);
    // The server hands the news out as they come. Kept for weeks, they would fill gigabytes.
    if (life.news.length > 20_000) life.news = life.news.slice(-5000);
    if (life.events.length > 20_000) life.events = life.events.filter((e) => FORM_EVENTS.includes(e.kind));
  }
}
const FORM_EVENTS = ['wrapped', 'turned', 'dressed', 'matched', 'unmatched'];
function until(life: Life, what: () => unknown, tailor?: Drawer, most = 20 * MINUTE): void {
  const end = life.world.now + most;
  while (!what()) {
    assert.ok(life.world.now < end, 'it never happens');
    go(life, SECOND, tailor, SECOND);
  }
}
/** Tries a second egg for steepwell, up to the moment when it stands there again. */
function rehatched(life: Life, tailor = new Quick()) {
  assert.ok(tryForm(life, 'steepwell', undefined, true).ok);
  until(life, () => life.world.forms!.wrapped, tailor);
  go(life, TRIED_READY + MINUTE, tailor);
  assert.ok(openEgg(life, life.world.forms!.wrapped!.egg).ok);
  until(life, () => life.creature('steepwell'), tailor);
  until(life, () => !life.world.opening, tailor);
  return life.creature('steepwell')!;
}
const kinds = (life: Life) => life.events.map((e) => e.kind);

test('without a tailor nothing ever begins, however long and well they have lived', () => {
  const life = make(), plain = make();
  for (const l of [life, plain]) for (const c of l.world.creatures) { c.came = 0; for (const id of [...l.world.creatures.map((o) => o.id), OWNER]) if (id !== c.id) setBond(l.world, c, id, 0.95); }
  go(life, 2 * HOUR, undefined, MINUTE);
  advance(plain, plain.world.now + 2 * HOUR);
  assert.equal(life.world.forms, undefined);
  assert.equal(life.world.luck.at, plain.world.luck.at, 'not even dice are rolled');
  assert.equal(tryForm(life, 'steepwell', undefined, false).ok, false);
  assert.deepEqual(formsNow(life, false).on, false);
});
/** Chance second eggs come only after the first one, which heart 6 brings: here everybody has had it. */
function firstCameAtSix(life: Life): void {
  const w = life.world;
  w.forms = { asksAt: 0, turned: {}, lastTurn: 0, lastPair: 0, order: null, turning: null, wrapped: null, matching: null, pair: null, sixth: Object.fromEntries(w.creatures.map((c) => [c.id, 'done' as const])) };
}
test('it takes at least a week and three hearts, and the owner decides how often', () => {
  const life = make(), w = life.world, tailor = new Quick();
  tailor.ready = false;
  firstCameAtSix(life);
  const asks = (days: number) => { for (let i = 0; i < days * 4 && !w.forms?.order; i++) { w.now += DAY / 4; tendForms(life, tailor); } };
  asks(6.5);
  assert.equal(tailor.orders.length, 0, 'too young');
  asks(60);
  assert.equal(tailor.orders.length, 0, 'not close to you');
  setBond(life.world, w.creatures[1], OWNER, 0.42); // two and a half hearts
  asks(20);
  assert.equal(tailor.orders.length, 0);
  setBond(life.world, w.creatures[1], OWNER, 0.54); // three
  const before = w.now;
  asks(60);
  assert.ok(w.now - before < 3 * DAY, 'and then not long');
  assert.deepEqual(w.forms!.order!.who, ['selvedge']);
  assert.equal(w.forms!.order!.kind, 'second-egg');
  // Of two best friends, and only if nobody else is on their mind.
  Object.assign(w.forms!, { order: null, turned: { selvedge: w.now }, lastTurn: w.now, lastWrap: w.now });
  setBond(life.world, w.creatures[0], 'beware', 0.8);
  setBond(life.world, w.creatures[2], 'steepwell', 0.8);
  asks(9);
  assert.deepEqual([w.forms!.order!.kind, ...w.forms!.order!.who], ['pair', 'beware', 'steepwell']);
});
test('a second egg: it feels it coming, wraps itself up, rests, and comes out as somebody they know', () => {
  for (const seed of [1, 2, 3, 4]) {
    const life = make(undefined, seed), w = life.world, tailor = new Quick(), was = structuredClone(life.creature('steepwell')!);
    setBond(life.world, life.creature('steepwell')!, 'selvedge', 0.7);
    const friends = bondOf(life.world, life.creature('steepwell')!, 'selvedge');
    assert.ok(tryForm(life, 'steepwell', undefined, true).ok);
    assert.equal(tryForm(life, 'selvedge', undefined, true).ok, false, 'one at a time');
    tailor.ready = false;
    go(life, 5 * MINUTE, tailor);
    assert.ok(!w.forms!.turning && life.creature('steepwell'), 'nothing shows before the drawing is finished');
    tailor.ready = true;
    until(life, () => w.forms!.wrapped, tailor);
    assert.ok(!life.creature('steepwell') && w.eggs.some((e) => e.of?.who === 'steepwell' && !e.ready));
    assert.equal(life.nameOf('steepwell'), 'Steepwell');
    const { egg } = w.forms!.wrapped!;
    assert.match((openEgg(life, egg) as { why: string }).why, /longer/);
    go(life, TRIED_READY + MINUTE, tailor);
    assert.ok(w.eggs.find((e) => e.id === egg)!.ready);
    life.news = [];
    assert.ok(openEgg(life, egg).ok);
    until(life, () => life.news.some((n) => n.kind === 'hatch'), tailor);
    const c = life.creature('steepwell')!;
    assert.ok(bondOf(life.world, c, 'selvedge') >= friends, 'it has forgotten nobody');
    assert.ok(hatching(c, w.now) && !life.news.some((n) => n.kind === 'wardrobe'), 'nothing is asked before it stands there');
    until(life, () => !w.opening, tailor);
    const asked = life.news.find((n) => n.kind === 'wardrobe');
    assert.equal(asked?.kind === 'wardrobe' && asked.wardrobe.asks, tailor.orders[0].id + '-1');
    assert.notDeepEqual(c.record, was.record);
    assert.deepEqual(c.record.eyes, was.record.eyes);
    assert.deepEqual(originalOf(c), was.record);
    assert.ok(life.news.some((n) => n.kind === 'act' && n.act.to === 'steepwell' && ['hug', 'inspect'].includes(n.act.do)), 'they come and look');
    assert.equal(w.eggs.length, 0);
    for (const e of life.events) assert.ok(must(WorldEvent, e, e.kind));
    assert.deepEqual(kinds(life).filter((k) => ['wrapped', 'turned', 'hatched'].includes(k)), ['wrapped', 'turned']);
    for (const e of life.events.filter((x) => ['wrapped', 'turned'].includes(x.kind))) assert.ok(sentence(e, (id) => life.nameOf(id)));
    go(life, 5 * MINUTE, tailor);
    assert.ok(c.act && w.now - c.act.starts < 2 * MINUTE, 'life goes on');
  }
});
test('an egg may rest in the nest meanwhile, and nobody loses a place', () => {
  const life = make(), w = life.world, tailor = new Quick();
  w.settings.world.creatures = 4;
  w.nest = { egg: { id: 'egg-1', creature: loadCreature('thunderpuff') }, given: ['thunderpuff'], foundAt: w.now, hatchedAt: null, stretch: 1 };
  tendNest(life, () => []);
  assert.ok(w.eggs[0].ready);
  w.settings.world.creatures = 3;
  tryForm(life, 'steepwell', undefined, true);
  until(life, () => w.forms!.wrapped, tailor);
  tendNest(life, () => []);
  assert.deepEqual(w.eggs.map((e) => [e.id === 'egg-1', e.ready]), [[true, false], [false, false]], 'there is no room, although one is away');
  assert.notDeepEqual(w.eggs[0].at, w.eggs[1].at);
  w.settings.world.creatures = 4;
  tendNest(life, () => []);
  assert.ok(openEgg(life, 'egg-1').ok);
  until(life, () => life.creature('thunderpuff') && !w.opening, tailor);
  assert.equal(w.eggs.length, 1);
  go(life, TRIED_READY, tailor);
  assert.ok(openEgg(life, w.forms!.wrapped!.egg).ok);
  until(life, () => life.creature('steepwell') && !w.opening, tailor);
  assert.equal(w.creatures.length, 4);
});
test('a real one takes a day or so, and is never ready in the middle of the night; without you it simply rests', () => {
  for (const seed of [1, 2, 3]) {
    const life = make(['steepwell', 'selvedge'], seed), w = life.world, tailor = new Quick();
    tryForm(life, 'steepwell', undefined, true);
    delete w.forms!.order!.tried;
    go(life, 1 * HOUR, tailor, 10 * SECOND);
    assert.ok(w.forms!.turning && !w.forms!.wrapped);
    until(life, () => w.forms!.wrapped, tailor, 5 * HOUR);
    const { since, ready, egg } = w.forms!.wrapped!, hours = (ready - since) / HOUR;
    assert.ok(hours >= 18 && hours < 38, `${hours}`);
    const hour = new Date(ready).getUTCHours();
    assert.ok(hour >= 7 && hour < 23, `${hour}`);
    ownerWatches(life, false);
    go(life, 6 * DAY, undefined, HOUR);
    ownerWatches(life, true);
    go(life, MINUTE);
    assert.ok(w.forms!.wrapped && w.eggs.find((e) => e.id === egg)!.ready, 'it waits for you, also after a start without --paid forms');
    assert.ok(openEgg(life, egg).ok);
    until(life, () => life.creature('steepwell'));
  }
});
test('keep it, or go back: both forms stay in the wardrobe either way', () => {
  const kept = make(), a = rehatched(kept);
  assert.ok(answerForm(kept, 'steepwell', true).ok);
  assert.equal(answerForm(kept, 'steepwell', true).ok, false, 'asked once');
  assert.notEqual(a.wardrobe!.wears, ORIGINAL);
  const back = make(), b = rehatched(back), born = structuredClone(originalOf(b));
  const form = b.wardrobe!.wears;
  assert.ok(answerForm(back, 'steepwell', false).ok);
  assert.deepEqual(b.record, born);
  assert.deepEqual(b.wardrobe!.forms.map((f) => [f.id, f.declined]), [[form, true]]);
  // It never chooses that one by itself; the owner may.
  for (let i = 0; i < 40; i++) { wear(back, 'steepwell', undefined); assert.equal(b.wardrobe!.wears, ORIGINAL); }
  assert.ok(wear(back, 'steepwell', form).ok);
  assert.notDeepEqual(b.record, born);
  assert.equal(wear(back, 'steepwell', 'form-nobody').ok, false);
  assert.equal(wear(back, 'selvedge', ORIGINAL).ok, false, 'selvedge has nothing else');
});
test('no answer for some days means yes, and it chooses for itself in the morning', long(import.meta.filename, 'world/wardrobe.ts', 'world/forms.ts'), () => {
  const life = make(['steepwell'], 5, 'corner'), c = rehatched(life), form = c.wardrobe!.wears, worn = new Set<string>();
  go(life, 4 * DAY, undefined, 10 * MINUTE);
  assert.equal(c.wardrobe!.asks, undefined);
  assert.equal(c.wardrobe!.wears, form);
  for (let i = 0; i < 12; i++) { go(life, DAY, undefined, HOUR); worn.add(c.wardrobe!.wears); }
  assert.deepEqual([...worn].sort(), [form, ORIGINAL].sort());
  assert.ok(kinds(life).filter((k) => k === 'dressed').length < 8, 'not every day');
});
test('it is spread over the home: three days between two of them, ten for the same one, and all of it can be changed', () => {
  const life = make(), w = life.world, tailor = new Quick(), wraps: { who: string; at: number }[] = [];
  tailor.ready = false;
  firstCameAtSix(life);
  for (const c of w.creatures) Object.assign(c, { came: w.now - 30 * DAY }), (setBond(life.world, c, OWNER, 0.6));
  const live = (days: number) => {
    for (let i = 0; i < days * 4; i++) {
      w.now += DAY / 4;
      tendForms(life, tailor);
      const order = w.forms?.order;
      if (order?.kind !== 'second-egg') continue;
      wraps.push({ who: order.who[0], at: w.now });
      Object.assign(w.forms!, { order: null, lastWrap: w.now, turned: { ...w.forms!.turned, [order.who[0]]: w.now + DAY } });
    }
  };
  live(40);
  assert.ok(wraps.length >= 8 && wraps.length <= 13, `${wraps.length} in 40 days`);
  wraps.forEach((x, i) => {
    if (i) assert.ok(x.at - wraps[i - 1].at >= 3 * DAY);
    const last = wraps.slice(0, i).findLast((y) => y.who === x.who);
    if (last) assert.ok(x.at - last.at >= 11 * DAY);
  });
  Object.assign(w.settings.forms, { apartDays: 20 });
  wraps.length = 0;
  live(40);
  assert.ok(wraps.length <= 2);
});
test('nothing begins before the owner is really there, and it is told fifteen seconds ahead, to the second', () => {
  for (const mate of [undefined, 'selvedge']) for (const area of ['cave', 'glade']) {
    const life = makeLife({ hearts: 3, now: Date.UTC(2027, 0, 1, 10), seed: 4, place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge'] }), w = life.world, tailor = new Quick();
    ownerWatches(life, true, area);
    w.owner.active = false; // the page is open, and nobody has touched anything for a while
    tryForm(life, 'steepwell', mate, true);
    go(life, 10 * MINUTE, tailor);
    assert.ok(!w.ceremony && !w.forms!.wrapped && !w.forms!.pair);
    w.owner.active = true;
    until(life, () => w.ceremony, tailor);
    const { what, begins, at } = w.ceremony! as Ceremony, told = w.now;
    assert.equal(what, mate ? 'matching' : 'wrapping');
    assert.ok(Math.abs(begins - told - AHEAD) < 1500 && AHEAD === 15 * SECOND);
    assert.equal(welcome(life, 'page-9', 'act').ceremony?.begins, begins, 'also for a page that is opened just now');
    until(life, () => w.forms!.wrapped || w.forms!.matching?.whirl, tailor);
    assert.ok(Math.abs(w.now - begins) < 1.5 * SECOND, `${what}: ${(w.now - begins) / SECOND} s beside what the sign said`);
    const where = (w.forms!.wrapped as { at: { x: number } } | null)?.at ?? w.creatures[0].at;
    assert.ok(Math.abs(where.x - at.x) < 1, 'and there');
    if (mate) assert.equal(w.ceremony!.until, w.forms!.matching!.whirl!.ends, 'when it is over the sign is gone');
  }
});
test('the countdown is kept: they wave and talk to each other, others come by, you poke them, and nobody wanders off', () => {
  for (const place of ['cave', 'glade']) for (let seed = 1; seed <= 10; seed++) {
    const life = makeLife({ hearts: 3, now: Date.UTC(2027, 0, 1, 10), seed, place: 'home/places/glade-deep.json', creatures: ['steepwell', 'selvedge', 'beware'] }), w = life.world, tailor = new Quick();
    ownerWatches(life, true, place);
    go(life, seed * 40 * SECOND, tailor);
    tryForm(life, 'steepwell', seed % 3 ? 'selvedge' : undefined, true);
    until(life, () => w.ceremony, tailor);
    const { begins } = w.ceremony! as Ceremony;
    go(life, 6 * SECOND, tailor, 500);
    if (seed % 2) poke(life, 'steepwell');
    until(life, () => w.forms!.wrapped || w.forms!.matching?.whirl, tailor);
    assert.ok(Math.abs(w.now - begins) < 2 * SECOND, `${place} ${seed}: ${(w.now - begins) / SECOND} s beside it`);
  }
});
test('if one of them is carried away in those seconds, the sign goes too, and later there is a new one', () => {
  for (const mate of [undefined, 'selvedge']) {
    const life = make(), w = life.world, tailor = new Quick();
    tryForm(life, 'steepwell', mate, true);
    until(life, () => w.ceremony, tailor);
    go(life, 5 * SECOND, tailor);
    const { begins } = w.ceremony!;
    assert.ok(pickUp(life, 'steepwell').ok);
    go(life, 5 * SECOND, tailor);
    assert.ok(w.ceremony!.until < w.now && welcome(life, 'p', 'act').ceremony === undefined);
    go(life, 20 * SECOND, tailor);
    assert.ok(!w.forms!.wrapped && !w.forms!.pair);
    drop(life, 'steepwell', { patch: 'glade', x: -1, z: 0.4 });
    until(life, () => w.ceremony!.until > w.now, tailor);
    assert.ok(w.ceremony!.begins > begins + 20 * SECOND);
    until(life, () => w.forms!.wrapped || w.forms!.pair, tailor);
  }
});
test('two whirl round each other for a while, and nobody can disturb them', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const life = make(undefined, seed), w = life.world, tailor = new Quick(), [a, b] = [life.creature('steepwell')!, life.creature('selvedge')!], was = structuredClone(a.record);
    tryForm(life, 'steepwell', 'selvedge', true);
    until(life, () => whirling(w), tailor);
    const { starts, swaps, ends } = w.forms!.matching!.whirl!;
    assert.ok(Math.abs((swaps - starts) / SECOND - WHIRL.swaps / 0.7) < 0.01 && ends - starts > 15 * SECOND);
    assert.ok(Math.abs(a.at.x - b.at.x) > 0.8 && Math.abs(a.at.x - b.at.x) < 1.9, 'face to face');
    assert.equal(a.act!.faces === 'right', a.at.x < b.at.x);
    assert.ok(must(Recording, JSON.parse(JSON.stringify({ about: 'x', news: [{ ...welcome(life, 'p', 'act'), number: 1 }] })), 'welcome'));
    const act = a.act;
    assert.equal(pickUp(life, 'steepwell').ok, false);
    pet(life, 'steepwell');
    poke(life, 'selvedge');
    assert.equal(sayGoodbye(life, 'beware').ok, false);
    until(life, () => w.now >= swaps - 1500, tailor);
    assert.equal(a.act, act, 'it does nothing else');
    assert.deepEqual(a.record, was, 'not before the middle of it');
    until(life, () => w.now >= swaps + 1000, tailor);
    assert.notDeepEqual(a.record, was);
    assert.ok(w.forms!.pair && whirling(w));
    until(life, () => !w.forms!.matching, tailor);
    go(life, 20 * SECOND, tailor);
    assert.ok(life.news.some((n) => n.kind === 'act' && n.act.do === 'dance' && n.act.starts > ends), 'they are glad');
  }
});
test('an answer that was on its way does not disturb somebody who whirls', () => {
  const life = make(), w = life.world, a = life.creature('steepwell')!;
  a.whirls = w.now + 20 * SECOND;
  const act = a.act;
  giveAnswer(life, { kind: 'answer', when: w.now, who: 'steepwell', to: 'selvedge', do: 'dance-along', ends: w.now + 2 * SECOND });
  assert.equal(a.act, act);
});
test('what the owner chose holds for a day, and can be changed at any time', () => {
  const life = make(['steepwell'], 5, 'corner'), c = rehatched(life), form = c.wardrobe!.wears;
  answerForm(life, 'steepwell', true);
  for (const f of [ORIGINAL, form, ORIGINAL, form, ORIGINAL]) {
    assert.ok(wear(life, 'steepwell', f).ok);
    assert.equal(c.wardrobe!.wears, f);
    go(life, 2 * SECOND);
  }
  assert.ok(must(Wardrobe, JSON.parse(JSON.stringify(life.news.findLast((n) => n.kind === 'wardrobe')!.wardrobe)), 'wardrobe').by === 'owner');
  assert.equal(OWNERS_CHOICE, DAY);
  go(life, DAY - HOUR, undefined, 10 * MINUTE);
  assert.ok(c.wardrobe!.until && c.wardrobe!.wears === ORIGINAL);
  go(life, 2 * HOUR, undefined, MINUTE);
  assert.equal(c.wardrobe!.until, undefined, 'not only on the next morning');
});
test('two match, on whatever they wear, until something comes between them', () => {
  for (const end of ['time', 'friend', 'fight', 'goodbye'] as const) {
    const life = make(), w = life.world, tailor = new Quick(), [a, b] = [life.creature('steepwell')!, life.creature('selvedge')!];
    setBond(life.world, a, 'selvedge', 0.8);
    const first = rehatched(life, tailor), form = first.wardrobe!.wears;
    answerForm(life, 'steepwell', true);
    assert.ok(tryForm(life, 'steepwell', 'selvedge', true).ok);
    until(life, () => w.forms!.pair && !w.forms!.matching, tailor, HOUR);
    const [mine, theirs] = w.forms!.pair!.looks;
    assert.deepEqual([a.wardrobe!.wears, b.wardrobe!.wears], [mine, theirs]);
    assert.equal(a.record.colors.main, a.wardrobe!.forms.find((f) => f.id === form)!.record.colors.main, 'on top of the new form');
    assert.equal(b.record.colors.hands, a.record.colors.hands);
    assert.equal(b.record.colors.main, originalOf(b).colors.main);
    if (end === 'time') w.forms!.pair!.until = w.now;
    if (end === 'friend') setBond(life.world, a, 'beware', 0.95);
    if (end === 'goodbye') { w.creatures = w.creatures.filter((c) => c !== b); }
    if (end === 'fight') for (let i = 1; i < 40 && w.forms!.pair; i++) { a.sore = { who: 'selvedge', until: w.now + i * HOUR }; go(life, MINUTE); }
    until(life, () => !w.forms!.pair);
    assert.equal(a.wardrobe!.wears, form, 'back to what it wore before');
    if (end !== 'goodbye') assert.equal(b.wardrobe!.wears, ORIGINAL);
    assert.deepEqual(a.wardrobe!.forms.map((f) => [f.kind, !!f.ended]), [['second-egg', false], ['pair', true]]);
    assert.ok(wear(life, 'steepwell', mine).ok, 'the owner can still take it out of the wardrobe');
    assert.deepEqual(kinds(life).filter((k) => k.endsWith('matched')), ['matched', 'unmatched']);
  }
});
test('a scene, a hand, a sleeper: nothing of it can get stuck', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const life = make(undefined, seed), w = life.world, tailor = new Quick();
    let n = 0;
    life.onScene = (s) => void startScene(life, rollScene(s, ++n));
    w.settings.pace.sceneMinutes = 0.5;
    if (seed % 2) tryForm(life, 'beware', undefined, true);
    else tryForm(life, 'beware', 'selvedge', true);
    until(life, () => { if (w.now % 7000 < 1000 && life.creature('beware')) pet(life, 'beware'); return w.forms!.wrapped || w.forms!.pair; }, tailor, 40 * MINUTE);
  }
});
test('your hand never delays what has been announced: with it or without it, the change comes no later', () => {
  for (const pair of [false, true]) for (const how of [pet, brush]) {
    const begins = [false, true].map((strokes) => {
      const life = make(undefined, 3), w = life.world, tailor = new Quick();
      for (const c of w.creatures) setHearts(life, c, 2); // they hold still for your hand (shy.ts), and nobody is jealous yet: three hearts and they would be
      // The two start side by side in the open. Coming from far off, a first try to meet can fail, and where they are sent
      // next is up to the dice, which your hand has stirred meanwhile.
      ['beware', 'selvedge'].forEach((id, i) => Object.assign(life.creature(id)!, { at: { patch: 'glade', x: -0.6 + i * 1.2, z: 0.4 }, act: null, plan: null }));
      tryForm(life, 'beware', pair ? 'selvedge' : undefined, true);
      until(life, () => w.forms!.turning?.tries || w.forms!.matching?.spots, tailor);
      const from = w.now, hand = () => { if (strokes) for (const id of ['beware', 'selvedge']) if (life.creature(id)) how(life, id); };
      until(life, () => (hand(), w.forms!.turning?.begins ?? w.forms!.matching?.begins), tailor);
      const at = (w.forms!.turning ?? w.forms!.matching)!.begins!;
      until(life, () => (hand(), w.forms!.wrapped || w.forms!.matching?.whirl), tailor);
      assert.ok(w.now - at < 3 * SECOND, `${(w.now - at) / SECOND} seconds after the countdown`);
      return at - from;
    });
    assert.ok(begins[1] - begins[0] < 2 * SECOND, `${begins.join(' and ')}`); // under your hand it has not wandered off, and may be sooner
  }
});
test('if nothing comes of it, everybody stays as they are, and the panel says so', () => {
  const life = make(), tailor = new Quick();
  tailor.fails = true;
  tryForm(life, 'steepwell', undefined, true);
  assert.match(formsNow(life, true).busy!, /being drawn/);
  go(life, MINUTE, tailor);
  const now = formsNow(life, true);
  assert.equal(now.busy, undefined);
  assert.match(now.last!, /Steepwell/);
  assert.equal(life.creature('steepwell')!.wardrobe, undefined);
});
test('the news pass the formats, also with a restart or a rebuilt place at any point', () => {
  for (const at of [0, 1, 2, 3, 4]) {
    let life = make(['steepwell', 'selvedge'], 3);
    const tailor = new Quick(), first = { ...welcome(life, 'page-1', 'act'), number: ++life.world.count.news };
    life.news = [];
    const news: News[] = [];
    const again = (n: number) => {
      if (n !== at) return;
      news.push(...life.news);
      life = new Life(fillIn(JSON.parse(JSON.stringify(life.world))));
      if (n === 2) moveInto(life.world, { ...life.world.place, name: 'Rebuilt' });
      ownerWatches(life, true);
    };
    tryForm(life, 'steepwell', undefined, true);
    again(0);
    until(life, () => life.world.forms!.turning, tailor);
    again(1);
    until(life, () => life.world.forms!.wrapped, tailor);
    again(2);
    go(life, TRIED_READY + MINUTE, tailor);
    assert.ok(openEgg(life, life.world.forms!.wrapped!.egg).ok);
    go(life, 4 * SECOND, tailor);
    again(3);
    until(life, () => life.creature('steepwell'), tailor);
    go(life, 3 * SECOND, tailor);
    again(4);
    until(life, () => !life.world.opening, tailor);
    answerForm(life, 'steepwell', false);
    go(life, 30 * SECOND, tailor);
    news.push(...life.news);
    must(Recording, JSON.parse(JSON.stringify({ about: 'a second egg', news: [first, ...news] })), `restart ${at}`);
    assert.ok(must(Wardrobe, JSON.parse(JSON.stringify(welcome(life, 'page-2', 'act').wardrobes![0])), 'wardrobe').forms.length === 2);
  }
});
test('growing up shows on the original, and on another form only in its numbers', long(import.meta.filename, 'world/wardrobe.ts', 'world/growth.ts'), () => {
  const life = make(['steepwell', 'selvedge'], 5, 'corner'), c = rehatched(life), born = structuredClone(originalOf(c));
  answerForm(life, 'steepwell', true);
  const form = c.wardrobe!.forms[0];
  setBond(life.world, c, 'selvedge', 0.9);
  life.world.settings.world.growing = true;
  for (let i = 0; i < 11; i++) { grow(life, c, OWNER, 'play'); go(life, DAY, undefined, HOUR); }
  assert.ok(c.growth!.nights >= 10);
  assert.deepEqual(c.growth!.born, born, 'it never takes another form for how it was born');
  wear(life, 'steepwell', form.id);
  for (const key of ['colors', 'own', 'top', 'neck', 'heart', 'pattern'] as const) assert.deepEqual(c.record[key], form.record[key], `${key} is as it was looked at`);
  assert.notDeepEqual(c.record.mind, form.record.mind);
  wear(life, 'steepwell', ORIGINAL);
  assert.ok(c.record.colors.hands, 'the colour of its friend');
  life.world.settings.world.growing = false;
  showGrowth(life);
  assert.deepEqual(c.record, born);
});
test('a life becomes a few true lines, and nothing about the owner', () => {
  const life = make(), [c, o] = life.world.creatures;
  c.came = life.world.now - 30 * DAY;
  for (let i = 0; i < 9; i++) grow(life, c, OWNER, 'play');
  for (let i = 0; i < 5; i++) grow(life, c, o.id, 'hug');
  setBond(life.world, c, o.id, 0.8);
  const lines = lifeOf(life, c).join('\n');
  assert.match(lines, /30 days/);
  assert.match(lines, /most often played with/);
  assert.match(lines, /best friend is Selvedge.*They hug/);
  assert.ok(!/owner/i.test(lines));
});

test('the running server: only with the word at the start, only for the owner, and paid from the same budget', async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-forms-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const clock = { now: Date.UTC(2027, 0, 1, 10) }, store = new Store(folder), world = make(['steepwell', 'selvedge']).world;
  const base = { keys: '/nowhere/.env', store, world, clock: () => clock.now, offset: () => 0 };
  assert.equal((await connect({ ...base, paid: [] })).tailor, undefined);
  const model = new PretendTailor({ real: true }), parts = await connect({ ...base, paid: ['forms'], drawing: { model, studio: new BlankStudio() } });
  assert.ok(parts.tailor && !parts.incubator);
  const server = new WorldServer({ port: 0, address: '127.0.0.1', store, world, clock: () => clock.now, offset: () => 0, ...parts });
  t.after(() => server.stop());
  await server.start();
  const page = { id: 'page-1', may: 'act' as const, visible: true, line: null, since: Infinity };
  (server as any).pages.set('page-1', page);
  const say = (word: object) => (server as any).hear({ page: 'page-1', ...word }, page);
  server.tick();
  assert.ok(say({ kind: 'try-form', who: 'steepwell' }).ok);
  for (let i = 0; i < 300 && !world.forms!.wrapped; i++) {
    clock.now += SECOND;
    server.tick();
    await new Promise((ok) => setTimeout(ok, 2));
  }
  assert.ok(world.forms!.wrapped, 'it wraps itself up');
  assert.ok(server.health().spentToday > 0);
  assert.ok(fs.existsSync(path.join(folder, 'studio/forms')));
  clock.now += TRIED_READY;
  server.tick();
  assert.ok(say({ kind: 'open-egg', egg: world.forms!.wrapped!.egg }).ok);
  for (let i = 0; i < 90; i++) { clock.now += SECOND; server.tick(); }
  assert.ok(say({ kind: 'answer-form', who: 'steepwell', keep: true }).ok);
  assert.ok(say({ kind: 'wear', who: 'steepwell', form: 'original' }).ok);
  world.settings.models.creatures.use = 'haiku';
  assert.equal(say({ kind: 'try-form', who: 'selvedge' }).ok, false, 'only Opus is known there');
});
