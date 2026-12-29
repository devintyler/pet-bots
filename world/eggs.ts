// Eggs in the home: one turns up in the nest, rests there while the home is full, and hatches when you tap it. When it is
// time for one is decided in studio/nest.ts. No model and no files are needed here: the creature moves in with its egg.
//
// A new egg grows for about a day (`world.eggHours`) before it can be opened, and the page shows how far it is. The first
// three of a home do not: a new player meets somebody at once (studio/nest.ts, FIRST).
//
// Hatching is something they all share (`world.opening`):
//   coming    you have tapped the egg. Everybody drops what they are doing, wakes up if need be, and comes running. The egg
//             waits until all of them are there, but not for ever: somebody may be dangling from your hand.
//   hatching  it opens, and they watch.
//   welcome   the newcomer is out: each of them says hello, and then comes close, one after the other.
//
// A second egg (forms.ts) lies beside the nest and opens in the same way; then somebody comes out whom they all know.
import { STAYS_CLEAN } from './care.ts';
import { calmness } from './pace.ts';
import type { CreatureFile } from '../shared/creature.ts';
import type { Answer, EggNow } from '../shared/messages.ts';
import { canStand } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import { due, find, newNest, open, shown } from '../studio/nest.ts';
import { FIRST } from '../studio/limits.ts';
import type { Nest } from '../studio/nest.ts';
import { wake } from './acts.ts';
import { beginsAfter } from './after.ts';
import { comesOut, secondEgg, whirling } from './forms.ts';
import { asNow, asleep, half, walking, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { between, chance, one, roll } from './luck.ts';
import { OWNER } from '../shared/together.ts';
import { bondOf, grow, setBond } from './bonds.ts';
import { endScene } from './scenes.ts';
import { HOUR, SECOND, addCreature, nearThings } from './state.ts';
import type { Creature, Plan, Step, World } from './state.ts';
import { apart, dry, freeSpot, together } from './walk.ts';
import { HIDES, before, covers, toTheSide } from './room.ts';
import { tellWardrobe } from './wardrobe.ts';
import { mutter } from './words.ts';
import type { Topic } from './words.ts';

/** How long hatching takes on the page, at speed 1: HATCH_SECONDS in draw/things/hatching.ts. A test compares the two. */
export const HATCHES = 9;
/** When the shell breaks, in the same seconds. Until then they look on, and then they are surprised. */
const BREAKS = 3.5;
/** The longest an egg waits for everybody, at speed 1. Even a slow one gets there from the far end of the glade. */
export const WAITS = 28;
const NEAR = 3.8; // whoever stands this close to the nest is there
const COMES = 'an egg is opening';

/** A world that was saved before there were eggs has no nest yet. */
export const nestOf = (w: World): Nest => (w.nest ??= newNest());

/** Whoever is in its second egg has its place at home all the same. */
export const atHome = (w: World) => w.creatures.length + (w.forms?.wrapped ? 1 : 0);
const home = (w: World) => ({ creatures: atHome(w), most: w.settings.world.creatures });
const nestPoint = (w: World): Spot => (w.place.points.find((p) => p.kind === 'nest') ?? w.place.points[0]).at;
/** Where the egg is, or was, that is opening now. */
const nestSpot = (w: World): Spot => (w.opening && (w.opening.at ??= w.eggs.find((e) => e.id === w.opening!.egg)?.at)) ?? nestPoint(w);
/** Seconds at speed 1, as milliseconds at the speed that you have chosen. */
const long = (w: World, seconds: number) => Math.round((seconds / w.settings.feel.speed) * SECOND);

/** Call it with every tick, after `advance`. `shelf`: the finished creatures that the incubator has. */
export function tendNest(life: Life, shelf: () => readonly CreatureFile[]): void {
  const w = life.world;
  const { nightTo, eggDays } = w.settings.world;
  const moment = { now: w.now, offset: w.offset, morning: nightTo, eggDays };
  if (due(nestOf(w), moment)) {
    const creatures = shelf();
    const next = creatures.length ? find(nestOf(w), creatures, moment, roll(w.luck)) : null;
    if (next) {
      w.nest = next;
      incubate(life);
      life.note({ kind: 'egg-found', from: 'world', thing: next.egg!.id });
    }
  }
  tellEgg(life);
}
/** Call it when an egg has just been laid into the nest, found or bought. */
export function incubate(life: Life): void {
  const w = life.world, { egg, given } = nestOf(w), hours = w.settings.world.eggHours;
  if (egg && given.length > FIRST && hours) w.incubating = { egg: egg.id, since: Math.round(w.now), about: Math.round(w.now + hours * HOUR) };
}
/** The egg of the nest as the page knows it: with how far it has grown, if it has to. */
function inTheNest(w: World): EggNow | null {
  const egg = shown(nestOf(w), nestPoint(w), home(w)), grows = w.incubating;
  if (!egg || grows?.egg !== egg.id) return egg;
  return { ...egg, ready: egg.ready && w.now >= grows.about, since: grows.since, about: grows.about };
}
/** Tells the page about a new egg, and also when it can be opened now, or not any more, or when the nest has moved. */
export function tellEgg(life: Life): void {
  const w = life.world, before = w.eggs, eggs = [inTheNest(w), secondEgg(w)].filter((e): e is EggNow => !!e);
  w.eggs = eggs.map((e) => (w.opening?.egg === e.id ? { ...e, ready: false, called: true } : e));
  for (const egg of w.eggs) if (JSON.stringify(egg) !== JSON.stringify(before.find((e) => e.id === egg.id))) life.tell({ kind: 'egg', egg });
}

/** The owner tapped an egg: the word `open-egg`. It does not hatch yet: first everybody has to be there. */
export function openEgg(life: Life, id: string): Answer {
  const w = life.world;
  if (w.opening?.stage === 'coming' && w.opening.egg === id) return { ok: true, lines: [] }; // tapped again: they are on their way
  if (whirling(w)) return { ok: false, why: 'two of them are just changing; in a moment', lines: [] };
  if (w.farewell) return { ok: false, why: 'first the goodbye, then the egg', lines: [] }; // everybody is wanted at both
  const second = secondEgg(w), at = w.eggs.find((e) => e.id === id)?.at ?? nestPoint(w);
  if (second?.id === id) {
    if (!second.ready) return { ok: false, why: `${second.of!.name} needs a little longer in there`, lines: [] };
  } else {
    if (w.incubating?.egg === id && w.now < w.incubating.about) return { ok: false, why: 'it is still growing', lines: [] };
    const able = open(nestOf(w), id, home(w), w.now);
    if ('why' in able) return { ok: false, why: able.why, lines: [] };
  }
  if (w.playing) endScene(life, false);
  w.opening = { egg: id, stage: 'coming', at, ...(second?.id === id && { second: true, ...(w.forms?.wrapped?.sixth && { sixth: true as const }) }), until: w.now + long(w, w.creatures.every((c) => together(w.place, whereNow(c, w.now).at, at)) ? WAITS : 2 * WAITS) }; // through the portal it is twice as far
  w.later = w.later.filter((l) => l.kind !== 'egg');
  clearsTheWay(life);
  tellEgg(life);
  eggGoesOn(life);
  return { ok: true, lines: [] };
}

/** Called again and again while an egg opens (run.ts). It looks only at the world, so it can go on after a restart. */
export function eggGoesOn(life: Life): void {
  const w = life.world, o = w.opening;
  if (!o) return;
  const again = (when: number) => life.later({ when: Math.max(when, w.now + 1), kind: 'egg' });
  if (o.stage === 'coming') {
    const missing = w.creatures.filter((c) => !isThere(w, c));
    if (missing.length && w.now < o.until) {
      for (const c of missing) fetch(life, c);
      return again(w.now + 400);
    }
    hatch(life);
    return w.opening && again(w.opening.until);
  }
  const c = life.creature(o.hatched);
  if (o.stage === 'hatching' && c) {
    if ((c.hatches ?? 0) > w.now) return again(c.hatches!);
    welcomeParty(life, c);
    if (w.creatures.length > 1) return again(o.until);
  } else if (w.now < o.until && c) return again(o.until);
  delete w.opening;
  if (c) beginsAfter(life, o.second ? 'form' : 'hatching', c.id, o.at ?? nestPoint(w)); // and the home stays with it for a while
  if (o.second && c) tellWardrobe(life, c); // you have seen it, and they have welcomed it: now the page may ask whether it should stay like that
}

// ---- everybody comes -------------------------------------------------------------------------------------------------

const close = (w: World, c: Creature) => {
  const { at } = whereNow(c, w.now), nest = nestSpot(w);
  return at.patch === nest.patch && apart(at, nest) < NEAR;
};
const isThere = (w: World, c: Creature) => !c.carried && !asleep(c) && c.plan?.idea === COMES && c.plan.steps[0]?.do !== 'go' && !walking(c, w.now) && close(w, c);

function fetch(life: Life, c: Creature): void {
  const w = life.world;
  if (c.carried || (c.plan?.idea === COMES && (walking(c, w.now) || c.plan.steps[0]?.do === 'go'))) return; // in your hand, or on its way
  if (asleep(c)) wake(life, c);
  c.plan = { idea: COMES, steps: [{ do: 'go', at: seatFor(life, c), how: 'hurried', feel: 'surprised' }, { do: 'look', to: w.opening!.egg, feel: 'curious', stay: 1 }] };
  Object.assign(c, { owed: null, noticed: null, waited: 0 });
  // Whoever is just waking up does that first. Anybody else drops what they are doing, but not all in the same moment.
  c.freeAt = c.act?.do === 'wake' ? Math.max(w.now, c.act.ends) : Math.min(Math.max(c.freeAt, w.now), w.now + between(w.luck, 200, 1100));
}
/** To the left and right of the nest, near seats first, rather on its own side. Never before the egg. */
function seatFor(life: Life, c: Creature): Spot {
  const w = life.world, nest = nestSpot(w), side = whereNow(c, w.now).at.x < nest.x ? -1 : 1;
  const taken = w.creatures.filter((o) => o !== c && !o.carried).map((o) => ({ ...((o.plan?.idea === COMES && o.plan.steps.find((s) => s.do === 'go')?.at) || (o.act?.path.at(-1) ?? o.at)), r: half(c) + half(o) }));
  // With room to see each other first; where that does not do, a little closer, and farther out.
  for (const room of [1, HIDES])
    for (let far = 1.1; far <= 3.4; far += 0.25)
      for (const dz of [0.3, 0.55, 0.95, 0.05, -0.3])
        for (const s of [side, -side]) {
          const spot = { patch: nest.patch, x: nest.x + s * far, z: nest.z + dz };
          // Not at the foot of the ledge or right in front of the ring either: somebody may still have to come out there.
          const inTheWay = w.place.joins.some((j) => [j.from, j.to].some((e) => e.patch === spot.patch && apart(e, spot) < 0.7));
          if (!inTheWay && canStand(w.place, spot) && !before(w, spot, half(c)) && taken.every((o) => !covers(w, spot, o, o.r, room))) return spot;
        }
  return toTheSide(life, c, freeSpot(w.place, { ...nest, z: nest.z + 0.6 }, taken.map((o) => ({ ...o, flat: 2 }))));
}

/** Whatever lies before the egg is moved aside, so that it is not hidden behind a rock. */
function clearsTheWay(life: Life): void {
  const w = life.world, nest = nestSpot(w);
  for (const t of w.things) {
    if (!t.at || !before(w, t.at, t.record.size)) continue;
    const side = t.at.x < nest.x ? -1 : 1;
    t.at = freeSpot(w.place, dry(w.place, { ...t.at, x: nest.x + side * (0.45 + t.record.size) }), nearThings(w, t.id));
    life.tellThing(t);
  }
}

/** What somebody does at the nest whenever it has nothing else to do; null: it may go its own ways (habits.ts asks). */
export function atTheNest(life: Life, c: Creature): Plan | null {
  const w = life.world, o = w.opening;
  if (!o || !close(w, c)) return null;
  if (o.stage === 'welcome') {
    // The newcomer stays until everybody has said hello.
    const friends = w.creatures.filter((f) => f !== c && !asleep(f) && !f.carried);
    // With time to stay in the moment, whoever has said hello stays and looks, rather than thinking of something else.
    if (c.id !== o.hatched && calmness(w)) return { idea: COMES, steps: [{ do: 'look', to: o.hatched, stay: between(w.luck, 3, 8), feel: 'happy' }] };
    if (c.id !== o.hatched || !friends.length) return null;
    return { idea: 'new here', steps: [{ do: 'look', to: one(w.luck, friends).id, stay: between(w.luck, 0.5, 1.5), feel: 'happy' }] };
  }
  if (c.id === o.hatched) return null;
  const to = o.hatched ?? o.egg;
  const steps: Step[] = [{ do: 'look', to, stay: between(w.luck, 0.8, 2), feel: o.hatched ? 'happy' : 'curious' }];
  if (o.stage === 'coming' && chance(w.luck, 0.6)) steps.unshift(chance(w.luck, 0.5) ? says(life, 'egg') : { do: 'think', about: to, mark: 'ask' });
  return { idea: COMES, steps };
}
const says = (life: Life, topic: Topic, to?: string): Step => ({ do: 'say', to, words: mutter(life.world.luck, topic, undefined, 0.35) });

// ---- out it comes ----------------------------------------------------------------------------------------------------

function hatch(life: Life): void {
  const w = life.world, o = w.opening!;
  nestSpot(w); // so that it is remembered where the egg was
  let c: Creature;
  if (o.second) c = comesOut(life);
  else {
    const opened = open(nestOf(w), o.egg, home(w), w.now);
    if ('why' in opened) {
      delete w.opening; // the home has become full meanwhile: the egg rests again
      return tellEgg(life);
    }
    w.nest = opened.nest;
    delete w.incubating;
    c = addCreature(w, opened.creature);
  }
  w.eggs = w.eggs.filter((e) => e.id !== o.egg);
  const others = w.creatures.filter((x) => x !== c);
  c.at = freeSpot(w.place, { ...nestSpot(w), z: nestSpot(w).z + 0.35 }, others.map((x) => ({ ...whereNow(x, w.now).at, r: 0.7, flat: 2 })));
  c.dirt = 0; // clean as new, also out of a second egg
  c.cleanUntil = w.now + STAYS_CLEAN;
  c.freeAt = c.hatches = w.now + long(w, HATCHES + 2); // it comes out first, and then has a look around
  const because = life.note(o.second ? { kind: 'turned', from: 'owner', who: c.id } : { kind: 'hatched', from: 'owner', who: c.id, thing: o.egg });
  Object.assign(o, { stage: 'hatching', hatched: c.id, because, until: c.hatches });
  grow(life, c, OWNER, 'witness'); // you were there, for a hatching or a transformation
  life.tell({ kind: 'hatch', egg: o.egg, creature: asNow(c, w.now) });
  life.onHatched?.(c);
  for (const x of others) {
    if (!isThere(w, x)) continue;
    x.plan = { idea: COMES, because, steps: [{ do: 'look', to: c.id, feel: 'curious', stay: Math.max(0, long(w, BREAKS) / SECOND - 2) }, { do: 'look', to: c.id, feel: 'surprised', stay: 2, main: true }] };
    x.freeAt = w.now + 50;
  }
}

/** Each says hello at once, and then they come close one after the other, or they would stand in each other's way. */
function welcomeParty(life: Life, c: Creature): void {
  const w = life.world, o = w.opening!, { because } = o;
  const friends = w.creatures.filter((f) => f !== c && !f.carried && !asleep(f)).sort((a, b) => apart(whereNow(a, w.now).at, c.at) - apart(whereNow(b, w.now).at, c.at));
  const turn = 5;
  Object.assign(o, { stage: 'welcome', until: w.now + long(w, 5 + turn * friends.length) });
  friends.forEach((f, i) => {
    const { bold, cheer } = f.record.mind;
    if (o.second) return welcomeBack(life, f, c, i, long(w, turn * i) / SECOND - 2);
    const near: Step = { do: cheer > 0.6 ? 'hug' : bold < 0.45 ? 'bow' : 'dance', to: c.id, feel: 'love', main: true };
    f.plan = { idea: 'a new friend', because, steps: [{ do: 'wave', to: c.id, feel: 'joy', main: true }, says(life, 'welcome', c.id), ...(i ? [{ do: 'look', to: c.id, stay: long(w, turn * i) / SECOND - 2 } as Step] : []), near, { do: 'laugh', feel: 'happy' }] };
    Object.assign(f, { owed: null, freeAt: w.now + 50 + 500 * i });
    setBond(w, f, c.id, 0.14); // a good beginning, and strangers all the same
  });
  if (o.second) {
    c.plan = { idea: 'new here', because, steps: [{ do: 'look', stay: 1.5, feel: 'surprised' }, says(life, 'newMe'), { do: 'dance', feel: 'joy', main: true }] };
    return;
  }
  // Nobody else is here: then you are the one it says hello to.
  c.plan = { idea: 'new here', because, steps: friends.length ? [{ do: 'look', to: friends[0].id, feel: 'shy' }, { do: 'wave', to: friends[0].id, feel: 'happy' }] : [{ do: 'look', stay: 1.5, feel: 'curious' }, { do: 'wave', feel: 'happy', main: true }] };
}
/** They know who it is, and look twice all the same. Whoever is fond of it comes close first of all with its nose. */
function welcomeBack(life: Life, f: Creature, c: Creature, i: number, wait: number): void {
  const fond = bondOf(life.world, f, c.id) > 0.35, near: Step = { do: fond ? 'hug' : 'inspect', to: c.id, feel: fond ? 'love' : 'curious', main: true };
  // Its first new look, at heart 6: they cheer and dance round it.
  if (life.world.opening?.sixth) {
    f.plan = { idea: 'it is back', because: life.world.opening.because, steps: [{ do: 'look', to: c.id, feel: 'surprised', stay: 0.6 }, says(life, i % 2 ? 'party' : 'changed', c.id), ...(i ? [{ do: 'look', to: c.id, stay: Math.min(wait, 3) } as Step] : []), { do: 'dance', to: c.id, feel: 'joy', main: true }, { do: 'hop', feel: 'joy' }, { do: 'laugh', feel: 'happy' }] };
    return void Object.assign(f, { owed: null, freeAt: life.world.now + 50 + 300 * i });
  }
  f.plan = { idea: 'it is back', because: life.world.opening!.because, steps: [{ do: 'look', to: c.id, feel: 'surprised', stay: 1 }, says(life, 'changed', c.id), ...(i ? [{ do: 'look', to: c.id, stay: wait } as Step] : []), near, { do: 'laugh', feel: 'happy' }] };
  Object.assign(f, { owed: null, freeAt: life.world.now + 50 + 500 * i });
}
