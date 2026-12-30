// Turns a step ("take the plum") into an act with a path and times, and plans what follows from it: the plum changes
// hands in the middle, the other one is startled. Habits and scenes both come through here.
import { MOMENT } from './moment.ts';
import { asked } from './questions.ts';
import { broughtForYou, game } from './you.ts';
import { rhythmPart } from './rhythm.ts';
import { inTree } from '../shared/tree.ts';
import { mayGoIn } from './tree.ts';
import { HURTS_FOR, calmed } from './upset.ts';
import { calmness } from './pace.ts';
import { HANDLES, SEATED, walkSeconds } from '../shared/verbs.ts';
import type { Feel, Verb } from '../shared/verbs.ts';
import type { Act } from '../shared/messages.ts';
import { canStand, isDoorway } from '../shared/place.ts';
import type { Place, Spot } from '../shared/place.ts';
import { canPull } from '../shared/scene.ts';
import { OWNER } from '../shared/together.ts';
import { SHELF } from '../shared/furniture.ts';
import { VIEW, tidyName } from './making.ts';
import { hush, hushName } from './called.ts';
import { aimOf } from './aims.ts';
import { isTrace } from './away.ts';
import { full, isScrap, unpacks, hasMadeEnough } from './baskets.ts';
import { hasBath } from './care.ts';
import { DEED_OF, bondOf, grow } from './bonds.ts';
import { asleep, below, half, hatching, walking, whereNow, whereTo } from './life.ts';
import type { Life } from './life.ts';
import { between, chance } from './luck.ts';
import { MINUTE, SECOND, nearThings } from './state.ts';
import type { Creature, Later, Step } from './state.ts';
import { along, apart, dry, findPath, freeSpot, pathLength, together } from './walk.ts';
import type { Round } from './walk.ts';
import { shooOff } from './visitors.ts';
import { HIDES, before, inSight, onShow, toTheSide } from './room.ts';
import { visitorKind } from '../shared/visitor.ts';

/** How long the verb itself takes once it is there, in seconds at speed 0.7. The walk comes on top. */
const TAKES: Record<Verb, number> = {
  go: 0.4, look: 2, think: 2.8, say: 2.6, nod: 1.8, refuse: 2, wave: 2.2, take: 1.8, give: 3, show: 2.8, put: 1.6, toss: 3.2, kick: 5,
  inspect: 3.2, make: 6.5, eat: 5, guard: 2.4, chase: 1.4, flee: 0.8, hide: 1.4, scare: 2.8, hop: 4.4, bump: 2.4, hug: 2.8, comfort: 2.8, bow: 2.8, dance: 5, laugh: 2,
  stomp: 2, sulk: 3, sit: 2, nap: 3.6, wait: 1.6, busy: 30,
};
/** Verbs that happen right beside somebody: how much air is left between the two. The other one stands still for it. */
const CLOSE: Partial<Record<Verb, number>> = { hug: 0, comfort: 0.05, give: 0.1, take: 0.1, scare: 0.12, bump: 0.12, bow: 0.25, dance: 0.25, show: 0.35, inspect: 0.15, put: 0.1, go: 0.35, hop: 0.35 };
/** In `lastTime`: when it last went through the portal. It has a good look round before it goes back. */
export const CROSSED = 'went through the portal';
/** So near the shelf's spot one stands to take a thing down from it. */
const AT_SHELF = 1.3;
/** Verbs that somebody awake answers by turning towards the one who does them. */
const NOTICED: readonly Verb[] = ['say', 'wave', 'give', 'show', 'hug', 'comfort', 'bow', 'inspect', 'dance'];
/** What is fun to do: see `perform`. */
const PLAYS: readonly Verb[] = ['dance', 'laugh', 'hop', 'toss', 'kick', 'chase'];
const LIVELY: Partial<Record<Verb, number>> = { kick: 0.35, chase: 0.6, flee: 0.4, dance: 0.4, toss: 0.15, hop: 0.3, scare: 0.3, stomp: 0.1, bump: 0.2 };

/** done: it has begun. later: something had to come first (waking up, letting somebody pass); try again when it is free. */
export type Outcome = 'done' | 'later' | 'cannot';

const scale = (life: Life, secs: number) => (secs * 0.7) / life.world.settings.feel.speed;

/** Everybody else, as something round to walk around: where they stand, or are going to. `stops` is about to stand still. */
export const others = (life: Life, c: Creature, but?: Creature, stops?: Creature): Round[] =>
  life.world.creatures.filter((o) => o !== c && o !== but && !o.carried).map((o) => ({ ...(o === stops ? whereNow(o, life.world.now).at : whereTo(o)), r: half(c) + half(o) - 0.06, flat: 2 }));
const hasRoom = (spot: Spot, crowd: Round[]) => crowd.every((o) => o.patch !== spot.patch || apart(spot, o, o.flat) >= o.r * 0.85);
const lyingAbout = (life: Life, but?: string): Round[] =>
  life.world.things.flatMap((t) => (t.at && t.id !== but ? [{ ...t.at, r: t.record.size + 0.12, flat: 2 }] : []));

