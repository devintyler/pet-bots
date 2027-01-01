// Heart 6: the first transformation, tied to the heart, with a small celebration; and the wardrobe's rule (forms.ts, wardrobe.ts).
// No paid call: a tailor that has the look ready when told stands in for Opus, as in forms.test.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { CreatureFile } from '../shared/creature.ts';
import { ORIGINAL } from '../shared/forms.ts';
import { OWNER } from '../shared/together.ts';
import { change } from '../studio/forms.ts';
import type { FormOrder, Made } from '../studio/tailor.ts';
import { makeLife } from './begin.ts';
import { addFound, grow, setHearts, togetherNow, yourHearts } from './bonds.ts';
import { openEgg } from './eggs.ts';
import { SIXTH_READY, SIXTH_SOON, tendForms } from './forms.ts';
import type { Drawer } from './forms.ts';
import { hatching } from './life.ts';
import type { Life } from './life.ts';
import { MOMENT } from './moment.ts';
import { ownerWatches } from './owner.ts';
import { advance } from './run.ts';
import { DAY, HOUR, MINUTE, SECOND, dayOf } from './state.ts';
import { dressesAgain, hang, wear } from './wardrobe.ts';

const make = () => {
  const life = makeLife({ hearts: 3, now: Date.UTC(2027, 0, 1, 10), seed: 5, place: 'home/places/glade.json', creatures: ['steepwell', 'selvedge', 'beware'] });
  ownerWatches(life, true);
  life.world.owner.active = true;
  return life;
};
class Quick implements Drawer {
  orders: FormOrder[] = [];
  ready = false;
  tend(order: FormOrder): Made {
    if (this.orders.at(-1)?.id !== order.id) this.orders.push(structuredClone(order));
    if (!this.ready) return { state: 'making' };
    return { state: 'ready', forms: order.records.map((r, i) => must(CreatureFile, { id: `${order.id}-${i + 1}`, record: change(r, { top: 'crown', colors: { main: '#c46a8a', hands: '#6f8fd0' } }, order.kind)!.record, looked: { by: 'opus', at: 1 } }, 'form')) };
  }
}
function go(life: Life, ms: number, tailor?: Drawer, step = SECOND): void {
  const end = life.world.now + ms;
  while (life.world.now < end) {
    advance(life, Math.min(end, life.world.now + step));
    tendForms(life, tailor);
  }
}
function until(life: Life, what: () => unknown, tailor?: Drawer, most = 10 * MINUTE): void {
  const end = life.world.now + most;
  while (!what()) {
    assert.ok(life.world.now < end, 'it never happens');
    go(life, SECOND, tailor);
  }
}
/** Its sixth heart fills by your hand, as it would: points while you are there. */
function fillTheSixth(life: Life, who: string): void {
  const c = life.creature(who)!;
  setHearts(life, c, 5.95);
  for (let i = 0; i < 4 && yourHearts(c) < 6; i++) grow(life, c, OWNER, 'feast', `food-${i}`), grow(life, c, OWNER, 'gift', `thing-${i}`);
  assert.equal(Math.floor(yourHearts(c)), 6);
}

test('the look is ordered when the sixth heart is half full, waits unseen, and the moment of 6 goes on into the wrapping up', () => {
  const life = make(), w = life.world, tailor = new Quick(), c = life.creature('selvedge')!;
  go(life, MINUTE, tailor);
  assert.equal(tailor.orders.length, 0, 'three hearts: nothing');
  setHearts(life, c, SIXTH_SOON);
  go(life, 5 * SECOND, tailor);
  assert.deepEqual(tailor.orders.map((o) => o.who), [['selvedge']]);
  assert.equal(w.forms!.sixth!.selvedge, 'ordered');
  tailor.ready = true;
  go(life, 5 * SECOND, tailor);
  assert.equal(w.forms!.sixth!.selvedge, 'ready');
  assert.equal(w.forms!.turning as unknown, null, 'it waits for the heart');
  assert.equal(c.wardrobe, undefined, 'nothing to be seen of it yet');
  fillTheSixth(life, 'selvedge');
  go(life, 2 * SECOND, tailor);
  assert.equal(c.plan?.idea, MOMENT);
  assert.ok(w.forms!.turning?.sixth, 'after its dance it goes to wrap itself up');
  until(life, () => w.forms!.wrapped, tailor);
  const egg = w.forms!.wrapped!.egg;
  // A small celebration: the others gather round the egg.
  const near = w.creatures.filter((o) => o.plan?.idea === 'where is it' && o.plan.steps.some((s) => s.do === 'go'));
  assert.ok(near.length >= 1, 'they gather round');
  assert.equal(openEgg(life, egg).ok, false, 'a moment first');
  go(life, SIXTH_READY + SECOND, tailor);
  assert.ok(openEgg(life, egg).ok, 'then you tap it');
  until(life, () => life.creature('selvedge') && !hatching(life.creature('selvedge')!, w.now) && w.opening?.stage === 'welcome', tailor);
  assert.ok(w.creatures.some((o) => o.id !== 'selvedge' && o.plan?.steps.some((s) => s.do === 'dance' && s.to === 'selvedge')), 'they dance round it');
  const back = life.creature('selvedge')!;
  assert.equal(w.forms!.sixth!.selvedge, 'done');
  assert.equal(back.wardrobe!.forms.length, 1);
  assert.notEqual(back.wardrobe!.wears, ORIGINAL);
  assert.equal(back.wardrobe!.forms[0].looked.by, 'opus', 'only what was looked at');
});

