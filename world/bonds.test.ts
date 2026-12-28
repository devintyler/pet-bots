// Bonds, baskets, presents, wishes, and feeling left alone.
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { must } from '../shared/check.ts';
import { WorldEvent } from '../shared/event.ts';
import { ItemRecord } from '../shared/item.ts';
import { Recording } from '../shared/messages.ts';
import type { News } from '../shared/messages.ts';
import { DREAM, OWNER, Together } from '../shared/together.ts';
import { answerWish, basketOf, hasMade, keepThing, openPresent, shelveThing, startWish, throwAway, tossThing, isScrap } from './baskets.ts';
import { SHELF } from '../shared/furniture.ts';
import { perform } from './acts.ts';
import { fillIn, loadCreature, makeLife } from './begin.ts';
import { ONE_HEART, bondOf, grow, isLonely, seen, togetherNow } from './bonds.ts';
import { sayGoodbye } from './farewell.ts';
import { IDEAS, View } from './ideas.ts';
import { Life, asleep, thingNow, whereNow } from './life.ts';
import { drawSomebody, drawThing, drawYou, dreamUp, makeSmall, modelOf } from './making.ts';
import { drop, giveThing, heldOver, moveThing, ownerWatches, pet, pickUp } from './owner.ts';
import { advance } from './run.ts';
import { situationNow, startScene } from './scenes.ts';
import { DAY, HOUR, MINUTE, SECOND } from './state.ts';
import type { Step } from './state.ts';
import { welcome } from './welcome.ts';

const GLADE = path.resolve(import.meta.dirname, '../home/places/glade-deep.json');
const MORNING = Date.UTC(2027, 0, 1, 9);
const make = (creatures = ['steepwell', 'selvedge'], seed = 7) => makeLife({ now: MORNING, seed, place: GLADE, creatures });
const run = (life: Life, ms: number) => advance(life, life.world.now + ms);
/** Lets one creature do this, and the others stand still. */
function does(life: Life, who: string, steps: Step[], most = 3 * MINUTE): void {
  const c = life.creature(who)!, end = life.world.now + most;
  for (const o of life.world.creatures) Object.assign(o, { plan: null, owed: null, freeAt: o === c ? life.world.now : end });
  c.plan = { idea: 'a test', steps };
  while (c.plan?.idea === 'a test' && c.plan.steps.length && life.world.now < end) run(life, 200);
  run(life, 8 * SECOND);
}

// ---- bonds -----------------------------------------------------------------------------------------------------------

test('stroking brings you closer, each time a little less, and it never falls because you were away', () => {
  const life = make(['steepwell']), [c] = life.world.creatures;
  const steps = Array.from({ length: 30 }, () => { const was = bondOf(c, OWNER); pet(life, c.id); return bondOf(c, OWNER) - was; });
  assert.ok(steps.every((s) => s > 0) && steps[29] < steps[0] / 4, `${steps[0]} ${steps[29]}`);
  assert.ok(bondOf(c, OWNER) < 0.14, 'nobody loves you after a minute of stroking');
  const was = bondOf(c, OWNER);
  ownerWatches(life, false);
  run(life, 6 * DAY);
  assert.equal(bondOf(c, OWNER), was);
  assert.equal(c.past['owner pet'], 30); // kept for growing up
});
test('friendships grow in both, rough things take a little away, and a new heart is an event', () => {
  const life = make(), [a, b] = life.world.creatures;
  for (let i = 0; i < 60; i++) {
    grow(life, a, b.id, 'give');
    grow(life, a, b.id, 'hug');
    life.world.now += DAY / 2;
  }
  assert.ok(bondOf(a, b.id) > 0.3 && bondOf(b, a.id) > 0.18, `${bondOf(a, b.id)} ${bondOf(b, a.id)}`);
  const closer = life.events.filter((e) => e.kind === 'closer');
  assert.ok(closer.length >= 2 && closer.every((e) => e.who && e.whom));
  const was = bondOf(a, b.id);
  grow(life, a, b.id, 'rob');
  assert.ok(bondOf(a, b.id) < was && bondOf(a, b.id) > was - 0.05);
});
test('how close two are changes how they greet and comfort each other', () => {
  const life = make(), [a, b] = life.world.creatures;
  const verbs = (idea: string, close: number) => {
    a.bonds[b.id] = close;
    b.feel = { is: 'sad', until: life.world.now + MINUTE };
    return new Set(Array.from({ length: 20 }, () => IDEAS[idea].steps(new View(life, a))!.map((s) => s.do)).flat());
  };
  const [strange, dear] = [verbs('meet', 0.1), verbs('meet', 0.9)];
  assert.ok(!strange.has('hug') && !strange.has('dance') && dear.has('hug'));
  const [shy, sure] = [verbs('comfort', 0.1), verbs('comfort', 0.9)];
  assert.ok(!shy.has('hug') && !shy.has('comfort') && shy.has('sit') && sure.has('hug'));
});
test('the page gets hearts and a few words for every pair, you included', () => {
  const life = make(['steepwell', 'selvedge', 'beware']);
  const t = must(Together, togetherNow(life), 'together');
  assert.equal(t.pairs.length, 6);
  assert.equal(t.pairs.filter((p) => p.b === OWNER).length, 3);
  life.creature('selvedge')!.sore = { who: 'beware', until: life.world.now + MINUTE };
  const pair = togetherNow(life).pairs.find((p) => p.a === 'selvedge' && p.b === 'beware')!;
  assert.ok(pair.cross && /cross/.test(pair.text));
});