/** Things are walked around if possible, creatures always. */
export function wayTo(life: Life, c: Creature, from: Spot, to: Spot, thing?: string, stops?: Creature): Spot[] | null {
  if (inTree(to.x) && !inTree(from.x) && !mayGoIn(life.world, c)) return null; // only into a room that is built (tree.ts)
  // The nook at the foot of the old tree is small, and its back wall is the door to the homes: whoever goes through the door,
  // or out of the nook, squeezes past those resting in it, so that nobody is ever kept in, or out of its home, by a sleeper.
  const nook = (s: Spot) => isDoorway(life.world.place, s.patch), passes = inTree(to.x) !== inTree(from.x) || nook(from);
  const people = others(life, c, undefined, stops).filter((o) => !passes || !nook(o));
  const way = findPath(life.world.place, from, to, [...people, ...lyingAbout(life, thing)]) ?? findPath(life.world.place, from, to, people);
  if (way) return way;
  // Two on a narrow log can stand so close that neither may move. Then they squeeze by each other, a little.
  const tight = people.map((o) => (o.patch === from.patch && apart(o, from, o.flat) < o.r * 1.15 ? { ...o, r: apart(o, from, o.flat) * 0.7 } : o));
  const squeezed = tight.some((o, i) => o !== people[i]) ? findPath(life.world.place, from, to, tight) : null;
  // Since they stay with things, somebody may sit for minutes on a small ledge, right where the only way off it leads. Then
  // the others squeeze past it.
  if (squeezed) return squeezed;
  // Inside the tree it is snug: those sitting by the fire or in their rooms are squeezed past, so that nobody is kept standing
  // about in there (tree.ts: nobody hangs about).
  if (inTree(from.x) || inTree(to.x)) return findPath(life.world.place, from, to, []);
  if (!calmness(life.world)) return null;
  const up = (patch: string) => (life.world.place.patches.find((p) => p.id === patch)?.height ?? 0) > 0;
  return people.some((o) => up(o.patch)) ? findPath(life.world.place, from, to, people.filter((o) => !up(o.patch))) : null;
}

/** Starts an act: tells the page, and settles where the creature has got to by now. */
export function begin(life: Life, c: Creature, act: Omit<Act, 'act' | 'who' | 'starts' | 'arrives' | 'ends' | 'works' | 'path'> & { path?: Spot[] | null; walk?: number; takes: number; works?: boolean }): Act {
  const w = life.world, now = Math.round(w.now);
  Object.assign(c, whereNow(c, now));
  const { takes, walk = 0, path, ...rest } = act;
  const way = path && path.length > 1 && pathLength(path) > 0.04 ? path : [];
  const arrives = now + Math.round((way.length ? Math.max(0.2, walk) : 0) * SECOND);
  const whole: Act = {
    act: ++w.count.act, who: c.id, works: true, feel: c.feel.until > now ? c.feel.is : 'calm', ...rest,
    path: way, faces: rest.faces ?? c.facing, starts: now, arrives, ends: arrives + Math.round(takes * SECOND),
  };
  for (const key of Object.keys(whole) as (keyof Act)[]) if (whole[key] === undefined) delete whole[key];
  c.act = whole;
  if (whole.words && w.playing?.mine && w.playing.cast.includes(c.id)) hush(w, 'acts', whole.act);
  c.stance = whole.do === 'nap' ? 'nap' : ['sit', 'sulk'].includes(whole.do) || (c.stance === 'sit' && !way.length && SEATED.includes(whole.do)) ? 'sit' : 'stand';
  c.freeAt = whole.ends;
  life.tell({ kind: 'act', act: whole });
  // Somebody is somewhere else now: a moment after it has got there, is everybody still to be seen? (room.ts)
  if ((way.length || act.do === 'land') && !w.later.some((l) => l.kind === 'room')) life.later({ when: arrives + 1200, kind: 'room' });
  shooOff(life, c, whole.do, way.length > 0);
  return whole;
}

export function wake(life: Life, c: Creature, because?: number): void {
  begin(life, c, { do: 'wake', takes: scale(life, 2.4), feel: 'sleepy' });
  life.note({ kind: 'woke', from: 'habit', who: c.id, because });
}

const facingTo = (from: Spot, to: Spot | undefined, or: Creature['facing']) => (!to || Math.abs(to.x - from.x) < 0.05 ? or : to.x > from.x ? 'right' : 'left');

/**
 * Does one step. The answer: 'done' (an act has begun), 'later' (something else had to come first, such as waking up or
 * putting down what it holds: ask again), or 'cannot' (leave the step out).
 *
 * It goes in four parts, and **their order matters**: each part counts on what the ones before it have ruled out.
 *   1. May it happen at all? Asleep, hands full or empty, somebody who is changing, the other side of the portal, a scene
 *      that must not be disturbed. Nothing in the world has changed until here, except that a full hand is emptied first.
 *   2. Where to stand, and the way there. No room or no way: 'cannot'. Somebody in the way: it waits (`letPass`).
 *   3. The act itself begins: the feeling, which way it faces, how long it takes.
 *   4. What follows from it, each at its moment within the act: the thing changes hands, is set down, made, eaten; and
 *      the one it was done to answers.
 */
