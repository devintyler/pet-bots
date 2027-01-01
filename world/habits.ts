// What a creature does when nobody tells it to. Called whenever a creature is free: it goes on with its plan, or it
// takes a breath and then thinks of something new.
import { HEARD } from './questions.ts';
import { BROUGHT_YOU, FETCH, gameGoesOn } from './you.ts';
import { RHYTHM, rhythmGoesOn } from './rhythm.ts';
import { isWater } from '../shared/place.ts';
import { OWNER } from '../shared/together.ts';
import { beingWatched, bondOf, grow, isClose, isLonely, longs } from './bonds.ts';
import { dropWish, unpacks } from './baskets.ts';
import { AN_HOUR as A_DIRTY_HOUR, hasBath, soil } from './care.ts';
import { maybeSpark, warmsUp } from './shop.ts';
import { rainedOn } from './sky.ts';
import { atCeremony } from './ceremony.ts';
import { asleep, hatching, seconds, walking, whereNow } from './life.ts';
import { habitOf } from './growth.ts';
import type { Life } from './life.ts';
import { perform, wake } from './acts.ts';
import { longSleep, showsYou } from './away.ts';
import { begins } from './enjoy.ts';
import { atTheNest } from './eggs.ts';
import { UPSET, calmed, leftAlone } from './upset.ts';
import { LOW } from './console.ts';
import { asksForName } from './names.ts';
import { GOT, tendWant } from './wants.ts';
import { aboutOf, besideTheCentre, busy, calmness, glance, glances, oftener, occupy, restOf, roundsFor, stirs, staysWith, unhurried } from './pace.ts';
import { PREFIX as AFTER, afterOn, afterPlan } from './after.ts';
import { comingOn, planIsThrough, waitsForIt } from './forms.ts';
import { dressesAgain, dressesInTheMorning, matchingLook } from './wardrobe.ts';
import { MOMENT } from './moment.ts';
import { BABBLES, TALKS, speaksUp } from './talk.ts';
import { onlyWatches } from './shy.ts';
import { CONSOLES, TOGETHER } from './ideas/together.ts';
import { IDEAS, REPLIES, View, itsPresent, itsWanted, outOfHiding, outOfWater, somethingMoved, welcomeBack } from './ideas.ts';
import { between, chance, one, weighted } from './luck.ts';
import { DAY, HOUR, MINUTE, SECOND, behindCover } from './state.ts';
import type { Creature, Plan, Project, Step } from './state.ts';
import { apart, around } from './walk.ts';
import { bedAtHome, morningOut, nightInside, treeIdea } from './tree.ts';
import { TOASTS, WATCHES, toastBegun, toastReady } from './toasting.ts';
import { belongsInRoom } from './baskets.ts';

const OUT = 'climbs out';
const ANSWERS = 'answers: ';
const BROUGHT = `${ANSWERS}brought together`;
const SAID = `${ANSWERS}said`;
/** You are looking closely at it, and it has noticed (looked.ts): nothing else gets an answer until that moment is over. */
export const LOOKED = `${ANSWERS}looked at`;

/** Plans that are seen through: nothing but you, or something that landed on it, gets an answer meanwhile. Your words come first (talk.ts). */
// A function, not a list: the modules these names come from may not have loaded yet when this one does.
const seenThrough = (): readonly string[] => [BROUGHT, LOW, CONSOLES, SAID, LOOKED, MOMENT, HEARD, FETCH, RHYTHM, BROUGHT_YOU, GOT, TALKS, BABBLES, TOASTS, WATCHES];
export const seesThrough = (c: Creature): boolean =>
  !!c.plan?.steps.length && (!!c.upset || seenThrough().includes(c.plan.idea) || unpacks(c) || waitsForIt(c) || hasBath(c));

