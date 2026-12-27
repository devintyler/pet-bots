// The mind, as the world sees it. The world hands over a situation and gets a scene, or null; it says which events
// happened; and once a night it asks for a look back. README.md lists the few lines this takes in `world/`.
//
// Nothing here changes the world, and nothing here throws because of a model: at worst the answer is null.
import type { DatabaseSync } from 'node:sqlite';
import { renameIn } from '../shared/rename.ts';
import { check, mend, must } from '../shared/check.ts';
import type { WorldEvent } from '../shared/event.ts';
import type { Health } from '../shared/messages.ts';
import { Moment, Scene, readScene } from '../shared/scene.ts';
import type { Situation } from '../shared/scene.ts';
import type { ModelName, Settings } from '../shared/settings.ts';
import { chance, one } from '../world/luck.ts';
import type { Luck } from '../world/luck.ts';
import { Desk } from './ask/desk.ts';
import type { Read } from './ask/desk.ts';
import type { Asker, Question } from './ask/question.ts';
import { freshest } from './choose.ts';
import { dayOf } from './day.ts';
import type { Say } from './day.ts';
import { MindState, YOU, headOf, newMind, think, tidy } from './memory.ts';
import type { Game, Head, Played } from './memory.ts';
import { Ledger } from './money.ts';
import type { Spent } from './money.ts';
import { keepNight, readNight } from './night.ts';
import type { Kept } from './night.ts';
import { NIGHT_RULES, nightHome, nightMoment } from './prompts/night.ts';
import { SCENE_RULES, home, moment } from './prompts/scene.ts';
import { APPROVED } from './prompts/approved.ts';
import { saidScene } from '../world/dice/said.ts';
import { AWAY } from './prompts/away.ts';
import { pickSpark } from './prompts/sparks.ts';
import { WISH_RULES, wishMoment } from './prompts/wish.ts';
import type { Wisher } from './prompts/wish.ts';
import { ItemRecord } from '../shared/item.ts';
import { childlike } from './words.ts';
import { holdsName } from '../world/called.ts';
import { tidyName } from '../world/making.ts';

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
/** The look back begins after this hour: then DeepSeek's busy hours are over where the owner lives. */
const NIGHT_HOUR = 5;
const GAME_REST = 20 * HOUR; // a private game stays special
const GAME_CHANCE = 0.15;
/** Fewer beats than this is no scene. */
const LEAST = { alone: 4, together: 6 };
/** Calls for what happens while nobody watches: at most so many in any 24 hours, second tries and the backup included. */
export const AWAY_CALLS = 5;
/** Things to wish for: one call each, never a second try. */
export const WISH_CALLS = 3;
const WISH_NAME = 'wish: ';
const AWAY_NAME = 'away: '; // how they begin in the spending log

export type Options = {
  db: DatabaseSync; // the world's own file: so memory is in the nightly copy too, and goes back together with the world
  settings: () => Settings;
  clock: () => number;
  offset: (at: number) => number; // minutes that the clock on the wall is ahead of UTC
  models: Partial<Record<ModelName, Asker>>;
  seed?: number;
  called?: () => readonly string[]; // every name they have had for the owner. In what is said a sign stands for it (world/called.ts)
  elsewhere?: () => Spent; // what `studio/` has spent: one budget for everything
  purse?: { db: DatabaseSync; cap?: number }; // the spending log in a file of its own; for trials also the most it may ever hold
  // For trials, where a week goes by in minutes:
  priceClock?: () => number; // the real time, by which DeepSeek charges
};
/** What the look back needs: everybody who lives here, also those asleep, and what happened since `lookedUntil`. */
export type Night = Pick<Situation, 'cast' | 'things' | 'points'> & { events: WorldEvent[]; say: Say; gone?: { who: string; name: string }[] }; // gone: who has said goodbye lately; one may still think something about them

export class Mind {
  ledger: Ledger;
  desk: Desk;
  state: MindState;
  private db: DatabaseSync;
  private o: Options;
  private busy = false;
  private offered: { scene: Scene; spark?: string; game?: string; model: string } | null = null;
  private renames: [from: string, to: string][] = []; // since this program started: an answer may have been on its way