export function perform(life: Life, c: Creature, step: Step, from: 'habit' | 'scene', because?: number): Outcome {
  const w = life.world, { now } = w;
  if (asleep(c)) {
    wake(life, c, because);
    return 'later';
  }
  // ---- 1. may it happen at all? ----
  const here = whereNow(c, now).at;
  const holding = life.held(c);
  const o = life.creature(step.to), thing = life.thing(step.to), planned = step;
  if (o && o !== c && step.do !== 'look' && hatching(o, now)) return 'cannot'; // it is changing, or coming out of its egg
  // Gone, put away or in somebody else's hands: it does not go through the motions with nothing there.
  if (step.do === 'busy' && HANDLES.includes(step.how ?? '') && !holding && !o && !life.visitor(step.to) && !(thing ? thing.at && !thing.wrapped : life.spotOf(step.to)))
    step = { ...step, how: 'practise', to: undefined };
  if (step.do === 'take') {
    if (!thing || thing.heldBy === c.id || thing.wrapped || (thing.in && thing.in !== c.id && thing.in !== SHELF)) return 'cannot';
    // Off the shelf only when it stands at it.
    const shelf = thing.in === SHELF ? w.place.points.find((p) => p.kind === 'shelf')?.at : undefined;
    if (thing.in === SHELF && !(shelf && apart(shelf, here) < AT_SHELF)) return 'cannot';
    if (from === 'habit' && thing.from === OWNER && thing.for !== c.id && thing.at && now - (thing.made ?? -Infinity) < 3 * MINUTE) return 'cannot'; // just arrived for somebody else
    if (from === 'habit' && isTrace(life, thing.id)) return 'cannot'; // you should find it as it was left
    if (from === 'habit' && broughtForYou(thing, now)) return 'cannot'; // brought for you at heart 8: it waits for you (you.ts)
    if (holding) {
      // Hands full: first it sets down what it has.
      return perform(life, c, { do: 'put' }, from, because) === 'cannot' ? 'cannot' : 'later';
    }
  }
  if (step.do === 'take' && thing!.in) {
    // Out of its own basket, or down from the shelf it stands at: it is in its hands where it is.
    const act = begin(life, c, { do: 'receive', about: thing!.id, takes: scale(life, 1.6) });
    life.later({ when: act.starts + Math.round((act.ends - act.starts) * 0.3), by: { who: c.id, act: act.act }, kind: 'hold', thing: thing!.id, who: c.id, gift: false });
    return 'done';
  }
  if (step.do === 'make' && hasMadeEnough(w, c)) return 'cannot'; // enough for today, also if a scene says so
  if (step.do === 'make' && holding) return perform(life, c, { do: 'put' }, from, because) === 'cannot' ? 'cannot' : 'later';
  if (['give', 'show', 'put', 'toss', 'kick', 'eat'].includes(step.do) && !holding) return 'cannot';
  if (step.do === 'eat' && !holding!.record.food) return 'cannot';
  if (step.do === 'give' && ((holding!.hand?.who === c.id && holding!.hand.lent) || (o && life.held(o)))) return 'cannot'; // what is only borrowed it cannot give away
  const there = step.to && life.spotOf(step.to);
  if (there && !together(w.place, here, there)) {
    // On the other side of a portal nobody can be seen or hugged. One can only go there, or fetch or bring something.
    if (step.do === 'look') {
      c.freeAt = now + 50;
      return 'done';
    }
    if (o ? step.do !== 'go' : !['go', 'take', 'put'].includes(step.do)) return 'cannot';
  }
  if (o?.carried || (o && step.do !== 'go' && step.do !== 'look' && asleep(o) && ['give', 'show', 'bow', 'dance', 'chase'].includes(step.do))) return 'cannot';
  // Whoever plays in a scene is not to be disturbed by those who do not: it would let go of what the story is about.
  const plays = (who: string | undefined) => !!who && !!w.playing?.cast.includes(who);
  if (from === 'habit' && !plays(c.id) && !['go', 'look', 'busy'].includes(step.do) && (plays(o?.id ?? thing?.heldBy) || (o && o !== c && (unpacks(o) || hasBath(o))))) return 'cannot';
  // Nobody plays with a sad face: what it goes and plays has cheered it up, unless sadness was what was asked for.
  if (!step.feel && PLAYS.includes(step.do) && c.feel.is === 'sad' && c.feel.until > now) life.feels(c, 'happy', from, because);
  if (step.do === 'chase') return chase(life, c, o!, step, from, because);

  // ---- 2. where to stand, and the way there ----
  const robbed = thing?.heldBy ? life.creature(thing.heldBy)! : undefined;
  if (robbed?.carried) return 'cannot';
  const partner = o ?? robbed;
  const aim = target(life, c, here, step, partner);
  if (!aim || (aim.stand && !hasRoom(aim.stand, others(life, c, partner)))) return 'cannot';
  const mustStay = partner && step.do in CLOSE && step.do !== 'go'; // it will stand still for this
  const wayThere = () => (aim.stand && apart(here, aim.stand) > 0.08 ? wayTo(life, c, here, aim.stand, thing?.id, mustStay ? partner : undefined) : []);
  let path = wayThere();
  if (!path && aim.else) {
    aim.stand = aim.else;
    path = wayThere();
  }
  if (!path) return 'cannot';
  if (step.do === 'go' && !path.length && from === 'habit') {
    c.freeAt = now + 50; // it is there already
    return 'done';
  }
  // Somebody on the way somewhere is not stopped for a chat: that could leave them standing in a third one's way.
  if (partner && walking(partner, now) && (mustStay || NOTICED.includes(step.do))) return letPass(life, c, partner);
  const speed = w.settings.feel.speed, long = pathLength(path);
  // Nobody creeps or trudges all the way through the glade: it would take half a minute.
  if (long > 3 && from === 'habit' && (step.how === 'sneaky' || step.how === 'heavy')) step = { ...step, how: undefined };
  const walk = walkSeconds(long, c.record, speed, step.how);
  // Whoever has a present to open goes first: the others stop, and watch.
  for (let i = 0, o; path.length && unpacks(c) && i < 4 && (o = inTheWay(life, c, path, walk)) && !['chase', 'run-away'].includes(o.act!.do); i++) {
    begin(life, o, { do: 'attend', to: c.id, takes: 3 });
    o.plan = null;
  }
  if (path.length && inTheWay(life, c, path, walk, mustStay ? partner : undefined)) return letPass(life, c);
  c.waited = 0;
  if (path.some((p, i) => i > 0 && !together(w.place, p, path[i - 1]))) c.lastTime[CROSSED] = now;

  // ---- 3. the act begins ----
  if (step.feel) life.feels(c, step.feel, from, because);
  let works = !step.fails;
  if (step.do === 'take' && robbed) works = canPull(c.record.mind.bold, robbed.record.mind.bold, asleep(robbed));
  const stand = path.at(-1) ?? here;
  let faces = facingTo(stand, aim.look, whereNow(c, now).facing);
  if (step.do === 'sulk') faces = partner ? (faces === 'left' ? 'right' : 'left') : faces;
  if (step.away && (!isScrap(holding!) || holding!.hand?.who === c.id)) step = { ...step, away: undefined };
  const { do: verb, to, mark, words, how } = step;
  // Noted now: the thing is made later, when the scene may be over.
  if (verb === 'make' && words && from === 'scene' && w.playing?.mine) hushName(w, tidyName(words));
  // It has flown away meanwhile, or it is you: then there is no picture of it.
  const about = (visitorKind(step.about) && !life.visitor(step.about)) || step.about === OWNER || (verb === 'make' && step.about === VIEW) ? undefined : step.about;
  if (verb === 'think' && !about && !words) return 'cannot'; // a thought bubble needs a picture, or words ("hmm…", talk.ts)
  const inMind = aimOf(life, c, planned, from, long);
  const act = begin(life, c, { do: verb, to, about, aim: inMind, mark, words: verb === 'make' ? undefined : words, asks: step.asks, ...(verb === 'hop' && step.beats && { beats: step.beats }), how, works, path, walk, takes: verb === 'busy' ? (step.takes ?? TAKES.busy) : step.takes ?? scale(life, verb === 'look' && how === 'hard' ? 3.2 : TAKES[verb]), faces });
  c.freeAt = act.ends + Math.round((step.stay ?? 0) * SECOND);
  if (step.yours && act.words) hush(w, 'acts', act.act); // its answer to what you typed: a page that only looks gets no words (talk.ts)
  if (step.asks) asked(life, c, step, act.act, act.words ?? '');
  if (step.game) game(life, c, step.game);
  if (step.rhythm) rhythmPart(life, c, step.rhythm);
  c.stirred = Math.min(1, c.stirred + (LIVELY[verb] ?? 0) + (how === 'hurried' || how === 'bouncy' ? 0.1 : 0));
  c.mood.energy = Math.max(0, c.mood.energy - (LIVELY[verb] ?? 0) * 0.02);

  // ---- 4. what follows from it, each at its moment within the act ----
  const by = { who: c.id, act: act.act }, middle = (share: number) => act.arrives + Math.round((act.ends - act.arrives) * share);
  if (step.main || from === 'scene' || !works) life.later({ when: act.arrives, by, kind: 'did', who: c.id, step, works, from, because });
  if (verb === 'take' && works) life.later({ when: middle(0.4), by, kind: 'hold', thing: thing!.id, who: c.id, from: thing!.heldBy, gift: false });
  if (verb === 'give' && o) life.later({ when: middle(0.5), by, kind: 'hold', thing: holding!.id, who: o.id, from: c.id, gift: true });
  if (verb === 'put') life.later({ when: middle(0.4), by, kind: 'put', thing: holding!.id, who: c.id, at: aim.drop!, ...(step.keep && !full(w, c.id) && { keep: true }), ...(w.place.points.some((p) => p.id === to && p.kind === 'gifts') && { present: true }), ...(w.place.points.some((p) => p.id === to && p.kind === 'shelf') && { shelve: true, swap: step.swap }) });
  if (step.builds) life.later({ when: middle(0.6), by, kind: 'built', who: c.id });
  if (step.opens && thing) life.later({ when: middle(0.7), by, kind: 'unwrapped', who: c.id, thing: thing.id });
  if (verb === 'make') life.later({ when: middle(0.78), by, kind: 'made', who: c.id, about: step.about, meant: step.meant, words: step.words });
  if (verb === 'eat') life.later({ when: middle(0.68), by, kind: 'eaten', who: c.id, thing: holding!.id });
  if (verb === 'toss' && step.away) life.later({ when: middle(0.6), by, kind: 'thrown-away', who: c.id, thing: holding!.id });
  if (verb === 'toss' && !works) life.later({ when: middle(0.75), by, kind: 'put', thing: holding!.id, who: c.id, at: besideFeet(life, c, stand, faces, holding!.record.size), fumble: true });
  // Jumping at a butterfly has never caught one. A frog does not always like to be sniffed at either.
  if (life.visitor(to) && (verb === 'hop' || (verb === 'inspect' && chance(w.luck, 0.4)))) life.later({ when: middle(verb === 'hop' ? 0.22 : 0.8), by, kind: 'startle', who: to! });
  if (verb === 'nap') life.note({ kind: 'slept', from, who: c.id, because });
  if (partner && !['look', 'go', 'sulk', 'busy'].includes(verb)) partnerAnswers(life, c, partner, step, act, works, from);
  return 'done';
}