export function takeTurn(life: Life, c: Creature): void {
  const w = life.world, { now, luck } = w;
  if (atCeremony(life, c)) return; // a room is being opened: everybody watches
  speaksUp(life, c); // an answer to you that it could not say yet (talk.ts)
  timePasses(life, c);
  tendWant(life, c);
  gameGoesOn(life, c);
  rhythmGoesOn(life, c);
  // Sparks are left by time spent content, not by ideas finished: those are fewer and longer now.
  if (calmness(w) && !asleep(c) && !walking(c, now)) maybeSpark(life, c);

  if (longSleep(life)) return sleepOn(life, c, Infinity);
  if (c.stance === 'sleep') return nightTurn(life, c);
  if (c.stance === 'nap' && c.plan?.steps.length) {
    c.mood.energy = Math.min(1, c.mood.energy + 0.5);
    return wake(life, c);
  }

  if (c.stance === 'nap' && !c.plan && life.night) return sleepOn(life, c, untilItStirs(life, c)); // it has lain down for the night

  if (c.upset && c.plan?.idea !== UPSET) calmed(life, c); // something bigger has taken its place

  if (c.plan && !c.plan.steps.length && planIsThrough(life, c)) return;

  // What was just done to it comes before what it had in mind.
  // You have brought it to somebody or put it into the tub, or it unpacks what it has wished for: it sees that through, and does not answer every little thing on the way.
  // Whoever is upset waits for you, and nothing else gets an answer from it. One sitting sad, and the friend on its way to it, see it through too (console.ts).
  const seesItThrough = (!!c.upset && !!c.plan?.steps.length) || (seesThrough(c) && (!c.owed || !!c.owed.by || c.owed.to === 'something landed'));
  if (seesItThrough) c.owed = null;
  const urgent = seesItThrough ? null : (c.plan?.steps.length ? null : (itsPresent(life, c) ?? itsWanted(life, c))) ?? answerTo(life, c) ?? greeting(life, c) ?? (c.plan?.steps.length ? null : (asksForName(life, c) ?? atTheNest(life, c) ?? comingOn(life, c) ?? dressesAgain(life, c)));
  if (urgent && urgent.idea.startsWith(ANSWERS) && busy(life, c) && glances(c, urgent.idea.slice(ANSWERS.length))) {
    const turned = urgent.idea.endsWith(' begins'); // the weather: there is something else to do now
    if (turned) stirs(c, now);
    c.plan!.steps.unshift(...glance(urgent.steps, c.owedBy), ...(turned ? [] : restOf(c, now)));
  }
  else if (urgent) c.plan = urgent;
  else if (!c.plan?.steps.length && c.plan?.idea !== OUT && isWater(w.place, whereNow(c, now).at.patch)) c.plan = { idea: OUT, steps: outOfWater(new View(life, c)) }; // whatever brought it there is over
  else if (!c.plan?.steps.length && life.held(c)?.hand?.who === c.id) c.plan = { idea: 'done with it', steps: [{ do: 'put' }] }; // whatever came in between
  else if (!c.plan?.steps.length) {
    if (life.night && !c.plan?.idea.startsWith('night')) return toBed(life, c);
    // A big moment is still on: what it does next belongs to that.
    if (afterOn(w)) {
      const next = afterPlan(life, c);
      if (next) {
        c.plan = next;
        return nextStep(life, c);
      }
    }
    if (c.plan?.idea.startsWith(AFTER)) c.plan = null;
    else if (c.plan && staysWith(life, c)) return nextStep(life, c);
    if (c.plan) {
      // An idea is over. A breath first: calm is part of it, and slow creatures take longer.
      const { idea } = c.plan;
      c.plan = null;
      if (!calmness(w)) maybeSpark(life, c);
      // It never takes its breath behind the bush: there the watcher sees nothing of it.
      if (idea !== 'comes out' && !asleep(c) && behindCover(life.world.place, whereNow(c, now).at)) {
        const v = new View(life, c);
        c.plan = { idea: 'comes out', steps: [{ do: 'go', at: outOfHiding(v) }, ...v.maybe(0.4, { do: 'look' })] };
        return nextStep(life, c);
      }
      if (metSomebody(life, c)) return;
      const slow = 1.5 - c.record.moves.tempo;
      const breath = between(luck, 1.5, 5) * slow + (chance(luck, 0.18) ? between(luck, 5, 12) : 0);
      // Nobody looks: longer pauses. It keeps the log short, and time away is quickly worked out.
      c.freeAt = now + seconds(breath * (w.seen ? 1 : 12));
      return;
    }
    c.plan = treeIdea(life, c) ?? newIdea(life, c);
  }
  nextStep(life, c);
}

