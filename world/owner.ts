// What the owner does, and what it means. The page has already shown the touch; here it becomes part of the world.
import { cameAt, firstAtTheFront, thrown } from './you.ts';
import type { Answer } from '../shared/messages.ts';
import { areasOf, isWater } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import type { Creature, Step } from './state.ts';
import { asleep, half, hatching, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { bathTime, playsWith, BORROWS, View, welcomeBack } from './ideas.ts';
import { front } from './ideas/steps.ts';
import { beginsAfter } from './after.ts';
import { soon, stirs } from './pace.ts';
import { wanted } from './wants.ts';
import { bathes, besideTub, hasBath, tasteOf, tubAt, tubOf } from './care.ts';
import { enjoys, letBe } from './enjoy.ts';
import { LEFT_ALONE, calmed, madeUp, missedMuch, ownerGone, turnedTo } from './upset.ts';
import { foundThem } from './away.ts';
import { SHOP } from '../shared/shop.ts';
import { DREAM, OWNER } from '../shared/together.ts';
import { basketOf, full, takeFrom } from './baskets.ts';
import { grow, ownerLeaves, ownerReturns } from './bonds.ts';
import { NO_LONGER_SHY, heartsOf, shyOf, tooShyToBeCarried, tooShyToBeStroked } from './shy.ts';
import { begin, makeWay, others, wake } from './acts.ts';
import { ARRIVAL, endScene } from './scenes.ts';
import { HOUR, MINUTE, SECOND, nearThings } from './state.ts';
import { timePasses } from './habits.ts';
import { apart, dry, freeSpot, inSight } from './walk.ts';
import { shooOff, visitorsSoon } from './visitors.ts';
import { chance } from './luck.ts';
import { itsDay } from './ceremony.ts';
import { isInside, landsInTree } from './tree.ts';

const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });

/** An open and visible page is attention. Called when the first page opens and when the last one is gone. */
export function ownerWatches(life: Life, watching: boolean, area?: string): void {
  const w = life.world, { owner } = w;
  if (watching && area && areasOf(w.place).some((a) => a.id === area)) {
    // You look at the other side: whoever flies about there does not let you wait.
    if (owner.area !== undefined && owner.area !== area && watching && owner.watching) visitorsSoon(life);
    owner.area = area;
  }
  if (owner.watching === watching) return;
  for (const c of w.creatures) timePasses(life, c);
  const left = owner.since, away = (w.now - left) / HOUR;
  Object.assign(owner, { watching, since: w.now });
  somebodyLooks(life, watching);
  if (!watching) {
    life.note({ kind: 'owner-went', from: 'owner', because: owner.came });
    ownerLeaves(life);
    ownerGone(life);
    for (const c of w.creatures) if (c.carried) drop(life, c.id, c.at); // nobody is left hanging in the air
    return;
  }
  owner.came = life.note({ kind: 'owner-came', from: 'owner' });
  life.later({ when: w.now + ARRIVAL, kind: 'arrived', came: owner.came });
  foundThem(w);
  if (away > 0.3) ownerReturns(life, left);
  if (away > 20 && !life.night && w.creatures.length) beginsAfter(life, 'return', w.creatures[0].id, frontOf(life, w.creatures[0]));
  for (const c of w.creatures) {
    if (away > 3) c.missed = { hours: away, because: owner.came };
    else if (away > 0.1 && heartsOf(c) >= NO_LONGER_SHY && !asleep(c) && c.stance !== 'sleep' && !c.carried && !hatching(c, w.now) && !w.playing?.cast.includes(c.id) && !c.upset) {
      // From three hearts it comes to the front and waves when you arrive (before that it only peeks: shy.ts). A short while away is a short welcome.
      c.plan = { idea: 'you are back', steps: welcomeBack(new View(life, c), away).slice(0, 4) };
      soon(life, c);
    }
    // From the long sleep everybody wakes when you come, unless it is night anyway. One after the other looks better.
    if (c.stance === 'sleep' && !life.night) c.freeAt = Math.min(c.freeAt, w.now + 1500 + 2500 * w.creatures.indexOf(c));
    // After a long sleep into the night there is no alarm for the morning: now there is.
    if (c.stance === 'sleep' && life.night) c.freeAt = Math.min(c.freeAt, life.nextTime(w.settings.world.nightTo));
    else if (away > 3 && c.stance !== 'sleep') {
      c.plan = null; // you are more interesting
      soon(life, c);
      if (c.stance === 'nap') c.freeAt = Math.min(c.freeAt, w.now + 5 * SECOND); // it has heard you in its sleep
    }
  }
  if (away > 3) cameAt(life);
  firstAtTheFront(life, away);
  if (away * HOUR >= LEFT_ALONE) missedMuch(life);
}