/** What the other one does while something is done to it. */
function partnerAnswers(life: Life, c: Creature, o: Creature, step: Step, act: Act, works: boolean, from: 'habit' | 'scene'): void {
  const w = life.world, by = { who: c.id, act: act.act };
  const middle = (share: number) => act.arrives + Math.round((act.ends - act.arrives) * share);
  const { bold, cheer } = o.record.mind;
  const answer = (at: number, what: Extract<Later, { kind: 'answer' }>['do'], ends: number, feel?: Feel, push?: number) =>
    life.later({ when: at, by, kind: 'answer', who: o.id, to: c.id, do: what, ends, feel, push });
  const verb = step.do;
  if (verb === 'dance') calmed(life, o); // it dances along: not with tears in its eyes
  const robs = verb === 'take';
  const wakes = ['hug', 'bump', 'scare'].includes(verb) || (robs && works);
  if (asleep(o) && !wakes) return; // it sleeps on, and never knows
  // It turns to whoever comes, and stands still so that the other one gets to it. Not when somebody creeps up.
  const sees = NOTICED.includes(verb) || (robs && step.how !== 'sneaky');
  if (sees && !asleep(o) && !(from === 'habit' && breaksOff(life, o))) turnTo(life, o, c, act);
  else if (walking(o, w.now) && verb in CLOSE) turnTo(life, o, undefined, act); // stops for a reason of its own
  const end = act.ends + 300;
  if (robs) answer(act.arrives, works ? 'startled' : 'tug', end, works ? (bold > 0.5 ? 'cross' : 'sad') : 'cross');
  if (verb === 'give') answer(act.arrives, 'receive', end, 'happy');
  if (verb === 'hug') answer(act.arrives, 'hugged', end, bondOf(life.world, o, c.id) + 0.4 * cheer > 0.55 ? 'love' : 'shy');
  if (verb === 'comfort') answer(act.arrives, 'patted', end, 'calm');
  if (verb === 'bump') answer(middle(0.3), 'pushed', end, step.how === 'rough' ? 'cross' : 'surprised', step.how === 'rough' ? 0.45 : 0.22);
  if (verb === 'scare') answer(middle(0.3), 'startled', end, bold < 0.55 ? 'scared' : 'surprised', 0.18);
  if (verb === 'dance') answer(act.arrives, 'dance-along', act.ends, 'happy');
  if (step.gentle) return;
  const deed = robs ? (works ? 'rob' : undefined) : verb === 'bump' ? (step.how === 'rough' ? 'shove' : 'chase') : DEED_OF[verb];
  if (deed) grow(life, o, c.id, deed);
  if ((robs && works) || (verb === 'bump' && step.how === 'rough')) {
    o.sore = { who: c.id, until: w.now + between(w.luck, 6, 25) * MINUTE };
    // Once it has had its say, it may come to you about it (upset.ts).
    life.later({ when: act.ends + 8 * SECOND, kind: 'hurt', who: o.id, until: act.ends + HURTS_FOR });
  }
  if (verb === 'bow' || verb === 'give') o.sore = o.sore?.who === c.id ? null : o.sore;
  if (from === 'habit') o.owed = { to: step.invites ? 'invited' : robs ? (works ? 'robbed' : 'kept') : verb, by: c.id, until: act.ends + 6 * SECOND };
}