  constructor(o: Options) {
    this.o = o;
    this.db = o.db;
    o.db.exec(`
      CREATE TABLE IF NOT EXISTS mind (one INTEGER PRIMARY KEY CHECK (one = 1), at INTEGER NOT NULL, state TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS scenes (number INTEGER PRIMARY KEY, at INTEGER NOT NULL, model TEXT NOT NULL, spark TEXT, scene TEXT NOT NULL);
    `);
    const row = o.db.prepare('SELECT state FROM mind').get() as { state: string } | undefined;
    this.state = row ? (must(MindState, JSON.parse(row.state), 'the saved memory') as MindState) : newMind(o.seed ?? 1);
    this.ledger = new Ledger(o.purse?.db ?? o.db, () => o.settings().money, () => this.wall(), o.purse?.cap, o.elsewhere);
    this.desk = new Desk({ models: o.models, ledger: this.ledger, settings: o.settings, spells: this.state.jobs, clock: o.clock, priceClock: o.priceClock ?? o.clock });
  }

  /** A creature has a new name: in what is remembered, and in an answer that is on its way. */
  renamed(from: string, to: string): void {
    this.renames.push([from, to]);
    for (const kept of [this.state.heads, this.state.games, this.state.played, this.offered]) renameIn(kept, from, to);
    const change = this.db.prepare('UPDATE scenes SET scene = ? WHERE number = ?');
    for (const row of this.db.prepare('SELECT number, scene FROM scenes').all() as { number: number; scene: string }[]) {
      const scene = JSON.parse(row.scene) as Scene;
      renameIn(scene, from, to);
      const text = JSON.stringify(scene);
      if (text !== row.scene) change.run(text, row.number);
    }
    this.save();
  }
  /** Asks a model. A name that was changed while it was writing is changed in its answer too. */
  private ask<T>(question: Question, read: (written: unknown) => Read<T>, most?: number) {
    const before = this.renames.length;
    return this.desk.ask(question, (written) => {
      for (const [from, to] of this.renames.slice(before)) renameIn(written, from, to);
      return read(written);
    }, most);
  }

  // ---- scenes --------------------------------------------------------------------------------------------------------