/** Near the front, on the side of the place where you look. */
const frontOf = (life: Life, c: Life['world']['creatures'][number]): Spot => front(new View(life, c), true);

/** A page is open, the owner's or a guest's. A guest is no attention, but should not find a sleepy world either. */
export function somebodyLooks(life: Life, seen: boolean): void {
  const w = life.world;
  if (seen && !w.seen) visitorsSoon(life);
  if (seen && !w.seen) for (const c of w.creatures) if (!asleep(c) && !c.plan) c.freeAt = Math.min(c.freeAt, w.now + 2 * SECOND);
  w.seen = seen;
}

export function pickUp(life: Life, who: string): Answer {
  const c = life.creature(who), w = life.world;
  if (!c) return no('nobody here is called that');
  if (c.carried) return yes;
  if (hatching(c, w.now)) return no('it is just changing');
  if (itsDay(w, who)) return no('its room is being opened: it cannot take its eyes off it');
  if (asleep(c)) life.note({ kind: 'woke', from: 'owner', who });
  const because = life.note({ kind: 'owner-picked-up', from: 'owner', who });
  if (w.playing?.cast.includes(who)) endScene(life, false, because);
  timePasses(life, c);
  Object.assign(c, whereNow(c, w.now), { act: null, plan: null, owed: null, carried: true, stance: 'stand' });
  shooOff(life, c);
  grow(life, c, OWNER, 'lift');
  life.feels(c, c.mood.affection > 0.5 ? 'happy' : 'surprised', 'owner', because);
  // Whoever came to do something with it is left standing there, and looks after it.
  for (const o of w.creatures)
    if (o !== c && o.act?.to === who && o.act.ends > w.now) {
      begin(life, o, { do: 'attend', to: who, takes: 2 });
      o.plan = null;
    }
  life.tellCreature(c);
  // A page that never let go. Shy of you (fewer than three hearts), it lets itself be carried only a short way: the page shows it
  // struggle and pop free, and lets go (`drop`, below). If the page does not, it is free soon all the same.
  life.later({ when: w.now + (tooShyToBeCarried(c) ? 5 * SECOND : 3 * MINUTE), kind: 'let-down', who });
  return yes;
}