function nextStep(life: Life, c: Creature): void {
  occupy(life, c);
  const plan = c.plan!, step = plan.steps[0];
  // The marshmallow (toasting.ts): it waits for a friend on its way, with a look; then the world decides how it goes.
  if (plan.idea === TOASTS && step.main && toastReady(life, c, step) === 'wait') return void perform(life, c, { do: 'look', to: plan.about, stay: 0.8 }, 'habit');
  const before = c.act?.act, went = perform(life, c, step, 'habit', plan.because);
  if (went === 'done') begins(c, before, step);
  if (went === 'done' && plan.idea === TOASTS && step.main) toastBegun(life, c);
  // Where the watcher cannot see it, it does not dwell.
  if (went === 'done' && c.act && step.do !== 'hide' && step.do !== 'nap' && calmness(life.world) && behindCover(life.world.place, whereNow(c, c.act.arrives).at)) c.freeAt = Math.min(c.freeAt, c.act.ends + SECOND);
  if (went === 'done') plan.steps.shift();
  if (went !== 'cannot') return;
  if (plan.idea === UPSET && step.do === 'sulk' && step.to) {
    // Whom it is about has gone off, or there is no room to turn from them: it sulks where it is (the page still turns it away).
    delete step.to;
    c.freeAt = life.world.now + 50;
    return;
  }
  if (plan.idea === UPSET || (plan.idea === SAID && step.do === 'go')) {
    // No room for its step towards you, or nothing to do it with: the rest comes all the same.
    plan.steps.shift();
    c.freeAt = life.world.now + 50;
    return;
  }
  if (plan.idea === CONSOLES && step.do !== 'say') {
    // No room to get right up to the sad one (console.ts): the next step walks by itself, and a hug that cannot be becomes a
    // soft word from where it stands, which the sad one hears all the same.
    plan.steps.shift();
    if (step.main) plan.steps.unshift(...new View(life, c).say('soothe', undefined, 2, { to: step.to, main: true }));
    c.freeAt = life.world.now + 50;
    return;
  }
  if (plan.idea === BROUGHT && step.do !== 'wave') {
    // You put them there, so something comes of it, also where there is no room for a hug, such as inside the tree.
    plan.steps.shift();
    if (step.main) plan.steps.unshift({ do: 'wave', to: step.to, main: true, feel: 'happy' }, { do: 'laugh' });
    c.freeAt = life.world.now + 50;
    return;
  }
  // It cannot be done any more: the plum is gone, the way is blocked. It looks after it for a moment, and lets go.
  c.plan = { idea: plan.idea, steps: [] };
  const seen = step.to && life.spotOf(step.to) && step.to !== c.id;
  perform(life, c, seen ? { do: 'look', to: step.to } : { do: 'wait' }, 'habit');
}

