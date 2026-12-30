// Questions to you, and what it keeps of your answers. One line of growing up (docs/reviews/2026-12-28-hearts.md):
//
//   5  it asks, and forgets: an answer is kept for about a day, and mixed up with another one about half the time. It is SEEN
//      TRYING to remember (a hard look, one picture, another, a question mark), and gets it wrong with confidence: you can tap
//      the right one, and being put right delights it.
//   7  it remembers: the last eight answers for good, always right. It acts on them, tells the others, and its presents lean to
//      what you like. Its moment is an old mistake put right by itself. The card lists what it knows about you.
//   9  (later) the same list is what it knows about you when you talk.
//
// A question is the creature at the front with two or three pictures over its head to tap (`asks` of its act, shared/questions.ts):
// things that are in the home, others who live here, or a place or a deed drawn as a sign. About thirty, written here by hand. No
// typing and no model. One a day at most from each, and not every day (ASKS_ON), and never while your hand is busy with somebody
// else.
import type { Choice, Known, Open } from '../shared/questions.ts';
import type { Answer } from '../shared/messages.ts';
import { OWNER } from '../shared/together.ts';
import { SHOP } from '../shared/shop.ts';
import { SHELF } from '../shared/furniture.ts';
import type { Aim } from '../shared/messages.ts';
import { SIGN } from './called.ts';
import { grow, yourHearts } from './bonds.ts';
import { asleep, hatching } from './life.ts';
import type { Life } from './life.ts';
import { chance, dice, one, roll } from './luck.ts';
import { DAY, HOUR, dayOf } from './state.ts';
import type { Creature, Step, World } from './state.ts';
import { blur } from './words.ts';
import { apart } from './walk.ts';
import { View } from './ideas/view.ts';
import { front } from './ideas/steps.ts';

/** From this heart it asks; from this one it remembers (and, until then, it forgets). */
export const ASKS_FROM = 5, REMEMBERS_FROM = 7;
/**
 * One question a day at most (a day of the home, from 4 in the morning), and on a day it may ask at all: so many days are
 * like that. Which days is decided by dice of its own from its name and the day, so nothing has to be saved for it.
 */
const ASKS_ON = 0.6;
/** Before heart 7 an answer is kept so long, and recalled wrong so often. */
const KEPT = DAY, MIXED_UP = 0.5;
/** From heart 7 it keeps so many answers, for good (the newest). */
const KEEPS = 8;
/** It fetches a thing to hold up only from so near (metres): a long walk would hide what it is trying to say. */
const NEAR = 3.5;
/** How long the pictures stand over its head (seconds), and how long the card still offers the question after that. */
const ASKING = 24, STILL_OPEN = HOUR;

// ---- the questions ---------------------------------------------------------------------------------------------------------

/**
 * `kind`: what the pictures are. `me`: others and itself. `knows`: what the card says once it remembers ({it}: the answer).
 * `says`: what it says when it recalls it ({IT}: the answer, said loudly). Written as a creature speaks: short, a little wrong.
 */