/** What may be broken off for a glance at somebody who waves: nothing is lost with any of these. */
const IDLY: readonly string[] = ['look', 'wait', 'say', 'nod', 'wave', 'laugh', 'inspect', 'sit', 'think', 'attend', 'busy'];
/** Is it in the middle of something that turning to a passing wave would spoil? Then it carries on and the wave goes unanswered. */
function breaksOff(life: Life, o: Creature): boolean {
  const { act } = o;
  if (!act || act.ends <= life.world.now) return false;
  return !IDLY.includes(act.do) || life.world.later.some((l) => l.by?.who === o.id && l.by.act === act.act);
}

/** `attend`: it stands still and faces the one who is coming, until that is over. */
function turnTo(life: Life, o: Creature, c: Creature | undefined, act: Act): void {
  const { at, facing } = whereNow(o, life.world.now);
  begin(life, o, { do: 'attend', to: c?.id, takes: (act.ends - life.world.now) / SECOND, faces: c ? facingTo(at, act.path.at(-1) ?? whereNow(c, life.world.now).at, facing) : facing, because: act.act });
}

/** Called at its moment by the world: the answer that `partnerAnswers` planned. */
export function giveAnswer(life: Life, l: Extract<Later, { kind: 'answer' }>): void {
  const w = life.world, o = life.creature(l.who), c = life.creature(l.to);
  if (!o || !c || o.carried || hatching(o, w.now)) return; // whoever whirls or comes out of an egg answers nothing
  if (asleep(o)) life.note({ kind: 'woke', from: 'world', who: o.id });
  const at = whereNow(o, w.now).at, from = whereNow(c, w.now).at;
  let path: Spot[] = [];
  if (l.push) {
    const away = at.x >= from.x ? 1 : -1, to = { ...at, x: Math.round((at.x + away * l.push) * 1000) / 1000 };
    if (canStand(w.place, to) && hasRoom(to, others(life, o, c))) path = findPath(w.place, at, to, others(life, o, c)) ?? [];
    if (path.length > 2 || (path.length && inTheWay(life, o, path, 0.45 / w.settings.feel.speed, c))) path = []; // a push goes straight, or nowhere
  }
  if (l.feel) life.feels(o, l.feel, w.playing ? 'scene' : 'habit');
  const walk = l.push ? 0.45 / w.settings.feel.speed : 0;
  begin(life, o, { do: l.do, to: c.id, path, walk, takes: Math.max(0.8, (l.ends - w.now) / SECOND - (path.length ? walk : 0)), faces: facingTo(path.at(-1) ?? at, from, 'right'), because: l.by?.act });
  if (l.do !== 'patted' && l.do !== 'receive' && !o.enjoys) o.plan = null; // after something big it thinks of something new
}