function newIdea(life: Life, c: Creature): Plan {
  const v = new View(life, c), { now, luck } = life.world;
  startProject(life, c);
  const moved = life.thing(c.noticed ?? undefined);
  c.noticed = null;
  if (moved?.at && v.here(moved.id)) return { idea: 'something moved', steps: somethingMoved(v, moved), about: moved.id };
  // While somebody else is at something lively, it would rather watch, or join in.
  const centre = besideTheCentre(life, c);
  v.drawnTo = centre.join?.id;

  const ideas = Object.entries(IDEAS).map(([name, idea]) => {
    const since = (now - (c.lastTime[name] ?? -Infinity)) / MINUTE;
    if (since < idea.rest || idea.only?.(v) === false) return [name, 0] as const;
    c.bent[name] ??= between(luck, 0.3, 1.8); // each creature has its own taste, and keeps it
    const fresh = Math.min(1, since / (idea.rest * 4)); // long not done is better than done just now
    // At no hearts yet it watches the others and does not start anything with them (shy.ts); at one it joins in.
    const bashful = name in TOGETHER && onlyWatches(c) ? 0.25 : 1;
    return [name, bashful * centre.weigh(name) * oftener(life.world, name) * idea.wants(v) * (c.bent[name] + habitOf(life, c, name)) * (0.35 + 0.65 * fresh) * (idea.calm ? 0.6 + 0.9 * c.stirred : 1.1 - 0.8 * c.stirred)] as const;
  });
  for (let tries = 0; tries < 4; tries++) {
    const name = weighted(luck, ideas);
    if (!name) break;
    c.lastTime[name] = now;
    const steps = IDEAS[name].steps(v);
    if (!steps?.length) continue;
    if (IDEAS[name].calm) c.stirred *= 0.45;
    return staying(life, c, name, steps);
  }
  return staying(life, c, 'stroll', IDEAS.stroll.steps(v)!);
}

/** A new idea, with what it needs to stay with it later. */
const staying = (life: Life, c: Creature, idea: string, steps: Step[]): Plan =>
  calmness(life.world) ? { idea, steps: unhurried(life.world, steps), about: aboutOf(steps), rounds: roundsFor(life, c, idea) } : { idea, steps };

/** One running story at a time; the next begins some hours after the last one is finished. */
function startProject(life: Life, c: Creature): void {
  const { now, luck, things, place } = life.world, old = c.project;
  if (old && !old.finished && now - old.since < 1.5 * DAY) return;
  if (old?.finished && now - old.finished < c.record.moves.tempo * HOUR + 20 * MINUTE) return;
  const loose = things.filter((t) => t.at && !t.wrapped), t = loose.length ? one(luck, loose).id : undefined;
  const hide = place.points.find((p) => p.kind === 'hide')?.id;
  const { bold, curious, cheer } = c.record.mind;
  const kind = weighted<Project['kind']>(luck, ([
    ['gather', loose.length > 1 ? 0.6 + curious : 0], ['friend', t ? 0.5 + cheer : 0], ['practise', t && c.skill < 0.85 ? 0.5 + bold : 0], ['seat', 1.2 - c.record.moves.tempo], ['stash', t && hide ? 1.2 - bold : 0],
  ] as [Project['kind'], number][]).filter(([k]) => k !== old?.kind))!;
  if (!kind) return;
  const point = kind === 'stash' ? hide! : kind === 'gather' ? one(luck, place.points.filter((p) => p.kind !== 'hide' && p.kind !== 'nest' && p.kind !== 'gifts' && !p.gives).concat(place.points[0])).id : c.dear.point;
  c.project = { kind, thing: kind === 'friend' ? (life.thing(c.dear.thing)?.at ? c.dear.thing : t) : t, point, done: 0, since: now };
}

/** Somebody it has not seen for a while stands near: both look up. That is what "they met" means in the log. */
function metSomebody(life: Life, c: Creature): boolean {
  const { now, creatures } = life.world, at = whereNow(c, now).at;
  const o = creatures.find((x) => x !== c && !x.carried && !asleep(x) && !hatching(x, now) && apart(whereNow(x, now).at, at) < 1 && now - (c.metAt[x.id] ?? -Infinity) > 25 * MINUTE);
  if (!o) return false;
  c.metAt[o.id] = o.metAt[c.id] = now;
  life.note({ kind: 'met', from: 'habit', who: c.id, whom: o.id, at });
  grow(life, c, o.id, 'meet'); // one number for the two of them
  if (isClose(life.world, c, o) && !c.sore) c.plan = { idea: 'glad to see it', steps: [{ do: 'wave', to: o.id, feel: 'happy' }] };
  return perform(life, c, { do: 'look', to: o.id }, 'habit') === 'done';
}