/** Somebody hangs in the air right over it: it stops and looks up, for as long as the page goes on saying so. */
export function heldOver(life: Life, who: string, over: string): Answer {
  const c = life.creature(who), o = life.creature(over), w = life.world;
  if (!c?.carried || !o || o === c || o.carried || hatching(o, w.now)) return no('nobody is held over anybody');
  if (asleep(o) || w.farewell || w.opening || w.playing?.cast.includes(over)) return yes; // it is busy, and does not look up
  o.plan = null;
  begin(life, o, { do: 'attend', to: who, takes: 3 });
  makeWay(life, o);
  return yes;
}
/** `onto`: it was held over somebody until that one noticed. Then the two do something with each other. */
export function drop(life: Life, who: string, at: Spot, onto?: string): Answer {
  const c = life.creature(who), w = life.world;
  if (!c?.carried) return no('it is not in your hand');
  // Shy of you, it has popped free (the page showed it struggle): it lands where it was, never in somebody's arms or the tub.
  const popped = tooShyToBeCarried(c);
  if (popped) onto = undefined;
  const o = life.creature(onto), meets = o && o !== c && !o.carried && !hatching(o, w.now) && !w.farewell && !w.opening ? o : undefined;
  if (meets) {
    if (w.playing?.cast.includes(meets.id)) endScene(life, false);
    at = whereNow(meets, w.now).at;
  }
  // Not on top of anybody: neither where they are now, nor where they are going.
  const crowd = others(life, c);
  for (const o of w.creatures) if (o !== c && !o.carried) crowd.push({ ...whereNow(o, w.now).at, r: half(c) + half(o) - 0.06, flat: 2 });
  // Into the tub, or into the pond: a bath.
  const tub = !meets && !popped && !w.farewell && !w.opening ? tubAt(w, at, c) : null;
  const taken = !tub && at.patch === tubOf(w.place)?.at.patch ? besideTub(w.place) : undefined; // somebody else sits in it
  c.at = tub ?? freeSpot(w.place, taken ?? at, crowd);
  Object.assign(c, { carried: false, stance: 'stand' });
  const because = life.note({ kind: 'owner-put-down', from: 'owner', who, whom: meets?.id, at: c.at });
  w.later = w.later.filter((l) => !(l.kind === 'let-down' && l.who === who));
  life.tellCreature(c);
  begin(life, c, { do: 'land', takes: 1.4 });
  makeWay(life, c);
  c.mood.curiosity = Math.min(1, c.mood.curiosity + 0.3);
  c.owed = { to: 'landed', because, until: w.now + 10 * SECOND };
  if (!popped && isInside(w, c)) landsInTree(life, c); // on its own cushion it stays; in the fire it jumps out
  madeUp(life, c); // if it was upset: you have turned to it
  if (popped) return scurries(life, c, false, 'wriggled'), yes; // the chirp and the "!", a few quick steps off, a line, a look back
  if (tub) Object.assign(c, { plan: bathTime(life, c), owed: null });
  else if (!meets && isWater(w.place, c.at.patch) && bathes(life, c, 'pond', true)) c.owed = { to: 'clean', because, until: w.now + 10 * SECOND };
  if (!meets) return yes;
  c.owed = { to: 'brought together', by: meets.id, because, until: w.now + 30 * SECOND };
  if (asleep(meets)) return yes; // it is not woken for this
  // The other one stops, turns to it, and waits until it has landed and had time to do something.
  Object.assign(meets, { plan: null, owed: null });
  begin(life, meets, { do: 'attend', to: c.id, takes: 4, feel: 'surprised', faces: c.at.x < whereNow(meets, w.now).at.x ? 'left' : 'right' });
  return yes;
}

export function pet(life: Life, who: string): Answer {
  const c = life.creature(who), w = life.world;
  if (!c || c.carried || hatching(c, w.now)) return c ? yes : no('nobody here is called that');
  timePasses(life, c);
  const because = life.note({ kind: 'owner-petted', from: 'owner', who });
  c.mood.affection = Math.min(1, c.mood.affection + 0.06);
  c.mood.joy = Math.min(1, c.mood.joy + 0.05);
  grow(life, c, OWNER, 'pet');
  if (asleep(c)) return yes; // it sleeps on, and dreams well
  if (c.plan?.idea === SHYING && !c.enjoys) return yes; // it has just run off: the stroke counted, and that is all
  life.feels(c, 'love', 'owner', because);
  enjoys(life, c);
  madeUp(life, c);
  // Shy of you, at 0 and 1 hearts: it lets itself be stroked for about two seconds, and then it is too much and it runs off
  // (`letGoOf`, when the time is up). At 2 it holds still for as long as your hand stays, and scurries off pleased after.
  if (tooShyToBeStroked(c) && !c.upset) life.later({ when: (c.strokedSince ?? w.now) + SHY_STROKE, kind: 'let-be', who });
  return yes;
}

/** The plan of somebody who has scurried off, so that nothing else breaks into it. */
const SHYING = 'shy of you';
/** How long a creature that is new to you lets itself be stroked (0 and 1 hearts). */
const SHY_STROKE = 2 * SECOND;
/**
 * Shy of you: a few steps off, and a look back from there. Never far (`front` keeps it on its patch) and never for long: it is the
 * deed that counted, not the creature that is punished. `pleased`: it was a good stroke, and it shows.
 */
function scurries(life: Life, c: Creature, pleased = false, says?: 'wriggled' | 'tooMuch'): void {
  if (asleep(c) || c.carried || life.world.playing?.cast.includes(c.id) || life.world.farewell || life.world.opening) return;
  const v = new View(life, c);
  if (!pleased) begin(life, c, { do: 'startled', takes: 0.9, feel: 'surprised' });
  // Why, in a word: always when it says something (it is how one learns that it does not know you yet). No model: words.ts.
  const line: Step[] = says ? [{ do: 'say', words: v.mutter(says, undefined, 0.35), feel: pleased ? 'happy' : 'shy' }] : [];
  // A few quick steps back and to one side, so that one sees it run off even when it already stands at the front.
  const back = front(v, false, 1), side = v.chance(0.5) ? 1 : -1;
  const off = freeSpot(life.world.place, { ...back, x: whereNow(c, life.world.now).at.x + side * v.between(1.3, 2) }, [], life.world.luck);
  c.plan = { idea: SHYING, steps: [v.go(off, 'hurried'), ...line, { do: 'look', how: 'secretly', stay: v.between(3, 6), ...v.feel(pleased ? 'love' : 'shy') }] };
  c.owed = null;
  c.freeAt = life.world.now + (pleased ? 400 : SECOND);
}