test('five hearts take three to four weeks of care, for you and among them, however much is done in a day', () => {
  const days = (each: (life: Life) => void, pair: [string, string]) => {
    const life = make();
    for (const c of life.world.creatures) for (const id of ['steepwell', 'selvedge', OWNER]) if (id !== c.id) c.bonds[id] = ONE_HEART;
    for (let day = 1; day < 90; day++) {
      each(life);
      life.world.now += DAY;
      if (togetherNow(life).pairs.find((p) => p.a === pair[0] && p.b === pair[1])!.hearts === 5) return day;
    }
    return 90;
  };
  const care = (strokes: number) => (life: Life) => {
    const c = life.creature('steepwell')!;
    for (let i = 0; i < strokes; i++) pet(life, c.id);
    grow(life, c, OWNER, 'play');
    grow(life, c, OWNER, 'gift');
  };
  const company = (times: number) => (life: Life) => {
    const [a, b] = life.world.creatures;
    for (let i = 0; i < times; i++) for (const deed of ['meet', 'say', 'hug', 'give', 'chase', 'dance'] as const) (grow(life, a, b.id, deed), grow(life, b, a.id, deed));
  };
  for (const [what, n] of [['usual care', days(care(8), ['steepwell', OWNER])], ['a lot of care', days(care(300), ['steepwell', OWNER])], ['usual company', days(company(3), ['steepwell', 'selvedge'])], ['a lot of company', days(company(50), ['steepwell', 'selvedge'])]] as const) assert.ok(n >= 18 && n <= 31, `${what}: ${n} days`);
});
test('held over another one and let go: the two do something that fits how close they are', () => {
  const done = (close: number, sleeps = false) => {
    const verbs = new Set<string>();
    for (let seed = 1; seed <= 8; seed++) {
      const life = make(undefined, seed), [a, b] = life.world.creatures;
      ownerWatches(life, true);
      a.bonds[b.id] = b.bonds[a.id] = close;
      if (sleeps) Object.assign(b, { stance: 'nap', act: null, plan: null, freeAt: life.world.now + HOUR });
      pickUp(life, a.id);
      run(life, 2 * SECOND);
      assert.ok(heldOver(life, a.id, b.id).ok);
      const there = whereNow(b, life.world.now).at;
      run(life, 2 * SECOND);
      assert.deepEqual(whereNow(b, life.world.now).at, there, 'it waits');
      life.events = [];
      assert.ok(drop(life, a.id, a.at, b.id).ok);
      // Only what comes of being brought together: later the two may well think of something of their own, a dance too.
      let began = false;
      for (let i = 0; i < 125; i++) {
        run(life, 200);
        const meeting = a.plan?.idea === 'answers: brought together';
        if (began && !meeting) break;
        began ||= meeting;
      }
      const did = life.events.filter((e) => e.kind === 'did' && e.who === a.id && e.whom === b.id);
      assert.ok(did.length, `seed ${seed}, ${close}: nothing came of it`);
      if (sleeps) assert.equal(b.stance, 'nap', 'nobody is woken for it');
      for (const e of did) verbs.add(e.verb!);
    }
    return verbs;
  };
  assert.ok(done(0.9).has('hug'));
  const strange = done(0.1);
  assert.ok(!strange.has('hug') && !strange.has('dance') && (strange.has('inspect') || strange.has('bow')), [...strange].join());
  done(0.4);
  done(0.9, true);
  // Simply put down somewhere, it is as before.
  const life = make(), [a] = life.world.creatures;
  pickUp(life, a.id);
  drop(life, a.id, whereNow(a, life.world.now).at, 'nobody');
  assert.equal(a.owed?.to, 'landed');
});