// ---- where to stand --------------------------------------------------------------------------------------------------

type Aim = { stand?: Spot; look?: Spot; drop?: Spot; else?: Spot };

/** Where it has to be for this step, and what it then looks at. */
function target(life: Life, c: Creature, here: Spot, step: Step, partner?: Creature): Aim | null {
  const w = life.world, { do: verb, to } = step;
  const crowd = others(life, c);
  // To be busy with a thing that lies there, it goes to it. Where there is no room beside it, it is busy from where it is.
  if (verb === 'busy' && !partner && step.how !== 'watch' && life.thing(to)?.at) {
    const there = life.spotOf(to)!;
    return { stand: standBeside(life, c, here, there, half(c) + life.thing(to)!.record.size + 0.06) ?? undefined, look: there };
  }
  if (verb === 'hide') {
    const point = w.place.points.filter((p) => p.kind === 'hide' && (!to || p.id === to)).sort((a, b) => apart(a.at, here) - apart(b.at, here))[0];
    return point ? { stand: freeSpot(w.place, point.at, crowd) } : null;
  }
  if (verb === 'flee' && partner) return { stand: farFrom(life, c, whereTo(partner)), look: whereTo(partner) };
  if (verb === 'go' && step.at) return aside(life, c, freeSpot(w.place, step.at, crowd));
  if (verb === 'put') {
    const point = w.place.points.find((p) => p.id === to), center = point?.kind === 'gifts' ? inFrontOf(w.place, point.at) : to ? life.spotOf(to) : undefined;
    const { size } = life.held(c)!.record;
    if (!center) return { drop: besideFeet(life, c, here, whereNow(c, w.now).facing, size) };
    const drop = freeSpot(w.place, dry(w.place, center), [...nearThings(w), ...crowd]);
    return { drop, look: drop, stand: standBeside(life, c, here, drop, half(c) + size + 0.05) ?? here };
  }
  const goes = verb in CLOSE || verb === 'guard';
  const spot = life.spotOf(to);
  if (to && !spot) return null;
  if (!goes || !spot) return { look: spot };
  if (partner) {
    // If the other one is on its way, `go` heads for where it will be; for anything else it is made to stop.
    const there = verb === 'go' ? whereTo(partner) : whereNow(partner, w.now).at;
    const stand = standBeside(life, c, here, there, half(c) + half(partner) + CLOSE[verb]!, partner);
    return stand && { stand, look: there };
  }
  const visitor = life.visitor(to);
  if (visitor) {
    // Not underneath, or it would have to look straight up: a little to one side of where it is going to be.
    const there = visitor.sits ? spot : below(w, visitor.path.at(-1)!), side = here.x < there.x ? -1 : 1;
    const gap = half(c) + (verb === 'inspect' ? 0.12 : 0.02);
    return { stand: freeSpot(w.place, { ...there, x: there.x + side * gap }, [...crowd, ...lyingAbout(life)]), look: there };
  }
  const thing = life.thing(to);
  const size = thing?.record.size ?? 0.2;
  if (thing || w.eggs.some((e) => e.id === to)) {
    if (verb === 'guard') return { stand: freeSpot(w.place, { ...spot, z: spot.z + 0.24 }, crowd), look: undefined };
    const stand = standBeside(life, c, here, spot, half(c) + size + (verb === 'take' ? 0.02 : 0.1));
    return stand && { stand, look: spot };
  }
  return aside(life, c, freeSpot(w.place, spot, [...crowd, ...lyingAbout(life)]));
}
/** To that spot, or a little to one side of it where it can be seen. `else`: the spot itself, if no way leads to the other. */
const aside = (life: Life, c: Creature, wish: Spot): Aim => ({ stand: toTheSide(life, c, wish), else: wish });
/** Presents lie a step nearer to the watcher than the stone itself, which stands between a bush and a toadstool. */
function inFrontOf(place: Place, at: Spot): Spot {
  let best = at;
  for (let z = 0.15; z <= 0.9; z += 0.15) if (canStand(place, { ...at, z: at.z + z })) best = { ...at, z: at.z + z };
  return best;
}
/** Beside something: on the side it comes from if there is room, and otherwise around it. */
function standBeside(life: Life, c: Creature, here: Spot, there: Spot, gap: number, partner?: Creature): Spot | null {
  const w = life.world, { place } = w, crowd = others(life, c, partner);
  const side = here.x < there.x ? -1 : 1;
  // On a small patch, such as the end of the jetty, there is no room for the whole gap: then closer, or half over it.
  // Never with somebody: two creatures would stand inside each other.
  // First of all where it is in nobody's way to be seen, on either side; if there is no such place, wherever there is room,
  // only never before an egg that is opening.
  for (const seen of [true, false])
    for (const share of partner ? [1] : [1, 0.6, 0.25])
      for (const dz of [0.03, 0.2, -0.17, 0.34, -0.3])
        for (const s of [side, -side]) {
          const spot = { patch: there.patch, x: Math.round((there.x + s * gap * share) * 1000) / 1000, z: Math.round((there.z + dz) * 1000) / 1000 };
          if (canStand(place, spot) && (seen ? inSight(life, c, spot, HIDES) : onShow(w)?.who === c.id || !before(w, spot, half(c))) && crowd.every((o) => o.patch !== spot.patch || apart(spot, o, 2) >= o.r)) return spot;
        }
  return null;
}
function besideFeet(life: Life, c: Creature, at: Spot, facing: Creature['facing'], size: number): Spot {
  const ahead = { ...at, x: at.x + (facing === 'right' ? 1 : -1) * (half(c) + size + 0.02), z: at.z + 0.04 };
  return freeSpot(life.world.place, dry(life.world.place, ahead), nearThings(life.world));
}
function farFrom(life: Life, c: Creature, from: Spot): Spot | undefined {
  const { luck, place } = life.world, here = whereNow(c, life.world.now).at;
  let best: Spot | undefined, far = apart(here, from);
  for (let i = 0; i < 10; i++) {
    const spot = freeSpot(place, { patch: here.patch, x: here.x + between(luck, -3, 3), z: here.z + between(luck, -1, 1) }, others(life, c), luck);
    if (apart(spot, from) > far) [best, far] = [spot, apart(spot, from)];
  }
  return best;
}