  /** A scene for this moment, ready for `startScene`; or null, and then habits simply go on. One question at a time. */
  async scene(situation: Situation): Promise<Scene | null> {
    if (this.busy || !situation.cast.some((c) => !c.asleep)) return null;
    // A line that was said to them, before the owner has said yes to the words for a model: made up here, for nothing. It is
    // not remembered as a scene: what it was about would go to a model with "the last scenes".
    if (situation.said && !APPROVED.yourWord) {
      this.offered = null;
      return saidScene(situation, Math.floor(this.o.clock() % 1e9));
    }
    this.busy = true;
    try {
      const luck = this.luck, game = this.gameFor(situation);
      if (game && chance(luck, GAME_CHANCE)) return this.offer(situation, game.scene, 'nobody', { game: game.name });
      const spark = pickSpark(situation, this.state.sparks, luck);
      const answer = await this.ask(this.sceneQuestion(situation, spark), (written) => readScenes(written, situation));
      if (!answer) return game ? this.offer(situation, game.scene, 'nobody', { game: game.name }) : null; // a game they know needs no model
      this.state.sparks = [...this.state.sparks, spark].slice(-60);
      const best = freshest(answer.value.map((scene) => ({ scene })), this.state.played.map((p) => p.scene));
      return this.offer(situation, best.scene, answer.model, { spark });
    } catch (error) {
      console.error('no scene, because of a fault in mind/:', error);
      return null;
    } finally {
      this.busy = false;
      this.save();
    }
  }
  /**
   * Something bigger, for when nobody has been watching for `hours`; it leaves a trace. Null if there is nothing: no money,
   * a pause, no usable answer, or the calls of these 24 hours (`AWAY_CALLS`) are used up.
   */
  async happening(situation: Situation, hours: number): Promise<Scene | null> {
    const left = AWAY_CALLS - this.ledger.callsSince(AWAY_NAME, this.wall(this.o.clock() - DAY));
    if (this.busy || left <= 0 || !situation.cast.some((c) => !c.asleep)) return null;
    this.busy = true;
    try {
      const spark = pickSpark(situation, this.state.sparks, this.luck, AWAY);
      const fault = (scene: Scene) => (leavesTrace(scene, situation) ? null : 'nothing is left behind: at the end a thing has to lie where it was set down with `put`');
      const answer = await this.ask(this.happeningQuestion(situation, spark, hours), (written) => readScenes(written, situation, fault), left);
      if (!answer) return null;
      this.state.sparks = [...this.state.sparks, spark].slice(-60);
      const best = freshest(answer.value.map((scene) => ({ scene })), this.state.played.map((p) => p.scene));
      return this.offer(situation, best.scene, answer.model, { spark });
    } catch (error) {
      console.error('nothing happened, because of a fault in mind/:', error);
      return null;
    } finally {
      this.busy = false;
      this.save();
    }
  }
  /** A thing this creature could wish for, thought up by a model; null if none came. The world has a list of its own then. */
  async wish(who: Wisher, known: string[]): Promise<ItemRecord | null> {
    if (this.busy || this.ledger.callsSince(WISH_NAME, this.wall(this.o.clock() - DAY)) >= WISH_CALLS) return null;
    this.busy = true;
    try {
      // One try only, so a thing that cannot be drawn never makes the model of the scenes rest.
      return (await this.ask(this.wishQuestion(who, known), (written) => readWish(written, known), 1))?.value ?? null;
    } catch (error) {
      console.error('no wish, because of a fault in mind/:', error);
      return null;
    } finally {
      this.busy = false;
      this.save();
    }
  }
  wishQuestion(who: Wisher, known: string[]): Question {
    return { job: 'scenes', what: `${WISH_NAME}${who.who}`, rules: WISH_RULES, home: '', moment: wishMoment(who, known), longest: 6000, patience: 180, keep: 'no', facts: { who, known } };
  }
  happeningQuestion(situation: Situation, spark: string, hours: number): Question {
    return { ...this.sceneQuestion(situation, spark, hours), what: `${AWAY_NAME}${spark}`, keep: 'no', patience: 240 }; // hours apart: nothing to keep, and no hurry
  }
  /** Public, so that the file with every prompt is made by the same code that sends them. */
  sceneQuestion(situation: Situation, spark: string, away?: number): Question {
    const { pace } = this.o.settings(), here = situation.cast.map((c) => c.who);
    const heads = here.flatMap((who) => this.state.heads.filter((h) => h.who === who));
    const games = this.state.games.filter((g) => g.know.some((k) => here.includes(k))).slice(-4);
    return {
      job: 'scenes', what: `scene: ${spark}`, rules: SCENE_RULES, home: home(situation, this.o.settings().world.callsYou), patience: 120, longest: 20_000, keep: keepFor(pace.sceneMinutes),
      moment: moment({ situation, heads, games, played: this.state.played, spark, talk: pace.talk, names: namesIn(situation), away }), facts: { situation, heads, spark, away },
    };
  }
  private offer(situation: Situation, scene: Scene, model: string, how: { spark?: string; game?: string }): Scene {
    this.offered = { scene, model, ...how };
    for (const c of situation.cast) headOf(this.state, c.who, c.name).name = c.name;
    // What is remembered is the plain scene; how it is pronounced is new every time.
    // A name that you gave is right as you wrote it; who has heard it only lately gets it wrong in the world (world/names.ts).
    const yours = situation.names?.map((n) => n.name) ?? [];
    const own = (who: string) => [...yours, ...(this.state.heads.find((h) => h.who === who)?.words.map((w) => w.says) ?? [])];
    return {
      ...scene,
      beats: scene.beats.map((b) => {
        if (!b.words) return b;
        const { words, ...rest } = b, names = this.o.called?.() ?? [this.o.settings().world.callsYou];
        // The name of a thing is kept as it was written. But a thing is seen by everybody, so it never holds what you are called.
        // Looked at as the card will show it: tidied first, and with the same matching as what is said.
        if (b.do !== 'say') return holdsName(tidyName(words), names) ? rest : b;
        const said = childlike(words, own(b.who), this.luck, names);
        return said ? { ...rest, words: said } : rest.about ? rest : { who: b.who, do: 'wait', with: b.with };
      }),
    };
  }
  /** A private game that can be played right now, with one new player at most if there are others who know it. */
  private gameFor(situation: Situation): Game | null {
    const now = this.o.clock(), awake = situation.cast.filter((c) => !c.asleep).map((c) => c.who);
    const able = this.state.games.flatMap((g) => {
      if (now - g.played < GAME_REST) return [];
      const missing = g.players.filter((p) => !awake.includes(p)), others = awake.filter((a) => !g.players.includes(a));
      if (missing.length > 1 || missing.length > others.length || missing.length === g.players.length) return [];
      const instead = missing.length ? one(this.luck, others) : undefined;
      const swap = <T extends string | undefined>(x: T) => (x !== undefined && x === missing[0] ? (instead as T) : x);
      // Its line names who plays; with somebody else in a part it would be wrong.
      const { upto, ...plays } = g.scene;
      const scene = { ...plays, ...(!instead && upto && { upto }), why: `They play "${g.name}"${instead ? `, and ${situation.cast.find((c) => c.who === instead)!.name} learns it` : ''}.`, beats: g.scene.beats.map((b) => ({ ...b, who: swap(b.who), ...(b.to && { to: swap(b.to) }), ...(b.about && { about: swap(b.about) }) })) };
      const read = readScene(scene, situation);
      return read.ok && !read.leftOut.length ? [{ ...g, scene: read.scene }] : [];
    });
    return able.length ? one(this.luck, able) : null;
  }