// ---- feeling left alone ----------------------------------------------------------------------------------------------

test('without a touch it feels left alone and comes to say so; a few strokes, and it is glad', () => {
  const life = make(['steepwell']), w = life.world, [c] = w.creatures;
  ownerWatches(life, true);
  run(life, 2 * HOUR);
  assert.ok(!isLonely(c));
  run(life, 5 * HOUR);
  assert.ok(isLonely(c) && c.longing <= 0.5, 'watching is attention too: it gets no worse than this');
  life.news = [];
  run(life, 15 * MINUTE);
  assert.ok(life.events.some((e) => e.kind === 'felt' && e.feel === 'sad'));
  assert.ok(togetherNow(life).each[0].lonely);
  for (let i = 0; i < 3 && isLonely(c); i++) pet(life, c.id);
  assert.ok(!isLonely(c) && !togetherNow(life).each[0].lonely);
  c.plan = null;
  run(life, 30 * SECOND);
  run(life, 3 * HOUR);
  assert.ok(!isLonely(c), 'and it lasts for a while');
});
test('nothing lasting comes of a week without you', () => {
  const life = make(), hearts = togetherNow(life).pairs.filter((p) => p.b === OWNER).map((p) => p.hearts);
  run(life, 7 * DAY);
  ownerWatches(life, true);
  for (const c of life.world.creatures) for (let i = 0; i < 8; i++) pet(life, c.id);
  run(life, 5 * MINUTE);
  assert.ok(life.world.creatures.every((c) => c.longing < 0.2 && c.mood.joy > 0.2));
  togetherNow(life).pairs.filter((p) => p.b === OWNER).forEach((p, i) => assert.ok(p.hearts >= hearts[i]));
});

// ---- making and giving -----------------------------------------------------------------------------------------------