type Kind = 'thing' | 'food' | 'place' | 'deed' | 'who' | 'me';
type Question = { id: string; words: string; kind: Kind; knows: string; says: string };
const q = (id: string, kind: Kind, words: string, knows: string, says: string): Question => ({ id, kind, words, knows, says });
export const QUESTIONS: Question[] = [
  q('like', 'thing', 'you like which?', 'likes the {it}', 'you like {IT}'),
  q('best-thing', 'thing', 'which one is best?', 'thinks the {it} is best', '{IT} is best. you said'),
  q('want', 'thing', 'you want which?', 'would like the {it}', 'you want {IT}'),
  q('pretty', 'thing', 'which is pretty?', 'finds the {it} pretty', '{IT} is pretty, you said'),
  q('keep', 'thing', 'you keep which one?', 'would keep the {it}', 'you keep {IT}'),
  q('hug-thing', 'thing', 'which you hug?', 'would hug the {it}', 'you hug {IT}. hee'),
  q('eat', 'food', 'you eat which?', 'likes to eat {it}', 'you eat {IT}'),
  q('yum', 'food', 'which is yummy?', 'thinks {it} is yummy', '{IT} is yummy for you'),
  q('share', 'food', 'we share which?', 'would share {it}', 'we share {IT}'),
  q('go', 'place', 'where you go?', 'goes to {it}', 'you go to {IT}'),
  q('sit', 'place', 'where you sit?', 'likes to sit at {it}', 'you sit at {IT}'),
  q('best-place', 'place', 'best place is where?', 'likes {it} best', '{IT}. your best place'),
  q('hide', 'place', 'where you hide?', 'would hide at {it}', 'you hide at {IT}'),
  q('sleep', 'place', 'where you sleep?', 'would sleep at {it}', 'you sleep at {IT}'),
  q('do', 'deed', 'what you like to do?', 'likes {it}', 'you like {IT}'),
  q('fun', 'deed', 'what is fun?', 'thinks {it} is fun', '{IT} is fun for you'),
  q('morning', 'deed', 'what you do in morning?', 'likes {it} in the morning', 'morning is {IT}'),
  q('rain', 'deed', 'what you do when rain?', 'likes {it} in the rain', 'rain is {IT} time'),
  q('silly', 'who', 'who is silly?', 'thinks {it} is silly', '{IT} is silly'),
  q('fast', 'who', 'who is fast?', 'thinks {it} is fast', '{IT} is fast'),
  q('loud', 'who', 'who is loud?', 'thinks {it} is loud', '{IT} is loud. hee'),
  q('brave', 'who', 'who is brave?', 'thinks {it} is brave', '{IT} is brave'),
  q('sleepy', 'who', 'who sleeps most?', 'thinks {it} sleeps most', '{IT} sleeps most'),
  q('funny', 'who', 'who is funny?', 'thinks {it} is funny', '{IT} is funny'),
  q('maker', 'who', 'who makes best things?', 'likes what {it} makes', '{IT} makes best things'),
  q('most', 'me', 'who you like most?', 'likes {it} most', 'you like {IT} most'),
  q('sings', 'me', 'who sings best?', 'thinks {it} sings best', '{IT} sings best'),
  q('prettiest', 'me', 'who is prettiest?', 'thinks {it} is prettiest', '{IT} is prettiest'),
  q('friend', 'me', 'who is your friend?', 'is friends with {it}', '{IT} is your friend'),
];
export const questionOf = (id: string) => QUESTIONS.find((x) => x.id === id);

/** Deeds that can be shown as a sign, and what they are called. */
const DEEDS: Partial<Record<NonNullable<Aim['sign']>, string>> = { dance: 'dancing', make: 'making things', eat: 'eating', sit: 'sitting still', bath: 'baths', play: 'playing', love: 'hugs', hide: 'hiding', stroll: 'walks', bed: 'naps' };
/** Places, by the sign their kind is drawn with. */
const PLACES: Record<string, NonNullable<Aim['sign']>> = { water: 'water', view: 'view', play: 'play', sleep: 'bed', nest: 'nest', shop: 'shop', bath: 'bath', hide: 'hide', shelf: 'shelf' };

// ---- what it keeps -----------------------------------------------------------------------------------------------------------

/** An answer: which question, what you tapped, what else there was to tap, when, and how often it has got it wrong since. */
export type Kept = { q: string; pick: Choice; of: Choice[]; at: number; wrong: number };
/** A question it has asked and you have not answered yet. `guess`: it was trying to remember, and thought this. */
export type Asking = { asked: number; q: string; words: string; options: Choice[]; guess?: number; since: number };

const whole = (c: Creature) => Math.floor(yourHearts(c));
export const asks = (c: Creature) => whole(c) >= ASKS_FROM;
export const remembers = (c: Creature) => whole(c) >= REMEMBERS_FROM;
/** What it can still call up now: before heart 7 only what is fresh, from 7 everything it keeps. */
export function inMind(c: Creature, now: number): Kept[] {
  const all = c.answers ?? [];
  return remembers(c) ? all.slice(-KEEPS) : all.filter((a) => now - a.at < KEPT);
}
const same = (a: Choice, b: Choice) => (a.id ?? a.sign) === (b.id ?? b.sign);