  // ---- what happened -------------------------------------------------------------------------------------------------

  /** Hands over new events, in order. Handing over the same ones twice does no harm. */
  hear(events: WorldEvent[]): void {
    let changed = false;
    for (const e of events) {
      if (e.kind === 'scene-began' && e.from !== 'owner' && this.offered && e.scene !== undefined && !this.state.played.some((p) => p.number === e.scene)) {
        const { scene, model, spark, game } = this.offered;
        this.offered = null;
        this.state.played = [...this.state.played, { number: e.scene, event: e.number, when: e.when, scene, spark, game, works: false } as Played].slice(-60);
        this.db.prepare('INSERT OR IGNORE INTO scenes VALUES (?, ?, ?, ?, ?)').run(e.scene, e.when, model, spark ?? game ?? null, JSON.stringify(scene));
        changed = true;
      }
      if (e.kind === 'scene-ended' && e.works) {
        const p = this.state.played.find((x) => x.number === e.scene);
        if (!p || p.works) continue;
        p.works = true;
        this.sceneWorked(p, e.when);
        changed = true;
      }
    }
    if (changed) this.save();
  }
  private sceneWorked(p: Played, when: number): void {
    for (const l of p.scene.leaves.slice(0, 1)) think(this.state, headOf(this.state, l.who), l.about, /[.!?]$/.test(l.opinion) ? l.opinion : `${l.opinion.slice(0, 119)}.`, [p.event], when);
    const g = this.state.games.find((x) => x.name === p.game);
    if (g) Object.assign(g, { played: when, times: g.times + 1, know: [...new Set([...g.know, ...p.scene.beats.map((b) => b.who)])].slice(0, 12) });
  }
  /** What a scene was about, for "What happened?". The world's log holds only its number. */
  whyOf(scene: number): string | undefined {
    const row = this.db.prepare('SELECT scene FROM scenes WHERE number = ?').get(scene) as { scene: string } | undefined;
    return row && (JSON.parse(row.scene) as Scene).why;
  }