// ---- answers ---------------------------------------------------------------------------------------------------------

function answerTo(life: Life, c: Creature): Plan | null {
  const owed = c.owed;
  c.owed = null;
  c.owedBy = owed?.by;
  if (!owed || owed.until < life.world.now || !REPLIES[owed.to]) return null;
  const o = life.creature(owed.by);
  const brought = owed.to === 'brought together'; // by your own hand: that always leads to something, also beside a sleeper
  if (owed.by && (!o || o.carried || (asleep(o) && !brought))) return null;
  // Not everything needs an answer, or two creatures would never get away from each other.
  if (owed.by && !brought && !chance(life.world.luck, ['robbed', 'kept', 'scare', 'give', 'invited'].includes(owed.to) ? 0.95 : 0.6)) return null;
  const steps = weighted(life.world.luck, REPLIES[owed.to](new View(life, c), o).map(([weight, does]) => [does, does.length ? weight : 0] as const));
  return steps?.length ? { idea: `${ANSWERS}${owed.to}`, steps, because: owed.because, about: owed.by } : null;
}
function greeting(life: Life, c: Creature): Plan | null {
  if (!c.missed || life.night || life.world.opening || life.world.farewell) return null; // an egg or a goodbye comes first: it greets you afterwards
  const { hours, because, alone } = c.missed;
  c.missed = null;
  if (alone && life.world.owner.watching) return leftAlone(life, c);
  const v = new View(life, c);
  return { idea: 'you are back', steps: [...welcomeBack(v, hours), ...showsYou(v)], because };
}

// ---- nights and long absences ----------------------------------------------------------------------------------------

function sleepOn(life: Life, c: Creature, until: number): void {
  c.plan = null;
  if (c.stance !== 'sleep') {
    if (life.held(c) && c.stance !== 'nap') return void perform(life, c, { do: 'put' }, 'habit');
    if (c.stance !== 'nap') return void perform(life, c, { do: 'nap' }, 'habit');
    c.stance = 'sleep';
    life.tellCreature(c);
  }
  // `freeAt` has to be a number that can be saved; a hundred years will do for "until somebody comes".
  c.freeAt = until === Infinity ? life.world.now + 36500 * DAY : until;
}
function morning(life: Life): number {
  return life.nextTime(life.world.settings.world.nightTo) + between(life.world.luck, 0, 40) * MINUTE;
}
/** The morning, or now and then a moment in the middle of the night. */
function untilItStirs(life: Life, c: Creature): number {
  const { luck, now } = life.world;
  return Math.min(morning(life), c.strolls < 2 && chance(luck, 0.6) ? now + between(luck, 40, 200) * MINUTE : Infinity);
}
/** The way to bed: put things away, one last look, lie down. Most nights one with a room goes home to sleep (tree.ts). */
function toBed(life: Life, c: Creature): void {
  const { luck, place } = life.world;
  if (c.plan?.idea === 'bed') return sleepOn(life, c, 0); // lies down first; the next turn is the one above
  const v = new View(life, c), home = bedAtHome(life, c);
  if (home) {
    c.plan = { idea: 'bed', steps: [...v.say('evening', c.dear.thing, 0.6), ...home] };
    return nextStep(life, c);
  }
  const beds = around(place, whereNow(c, life.world.now).at.x).points.filter((p) => p.kind === 'sleep'); // on this side of the portal
  const bed = beds.length ? one(luck, beds).id : c.dear.point, held = life.held(c);
  const steps: Step[] = [...(held ? [{ do: 'put', ...(belongsInRoom(life.world, c, held) && { keep: true }) } as Step] : []), ...v.say('evening', c.dear.thing, 0.8), { do: 'go', to: bed, how: 'heavy', feel: 'sleepy' }, { do: 'look', stay: 1 }, { do: 'sit', stay: 4 }];
  c.plan = { idea: 'bed', steps };
  nextStep(life, c);
}
/** Its alarm went off: morning, or one of those moments in the night when one gets up for a look at the dark. */
function nightTurn(life: Life, c: Creature): void {
  const w = life.world, v = new View(life, c);
  wake(life, c);
  if (!life.night) {
    c.strolls = 0;
    delete c.today; // a new day: the dreams are through
    c.mood.energy = 1;
    c.mood.curiosity = Math.max(c.mood.curiosity, 0.7);
    const dressed = dressesInTheMorning(life, c, matchingLook(life, c)), out = morningOut(life, c); // at home in the tree: out of the door
    c.plan = { idea: 'morning', steps: [{ do: 'wait', stay: 1.5 }, ...dressed, { do: 'look', to: out ? undefined : v.point() }, ...(w.owner.watching ? [{ do: 'look' } as Step, { do: 'wave', feel: 'happy' } as Step] : []), ...(out ?? [v.go(v.point()!, 'heavy')])] };
    return;
  }
  c.strolls++;
  const inside = nightInside(life, c);
  if (inside) return void (c.plan = inside);
  const lamp = v.visitor('firefly') ?? v.loose.find((t) => t.record.light);
  c.plan = { idea: 'night walk', steps: [{ do: 'wait' }, v.go(v.point('view', 'open', 'water')!, 'heavy'), { do: 'sit', stay: 8 }, { do: 'look', to: lamp?.id ?? v.point(), stay: v.between(4, 10), feel: 'calm', main: true }, { do: 'sit', stay: 10 }] };
}