// ---- nobody walks through anybody ------------------------------------------------------------------------------------

/** Would it run into somebody who is walking too? Compares where both are, several times a second. */
function inTheWay(life: Life, c: Creature, path: Spot[], walk: number, stops?: Creature): Creature | undefined {
  const { now } = life.world;
  const start = path[0];
  return life.world.creatures.find((o) => {
    if (o === c || o === stops || o.carried || !walking(o, now)) return false;
    const until = Math.max(now + walk * SECOND, o.act!.arrives);
    const space = (half(c) + half(o)) * 0.8;
    const before = apart(start, whereNow(o, now).at, 2);
    for (let t = now; t <= until; t += 150) {
      const me = along(path, (t - now) / (walk * SECOND)).at, there = whereNow(o, t).at;
      if (me.patch === there.patch && apart(me, there, 2) < Math.min(space, before - 0.02)) return true;
    }
    return false;
  });
}
/** Somebody is crossing: it stops, watches them go by, and then goes on with what it wanted. */
function letPass(life: Life, c: Creature, whom?: Creature): Outcome {
  const { now, creatures } = life.world;
  if (++c.waited > 5) {
    c.waited = 0;
    return 'cannot';
  }
  const o = whom ?? creatures.filter((x) => x !== c && walking(x, now)).sort((a, b) => a.act!.arrives - b.act!.arrives)[0];
  const { at, facing } = whereNow(c, now);
  const takes = Math.min(4, Math.max(0.6, (o.act!.arrives - now) / SECOND + 0.15));
  begin(life, c, { do: 'attend', to: o.id, takes, faces: facingTo(at, whereTo(o), facing) });
  return 'later';
}

/**
 * You have put somebody down, or stopped them, right in the way of somebody who is walking: that one finds a new way to
 * where it was going. What it wanted to do there happens as much later as the new way takes.
 */