test('everything they make or wish for is a proper thing, and a drawing shows whoever is on it', () => {
  const luck = { at: 5 }, m = modelOf(loadCreature('steepwell').record);
  for (let i = 0; i < 300; i++) for (const r of [makeSmall(luck, m), dreamUp(luck, []), drawYou(luck, m), drawSomebody(luck, m, m), drawThing(luck, ['frog-1', 'egg-2', undefined][i % 3], undefined), drawThing(luck, 'plum', { ...m, name: 'Bouncing plum' })]) must(ItemRecord, r, r.name);
  assert.ok(drawSomebody(luck, m, m).layers.some((l) => l.color === m.colors.main) && /Steepwell/.test(drawSomebody(luck, m, m).name));
  assert.ok(drawSomebody(luck, { ...m, name: 'Somebody Extraordinary' }, m).name.length <= 24);
});
test('it makes something, and what is laid on the stone for presents is a secret until you open it', () => {
  const life = make(), w = life.world;
  ownerWatches(life, true);
  life.creature('steepwell')!.at = { patch: 'glade', x: 0.5, z: 0.4 }; // near the stone: from the far end the walk outlasts `does`
  does(life, 'steepwell', [{ do: 'make', about: 'selvedge', main: true }, { do: 'put', to: 'gift-stone' }]);
  const t = w.things.find((x) => x.by === 'steepwell')!;
  assert.ok(t?.wrapped && t.at && t.for === OWNER, JSON.stringify(t));
  const told = JSON.stringify([thingNow(life, t), welcome(life, 'page-1', 'act').things, situationNow(life)]);
  assert.ok(!told.includes(`"name":"${t.record.name}`) && told.includes('Present'), 'nobody is told what is inside');
  assert.deepEqual(togetherNow(life).found.map((f) => [f.kind, f.thing]), [['present', t.id]]);
  does(life, 'selvedge', [{ do: 'take', to: t.id }]);
  assert.ok(t.at, 'nobody else takes it');
  life.news = [];
  assert.ok(openPresent(life, t.id).ok);
  assert.match(JSON.stringify(life.news), /"name":"[^"]*Selvedge/);
  assert.equal(togetherNow(life).found.length, 0);
  assert.equal(openPresent(life, t.id).ok, false);
});
test('every unopened present is listed when you come, also an old thing that was wrapped, and however long it waits', () => {
  const life = make(), w = life.world, stone = w.place.points.find((p) => p.kind === 'gifts')!.at;
  ['plum', 'rock', 'boat'].forEach((id, i) => Object.assign(life.thing(id)!, { at: { ...stone, x: stone.x + i * 0.2 }, wrapped: true, from: 'steepwell', for: OWNER, ...(i && { made: w.now }) }));
  const listed = () => togetherNow(life).found.filter((f) => f.kind === 'present').map((f) => f.thing).sort();
  ownerWatches(life, true);
  assert.deepEqual(listed(), ['boat', 'plum', 'rock']);
  const { number } = togetherNow(life).found[0];
  assert.equal(togetherNow(life).found[0].number, number, 'listed once');
  w.now += 5 * DAY;
  assert.equal(listed().length, 3);
  assert.ok(openPresent(life, 'plum').ok);
  assert.deepEqual(listed(), ['boat', 'rock']);
});
test('a scene may let somebody make a thing and lay it out for you', () => {
  const life = make(['steepwell']), w = life.world;
  const beats = [{ who: 'steepwell', do: 'look' }, { who: 'steepwell', do: 'make' }, { who: 'steepwell', do: 'put', to: 'gift-stone' }, { who: 'steepwell', do: 'nod' }];
  for (const t of w.things) if (t.heldBy) Object.assign(t, { heldBy: undefined, at: w.place.points[6].at });
  assert.ok(startScene(life, { why: 'Steepwell made something for you.', beats, leaves: [] }, { away: true }).ok);
  run(life, 2 * MINUTE);
  assert.ok(w.things.some((t) => t.wrapped && t.by === 'steepwell'));
  assert.equal(w.stories.length, 1); // it lies there: that is the trace
});
test('away, they make things and become friends, and when you come back that is what is new', () => {
  const life = make(['steepwell', 'selvedge', 'beware']), w = life.world;
  ownerWatches(life, true);
  run(life, MINUTE);
  ownerWatches(life, false);
  run(life, 26 * HOUR);
  ownerWatches(life, true);
  const { found } = togetherNow(life);
  assert.ok(found.length > 0 && found.length <= 9 && found.some((f) => f.thing) && found.some((f) => f.kind === 'closer'), JSON.stringify(found));
  assert.ok(w.things.length < 30);
  seen(w, found[0].number);
  assert.equal(togetherNow(life).found.some((f) => f.number === found[0].number), false);
});

// ---- baskets ---------------------------------------------------------------------------------------------------------