test('while it is an egg, its hearts and what is new about it stay in their places (B63)', () => {
  const life = make(), tailor = new Quick(), w = life.world, who = 'selvedge', c = life.creature(who)!;
  setHearts(life, c, SIXTH_SOON);
  tailor.ready = true;
  go(life, MINUTE, tailor);
  fillTheSixth(life, who);
  until(life, () => w.forms!.turning?.sixth || w.forms!.wrapped, tailor);
  const shown = (when: string) => {
    for (const other of ['steepwell', 'beware']) assert.ok(togetherNow(life).pairs.some((p) => [p.a, p.b].includes(who) && [p.a, p.b].includes(other)), `among the friends ${when}`);
    assert.equal(Math.floor(togetherNow(life).pairs.find((p) => p.a === who && p.b === OWNER)?.hearts ?? 0), 6, `its hearts with you ${when}`);
    assert.ok(togetherNow(life).found.some((f) => f.kind === 'closer' && f.who[0] === who), `what is new ${when}`);
  };
  addFound(w, { kind: 'closer', who: [who] });
  shown('before');
  until(life, () => w.forms!.wrapped, tailor);
  shown('in its egg');
  assert.match(togetherNow(life).pairs.find((p) => p.a === who && p.b === OWNER)!.text, /egg/);
  until(life, () => openEgg(life, w.forms!.wrapped!.egg).ok, tailor);
  until(life, () => !w.forms!.wrapped, tailor);
  assert.ok(hatching(life.creature(who)!, w.now));
  shown('while the egg opens');
  until(life, () => !w.opening, tailor);
  shown('when it is out');
});
test('without the look the sixth heart has its small moment; the wrapping up follows once the look is there', () => {
  const life = make(), w = life.world, c = life.creature('beware')!;
  fillTheSixth(life, 'beware');
  go(life, 30 * SECOND); // no tailor: nobody draws
  assert.equal(w.forms?.turning ?? null, null);
  const tailor = new Quick();
  tailor.ready = true;
  go(life, 5 * SECOND, tailor);
  assert.ok(w.forms!.turning?.sixth || w.forms!.wrapped?.sixth, 'drawn, and on it goes');
  assert.equal(c.id, w.forms!.turning?.who ?? w.forms!.wrapped?.creature.id);
});

test('chance second eggs come only after the first one', () => {
  const life = make(), w = life.world, tailor = new Quick();
  for (const c of w.creatures) Object.assign(c, { came: w.now - 30 * DAY }), setHearts(life, c, 5);
  for (let i = 0; i < 60 * 4; i++) (w.now += DAY / 4), tendForms(life, tailor);
  assert.equal(tailor.orders.length, 0);
});

test('the wardrobe: it changes when it likes, at most once a day; you change it freely, and your choice holds a day', () => {
  const life = make(), w = life.world, c = life.creature('steepwell')!;
  for (const n of [1, 2]) hang(life, c, { id: `look-${n}`, record: c.record, looked: { by: 'opus', at: 1 } }, 'second-egg').since = w.now - 10 * DAY;
  const changes = new Map<number, number>();
  for (let i = 0; i < 30 * 24 * 4; i++) {
    w.now += 15 * MINUTE;
    const before = c.wardrobe!.wears;
    dressesAgain(life, c);
    if (c.wardrobe!.wears !== before) changes.set(dayOf(w.now, w.offset), (changes.get(dayOf(w.now, w.offset)) ?? 0) + 1);
  }
  assert.ok([...changes.values()].every((n) => n === 1), 'never twice in a day');
  assert.ok(changes.size >= 8 && changes.size <= 24, `${changes.size} of 30 days`);
  // You: as often as you like, and it holds a day.
  assert.ok(wear(life, c.id, 'look-1').ok);
  assert.ok(wear(life, c.id, 'look-2').ok);
  assert.equal(c.wardrobe!.wears, 'look-2');
  for (let i = 0; i < 23 * 4; i++) (w.now += 15 * MINUTE), dressesAgain(life, c);
  assert.equal(c.wardrobe!.wears, 'look-2', 'your choice holds');
  w.now += 2 * HOUR;
  dressesAgain(life, c);
  assert.equal(c.wardrobe!.until, undefined, 'then it chooses for itself again');
});

test('a heart 6 look that came to nothing is ordered again only days later, three times at most', () => {
  const life = make(), w = life.world, c = life.creature('selvedge')!;
  const ids = new Set<string>(), failing: Drawer = { tend: (order) => (ids.add(order.id), { state: 'given-up', why: 'no good' }) };
  setHearts(life, c, SIXTH_SOON);
  for (let i = 0; i < 20 * 24; i++) (w.now += HOUR), tendForms(life, failing);
  assert.equal(w.forms!.sixthTries!.selvedge.n, 3);
  assert.equal(ids.size, 3, 'three orders in twenty days');
});

test('a scene in a test home goes first: raised to nine hearts by it, it does not go off to its transformation until the scene is over (I45)', async () => {
  const { stage, STAGE_HOLDS } = await import('./staged.ts');
  const life = make(), w = life.world, tailor = new Quick(), c = life.creature('selvedge')!;
  tailor.ready = true;
  stage(life, { name: 'thoughts', who: c.id });
  go(life, 90 * SECOND, tailor);
  assert.equal(tailor.orders.length, 0, 'nothing is ordered meanwhile');
  assert.equal(w.forms?.turning ?? null, null, 'it does not go off to wrap itself up');
  go(life, STAGE_HOLDS, tailor);
  assert.ok(w.forms!.turning?.sixth || w.forms!.wrapped?.sixth, 'afterwards it goes on as it would');
});