  // ---- nights --------------------------------------------------------------------------------------------------------

  /** Once a day, after five in the morning; later, if the server was not running then. */
  get nightIsDue(): boolean {
    const wall = this.wall();
    return !this.busy && wall.getUTCHours() >= NIGHT_HOUR && this.state.lookedBack < wall.toISOString().slice(0, 10);
  }
  /** The first event that somebody has not looked back on yet: `lookBack` wants everything after this one. */
  lookedUntil(cast: string[]): number {
    return Math.min(...cast.map((who) => this.state.looked.find((l) => l.who === who)?.event ?? 0), Number.MAX_SAFE_INTEGER);
  }
  async lookBack(night: Night): Promise<{ who: string; kept: Kept }[]> {
    if (this.busy) return [];
    this.busy = true;
    const now = this.o.clock(), done: { who: string; kept: Kept }[] = [];
    this.state.lookedBack = this.wall().toISOString().slice(0, 10); // also if it fails: the next try is tomorrow
    const yesterday = this.wall(now - DAY).toISOString().slice(0, 10);
    const known = new Set([...night.cast.map((c) => c.who), ...(night.gone ?? []).map((g) => g.who), ...night.things.map((t) => t.id), ...night.points.map((p) => p.id)]);
    try {
      tidy(this.state, known);
      for (const { who, name } of [...night.cast].sort((a, b) => (a.who < b.who ? -1 : 1))) {
        const head = headOf(this.state, who, name), looked = this.state.looked.find((l) => l.who === who);
        // Whoever is new here remembers nothing from before it hatched.
        const since = looked?.event ?? night.events.find((e) => e.kind === 'hatched' && e.who === who)?.number ?? 0;
        const events = night.events.filter((e) => e.number > since);
        const day = dayOf(who, events, this.state.played, night.say);
        if (day.length < 3) continue; // it slept all day, or has only just come: nothing to look back on
        const answer = await this.ask(this.nightQuestion(night, head, day, night.cast.length > 1), readNight);
        if (!answer) continue; // the same day comes up again tomorrow
        done.push({ who, kept: keepNight(this.state, head, answer.value, day, known, now, yesterday) });
        const until = events.at(-1)!.number;
        if (looked) looked.event = until;
        else this.state.looked = [...this.state.looked, { who, event: until }].slice(-60);
        this.save();
      }
    } catch (error) {
      console.error('the look back broke off, because of a fault in mind/:', error);
    } finally {
      this.busy = false;
      this.save();
    }
    return done;
  }
  nightQuestion(night: Pick<Night, 'cast' | 'things' | 'points' | 'gone'>, head: Head, day: ReturnType<typeof dayOf>, several: boolean): Question {
    return {
      job: 'nights', what: `night: ${head.who}`, rules: NIGHT_RULES, home: nightHome(night, this.o.settings().world.callsYou), moment: nightMoment(head.who, head, this.state.games, day, namesIn(night)),
      longest: 12_000, patience: 300, keep: several ? '5m' : 'no', facts: { night, head, day, played: this.state.played },
    };
  }

  // ---- for the rest --------------------------------------------------------------------------------------------------

  /** What it dreams of, from the last look back; words in its sleep come out as they do when it is awake. */
  dreamOf(who: string): Head['dream'] {
    const head = this.head(who), dream = head?.dream;
    if (!dream?.words) return dream;
    const { words, ...rest } = dream, names = this.o.called?.() ?? [this.o.settings().world.callsYou];
    const said = childlike(words, head!.words.map((w) => w.says), this.luck, names);
    return said ? { ...rest, words: said } : rest;
  }

