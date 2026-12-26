// Reads what a model wrote for the look back at night, and keeps what holds water: every opinion needs a line of the day,
// every name must exist, and a game must have been a scene that worked.
import { id, list, maybe, mend, object, oneOf, text, whole } from '../shared/check.ts';
import { FEELS } from '../shared/verbs.ts';
import type { Read } from './ask/desk.ts';
import type { Line } from './day.ts';
import { YOU, fade, think } from './memory.ts';
import type { Head, MindState } from './memory.ts';

const lines = () => list(whole(1, 99), { most: 6 });
const Written = object({
  opinions: list(object({ about: id(), opinion: text(120), lines: lines() }), { most: 2 }),
  still: list(whole(1, 1_000_000), { most: 10 }),
  changed: list(object({ number: whole(1, 1_000_000), opinion: text(120), lines: lines() }), { most: 3 }),
  project: maybe(object({ text: text(120), next: text(120), lines: lines() })),
  word: maybe(object({ says: text(20), means: id() })),
  game: maybe(object({ line: whole(1, 99), name: text(40) })),
  diary: maybe(text(160)),
  dream: maybe(object({ pictures: list(id(), { most: 3 }), feel: maybe(oneOf(FEELS)), words: maybe(text(40)) })),
});
export type NightAnswer = ReturnType<typeof Written.read>;

export function readNight(written: unknown): Read<NightAnswer> {
  if (typeof written !== 'object' || written === null) return { ok: false, problems: ['the answer is not the JSON object that was asked for'] };
  const read = mend(Written, written);
  if (!read.ok) return read;
  const { opinions, still, changed, project, diary } = read.value;
  // An empty night is allowed only if it says so itself: with a line for the diary.
  if (!opinions.length && !still.length && !changed.length && !project && !diary) return { ok: false, problems: ['there is nothing in the answer'] };
  return { ok: true, value: read.value };
}

export type Kept = { opinions: string[]; changed: string[]; forgotten: string[]; project?: string; word?: string; game?: string; diary?: string; dream?: string[]; refused: string[] };

/** `known`: everything here that has a name. Gives back what was kept, for a person to read. */
export function keepNight(mind: MindState, head: Head, answer: NightAnswer, day: Line[], known: Set<string>, now: number, date: string): Kept {
  const kept: Kept = { opinions: [], changed: [], forgotten: [], refused: [] };
  const events = (numbers: number[]) => [...new Set(numbers.flatMap((n) => day[n - 1]?.events ?? []))];
  const fresh = answer.still.filter((n) => head.opinions.some((o) => o.number === n));
  for (const c of answer.changed) {
    const old = head.opinions.find((o) => o.number === c.number), because = events(c.lines);
    if (!old || !because.length) kept.refused.push(`a change without a reason: ${c.opinion}`);
    else {
      kept.changed.push(`${old.text} → ${sentence(c.opinion)}`);
      Object.assign(old, { text: sentence(c.opinion), because, since: now });
      fresh.push(old.number);
    }
  }
  const before = head.opinions.map((o) => o.text);
  fade(head, fresh);
  kept.forgotten = before.filter((t) => !head.opinions.some((o) => o.text === t));
  for (const o of answer.opinions) {
    if ((o.about !== YOU && !known.has(o.about)) || o.about === head.who) kept.refused.push(`an opinion about nobody here: ${o.opinion}`);
    else if (head.opinions.some((x) => x.text === sentence(o.opinion) && x.strength === 1)) continue; // it has just said so
    else if (!think(mind, head, o.about, sentence(o.opinion), events(o.lines), now)) kept.refused.push(`an opinion without a reason: ${o.opinion}`);
    else kept.opinions.push(sentence(o.opinion));
  }
  const p = answer.project;
  if (p) {
    const same = head.project && head.project.text === sentence(p.text);
    const because = events(p.lines);
    if (!because.length && !same) kept.refused.push(`a project out of nowhere: ${p.text}`);
    else {
      head.project = { text: sentence(p.text), next: sentence(p.next), since: same ? head.project!.since : now, because: because.length ? because.slice(0, 6) : head.project!.because };
      kept.project = `${head.project.text} Next: ${head.project.next}`;
    }
  }
  const w = answer.word && { says: answer.word.says.toLowerCase().replace(/[^\p{L} -]/gu, '').trim(), means: answer.word.means };
  if (w) {
    if (w.says.length < 2 || w.says.split(' ').length > 2 || !known.has(w.means) || mind.heads.some((h) => h.words.some((x) => x.says === w.says && x.means !== w.means))) kept.refused.push(`a word that does not fit: ${w.says}`);
    else {
      head.words = [...head.words.filter((x) => x.means !== w.means), { ...w, since: now }].slice(-5);
      kept.word = `${w.says} (${w.means})`;
    }
  }
  const g = answer.game;
  if (g) {
    const event = day[g.line - 1]?.events[0], p = mind.played.find((x) => x.event === event && x.works && !x.game);
    const players = p && [...new Set(p.scene.beats.map((b) => b.who))];
    if (!p || !players?.includes(head.who) || mind.games.some((x) => x.because === event || x.name.toLowerCase() === g.name.toLowerCase())) kept.refused.push(`a game that was none: ${g.name}`);
    else {
      // Opinions belong to the first time; a game that is played again leaves none.
      mind.games = [...mind.games, { name: g.name, scene: { ...p.scene, leaves: [] }, players, know: players, since: now, played: p.when, times: 1, because: event }].slice(-30);
      kept.game = g.name;
    }
  }
  // Tonight's dream takes the place of the last one, and only pictures of what there is.
  delete head.dream;
  const d = answer.dream;
  if (d) {
    if (!d.pictures.length || !d.pictures.every((p) => known.has(p))) kept.refused.push(`a dream of what is not there: ${d.pictures.join(', ')}`);
    else {
      head.dream = { pictures: d.pictures, feel: d.feel ?? 'calm', ...(d.words && { words: d.words }) };
      kept.dream = d.pictures;
    }
  }
  if (answer.diary) {
    head.diary = [...head.diary.filter((d) => d.day !== date), { day: date, line: answer.diary }].slice(-7);
    kept.diary = answer.diary;
  }
  return kept;
}
const sentence = (s: string) => {
  const t = s.trim();
  return (/[.!?]$/.test(t) ? t : `${t.slice(0, 119)}.`);
};