test('your basket: in, out, given away and thrown away', () => {
  const life = make(), w = life.world;
  ownerWatches(life, true);
  moveThing(life, 'plum', { patch: 'glade', x: 0, z: 0.4 });
  assert.ok(keepThing(life, 'plum').ok);
  assert.deepEqual(basketOf(w, OWNER).map((t) => t.id), ['plum']);
  assert.ok(!situationNow(life).things.some((t) => t.id === 'plum'));
  run(life, 20 * MINUTE); // nobody gets it out of there
  assert.equal(life.thing('plum')!.in, OWNER);
  assert.ok(giveThing(life, 'plum', 'steepwell').ok);
  assert.ok(life.thing('plum')!.heldBy === 'steepwell' && !life.thing('plum')!.in);
  assert.equal(tossThing(life, 'plum').ok, false); // not in the basket
  moveThing(life, 'rock', { patch: 'glade', x: 1, z: 0.4 });
  assert.ok(keepThing(life, 'rock').ok && tossThing(life, 'rock').ok && !life.thing('rock'));
  assert.equal(life.nameOf('rock'), 'Very good rock'); // the log can still name it
});
test('a creature puts things away, takes them out again, and throws away only what was made here', () => {
  const life = make(), w = life.world, c = life.creature('steepwell')!;
  does(life, c.id, [{ do: 'make' }, { do: 'put', keep: true }]);
  const [t] = basketOf(w, c.id);
  assert.ok(t);
  does(life, c.id, [{ do: 'take', to: t.id }]);
  assert.equal(t.heldBy, c.id);
  t.from = OWNER;
  throwAway(life, c, t);
  assert.ok(w.things.includes(t), 'never what you gave');
  delete t.from;
  does(life, c.id, [{ do: 'toss', away: true }]);
  assert.ok(!w.things.includes(t));
});
test('whoever leaves leaves its things here', () => {
  const life = make(), w = life.world, c = life.creature('selvedge')!;
  ownerWatches(life, true);
  hasMade(life, c);
  const t = life.held(c)!;
  delete t.record.food; // what comes out of the dice may be something to eat, and that would be eaten
  delete t.heldBy;
  t.in = c.id;
  startWish(life, c);
  sayGoodbye(life, c.id);
  run(life, 10 * MINUTE);
  assert.ok(!life.creature('selvedge') && !w.things.some((x) => x.in === 'selvedge' || x.in === DREAM));
  assert.ok(w.things.includes(t));
});

// ---- wishes ----------------------------------------------------------------------------------------------------------

test('a wish is seen but not there; yes lets it fall beside the wisher as a present, which runs there, opens it and plays; no is soon forgotten', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const life = make(undefined, seed), w = life.world, [a, b] = w.creatures;
    ownerWatches(life, true);
    run(life, MINUTE);
    if (w.playing || asleep(a)) continue;
    const t = startWish(life, a), hearts = bondOf(a, OWNER);
    assert.equal(togetherNow(life).each[0].wish, t.id);
    for (const no of [giveThing(life, t.id, b.id), moveThing(life, t.id, a.at), keepThing(life, t.id)]) assert.equal(no.ok, false);
    life.news = [];
    assert.ok(answerWish(life, a.id, true).ok);
    assert.ok(t.at && t.wrapped && t.for === a.id && !t.in && !a.wish && bondOf(a, OWNER) > hearts);
    assert.match(thingNow(life, t).record.note, new RegExp(a.record.name));
    assert.ok(!JSON.stringify(life.news).includes(t.record.name), 'nobody is told what is inside');
    assert.equal(togetherNow(life).found.some((f) => f.thing === t.id), false, 'it is not a present for you');
    for (const no of [openPresent(life, t.id), keepThing(life, t.id), giveThing(life, t.id, b.id)]) assert.equal(no.ok, false);
    const story = { why: 'x', beats: Array.from({ length: 6 }, () => ({ who: a.id, do: 'laugh' })) };
    assert.equal(startScene(life, story).ok, false, 'no scene takes it away from its present');
    let opened = 0;
    for (let i = 0; i < 60; i++) {
      run(life, SECOND);
      if (!t.wrapped) opened ||= i;
    }
    assert.ok(opened > 1 && opened < 40, `seed ${seed}: opened after ${opened} seconds`);
    assert.ok(life.news.some((n) => n.kind === 'act' && n.act.who === a.id && n.act.do === 'take' && n.act.to === t.id), 'and it plays with it');
  }
  const life = make(), w = life.world, [, b] = w.creatures;
  const other = startWish(life, b), had = bondOf(b, OWNER);
  assert.ok(answerWish(life, b.id, false).ok);
  assert.ok(!w.things.includes(other) && !b.wish && bondOf(b, OWNER) === had);
  assert.equal(answerWish(life, b.id, true).ok, false);
});
test('a wish that comes true while the wisher sleeps waits until it is up', () => {
  const life = make(['steepwell']), w = life.world, [c] = w.creatures;
  ownerWatches(life, true);
  run(life, MINUTE);
  const t = startWish(life, c);
  Object.assign(c, { stance: 'nap', act: null, plan: null, owed: null, freeAt: w.now + 10 * MINUTE });
  assert.ok(answerWish(life, c.id, true).ok);
  run(life, 9 * MINUTE);
  assert.ok(t.wrapped);
  run(life, 8 * MINUTE);
  assert.ok(!t.wrapped);
});
test('what is made is something else every time, for a good while', () => {
  const life = make(['steepwell']), w = life.world, [c] = w.creatures, made: string[] = [];
  for (let i = 0; i < 80; i++) {
    delete c.made; // as if each were made on a day of its own
    delete w.sinceDrawing;
    hasMade(life, c, [undefined, undefined, 'view', OWNER][i % 4]);
    const t = life.held(c)!;
    made.push(t.record.name);
    w.things = w.things.filter((x) => x !== t);
  }
  const small = made.filter((_, i) => i % 4 < 2);
  assert.ok(new Set(small.slice(0, 15)).size === 15, small.slice(0, 15).join());
  assert.ok(new Set(made).size >= 30, `${new Set(made).size} different things`);
  assert.ok(made.every((name, i) => !made.slice(Math.max(0, i - 4), i).includes(name)), 'never the same shortly after');
});