/** Your hand, or the brush, is gone. */
export function letGoOf(life: Life, who: string): Answer {
  const c = life.creature(who);
  if (c?.enjoys) {
    const long = c.strokedSince !== undefined && life.world.now - c.strokedSince >= SHY_STROKE - 50;
    letBe(life, c);
    // At 2 hearts it holds still for a stroke and leans in, then scurries off pleased. At 0 and 1 it was too much, if it was long.
    if (shyOf(c) > 0) scurries(life, c, !(tooShyToBeStroked(c) && long), tooShyToBeStroked(c) && long ? 'tooMuch' : undefined);
  }
  return c ? yes : no('nobody here is called that');
}

export function poke(life: Life, who: string): Answer {
  const c = life.creature(who), w = life.world;
  if (!c || c.carried || hatching(c, w.now) || itsDay(w, who)) return c ? yes : no('nobody here is called that');
  timePasses(life, c);
  const because = life.note({ kind: 'owner-poked', from: 'owner', who });
  if (w.playing?.cast.includes(who)) return yes;
  // A tap is all that an upset one needs: it is not startled.
  if (c.upset) {
    madeUp(life, c);
    soon(life, c);
    return yes;
  }
  c.pokes.push(w.now);
  const tooMuch = c.pokes.length > 3;
  grow(life, c, OWNER, tooMuch ? 'pester' : 'tap'); // a tap earns nothing
  if (asleep(c)) wake(life, c, because);
  else begin(life, c, { do: 'startled', takes: 1.1, feel: tooMuch ? 'cross' : 'surprised' });
  makeWay(life, c);
  if (hasBath(c)) return yes; // it goes on splashing
  c.plan = null;
  c.owed = { to: tooMuch ? 'poked too much' : 'poked', because, until: w.now + 10 * SECOND };
  if (tooMuch) c.pokes = [];
  return yes;
}

export function moveThing(life: Life, id: string, at: Spot): Answer {
  const t = life.thing(id), w = life.world;
  if (!t || t.in === DREAM) return no('there is no such thing here');
  if (t.in === SHOP) return no('that has to be bought first');
  const had = t.heldBy ?? t.in;
  takeFrom(life, t);
  delete t.heldBy;
  delete t.in;
  delete t.slot;
  t.at = freeSpot(w.place, dry(w.place, at), nearThings(w, id));
  life.note({ kind: 'owner-moved', from: 'owner', thing: id, at: t.at });
  life.tellThing(t);
  // Who sees it, nearest first. Whoever had it knows very well, and does not fetch it back at once.
  const seeing = w.creatures
    .filter((c) => !asleep(c) && c.id !== had && !c.carried && inSight(w.place, whereNow(c, w.now).at, t.at!))
    .map((c) => ({ c, far: apart(whereNow(c, w.now).at, t.at!) }))
    .sort((a, b) => a.far - b.far);
  for (const { c, far } of seeing) if (far < 2.5) grow(life, c, OWNER, 'tap'); // thrown to it, more or less: points only for a game it asked for (you.ts)
  // Now and then somebody notices, and then at once: the nearest, often, and a second one sometimes. Not everybody, and not as each
  // one finishes what it was doing, minutes later (B18): whoever does not turn to it now has not noticed.
  let turned = 0;
  for (const { c, far } of seeing) {
    if (turned === 2 || w.playing?.cast.includes(c.id) || c.upset || c.enjoys || hasBath(c) || c.invites?.thing === id) continue;
    if (!chance(w.luck, turned ? 0.3 : far < 2.5 ? 0.9 : 0.6)) continue;
    Object.assign(c, { noticed: id, plan: null, owed: null });
    stirs(c, w.now);
    c.freeAt = Math.min(c.freeAt, w.now + (turned ? 1500 : 500));
    turned++;
  }
  thrown(life, id); // somebody had asked you to throw it: it runs after it (you.ts)
  return yes;
}

