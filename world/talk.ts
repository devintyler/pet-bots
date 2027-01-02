// Talking at nine hearts (docs/reviews/2026-12-30-talking.md): you type a line on its card, it tilts its head and hums while it
// thinks, and then answers out loud, in a bubble and its babble. A model writes the answer (mind/talk.ts); here code decides what of
// it is said, done and kept:
//   - what it says is cut only past 18 words, written actions ("*hums softly*") are taken out (and become a movement where one
//     fits), and it is made imperfect by the same rules as every line (`blur`);
//   - a line it made up says "i tink" so that one knows; it is marked, never sent back as the talk so far, and nothing of it is kept;
//   - a fact about you is kept only if it looks like one (short, no long numbers, no @, not what you just asked, not known yet);
//     twelve at most, the oldest dropped; they show on its card under "Knows about you";
//   - 1000 lines a day for the whole home. When they are used up, calls are paused, or the day's money is gone, it babbles and shows
//     what it is thinking of, and the card says "Tired of words today".
// What you type, what it says and keeps are only for the owner's pages (called.ts); your name is a sign in all of them.
import type { Answer } from '../shared/messages.ts';
import { FACT_LETTERS, TALK_FACTS, TALK_FROM, TALK_LINES, TALK_SAID } from '../shared/talk.ts';
import type { TalkLine, TalkNow } from '../shared/talk.ts';
import { TREE } from '../shared/tree.ts';
import { OWNER } from '../shared/together.ts';
import { areaAt } from '../shared/place.ts';
import type { OnMind } from '../shared/mind.ts';
import type { TalkMoment } from '../mind/prompts/talk.ts';
import type { TalkAnswer, Talked } from '../mind/talk.ts';
import { APPROVED } from '../mind/prompts/approved.ts';
import { begin } from './acts.ts';
import { unpacks } from './baskets.ts';
import { grow, yourHearts } from './bonds.ts';
import { SIGN, hide } from './called.ts';
import { asleep, hatching, hourAt, walking, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { hasBath } from './care.ts';
import { waitsForIt } from './forms.ts';
import { seesThrough } from './habits.ts';
import { mindOf } from './mind.ts';
import { restOf } from './pace.ts';
import { knowsNow } from './questions.ts';
import { MINUTE, SECOND } from './state.ts';
import type { Creature, Step } from './state.ts';
import { free } from './touched.ts';
import { ceremonyOn } from './ceremony.ts';
import { roomOf } from './tree.ts';
import { blur, mutter } from './words.ts';
import { apart } from './walk.ts';

/** The plan of its answer to you, which nothing but you breaks into (habits.ts). */
export const TALKS = 'answers: talk';
/** The same when no words came, or none are left today: it babbles. */
export const BABBLES = 'answers: babble';
/** Lines for the whole home in a day of the wall clock. */
export const TALK_PER_DAY = 1000;
/** After so long without a line the visit is over: its lines are gone, and are not sent again. */
export const VISIT = 10 * MINUTE;
/** Code cuts what it says only past this many words (about twelve is asked for). */
export const MOST_WORDS = 18;
/** Letters in one bubble (shared/messages.ts, an act's `words`): a longer answer is said in two or three. */
const BUBBLE = 60;
/** How well they speak when they talk with you: a little better than in passing (0.35), for they try hard at nine hearts. */
export const TALK_SKILL = 0.5;
/** It thinks at most so long; the model gives up a little earlier (mind/talk.ts). */
const THINKS = 22 * SECOND;
/** Words that say it is only a guess, a dream or a fib. */
const UNSURE = /\b(i|me) (think|tink|fink|fínk)\b/i;
/** Actions written in stars or brackets, and the movement that some of them stand for. */
const ACTION = /\*[^*]{1,40}\*|\([^()]{1,40}\)|\[[^\]]{1,40}\]/g;
const MOVES: [RegExp, TalkAnswer['does']][] = [[/hop|jump|bounce/, 'hop'], [/nod/, 'nod'], [/laugh|giggle|chuckle/, 'laugh'], [/hide|blush|shy|peek/, 'shy'], [/show|hold.*up/, 'show']];