// ---- the whole -------------------------------------------------------------------------------------------------------

test('with everything they make, give and keep, all that is told can be understood', () => {
  for (let seed = 1; seed <= 3; seed++) {
    const life = make(['steepwell', 'selvedge', 'beware'], seed), w = life.world;
    ownerWatches(life, true);
    const news: News[] = [{ ...welcome(life, 'page-1', 'act'), number: ++w.count.news }];
    life.news = [];
    for (let i = 0; i < 48; i++) { // eight hours: they do one thing for a good while
      run(life, 10 * MINUTE);
      for (const t of w.things.filter((x) => x.wrapped)) i % 2 ? openPresent(life, t.id) : keepThing(life, t.id);
      const mine = basketOf(w, OWNER)[0];
      if (mine) giveThing(life, mine.id, w.creatures[i % 3].id);
      for (const c of w.creatures) if (c.wish) answerWish(life, c.id, i % 3 > 0);
      for (const t of w.things) assert.equal([t.at, t.heldBy, t.in].filter(Boolean).length, 1, t.id);
    }
    must(Recording, { about: 'a test', news: [...news, ...life.news] }, `seed ${seed}`);
    for (const kind of ['thing-made', 'thing-kept']) assert.ok(life.events.some((e) => e.kind === kind), `seed ${seed}: no ${kind}`);
  }
});
test('a world from before there were hearts loads, and has room to grow', () => {
  const life = make(), old = JSON.parse(JSON.stringify(life.world));
  for (const key of ['reached', 'before', 'found', 'names']) delete old[key];
  delete old.slowBonds;
  delete old.count.thing;
  delete old.count.found;
  for (const c of old.creatures) {
    for (const key of ['longing', 'lately', 'grown', 'past', 'wish']) delete c[key];
    c.bonds = { [c.id === 'steepwell' ? 'selvedge' : 'steepwell']: 1 };
  }
  old.creatures[0].project = { kind: 'gather', point: 'gift-stone', done: 2, since: old.now };
  const again = new Life(fillIn(old));
  assert.ok(togetherNow(again).pairs.every((p) => p.hearts === 1));
  assert.equal(again.world.creatures[0].project, null);
  ownerWatches(again, true);
  run(again, HOUR);
  assert.equal(JSON.stringify(fillIn(JSON.parse(JSON.stringify(again.world)))), JSON.stringify(again.world)); // and only once
});