  /** What it carries in its head, for a page that wants to show it. */
  head(who: string): Head | undefined {
    return this.state.heads.find((h) => h.who === who);
  }
  health(): Pick<Health, 'spentThisMonth' | 'spentToday' | 'modelErrorsToday' | 'resting'> {
    const { ledger } = this;
    return { spentThisMonth: ledger.thisMonth, spentToday: ledger.today, modelErrorsToday: ledger.errorsToday, resting: this.desk.resting };
  }
  private get luck(): Luck {
    // The dice stand in the saved state: `at` reads and writes there.
    const { state } = this;
    return { get at() { return state.luck; }, set at(n) { state.luck = n; } };
  }
  private wall(at = this.o.clock()): Date {
    return new Date(at + this.o.offset(at) * MINUTE);
  }
  private save(): void {
    const { state } = this, good = check(MindState, state);
    if (!good.ok) return console.error('the memory is not right and was not saved:', good.problems.slice(0, 5)); // the last good one stays
    try {
      this.db.prepare('INSERT INTO mind VALUES (1, ?, ?) ON CONFLICT (one) DO UPDATE SET at = excluded.at, state = excluded.state').run(Math.round(this.o.clock()), JSON.stringify(state));
    } catch (error) {
      console.error('the memory could not be saved:', error); // for instance, the server stopped while a model was thinking
    }
  }
}

/** Is there a thing at the end that lies where somebody has set it down? Without things, nobody can be asked for that. */
export function leavesTrace(scene: Scene, situation: Situation): boolean {
  if (!situation.things.some((t) => !t.fixed)) return true;
  const now = new Moment(situation), lies = new Set<string>();
  for (const b of scene.beats) {
    const held = now.holds.get(b.who);
    if (b.do === 'put' && held) lies.add(held);
    now.apply(b);
    for (const t of now.holds.values()) lies.delete(t);
  }
  return lies.size > 0;
}

/** Small faults are repaired. What would be one plain blob, or is there already, is refused. */
export function readWish(written: unknown, known: string[]): Read<ItemRecord> {
  const read = mend(ItemRecord, written);
  if (!read.ok) return read;
  const { value } = read;
  if (value.layers.length < 2) return { ok: false, problems: ['a thing needs at least two layers to be recognised'] };
  if (known.some((k) => k.toLowerCase() === value.name.toLowerCase())) return { ok: false, problems: [`there is a ${value.name} already`] };
  return { ok: true, value: { ...value, size: Math.min(0.2, Math.max(0.12, value.size)) } };
}

/** Every scene in the answer that can be played here. One good one is enough. `fault`: what else may be wrong with one. */
export function readScenes(written: unknown, situation: Situation, fault: (scene: Scene) => string | null = () => null): Read<Scene[]> {
  const w = written as { scenes?: unknown; beats?: unknown } | null | undefined;
  const offered = Array.isArray(w?.scenes) ? w.scenes : w?.beats ? [w] : [];
  if (!offered.length) return { ok: false, problems: ['the answer is not the JSON object that was asked for'] };
  const least = situation.cast.length > 1 ? LEAST.together : LEAST.alone, good: Scene[] = [], problems: string[] = [];
  for (const o of offered.slice(0, 5)) {
    const read = readScene(o, situation);
    if (!read.ok) problems.push(...read.problems);
    else if (read.scene.beats.length < least) problems.push(`a scene with only ${read.scene.beats.length} beats`);
    else {
      const wrong = fault(read.scene);
      if (wrong) problems.push(wrong);
      else good.push(read.scene);
    }
  }
  return good.length ? { ok: true, value: good } : { ok: false, problems };
}

/** Claude forgets after five minutes, or after an hour for a higher price. Beyond that, storing would cost more than it saves. */
export function keepFor(minutesBetween: number): Question['keep'] {
  return minutesBetween <= 4 ? '5m' : minutesBetween <= 15 ? '1h' : 'no';
}
const namesIn = (s: Pick<Situation, 'cast' | 'things' | 'points'>) => (id: string) =>
  id === YOU ? 'the one who watches' : (s.cast.find((c) => c.who === id)?.name ?? (s.things.some((t) => t.id === id) ? `the ${s.things.find((t) => t.id === id)!.name.replace(/^./, (x) => x.toLowerCase())}` : s.points.some((p) => p.id === id) ? `the ${id}` : id));
