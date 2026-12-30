// Staying in the moment. An idea has a middle: when its steps are done, a creature does not at once think of something
// else. It does the heart of it once more, or it settles beside what it was busy with, and only then does it move on.
// Some things get only a glance while it is busy, and one lively thing at a time has the home to itself.
//
// All of it goes by one setting, `pace.calm`. At 0 there is none of this: everything is as it was before.
import { inTree } from '../shared/tree.ts';
import type { How, Pastime } from '../shared/verbs.ts';
import { areaAt } from '../shared/place.ts';
import { apart } from './walk.ts';
import { grow } from './bonds.ts';
import { canBuild } from './sky.ts';
import { asleep, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { IDEAS, View, outOfWater } from './ideas.ts';
import { juggle, outOfHiding, pond } from './ideas/steps.ts';
import { between, chance, one, weighted } from './luck.ts';
import { SECOND, behindCover } from './state.ts';
import type { Creature, Plan, Step, World } from './state.ts';

/** 0: as before. 1 at the starting value of the setting, and up to about 1.7. Every length and share here is by it. */
export const calmness = (w: World): number => w.settings.pace.calm / 0.6;

// ---- again -----------------------------------------------------------------------------------------------------------

/**
 * The heart of an idea, once more and a little differently. Only the ideas that bear doing again are here. A round begins
 * after the last one has ended, so whoever needs a thing picks it up again. Null or nothing: there is no other round.
 */
const AGAIN: Record<string, (v: View) => Step[] | null> = {
  toss: (v) => withThing(v, (t) => juggle(v, t, 1)),
  'play beside': (v) => (v.friend ? withThing(v, () => [{ do: 'look', to: v.friend!.id }, { do: 'toss', ...v.feel('happy') }]) : null),
  kick: (v) => withThing(v, () => [{ do: 'kick', main: true, ...v.feel('happy') }], (t) => !!t.record.rolls),
  play: (v) => {
    const p = v.place.points.filter((x) => x.gives && x.gives !== 'foam').sort((a, b) => apart(a.at, v.at) - apart(b.at, v.at))[0];
    return p ? [{ do: 'hop', to: p.id, ...v.feel('joy') }, v.one<Step>({ do: 'laugh' }, { do: 'hop', to: p.id }, { do: 'wait', stay: 2 })] : null;
  },
  swim: (v) => {
    const water = pond(v);
    if (!water) return null;
    const edge = water.from[0];
    return [{ do: 'go', at: edge.dry }, { do: 'go', at: edge.in, how: 'hurried', ...v.feel('joy') }, { do: 'laugh' }, { do: 'look', to: v.point(), stay: v.between(3, 9) }, ...outOfWater(v, water.patch.id)];
  },
  dance: (v) => [{ do: 'dance', ...v.feel('joy') }, v.one<Step>({ do: 'laugh' }, { do: 'wait', stay: 2 })],
  'dance together': (v) => (v.friend ? [{ do: 'dance', to: v.friend.id, ...v.feel('joy') }, { do: 'laugh' }] : null),
  tag: (v) => (v.friend ? [{ do: 'chase', to: v.friend.id, ...v.feel('happy') }, { do: 'laugh' }] : null),
  'after a visitor': (v) => {
    const b = v.visitor('butterfly', 'firefly', 'dragonfly', 'frog');
    return b ? [{ do: 'go', to: b.id, how: 'hurried' as How }, { do: 'hop', to: b.id, ...v.feel('happy') }] : null;
  },
  'watch a visitor': (v) => {
    const b = v.visitor();
    return b ? [{ do: 'look', to: b.id, stay: v.between(6, 16), ...v.feel('curious') }] : null;
  },
  'catch drops': (v) => (v.w.sky.weather === 'clear' ? null : [{ do: 'hop', ...v.feel('joy') }, { do: 'look', stay: v.between(3, 8) }]),
  concert: (v) => {
    const p = v.place.points.find((x) => x.gives === 'chime');
    return p ? [{ do: 'hop', to: p.id, ...v.feel('joy') }, { do: 'hop', to: p.id }] : null;
  },
  'jump out': (v) => [{ do: 'hide', how: 'sneaky', stay: v.between(2, 4) }, { do: 'go', at: outOfHiding(v), how: 'hurried' }, { do: 'laugh', ...v.feel('happy') }],
  study: (v) => withThing(v, (t) => [{ do: 'inspect', to: t.id, ...v.feel('curious') }, { do: 'look', to: t.id, how: 'hard', stay: v.between(2, 6) }], undefined, false),
  // The running stories: the next thing, the next try.
  gather: (v) => (v.me.project?.finished ? null : IDEAS.gather.steps(v)),
  practise: (v) => (v.me.project?.finished ? null : IDEAS.practise.steps(v)),
  'build the snowman': (v) => (canBuild(v.w) && !v.hand ? IDEAS['build the snowman'].steps(v) : null),
};
/** With the thing it was busy with in its hands, or lying there to be looked at; it is put down again afterwards. */
function withThing(v: View, does: (t: NonNullable<View['hand']>) => Step[], fits: (t: NonNullable<View['hand']>) => boolean = () => true, takes = true): Step[] | null {
  const own = v.me.plan?.about;
  const t = v.hand && fits(v.hand) ? v.hand : (v.loose.find((x) => x.id === own && fits(x)) ?? v.loose.filter(fits).sort((a, b) => apart(a.at!, v.at) - apart(b.at!, v.at))[0]);
  if (!t) return null;
  if (!takes) return does(t);
  return [...(v.hand ? [] : [{ do: 'take', to: t.id } as Step]), ...does(t), { do: 'put' }];
}

/**
 * Nothing is hurried through: a moment after each thing it does before the next, to see how that went. (A wait for something
 * that moves, a way to walk and a nap are as long as they are.)
 */
export function unhurried(w: World, steps: Step[]): Step[] {
  const calm = Math.min(1.5, calmness(w));
  if (!calm) return steps;
  return steps.map((s) => (s.do === 'go' || s.do === 'take' || s.do === 'nap' || s.do === 'chase' || s.do === 'hide' ? s : { ...s, stay: (s.stay ?? 0) * (1 + 0.5 * calm) + 2.5 * calm }));
}

/**
 * With a third as many ideas rolled in an hour, whatever comes seldom would come a third as often: the way to the cave, a
 * bath, tidying up. What should go on as before weighs so many times more. (Weighing more by itself is not speed: an idea
 * rests after it was had, and one is still rolled only when the last is over.)
 */
const OFTENER: Record<string, number> = {
  'through the ring': 9, 'come along': 5, 'takes a bath': 4, snack: 3, 'tidy away': 5, 'look into its basket': 3, 'admire the shelf': 2,
  'catch drops': 5, 'under cover': 5, 'shake dry': 5, // the rain will not wait
  tag: 4, // or nobody would ever chase anybody
  swim: 2.5,
  'build the snowman': 3, make: 3, // nobody makes more than one or two things a day all the same
};
export const oftener = (w: World, idea: string): number => 1 + ((OFTENER[idea] ?? 1) - 1) * Math.min(1, calmness(w));

/** Something new in the air: whoever has settled gets up from it soon, so that what it now feels like can come up. */
export function stirs(c: Creature, now: number): void {
  if (c.plan?.till !== undefined) c.plan.till = Math.min(c.plan.till, now);
  if (atIt(c, now)) c.freeAt = Math.min(c.freeAt, now + 700);
}

/** It is in the middle of something long that may be broken off at any time. */
const atIt = (c: Creature, now: number): boolean => c.act?.do === 'busy' && c.act.ends > now;
/** Until when what it does has to be waited for. Never for `busy`: that goes on for a minute or more. */
export const actOver = (c: Creature): number => (c.act && c.act.do !== 'busy' ? c.act.ends : 0);
/** The rest of what it is busy with, to go on with it after something has come in between. */
export function restOf(c: Creature, now: number): Step[] {
  const left = c.act && atIt(c, now) ? (c.act.ends - now) / SECOND : 0;
  return left > BRIEF ? [{ do: 'busy', how: c.act!.how, to: c.act!.to, takes: Math.round(left) }] : [];
}

/** Do not leave it waiting out a long stay when something of yours asks for an answer. */
export function soon(life: Life, c: Creature): void {
  if (calmness(life.world)) c.freeAt = Math.min(c.freeAt, Math.max(actOver(c), life.world.now + 700));
}

/** How many more rounds it has in it. A restless creature (high `tempo`) has fewer. */
export function roundsFor(life: Life, c: Creature, idea: string): number {
  const calm = calmness(life.world);
  return calm && AGAIN[idea] ? Math.round(between(life.world.luck, 0.5, 3) * (1.4 - c.record.moves.tempo) * Math.min(1.3, calm)) : 0;
}

// ---- settling --------------------------------------------------------------------------------------------------------

/** So many seconds it stays afterwards, before mood, temperament and the hour. The rest stay `USUAL`. */
const STAYS: Record<string, [number, number]> = {
  'sit and look': [60, 240], 'sit together': [70, 200], 'watch them': [60, 200], 'look at you': [40, 120], 'evening light': [60, 200],
  stroll: [30, 120], nap: [20, 60], 'wants to be stroked': [30, 90], 'miss you': [40, 120], 'miss a friend': [40, 120], 'wait for it': [60, 200],
  swim: [40, 150], 'after a scene': [20, 40],
};
const USUAL: [number, number] = [40, 180];
/** What is not an idea of its own, but may be stayed with all the same. Everything else (bed, the gate, an egg) moves straight on. */
const ALSO = ['something moved', 'you are back', 'after a scene', 'glad to see it', 'shines', 'has a bath', 'unpacks it'];
const stayable = (idea: string) => !!IDEAS[idea] || ALSO.includes(idea) || idea.startsWith('answers:');

/**
 * The steps of an idea are done. True: it stays with it, and `plan.steps` holds what it does next. False: the idea is
 * over, and a new one may be rolled.
 */
export function staysWith(life: Life, c: Creature): boolean {
  const w = life.world, p = c.plan!, calm = calmness(w);
  if (!calm || !stayable(p.idea) || asleep(c) || c.carried || c.stance === 'nap' || behindCover(w.place, whereNow(c, w.now).at)) return false;
  if (p.till !== undefined) {
    // Watching somebody: as long as that one is at it.
    const watched = life.creature(p.with?.who);
    if (w.now >= p.till || (p.with && watched?.plan?.idea !== p.with.idea)) return false;
    p.steps = settled(life, c, p);
    return true;
  }
  if ((p.rounds ?? 0) > 0 && c.mood.energy > 0.15) {
    p.rounds!--;
    const more = AGAIN[p.idea]?.(new View(life, c));
    if (more?.length) {
      together(life, c, p);
      p.steps = unhurried(w, more);
      return true;
    }
  }
  // Mostly it settles. After an answer to something, more often it just goes on with its day.
  if (!chance(w.luck, Math.min(0.96, (p.idea.startsWith('answers:') ? 0.55 : 0.92) * (0.4 + 0.6 * calm)))) return false;
  const [least, most] = STAYS[p.idea] ?? USUAL, evening = new View(life, c).dusk ? 1.3 : 1;
  p.till = w.now + between(w.luck, least, most) * (1.45 - c.record.moves.tempo * 0.8) * Math.min(1.6, calm) * evening * SECOND;
  if (p.idea === 'watch them') {
    const o = life.creature(p.about);
    if (o?.plan) p.with = { who: o.id, idea: o.plan.idea };
  }
  together(life, c, p);
  // Some sit down for it, the slow ones more often; the rest stay on their feet.
  p.steps = chance(w.luck, 0.25 - 0.25 * c.record.moves.tempo) ? [{ do: 'sit', stay: between(w.luck, 20, 50) }] : settled(life, c, p);
  return true;
}

/** One thing to do while it stays, and a good while of nothing after it. */
function settled(life: Life, c: Creature, p: Plan): Step[] {
  const w = life.world, v = new View(life, c), stay = v.between(30, 70);
  const about = p.about && p.about !== c.id && life.spotOf(p.about) && v.here(p.about) && !p.about.startsWith('wish-') ? p.about : undefined;
  const hand = v.hand;
  const next = weighted<Step>(w.luck, [
    [{ do: 'look', to: about, stay }, about ? 5 : 0],
    [{ do: 'look', to: v.point(), stay }, about ? 1 : 3],
    [{ do: 'look', stay: stay * 0.6 }, v.watched ? 1.2 : 0.3], // out of the picture, at you
    [{ do: 'wait', stay }, 2],
    [{ do: 'say', words: v.mutter('song', undefined, 0.6), stay }, 0.5 * w.settings.pace.talk],
    [{ do: 'think', about: about && (life.creature(about) || life.thing(about)) ? about : hand?.id, stay }, about && (life.creature(about) || life.thing(about)) ? 0.8 : hand ? 0.8 : 0],
    [{ do: 'show', to: v.friend?.id ?? '', stay }, hand && v.friend ? 0.3 : 0],
    [{ do: 'toss' }, hand ? 0.3 : 0],
  ])!;
  return [next.do === 'show' && !next.to ? { do: 'wait', stay } : next];
}

/** Staying at it with somebody is time together, and counts like sitting side by side. Ideas are fewer and longer now. */
function together(life: Life, c: Creature, p: Plan): void {
  const o = life.creature(p.about);
  if (o && o !== c && !o.carried && apart(whereNow(o, life.world.now).at, whereNow(c, life.world.now).at) < 2.5) grow(life, c, o.id, 'sit');
}

/** What an idea is about, to stay with it later: whom or what its main step points at, or else the last one it names. */
export const aboutOf = (steps: Step[]): string | undefined => (steps.find((s) => s.main && s.to) ?? steps.findLast((s) => s.to ?? s.about))?.to ?? steps.findLast((s) => s.about)?.about;

// ---- something to see ------------------------------------------------------------------------------------------------

/**
 * Standing or sitting and only looking round is boring to watch for long. So after a few seconds of any stay, whatever is
 * left of it goes into something that can be seen (`busy`, drawn by draw/acts/busy.ts).
 */
const BRIEF = 6;
/** These are something to see for as long as they last, and a sleeper is left to sleep. */
const SEEN = ['hide', 'nap', 'sulk', 'guard', 'busy'];
/** What is near enough to be busy with. */
const NEAR = { thing: 1.5, somebody: 4 };

/** The first step of the plan has a long stay: it is cut short, and something to do takes its place. */
export function occupy(life: Life, c: Creature): void {
  const plan = c.plan!, step = plan.steps[0], stay = step.stay ?? 0;
  // In the old tree sitting a long while is itself what one does there (I32: sits and thinks), so it is left as it is; so is
  // sitting with a sadness (console.ts), which is the point of it.
  const sitsInside = step.do === 'sit' && inTree(whereNow(c, life.world.now).at.x);
  if (!calmness(life.world) || stay <= BRIEF || sitsInside || SEEN.includes(step.do) || plan.idea === 'bed' || plan.idea === 'upset' || plan.idea === 'feels low' || plan.idea === 'wants a name' || plan.idea.startsWith('night')) return;
  // A wait or a look is itself only waiting, so it is left out altogether. Anything else is done first.
  const only = (step.do === 'wait' || step.do === 'look') && !step.main && !step.how && !step.feel;
  const busy = pastime(life, c, [step.to, step.about, plan.about], stay);
  plan.steps.splice(0, 1, ...(only ? [busy] : [{ ...step, stay: 0.5 }, busy]));
}

/** What to do for so long. `ids`: what it has just had to do with, the freshest first. */
export function pastime(life: Life, c: Creature, ids: (string | undefined)[], seconds: number): Step {
  const v = new View(life, c), { luck } = life.world;
  const does = (how: Pastime, to?: string): Step => ({ do: 'busy', how, to, takes: Math.round(seconds) });
  const near = (id: string, most: number) => { const at = life.spotOf(id); return !!at && v.here(id) && apart(at, v.at) < most; };
  const somebody = (id: string) => {
    const o = life.creature(id);
    return id !== c.id && (o ? !o.carried && !asleep(o) : !!life.visitor(id)) && near(id, NEAR.somebody);
  };
  const loose = (id: string) => !!life.thing(id)?.at && !life.thing(id)!.wrapped && near(id, NEAR.thing);
  const hand = v.hand;
  const about = ids.find((id) => id && (somebody(id) || loose(id)));
  if (about && somebody(about)) return does('watch', about);
  if (hand) return does(chance(luck, 0.7) ? 'play' : 'study', hand.id);
  if (about) return does(weighted<Pastime>(luck, [['play', 2], ['tend', 2], ['study', 1]])!, about);
  // Nothing at hand. Rather somebody who is at something, or else something on the spot that needs no thing.
  const lively = livelyNear(life, c).find((o) => somebody(o.id));
  if (lively && chance(luck, 0.6)) return does('watch', lively.id);
  // In the old tree nothing of outside (I32): no building, no tricks; with nothing in its hands it sits a while.
  if (inTree(v.at.x)) return { do: 'sit', stay: Math.round(seconds) };
  const { bounce } = c.record.moves;
  return does(weighted<Pastime>(luck, [['build', 5], ['practise', c.mood.energy * (0.5 + 2 * bounce)]])!);
}

// ---- glances -----------------------------------------------------------------------------------------------------------

/** Is it in the middle of something that is worth keeping? */
export function busy(life: Life, c: Creature): boolean {
  const p = c.plan;
  return !!calmness(life.world) && !!p && !p.idea.startsWith('answers:') && (p.steps.length > 0 || (p.till ?? 0) > life.world.now || atIt(c, life.world.now));
}
/** What is answered with a glance while it is busy. Everything else that asks for an answer ends what it was doing. */
const GLANCED = ['say', 'wave', 'show', 'inspect', 'dance', 'bow', 'comfort', 'bump', 'chase', 'caught', 'something landed', 'leaf on head', 'bubble on nose', 'rain begins', 'snow begins', 'storm begins', 'it clears', 'snowman done', 'snowman blown'];
export const glances = (c: Creature, to: string) => GLANCED.includes(to) && !((to === 'rain begins' || to === 'storm begins') && c.record.mind.bold < 0.35); // somebody who hates it goes
/** Verbs short enough, and in place, so that nothing is lost by them. */
const QUICK = ['look', 'say', 'nod', 'wave', 'laugh', 'refuse', 'think'];
/** The beginning of the answer it would have given: a look, a word. Its plan goes on after it. */
export function glance(answer: Step[], from: string | undefined): Step[] {
  const short = answer.filter((s) => QUICK.includes(s.do)).slice(0, 2).map((s) => ({ ...s, stay: Math.min(s.stay ?? 0, 1), main: undefined }));
  return short.length ? short : [{ do: 'look', to: from, stay: 0.5 }];
}

// ---- one centre at a time --------------------------------------------------------------------------------------------

/** Who else is at something lively in the same part of the place. Settling and calm ideas do not count. */
export function livelyNear(life: Life, c: Creature): Creature[] {
  const w = life.world, area = areaAt(w.place, whereNow(c, w.now).at.x)?.id;
  return w.creatures.filter((o) => {
    const p = o.plan, idea = p && IDEAS[p.idea];
    return o !== c && !o.carried && !asleep(o) && !!idea && !idea.calm && p!.till === undefined && areaAt(w.place, whereNow(o, w.now).at.x)?.id === area;
  });
}
/** So many may be lively at once, in each part of the place. From seven at home on, two. */
export const centres = (w: World) => (w.creatures.length >= 7 ? 2 : 1);
/**
 * How much less or more it feels like an idea while the home has its centre: lively ones hardly, watching much more.
 * `join`: the lively one that it may join, if the idea is done with somebody.
 */
export function besideTheCentre(life: Life, c: Creature): { weigh: (name: string) => number; join?: Creature } {
  const w = life.world, calm = calmness(w);
  const lively = calm ? livelyNear(life, c) : [];
  if (lively.length < centres(w)) return { weigh: () => 1 };
  const less = Math.max(0.05, 1 - 0.85 * Math.min(1, calm));
  return {
    weigh: (name) => (OFTENER[name] ? 1 : name === 'watch them' ? 1 + 3 * Math.min(1, calm) : name === 'tag' || name === 'dance together' || name === 'play beside' ? less * 2.5 : IDEAS[name].calm ? 1 : less),
    join: one(w.luck, lively),
  };
}