test('you may take something away from somebody: out of its hands or its basket, and it gets over it', () => {
  for (const where of ['hands', 'basket'] as const)
    for (const to of ['the home', 'selvedge', 'your basket'] as const) {
      const life = makeLife({ now: Date.UTC(2027, 0, 1, 10), seed: 4, creatures: ['steepwell', 'selvedge'] }), w = life.world, plum = life.thing('plum')!, [c] = w.creatures, label = `${where} to ${to}`;
      ownerWatches(life, true);
      advance(life, w.now + 3000);
      const held = life.held(c);
      if (held) Object.assign(held, { heldBy: undefined, at: { ...c.at } });
      delete plum.at;
      delete plum.heldBy;
      Object.assign(plum, where === 'hands' ? { heldBy: c.id } : { in: c.id });
      const bond = c.bonds[OWNER] ?? 0, ok = to === 'the home' ? moveThing(life, 'plum', { patch: 'path', x: 0, z: 0 }) : to === 'selvedge' ? giveThing(life, 'plum', 'selvedge') : keepThing(life, 'plum');
      assert.ok(ok.ok, label);
      assert.deepEqual([!!plum.at, plum.heldBy, plum.in], to === 'the home' ? [true, undefined, undefined] : to === 'selvedge' ? [false, 'selvedge', undefined] : [false, undefined, OWNER], label);
      assert.ok(life.events.some((e) => e.kind === 'owner-took' && e.who === c.id && must(WorldEvent, e, 'took')), label);
      assert.ok((c.bonds[OWNER] ?? 0) >= bond && !c.sore, 'no harm that lasts');
      advance(life, w.now + 4000);
      assert.equal(c.plan?.idea, 'answers: taken away', label);
      advance(life, w.now + 90_000);
      assert.ok(!['sad', 'cross'].includes(c.feel.is) || c.feel.until < w.now, `${label}: it is over it`);
      assert.equal(giveThing(life, 'plum', c.id).ok, true, 'and it may have it back');
    }
  const life = makeLife({ now: Date.UTC(2027, 0, 1, 10), seed: 4, creatures: ['steepwell'] }), before = life.events.length;
  moveThing(life, 'rock', { patch: 'path', x: 0, z: 0 });
  assert.ok(!life.events.slice(before).some((e) => e.kind === 'owner-took'), 'what lies about belongs to nobody');
});

test('a creature swaps something of its own for whatever stands on the shelf, also for what you put up', () => {
  const life = make(['steepwell', 'selvedge']), w = life.world;
  const [theirs, mine, offer] = w.things;
  ownerWatches(life, true);
  assert.ok(shelveThing(life, mine.id).ok);
  Object.assign(offer, { at: undefined, in: 'steepwell' });
  const steps = IDEAS['swap on the shelf'].steps(new View(life, life.creature('steepwell')!))!;
  assert.ok(steps.some((s) => s.swap === mine.id), 'yours is the only thing there, and may be had');
  const slot = mine.slot;
  life.creature('steepwell')!.at = { patch: 'glade', x: -4.6, z: 0.2 };
  does(life, 'steepwell', steps);
  assert.deepEqual([offer.in, offer.slot], [SHELF, slot], 'its own stands where the other stood');
  assert.ok(mine.in === 'steepwell' || mine.heldBy === 'steepwell', JSON.stringify(mine));
  assert.equal(mine.slot, undefined);
  assert.equal(IDEAS['swap on the shelf'].only!(new View(life, life.creature('selvedge')!)), false, 'it has nothing to offer');
  assert.ok(theirs, 'and nothing else was needed');
});

test('a creature takes a thing down that you put up, and what has stood there is never thrown away', () => {
  const life = make(['steepwell']), w = life.world, c = life.creature('steepwell')!;
  const t = w.things[0];
  t.by = 'selvedge'; // made by one of them: without the shelf it could be thrown away
  delete t.from;
  assert.ok(shelveThing(life, t.id).ok);
  ownerWatches(life, true);
  c.at = { patch: 'glade', x: -4.6, z: 0.2 };
  does(life, 'steepwell', IDEAS['take off the shelf'].steps(new View(life, c))!);
  assert.notEqual(t.in, SHELF);
  assert.ok(w.things.includes(t));
  assert.equal(isScrap(t), false);
});

test('nobody takes a thing down from the other side of the home', () => {
  const life = make(['steepwell']), c = life.creature('steepwell')!, t = life.world.things[0];
  assert.ok(shelveThing(life, t.id).ok);
  c.at = { patch: 'glade', x: 5, z: 0.2 };
  assert.equal(perform(life, c, { do: 'take', to: t.id }, 'habit'), 'cannot');
});