/** How much it misses somebody who has left, 0 to 1. It fades from the first hour on. */
export const missing = (c: Creature, now: number) => Math.max(0, ...c.misses.map((x) => (x.share * (x.until - now)) / (x.until - x.since)));

// ---- moods -----------------------------------------------------------------------------------------------------------

/** Moods drift back to what is normal for this creature. How long it takes depends only on time, not on who asks. */
export function timePasses(life: Life, c: Creature): void {
  const { now, owner } = life.world, hours = (now - c.moodAt) / HOUR;
  if (hours <= 0) return;
  c.moodAt = now;
  const toward = (is: number, goal: number, halfLife: number) => goal + (is - goal) * 0.5 ** (hours / halfLife);
  const { cheer, curious } = c.record.mind, m = c.mood;
  const lonely = !owner.watching && now - owner.since > 12 * HOUR ? 0.25 : 0;
  c.misses = c.misses.filter((x) => x.until > now);
  m.joy = toward(m.joy, 0.35 + 0.45 * cheer - Math.max(lonely, 0.35 * missing(c, now), isLonely(c) ? 0.3 * c.longing : 0), 0.7);
  m.curiosity = toward(m.curiosity, 0.4 + 0.5 * curious, 1);
  const you = bondOf(life.world, c, OWNER);
  m.affection = toward(m.affection, owner.watching ? 0.5 + 0.45 * you : 0.15 + 0.45 * you, owner.watching ? 0.8 : 20);
  if (owner.watching && !asleep(c)) beingWatched(life, c, Math.min(hours, 1));
  longs(c, hours, owner.watching);
  warmsUp(life.world, c, hours);
  if (owner.watching) rainedOn(life, c, hours);
  if (!asleep(c)) soil(life, c, A_DIRTY_HOUR * hours);
  if (c.wish && now - c.wish.since > 2 * DAY) dropWish(life, c); // it has long forgotten
  if (asleep(c)) m.energy = Math.min(1, m.energy + hours * 0.25);
  else m.energy = Math.max(0, m.energy - hours * 0.07);
  c.stirred *= 0.5 ** (hours * 40); // calms down within a few minutes
  if (c.sore && c.sore.until < now) c.sore = null;
  c.pokes = c.pokes.filter((t) => now - t < 20 * SECOND);
}