/**
 * You hand somebody a thing. `lend`, as when you drag it onto one: it plays with it and sets it down again, and whose it is does not
 * change. Otherwise it is a present, and stays with it. Food is eaten either way, and a parcel can only be given.
 */
export function giveThing(life: Life, id: string, to: string, lend = false): Answer {
  const t = life.thing(id), c = life.creature(to), w = life.world;
  if (!t || !c || t.in === DREAM) return no('there is no such thing here');
  if (c.carried) return no('it has to stand on its feet for that');
  if (hatching(c, w.now)) return no('it is just changing');
  if (t.heldBy === to || t.in === to) return yes;
  if (t.in === SHOP) return no('that has to be bought first');
  if (t.wrapped && t.for !== OWNER && t.for !== to) return no(`that one is for ${life.nameOf(t.for)}`);
  const hoped = wanted(w, c)?.id === id; // the very thing it asked you for: that is a present, however it gets it
  const borrows = lend && !hoped && !t.record.food && !t.wrapped;
  takeFrom(life, t);
  const glad = turnedTo(life, c); // it was upset
  const has = life.held(c), at = whereNow(c, w.now).at;
  const feet: Spot = { ...at, x: at.x + half(c) + 0.2 };
  if (has) {
    delete has.heldBy;
    delete has.hand;
    has.at = freeSpot(w.place, dry(w.place, feet), nearThings(w));
    life.tellThing(has);
  }
  const because = life.note({ kind: borrows ? 'owner-lent' : 'owner-gave', from: 'owner', whom: to, thing: id });
  if (borrows) grow(life, c, OWNER, 'lend'); // something to play with, from you
  else {
    // Its own present back is no present, and the same thing twice is only half of one.
    if (t.by !== to && t.from !== OWNER) grow(life, c, OWNER, hoped ? 'want' : c.fancies === id ? 'wish' : t.record.food ? (t.record.food === tasteOf(w, c).loves ? 'feast' : 'snack') : t.bought ? 'bought' : 'gift', id); // `fancies`: what it had looked at in the shop
    if (c.fancies === id) delete c.fancies;
    Object.assign(t, { from: OWNER, for: to });
  }
  if (hoped) {
    delete c.want;
    c.got = id; // it is happy about it as soon as it can be (itsWanted)
    c.mood.joy = Math.min(1, c.mood.joy + 0.3);
  }
  delete t.wrapped;
  delete t.in;
  delete t.slot;
  if (!borrows && !t.record.food && full(w, to)) makeRoom(life, c, feet);
  if (asleep(c)) {
    // A present goes into its basket, unseen. Anything else it finds beside it when it wakes up.
    delete t.heldBy;
    if (!borrows && !t.record.food) {
      delete t.at;
      t.in = to;
    } else t.at = freeSpot(w.place, dry(w.place, feet), nearThings(w, id));
    c.noticed = id;
    life.tellThing(t);
    return yes;
  }
  delete t.at;
  t.heldBy = to;
  if (!t.record.food) t.hand = { who: to, ...(borrows && { lent: true }) };
  life.tellThing(t);
  life.feels(c, 'joy', 'owner', because);
  c.mood.affection = Math.min(1, c.mood.affection + 0.1);
  if (hoped && w.playing?.cast.includes(to)) endScene(life, false, because); // this is more important than any story
  if (w.playing?.cast.includes(to)) return yes;
  begin(life, c, { do: 'receive', about: id, takes: 2 });
  makeWay(life, c);
  c.plan = borrows ? { idea: BORROWS, steps: [...(glad ? [{ do: 'hop', feel: 'joy' } as const] : []), ...playsWith(new View(life, c), t)], because } : null;
  c.owed = borrows || hoped ? null : { to: 'gift', because, until: w.now + 10 * SECOND };
  return yes;
}
/** A full basket: what has been in it longest and is not from you, or else simply the longest, is set down beside it. */
function makeRoom(life: Life, c: Creature, feet: Spot): void {
  const w = life.world, had = basketOf(w, c.id), old = had.find((t) => t.from !== OWNER) ?? had[0];
  delete old.in;
  old.at = freeSpot(w.place, dry(w.place, feet), nearThings(w));
  life.tellThing(old);
}
