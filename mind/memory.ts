// What creatures keep in their heads. Plain data, saved with the world. A model proposes; the functions here decide what
// is kept, and everything that is kept says which events it comes from.
import { id, list, maybe, moment, number, object, oneOf, text, whole, yesNo } from '../shared/check.ts';
import type { Typed } from '../shared/check.ts';
import { Scene } from '../shared/scene.ts';
import { FEELS } from '../shared/verbs.ts';
import type { Spell } from './ask/desk.ts';
import type { Job } from './money.ts';

export const YOU = 'you'; // the owner, as creatures think of them
const event = () => whole(1, Number.MAX_SAFE_INTEGER);

export const Opinion = object({
  number: whole(1, 1_000_000), // so that a model can speak of it
  about: id(), // somebody, something, a point, or `you`
  text: text(120),
  because: list(event(), { most: 6 }), // the events behind it
  since: moment(),
  strength: number(0, 1, 1), // fades a little every night in which nothing speaks for it
});
export type Opinion = Typed<typeof Opinion>;

/** Something it has had in its head for days. The habits have running stories of their own; this one is for scenes. */
export const Project = object({ text: text(120), next: text(120), since: moment(), because: list(event(), { most: 6 }) });
/** A word it made up. */
export const OwnWord = object({ says: text(20), means: id(), since: moment() });
export type OwnWord = Typed<typeof OwnWord>;

export const Head = object({
  who: id(),
  name: text(24),
  opinions: list(Opinion, { most: 10 }),
  project: maybe(Project),
  words: list(OwnWord, { most: 5 }),
  diary: list(object({ day: text(10), line: text(160) }), { most: 7 }), // one line a night, the last week
  dream: maybe(object({ pictures: list(id(), { least: 1, most: 3 }), feel: oneOf(FEELS, 'calm'), words: maybe(text(40)) })), // of the last night that was looked back on
});
export type Head = Typed<typeof Head>;

/** A scene that worked, kept as a game. It can be played again without asking a model, and others can learn it. */
export const Game = object({
  name: text(40),
  scene: Scene,
  players: list(id(), { least: 1, most: 6 }), // who has which part, in the order in which they appear
  know: list(id(), { least: 1, most: 12 }), // everybody who has played it
  since: moment(),
  played: moment(), // the last time
  times: whole(1, 100_000),
  because: event(),
});
export type Game = Typed<typeof Game>;

/** A scene that was played, kept for some days: against repetition, and as evidence for the night. */
export const Played = object({
  number: whole(1, Number.MAX_SAFE_INTEGER), // the world's number of the scene
  event: event(), // the event with which it began
  when: moment(),
  scene: Scene,
  spark: maybe(text(40)),
  game: maybe(text(40)),
  works: yesNo(true), // played to the end
});
export type Played = Typed<typeof Played>;

const job = object({ last: list(yesNo(), { most: 50 }), restsUntil: moment() });
export const MindState = object({
  version: oneOf(['1']),
  luck: whole(0, 4294967295),
  count: whole(0, 1_000_000), // of opinions
  heads: list(Head, { most: 60 }),
  games: list(Game, { most: 30 }),
  played: list(Played, { most: 60 }),
  sparks: list(text(40), { most: 60 }), // the ones used last, the latest at the end
  lookedBack: text(10, '-'), // the day of the last look back
  looked: list(object({ who: id(), event: whole(0, Number.MAX_SAFE_INTEGER) }), { most: 60 }), // up to where each has looked back
  jobs: object({ scenes: maybe(job), nights: maybe(job), creatures: maybe(job) }),
});
export type MindState = Omit<Typed<typeof MindState>, 'jobs'> & { jobs: Partial<Record<Job, Spell>> };

export const newMind = (seed: number): MindState => ({ version: '1', luck: seed >>> 0, count: 0, heads: [], games: [], played: [], sparks: [], lookedBack: '-', looked: [], jobs: {} });

export function headOf(mind: MindState, who: string, name = who): Head {
  let head = mind.heads.find((h) => h.who === who);
  if (!head) mind.heads.push((head = { who, name, opinions: [], words: [], diary: [] }));
  return head;
}

// ---- opinions --------------------------------------------------------------------------------------------------------

const MOST = 10;
const FADES = 0.8; // each night without anything that speaks for it: gone after about six
const GONE = 0.28;

/** Adds what it thinks from now on. Nearly the same thought again makes the old one fresh instead. */
export function think(mind: MindState, head: Head, about: string, words: string, because: number[], when: number): Opinion | null {
  if (!because.length) return null; // no opinion without something that happened
  const same = head.opinions.find((o) => o.about === about && alike(o.text, words) >= 0.5);
  if (same) {
    Object.assign(same, { text: words, strength: 1, because: [...new Set([...same.because, ...because])].slice(-6) });
    return same;
  }
  const opinion = { number: ++mind.count, about, text: words, because: [...new Set(because)].slice(-6), since: when, strength: 1 };
  head.opinions.push(opinion);
  // Too many: the weakest goes, and of several about the same one the oldest.
  while (head.opinions.filter((o) => o.about === about).length > 3) drop(head, head.opinions.find((o) => o.about === about)!);
  while (head.opinions.length > MOST) drop(head, [...head.opinions].sort((a, b) => a.strength - b.strength || a.since - b.since)[0]);
  return opinion;
}
const drop = (head: Head, o: Opinion) => void head.opinions.splice(head.opinions.indexOf(o), 1);

/** A night passes. `fresh`: the opinions that the day has spoken for. */
export function fade(head: Head, fresh: number[]): void {
  for (const o of head.opinions) o.strength = fresh.includes(o.number) ? 1 : Math.round(o.strength * FADES * 1000) / 1000;
  head.opinions = head.opinions.filter((o) => o.strength > GONE);
}

const plain = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\s]/gu, '').split(/\s+/).filter((w) => w.length > 2));
/** How much two lines share, 0 to 1, by their words. */
export function alike(a: string, b: string): number {
  const x = plain(a), y = plain(b), both = [...x].filter((w) => y.has(w)).length;
  return both / Math.max(1, Math.min(x.size, y.size) + Math.abs(x.size - y.size) / 2);
}

// ---- somebody or something is gone -----------------------------------------------------------------------------------

/** Forgets the words and plans for what is not here any more. Opinions stay and fade: one may miss somebody. */
export function tidy(mind: MindState, here: Set<string>): void {
  for (const h of mind.heads) h.words = h.words.filter((w) => here.has(w.means));
  mind.games = mind.games.filter((g) => g.know.some((k) => here.has(k)));
}