const yes: Answer = { ok: true, lines: [] };
const no = (why: string): Answer => ({ ok: false, why, lines: [] });

/** The day of the wall clock, as the spending log counts it. */
const dayOf = (life: Life) => new Date(life.world.now + life.world.offset * MINUTE).toISOString().slice(0, 10);
const talked = (life: Life) => (life.world.talked?.day === dayOf(life) ? life.world.talked : { day: dayOf(life), lines: 0 });
/** No more answers today: the lines are used up, calls are paused, or a line found no money left today. */
export const tiredToday = (life: Life): boolean => {
  const t = talked(life);
  return t.lines >= TALK_PER_DAY || !!t.tired || life.world.settings.money.paused;
};
export const talksWith = (c: Creature): boolean => yourHearts(c) >= TALK_FROM;
/** This visit's lines: none after ten quiet minutes. */
const visit = (life: Life, c: Creature): TalkLine[] => (c.talk && life.world.now - c.talk.at < VISIT ? c.talk.lines : []);

/** What its card shows. Your name is still the sign here: called.ts fills it in for your page alone. */
export function talkNow(life: Life, c: Creature): TalkNow {
  return { who: c.id, lines: visit(life, c), facts: c.talk?.facts ?? [], waiting: !!c.talk?.waits, tired: tiredToday(life) };
}
/** Everybody who can be talked with, for the welcome and for news when something has changed. */
export const talksNow = (life: Life): TalkNow[] => life.world.creatures.filter(talksWith).slice(0, 12).map((c) => talkNow(life, c));

/**
 * You have typed a line to `who`. The answer for the page comes at once; if a model is to be asked, `asks` is what it is told (the
 * server asks, and hands what comes back to `answered`). Tired, it babbles at once, and nothing is asked.
 */
export function talk(life: Life, who: string, typed: string): { answer: Answer; asks?: TalkMoment } {
  const w = life.world, c = life.creature(who), words = typed.replace(/\s+/g, ' ').trim();
  if (!c) return { answer: no('nobody here is called that') };
  if (!talksWith(c)) return { answer: no('it does not talk with you yet: that comes with nine hearts') };
  if (!words) return { answer: no('Type something first.') };
  if (asleep(c)) return { answer: no('it is asleep') };
  if (hatching(c, w.now) || w.farewell || ceremonyOn(w)) return { answer: no('it cannot answer just now') };
  if (c.talk?.waits && w.now - c.talk.waits < THINKS + 5 * SECOND) return { answer: no('it is still thinking about the last one') };
  const t = (c.talk ??= { facts: [], lines: [], at: w.now });
  t.lines = [...visit(life, c), { you: true, words: hide(words, w.called) }].slice(-TALK_LINES);
  t.at = w.now;
  grow(life, c, OWNER, 'spoke');
  if (tiredToday(life)) {
    babbles(life, c);
    return { answer: yes };
  }
  w.talked = { ...talked(life), lines: talked(life).lines + 1 };
  t.waits = w.now;
  thinks(life, c);
  return { answer: yes, asks: momentOf(life, c, words) };
}

/** The answer has come, or nothing usable has. `asked`: when your line was sent, so that a late answer to an old line is known. */
export function answered(life: Life, who: string, asked: number, talked: Talked): void {
  const w = life.world, c = life.creature(who);
  if (!c?.talk || c.talk.waits !== asked) return; // it has said goodbye meanwhile, or this is an old answer
  delete c.talk.waits;
  c.talk.at = w.now;
  if ('none' in talked) {
    if (talked.none === 'money') w.talked = { ...(w.talked?.day === dayOf(life) ? w.talked : { day: dayOf(life), lines: 0 }), tired: true };
    return babbles(life, c);
  }
  const { says, does, unsure } = sayable(talked.answer);
  const said = blur(w.luck, hide(says, w.called), TALK_SKILL).slice(0, TALK_SAID);
  c.talk.lines = [...visit(life, c), { you: false, words: said, ...(unsure && { unsure: true }) }].slice(-TALK_LINES);
  const typed = [...c.talk.lines].reverse().find((l) => l.you)?.words ?? '';
  const fact = unsure ? null : factOf(talked.answer.keep, typed, [...c.talk.facts, ...knowsNow(life, c).map((k) => k.text)], w.called);
  if (fact) c.talk.facts = [...c.talk.facts, fact].slice(-TALK_FACTS);
  const holds = !!life.held(c), move = does === 'show' && !holds ? 'nothing' : does;
  owes(life, c, [
    ...(move !== 'nothing' ? [{ do: move, feel: talked.answer.feel } as Step] : []),
    ...bubbles(said).map((words, i): Step => ({ do: 'say', words, yours: true, ...(i === 0 && { main: true, feel: talked.answer.feel }), ...(i > 0 && { takes: Math.max(1.4, words.length * 0.075) }) })),
  ]);
}