/** The name of a picture, as a creature says it: a thing's short name, a place in a few words, a deed, somebody's name. */
export function nameOf(life: Life, c: Creature, x: Choice, loud = false): string {
  const point = x.id ? life.world.place.points.find((p) => p.id === x.id) : undefined;
  let name: string;
  if (x.id === c.id) name = loud ? 'ME' : c.record.name;
  else if (point) name = point.text.split(/[,;(]/)[0].trim();
  else if (x.id) name = life.creature(x.id) ? life.nameOf(x.id, false)! : (life.nameOf(x.id, false) ?? 'it').toLowerCase();
  else name = DEEDS[x.sign!] ?? x.sign!;
  if (!loud || x.id === c.id) return name;
  // A thing is said by its last word ("very good rock": ROCK), somebody by name; both loudly.
  const short = life.creature(x.id) || point || !x.id ? name : name.toLowerCase().split(/ (?:of|for|to|with|without) /)[0].split(' ').at(-1)!;
  return short.toUpperCase();
}
export const fill = (line: string, it: string, IT: string) => line.replaceAll('{it}', it).replaceAll('{IT}', IT);

// ---- choosing a question, and its pictures ---------------------------------------------------------------------------------

/** Two or three different ones, at random. */
function some<T>(life: Life, all: T[], key: (x: T) => string, most = 3): T[] {
  const left = [...new Map(all.map((x) => [key(x), x])).values()], out: T[] = [];
  while (left.length && out.length < most) out.push(left.splice(Math.floor(roll(life.world.luck) * left.length), 1)[0]);
  return out;
}
/** The pictures for a question in this home now, or null if there are not two. */
function picturesFor(life: Life, c: Creature, kind: Kind): Choice[] | null {
  const w = life.world, seen = (t: World['things'][number]) => !t.wrapped && (!!t.at || t.in === SHELF || t.in === SHOP);
  const others = w.creatures.filter((o) => o !== c && !hatching(o, w.now));
  let out: Choice[] = [];
  if (kind === 'thing') out = some(life, w.things.filter((t) => seen(t) && !t.record.food), (t) => t.record.name).map((t) => ({ id: t.id }));
  if (kind === 'food') out = some(life, w.things.filter((t) => seen(t) && t.record.food), (t) => t.record.name).map((t) => ({ id: t.id }));
  if (kind === 'place') out = some(life, w.place.points.filter((p) => PLACES[p.kind]), (p) => PLACES[p.kind]).map((p) => ({ id: p.id, sign: PLACES[p.kind] }));
  if (kind === 'deed') out = some(life, Object.keys(DEEDS) as NonNullable<Aim['sign']>[], (s) => s).map((sign) => ({ sign }));
  if (kind === 'who') out = some(life, others, (o) => o.id).map((o) => ({ id: o.id }));
  if (kind === 'me') out = [{ id: c.id }, ...some(life, others, (o) => o.id, 2).map((o) => ({ id: o.id }))].sort(() => (chance(w.luck, 0.5) ? 1 : -1));
  return out.length >= 2 ? out : null;
}
/** May it ask now at all: its hearts, how many this week, and nobody else is asking or in your hand. */
export function mayAsk(life: Life, c: Creature, any = false): boolean {
  const w = life.world, today = dayOf(w.now, w.offset), last = c.asked?.at(-1);
  if (!asks(c) || !w.owner.watching) return false;
  if (!any && ((last !== undefined && dayOf(last, w.offset) === today) || !asksOn(c, today))) return false;
  return !handBusy(life, c);
}
/** Is this one of the days it may ask you something? */
export const asksOn = (c: Creature, day: number) => dice(`${c.id} asks ${day}`)() < ASKS_ON;
/** Your hand is busy with somebody else, or another one is asking you something: then it does not ask. */
export function handBusy(life: Life, c: Creature): boolean {
  const w = life.world;
  return w.creatures.some((o) => o !== c && (o.carried || o.enjoys || (o.asking && o.act?.act === o.asking.asked && o.act.ends > w.now)));
}
/** A question it has not been answered, or has forgotten the answer to; null if there is none for this home. */
export function pickQuestion(life: Life, c: Creature): { question: Question; options: Choice[] } | null {
  const known = new Set(inMind(c, life.world.now).map((a) => a.q)), lastly = c.answers?.at(-1)?.q;
  const able = QUESTIONS.filter((x) => !known.has(x.id) && x.id !== lastly).map((question) => ({ question, options: picturesFor(life, c, question.kind) })).filter((x) => x.options);
  return able.length ? (one(life.world.luck, able) as { question: Question; options: Choice[] }) : null;
}

// ---- the steps ---------------------------------------------------------------------------------------------------------------

/** It comes to the front, looks at you, and asks; the pictures stand over its head (`asks`) until you tap one or it gives up. */
export function askSteps(v: View, question: Question, options: Choice[]): Step[] {
  return [
    v.go(front(v, true), 'bouncy'),
    { do: 'look', stay: 0.8, ...v.feel('curious') },
    { do: 'look', words: blur(v.luck, question.words, 0.45), asks: { options }, question: question.id, takes: ASKING, main: true, ...v.feel('curious') },
    { do: 'look', stay: 1, ...v.feel('calm') },
    ...v.say('noAnswer', undefined, 0.8),
  ];
}
/**
 * Before heart 7: it tries to remember. A hard look, one picture, another, a question mark over the one it settles on, and then
 * it says it with confidence; half the time it is the wrong one. A thing that lies about it fetches and holds up. Then the
 * pictures stand over its head with its guess: tap it for yes, or the right one.
 */
export function tryingSteps(v: View, kept: Kept): Step[] {
  const question = questionOf(kept.q)!, others = kept.of.filter((x) => !same(x, kept.pick));
  const wrong = others.length && v.chance(MIXED_UP), guess = wrong ? v.one(...others) : kept.pick;
  const shown = [...kept.of], at = shown.findIndex((x) => same(x, guess));
  const thought = (x: Choice, mark?: 'ask'): Step[] => (x.id && !v.w.place.points.some((p) => p.id === x.id) ? [{ do: 'think', about: x.id, mark }] : []);
  const t = guess.id ? v.life.thing(guess.id) : undefined, fetch = t?.at && !t.record.food && v.here(t.id) && !v.hand && apart(t.at, v.at) < NEAR;
  return [
    v.go(front(v, true)),
    { do: 'look', how: 'hard', stay: 0.6, ...v.feel('curious') },
    ...thought(v.one(...kept.of)),
    ...thought(v.one(...others, kept.pick)),
    ...thought(guess, 'ask'),
    ...(fetch ? [{ do: 'take', to: t!.id, how: 'hurried' } as Step, v.go(front(v, true))] : []),
    { do: 'say', words: blur(v.luck, fill(question.says, nameOf(v.life, v.me, guess), nameOf(v.life, v.me, guess, true)), 0.4), ...(guess.id && thought(guess).length ? { about: guess.id, mark: 'love' } : {}), ...v.feel('proud') },
    { do: 'look', words: blur(v.luck, v.one('yes?', 'right?', 'I remember. yes?'), 0.4), asks: { options: shown, guess: at }, question: kept.q, takes: ASKING - 6, main: true, ...v.feel('proud') },
    ...(fetch ? [{ do: 'put' } as Step] : []),
  ];
}
/**
 * From heart 7, after it has got one right: "right?", with the pictures over its head and its answer marked, so that you can
 * say yes with a tap (I43) and it is pleased ('right' in `reaction`). Not a question: it does not count towards the day's.
 * A shorter wait than a question's: it knows already.
 */
function rightStep(v: View, kept: Kept): Step {
  const at = kept.of.findIndex((x) => same(x, kept.pick));
  return { do: 'look', words: blur(v.luck, v.one('right?', 'yes? I remember', 'I know it. right?'), 0.4), asks: { options: [...kept.of], guess: at }, question: kept.q, takes: ASKING - 10, ...v.feel('proud') };
}
/** From heart 7: it gets it right, does something about it, and asks you to say it is right. */
export function usesSteps(v: View, kept: Kept): Step[] {
  return [...doesIt(v, kept), rightStep(v, kept)];
}
function doesIt(v: View, kept: Kept): Step[] {
  const question = questionOf(kept.q)!, it = nameOf(v.life, v.me, kept.pick), IT = nameOf(v.life, v.me, kept.pick, true);
  const said: Step = { do: 'say', words: blur(v.luck, fill(question.says, it, IT), 0.5), ...(kept.pick.id && !isPoint(v, kept.pick) && { about: kept.pick.id, mark: 'love' as const }), main: true, ...v.feel('proud') };
  const t = kept.pick.id ? v.life.thing(kept.pick.id) : undefined, o = kept.pick.id ? v.life.creature(kept.pick.id) : undefined;
  // A thing you like, lying about: it brings it to the front and shows you, as if you had not seen it before.
  if (t?.at && !t.record.food && v.here(t.id) && !v.hand && apart(t.at, v.at) < NEAR) return [{ do: 'take', to: t.id }, v.go(front(v, true), 'bouncy'), { do: 'look', stay: 0.6 }, said, { do: 'hop', ...v.feel('joy') }, { do: 'put' }, { do: 'look', stay: 2 }];
  // A place: it goes there, and looks back at you.
  if (isPoint(v, kept.pick) && v.here(kept.pick.id)) return [v.go(kept.pick.id!), { do: 'look', stay: 0.8 }, said, { do: 'wave', ...v.feel('happy') }];
  // Somebody: it goes to them and laughs; you said so.
  if (o && o !== v.me && v.others.includes(o)) return [{ do: 'go', to: o.id }, { do: 'look', to: o.id, stay: 0.6 }, { do: 'laugh', ...v.feel('joy') }, { do: 'look', stay: 0.5 }, said];
  // A deed: it does it, for you.
  const deed: Step | undefined = kept.pick.sign === 'dance' ? { do: 'dance', ...v.feel('joy') } : kept.pick.sign === 'play' ? { do: 'hop', ...v.feel('joy') } : kept.pick.sign === 'sit' || kept.pick.sign === 'bed' ? { do: 'sit', stay: 4 } : undefined;
  return [v.go(front(v, true)), { do: 'look', stay: 0.6 }, said, ...(deed ? [deed] : [{ do: 'nod', ...v.feel('happy') } as Step]), { do: 'look', stay: 2, ...v.feel('love') }];
}
export const isPoint = (v: View, x: Choice) => !!x.id && v.w.place.points.some((p) => p.id === x.id);
/** What it calls you when it tells the others: your name if you have told it one (only a sign, filled in on your own page). */
export const you = (w: World) => (w.settings.world.callsYou ? SIGN : 'the big one');

// ---- your answer -------------------------------------------------------------------------------------------------------------

/** The act with the pictures has begun (acts.ts): from now on it waits for your answer, on the screen and then on its card. */
export function asked(life: Life, c: Creature, step: Step, act: number, words: string): void {
  if (!step.asks || !step.question) return;
  c.asking = { asked: act, q: step.question, words, options: step.asks.options, ...(step.asks.guess !== undefined && { guess: step.asks.guess }), since: life.world.now };
  if (step.asks.guess === undefined) c.asked = [...(c.asked ?? []).filter((at) => life.world.now - at < 7 * DAY), life.world.now];
}

/** You tapped one of its pictures, over its head or on its card. */
export function answer(life: Life, who: string, act: number, pick: number): Answer {
  const c = life.creature(who), w = life.world, open = c?.asking;
  if (!c) return { ok: false, why: 'nobody here is called that', lines: [] };
  if (!open || open.asked !== act || w.now - open.since > STILL_OPEN) return { ok: false, why: 'it is not asking that any more', lines: [] };
  const chosen = open.options[pick];
  if (!chosen) return { ok: false, why: 'that was not one of its pictures', lines: [] };
  delete c.asking;
  const all = (c.answers ??= []), had = all.find((a) => a.q === open.q);
  let how: 'answered' | 'right' | 'put right' = 'answered';
  if (open.guess !== undefined && had) {
    how = pick === open.guess ? 'right' : 'put right';
    if (how === 'put right') had.wrong++;
    Object.assign(had, { pick: chosen, at: w.now });
  } else c.answers = [...all.filter((a) => a.q !== open.q), { q: open.q, pick: chosen, of: open.options, at: w.now, wrong: 0 }].slice(-24);
  grow(life, c, OWNER, 'answered');
  c.mood.joy = Math.min(1, c.mood.joy + 0.15);
  if (!asleep(c) && !c.carried && !w.playing?.cast.includes(c.id) && !w.farewell && !w.opening) {
    c.plan = { idea: HEARD, steps: reaction(new View(life, c), chosen, how) };
    c.owed = null;
    c.freeAt = Math.min(c.freeAt, w.now + 300);
  }
  return { ok: true, lines: [] };
}
/** Its plan after your answer: nothing else breaks into it (habits.ts). */
export const HEARD = 'heard your answer';
function reaction(v: View, x: Choice, how: 'answered' | 'right' | 'put right'): Step[] {
  const it = nameOf(v.life, v.me, x, true), seen = x.id && !isPoint(v, x) ? { about: x.id } : {};
  if (x.id === v.me.id) return [{ do: 'look', stay: 0.5, ...v.feel('surprised') }, { do: 'say', words: blur(v.luck, v.one('ME?!', 'me! me!', 'oh! ME'), 0.5), ...v.feel('joy') }, { do: 'dance', ...v.feel('joy') }, { do: 'look', stay: 2, ...v.feel('love') }];
  if (how === 'right') return [{ do: 'hop', ...v.feel('proud') }, { do: 'say', words: blur(v.luck, v.one('I knew it!', 'yes! I am so good', 'I remember things!'), 0.45), ...v.feel('proud') }, { do: 'dance', ...v.feel('joy') }];
  if (how === 'put right') return [
    { do: 'look', how: 'hard', stay: 0.5, ...v.feel('surprised') },
    ...(Object.keys(seen).length ? [{ do: 'think', ...seen, mark: 'wow' } as Step] : []),
    { do: 'say', words: blur(v.luck, `${it}! ${v.one('oh. ', 'of course. ', 'hee. ')}${it}`, 0.45), ...v.feel('joy') },
    { do: 'laugh', ...v.feel('joy') }, { do: 'hop', ...v.feel('joy') },
  ];
  return [{ do: 'look', stay: 0.4, ...v.feel('joy') }, ...(Object.keys(seen).length ? [{ do: 'think', ...seen, mark: 'love' } as Step] : []), { do: 'say', words: blur(v.luck, `${it}! ${v.one('good', 'oh', 'I keep it', 'yes yes')}`, 0.45), ...v.feel('happy') }, { do: 'nod', ...v.feel('happy') }];
}

// ---- the moment of heart 7, presents, and the card ----------------------------------------------------------------------------

/** The moment of 7: it gets one old answer right at last, by itself, and is very proud. Rather one it got wrong before. */
export function rightAtLast(life: Life, c: Creature): Step[] {
  const all = c.answers ?? [];
  if (!all.length) return [];
  const kept = [...all].sort((a, b) => b.wrong - a.wrong || b.at - a.at)[0], question = questionOf(kept.q)!, v = new View(life, c);
  const wrong = kept.of.find((x) => !same(x, kept.pick)), seen = (x: Choice) => !!x.id && !isPoint(v, x);
  return [
    { do: 'look', how: 'hard', stay: 0.6, ...v.feel('curious') },
    ...(wrong && seen(wrong) ? [{ do: 'think', about: wrong.id, mark: 'no' } as Step] : []),
    ...(seen(kept.pick) ? [{ do: 'think', about: kept.pick.id, mark: 'wow' } as Step] : []),
    { do: 'say', words: blur(v.luck, `${fill(question.says, nameOf(life, c, kept.pick), nameOf(life, c, kept.pick, true))}! I remember`, 0.55).slice(0, 60), ...(seen(kept.pick) && { about: kept.pick.id }), ...v.feel('proud') },
    { do: 'dance', ...v.feel('proud') }, rightStep(v, kept),
  ];
}
/** The moment of 5: then its first question, whatever the week has been. Empty if nothing in this home can be asked about. */
export function firstQuestion(life: Life, c: Creature): Step[] {
  const found = pickQuestion(life, c);
  return found ? askSteps(new View(life, c), found.question, found.options).slice(1) : [];
}
/** A thing it knows you like, from heart 7: what it makes for you leans to it (baskets.ts). */
export function likedThing(life: Life, c: Creature): string | undefined {
  if (!remembers(c)) return undefined;
  const liked = inMind(c, life.world.now).filter((a) => questionOf(a.q)?.kind === 'thing' && a.pick.id && life.thing(a.pick.id));
  return liked.length ? one(life.world.luck, liked).pick.id : undefined;
}
/** Does it know that you like this thing? */
export const knowsYouLike = (life: Life, c: Creature, id: string): boolean => remembers(c) && inMind(c, life.world.now).some((a) => questionOf(a.q)?.kind === 'thing' && a.pick.id === id);
/** What the card lists: from heart 7, what it knows about you, the newest first. */
export function knowsNow(life: Life, c: Creature): Known[] {
  if (!remembers(c)) return [];
  return inMind(c, life.world.now).reverse().map((a) => ({ text: fill(questionOf(a.q)?.knows ?? '', nameOf(life, c, a.pick), '').slice(0, 60), ...(a.pick.id && { about: a.pick.id }), ...(a.pick.sign && { sign: a.pick.sign }) }));
}
/** A question still waiting for your answer, for its card. Its pictures must still be there. */
export function openNow(life: Life, c: Creature): Open | undefined {
  const a = c.asking;
  if (!a || life.world.now - a.since > STILL_OPEN) return undefined;
  const there = (x: Choice) => !x.id || !!life.creature(x.id) || !!life.thing(x.id) || life.world.place.points.some((p) => p.id === x.id);
  return a.options.every(there) ? { asked: a.asked, words: a.words.slice(0, 60), options: a.options } : undefined;
}