export function makeWay(life: Life, c: Creature): void {
  const w = life.world, { now } = w, here = whereNow(c, now).at;
  for (const o of w.creatures) {
    const a = o.act;
    if (o === c || o.carried || !a || !walking(o, now) || a.do === 'chase' || a.do === 'run-away') continue;
    const space = (half(c) + half(o)) * 0.8;
    let blocked = false;
    for (let t = now; t <= a.arrives; t += 150) blocked ||= whereNow(o, t).at.patch === here.patch && apart(whereNow(o, t).at, here, 2) < space;
    if (!blocked) continue;
    const path = wayTo(life, o, whereNow(o, now).at, whereTo(o));
    const { act: old, who, starts, arrives, ends, path: oldPath, ...rest } = a;
    if (!path) {
      begin(life, o, { do: 'attend', to: c.id, takes: 1.5 });
      o.plan = null;
      continue;
    }
    const free = o.freeAt;
    const next = begin(life, o, { ...rest, path, walk: walkSeconds(pathLength(path), o.record, w.settings.feel.speed, a.how), takes: (ends - arrives) / SECOND });
    const later = next.arrives - arrives;
    o.freeAt = free + later;
    for (const l of w.later) if (l.by?.who === who && l.by.act === old) Object.assign(l, { when: l.when + later, by: { who, act: next.act } });
    void starts, oldPath;
  }
}

// ---- running after each other ----------------------------------------------------------------------------------------

/**
 * Both get an act that starts at the same moment. The one who is chased picks two or three far spots; the other one
 * follows on exactly the same way, a little behind, so they cannot run through each other.
 */
function chase(life: Life, c: Creature, o: Creature, step: Step, from: 'habit' | 'scene', because?: number): Outcome {
  const w = life.world, { now, place, luck } = w, speed = w.settings.feel.speed;
  if (o.plan?.idea === MOMENT && o.plan.steps.length) return 'cannot'; // its heart has just filled: that moment is its own (B29)
  const mine = whereNow(c, now).at, theirs = whereNow(o, now).at;
  const crowd = others(life, c, o), touch = half(c) + half(o) + 0.1;
  for (let attempt = 0; attempt < 8; attempt++) {
    const run = [theirs];
    for (let leg = 0; leg < 3; leg++) {
      const last = run.at(-1)!;
      const goal = freeSpot(place, { patch: last.patch, x: last.x + between(luck, -3.5, 3.5), z: last.z + between(luck, -0.9, 0.9) }, crowd, luck);
      // The first leg has to lead away from the one who comes running.
      if (!hasRoom(goal, crowd)) continue;
      const way = findPath(place, last, goal, leg ? crowd : [...crowd, { ...mine, r: Math.min(touch, apart(mine, theirs, 2)), flat: 2 }]);
      if (way && pathLength(way) > 0.9) run.push(...way.slice(1));
    }
    const long = pathLength(run);
    const there = findPath(place, mine, theirs, crowd);
    if (long < 1.6 || !there) continue;
    const share = (long - touch) / long; // the chaser stops a little short of the end
    const cut: Spot[] = [];
    for (let i = 0, gone = 0; i < run.length; i++) {
      if (i) gone += apart(run[i], run[i - 1]);
      if (gone < long * share) cut.push(run[i]);
    }
    const last = along(run, share).at;
    if (last.patch !== run.at(-1)!.patch || !canStand(place, last)) continue; // rounded, it can lie a hair beyond a slanting edge
    const after = [...there, ...cut.slice(1), last];
    const flight = walkSeconds(long, o.record, speed, 'hurried');
    const hunt = Math.max(walkSeconds(pathLength(after), c.record, speed, 'hurried'), flight + 0.3);
    if (after.length > 40 || run.length > 40) continue;
    const clear = (t: number) => {
      const a = along(after, t / hunt).at, b = along(run, t / flight).at;
      return a.patch !== b.patch || apart(a, b, 2) >= Math.min(touch, apart(mine, theirs, 2)) * 0.7;
    };
    let free = !inTheWay(life, c, after, hunt, o) && !inTheWay(life, o, run, flight, c);
    for (let t = 0; free && t <= hunt; t += 0.1) free = clear(t);
    if (!free) continue;

    const caught = chance(luck, 0.35 + 0.4 * (c.record.moves.tempo - o.record.moves.tempo) + 0.15);
    const end = run.at(-1)!;
    const act = begin(life, c, { do: 'chase', to: o.id, works: caught, path: after, walk: hunt, takes: scale(life, TAKES.chase), faces: facingTo(last, end, 'right') });
    if (asleep(o)) life.note({ kind: 'woke', from: 'world', who: o.id });
    life.feels(o, o.record.mind.bold + o.record.mind.cheer > 0.8 ? 'happy' : 'scared', from);
    const flees = begin(life, o, { do: 'run-away', to: c.id, path: run, walk: flight, takes: hunt - flight + scale(life, 1.2), faces: facingTo(end, last, 'left'), because: act.act });
    c.freeAt = act.ends + 400;
    o.freeAt = flees.ends + 400;
    c.stirred = o.stirred = 1;
    grow(life, o, c.id, 'chase');
    o.plan = null;
    calmed(life, o);
    if (from === 'habit') o.owed = { to: caught ? 'caught' : 'chase', by: c.id, until: flees.ends + 6 * SECOND };
    life.later({ when: act.arrives, by: { who: c.id, act: act.act }, kind: 'did', who: c.id, step, works: caught, from, because });
    return 'done';
  }
  return 'cannot';
}