/** What it says, as code lets it: actions in stars taken out (a movement where one fits), made-up lines marked, cut past 18 words. */
export function sayable(a: TalkAnswer): { says: string; does: TalkAnswer['does']; unsure: boolean } {
  let does = a.does;
  for (const action of a.says.match(ACTION) ?? []) {
    const fits = MOVES.find(([words]) => words.test(action.toLowerCase()));
    if (fits && does === 'nothing') does = fits[1];
  }
  let says = a.says.replace(ACTION, ' ').replace(/[*_~`#<>{}\\]/g, '').replace(/\s+([.,!?])/g, '$1').replace(/\s+/g, ' ').trim();
  const unsure = a.madeUp || UNSURE.test(says);
  if (a.madeUp && !UNSURE.test(says)) says = `i tink ${says.charAt(0).toLowerCase()}${says.slice(1)}`; // so that one knows
  const all = says.split(' ');
  if (all.length > MOST_WORDS) says = `${all.slice(0, MOST_WORDS).join(' ').replace(/[,;:]$/, '')}…`;
  return { says: says || '…', does, unsure };
}

/** A fact to keep, or null. At most 8 words, no long numbers (a phone number), no @, not your line, nothing it knows already. */
export function factOf(keep: string, typed: string, known: readonly string[], called: readonly string[]): string | null {
  const plain = keep.replace(/\s+/g, ' ').replace(/^[-–•\s]+|[.!\s]+$/g, '').trim();
  if (!plain || plain.split(' ').length > 8 || /\d{4,}/.test(plain.replace(/[\s-]/g, '')) || /[@<>{}\\]|https?:|www\./i.test(plain)) return null;
  const same = (a: string, b: string) => a.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim() === b.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim();
  if (same(plain, typed.replaceAll(SIGN, '')) || known.some((k) => same(k, plain))) return null;
  return hide(plain, called).slice(0, FACT_LETTERS);
}

/** Bubbles of at most 60 letters, at a full stop where one fits, else between words; three at most. */
export function bubbles(said: string): string[] {
  const out: string[] = [];
  let rest = said.trim();
  while (rest && out.length < 3) {
    if (rest.length <= BUBBLE) {
      out.push(rest);
      break;
    }
    const head = rest.slice(0, BUBBLE + 1), stop = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '));
    const cut = stop >= 8 ? stop + 1 : head.lastIndexOf(' ') > 0 ? head.lastIndexOf(' ') : BUBBLE;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  return out;
}

// ---- what it does -------------------------------------------------------------------------------------------------

/** It tilts its head and hums ("hmm" in a thought bubble) while it waits for the answer. Busy, held or in a scene: it thinks when it answers. */
function thinks(life: Life, c: Creature): void {
  if (!free(life, c) || midway(life, c)) return;
  begin(life, c, { do: 'think', words: HMM, feel: 'curious', takes: THINKS / SECOND });
  Object.assign(c, { plan: null, owed: null });
}
/** No words today, or none came: it babbles a little, and shows what it is thinking of. */
function babbles(life: Life, c: Creature): void {
  const w = life.world, mind = mindOf(life, c), about = mind?.of && (life.creature(mind.of) || life.thing(mind.of)) ? mind.of : undefined;
  owes(life, c, [
    ...(about ? [{ do: 'think', about, mark: mind?.mark ?? 'love', feel: 'curious', takes: 2.4 } as Step] : []),
    { do: 'say', words: mutter(w.luck, 'heard', undefined, 0.2), feel: 'happy', yours: true, main: true },
  ], BABBLES);
}

// ---- saying it out loud (I47) -------------------------------------------------------------------------------------
// The answer is said whatever it was doing: it stops, turns to you, and if you did not see it think, it thinks a moment first.
//   - doing something of its own (a walk, carrying a thing home, playing in its room): that is dropped, as when you speak to
//     it (saying.ts). A thing that is just changing hands lands first, or it would stay in the air;
//   - something that is seen through (its heart moment, a game with you, being upset, a friend consoling it): the answer comes
//     first, and then it goes on with that;
//   - in a scene: the scene waits while it turns to you and says it, the others look at it, and then the scene goes on; a beat
//     it was walking in is played again;
//   - in your hand: it says it there, without moving about;
//   - asleep: it is let sleep. Changing, coming out of its egg, at a goodbye, at an egg's opening, in the bath or unpacking a
//     wish: it waits until that is over. Either way, it says it then, if that is within three minutes (`OWES_FOR`); the card
//     has the answer in any case.

/** An answer it could not say yet is said when it can, within so long; later than that only the card has it. */
export const OWES_FOR = 3 * MINUTE;
/** The thought bubble while it thinks about your words. */
const HMM = 'hmm…';
/** Moves that are left out in your hand. */
const IN_HAND: readonly string[] = ['think', 'say', 'nod', 'laugh', 'shy'];

/** It is in the middle of an act after which something comes (a thing changing hands): that is let finish first. */
const midway = (life: Life, c: Creature): boolean =>
  !!c.act && c.act.ends > life.world.now && life.world.later.some((l) => l.by?.who === c.id && l.by.act === c.act!.act);
/** Its answer to you is still to be said: the run lets it act in your hand or in a scene for this (run.ts, scenes.ts). */
export const answering = (c: Creature): boolean => !!c.plan?.steps.some((s) => s.yours);

function owes(life: Life, c: Creature, steps: Step[], idea = TALKS): void {
  const w = life.world, thinking = c.act?.do === 'think' && c.act.words === HMM && c.act.ends > w.now;
  c.talk!.owes = {
    steps: [
      ...(thinking ? [] : [{ do: 'look', takes: 0.7, feel: 'curious' } as Step, { do: 'think', words: HMM, feel: 'curious', takes: 1.6 } as Step]),
      ...steps,
    ],
    until: w.now + OWES_FOR,
    idea,
  };
  speaksUp(life, c);
}
/** If it owes you an answer and can say it now, it begins to. Called as the answer comes, and on each of its turns (habits.ts). */
export function speaksUp(life: Life, c: Creature): void {
  const w = life.world, o = c.talk?.owes;
  if (!o) return;
  if (w.now > o.until) return void delete c.talk!.owes;
  if (asleep(c) || hatching(c, w.now) || w.farewell || w.opening || hasBath(c) || unpacks(c) || waitsForIt(c)) return;
  delete c.talk!.owes;
  const p = w.playing, steps = c.carried ? o.steps.filter((s) => IN_HAND.includes(s.do)) : o.steps;
  if (p?.cast.includes(c.id) && walking(c, w.now) && p.last !== undefined && p.scene.beats.slice(p.last, p.next).some((b) => b.who === c.id)) p.next = p.last;
  if (c.plan?.steps.length && (c.plan.idea === TALKS || c.plan.idea === BABBLES)) return void c.plan.steps.push(...steps); // after the last answer
  if (seesThrough(c)) c.plan!.steps.unshift(...steps, ...restOf(c, w.now));
  else c.plan = { idea: o.idea, steps };
  c.owed = null;
  c.freeAt = midway(life, c) ? c.act!.ends : w.now;
}

// ---- what the model is told ---------------------------------------------------------------------------------------

/** Its temper in words, as a model is told it: "timid, cheerful, very curious". */
export function temperOf({ record: { mind: m } }: Creature): string {
  const level = (v: number, low: string, mid: string, high: string) => (v < 0.35 ? low : v < 0.65 ? mid : high);
  return [level(m.bold, 'timid', 'neither timid nor bold', 'bold'), level(m.cheer, 'grumpy', 'even-tempered', 'cheerful'), level(m.curious, 'not very curious', 'fairly curious', 'very curious')].join(', ');
}
/** The changing part of the question, from the saved world: names as the scenes send them, your name only if approved. */
function momentOf(life: Life, c: Creature, said: string): TalkMoment {
  const w = life.world, name = (id: string | undefined) => life.nameOf(id, APPROVED.yourWord) ?? 'something';
  const thing = (id: string) => (life.creature(id) ? name(id) : `the ${name(id).toLowerCase()}`);
  const you = APPROVED.yourWord ? w.settings.world.callsYou : '', fill = (text: string) => text.replaceAll(SIGN, you || 'you');
  const held = life.held(c);
  const room = roomOf(w, c.id);
  return {
    name: c.record.name,
    note: c.record.note,
    temper: temperOf(c),
    words: 'you are still learning words, and say them a little wrong',
    you,
    mind: (() => {
      const thought = mindOf(life, c);
      return thought && mindLine(thought, thing, you || 'the one who watches');
    })(),
    where: whereWords(life, c),
    ...(held && { holds: `the ${name(held.id).toLowerCase()}` }),
    others: w.creatures.filter((o) => o !== c).map((o) => o.record.name),
    things: w.things.filter((t) => t.in === c.id).slice(0, 8).map((t) => `the ${name(t.id).toLowerCase()}`),
    ...(room && { room: 'You have a room in the old tree.' }),
    knows: [...knowsNow(life, c).map((k) => k.text), ...(c.talk?.facts ?? []).map(fill)].slice(-TALK_FACTS),
    // This visit, without your line of now and without what it made up: it does not remember those.
    lines: visit(life, c).slice(0, -1).filter((l) => !l.unsure).map((l) => ({ you: l.you, words: fill(l.words) })),
    said,
  };
}
/** "On your mind right now: …", said to it. */
function mindLine(m: OnMind, thing: (id: string) => string, you: string): string {
  const of = m.of ? thing(m.of) : 'something';
  const main = ((): string => {
    switch (m.kind) {
      case 'you': return `${you}.`;
      case 'missed you': return `${you}. You missed them.`;
      case 'jealous': return `their hand on ${of}. You are jealous.`;
      case 'cross': return `the quarrel with ${of}.`;
      case 'throw': return `${of}: you want them to throw it.`;
      case 'wish': return `${of}, your wish.`;
      case 'wants': return `${of} in the shop. You would love to have it.`;
      case 'make': return m.of ? `making something for ${of}.` : 'making something.';
      case 'go': return `going to ${m.of ? of : (m.sign ?? 'somewhere')}.`;
      case 'with': return `${m.of ? of : (m.sign ?? 'what you are doing')}.`;
      case 'low': return 'something sad.';
      case 'sleepy': return 'sleep.';
      case 'told': return `what they told you: ${m.of ? of : (m.sign ?? 'something')}.`;
    }
  })();
  return `${main}${m.cross ? ` You are cross with ${thing(m.cross)}.` : ''}`;
}
/** "by the pond, in the evening" */
function whereWords(life: Life, c: Creature): string {
  const w = life.world, at = whereNow(c, w.now).at, hour = hourAt(w.now, w.offset);
  const when = life.night ? 'at night' : hour < 12 ? 'in the morning' : hour < 17 ? 'in the afternoon' : 'in the evening';
  if (areaAt(w.place, at.x)?.id === TREE.area) return `in the old tree, ${when}`;
  const near = w.place.points.map((p) => ({ p, far: apart(p.at, at) })).filter((x) => x.far < 2.5).sort((a, b) => a.far - b.far)[0]?.p;
  return `${near ? `near ${near.text.split(/[,;(]/)[0].trim()}` : 'out in the home'}, ${when}`;
}

/** For tests and the scenes of a test home: its facts and lines as if it had talked a while. */
export function rememberTalk(life: Life, c: Creature, facts: string[], lines: TalkLine[] = []): void {
  c.talk = { facts: facts.slice(-TALK_FACTS), lines: lines.slice(-TALK_LINES), at: life.world.now };
}
/** In a test home only: as if the day's lines were used up. */
export function tireOut(life: Life): void {
  life.world.talked = { day: dayOf(life), lines: TALK_PER_DAY };
}
