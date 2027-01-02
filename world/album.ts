// See it again. While the world runs, this listens to the news, and when something worth seeing again happens it keeps how
// things stood and what followed: a `Recording`, which the page can play like a server (home/replay.ts). Which five of a
// day are shown is in album-choose.ts; the files are in album-store.ts.
//
// **Away** means that no page of yours is open and visible. When you come back after an hour or more, there is something
// new to watch from that time: the big things that happened, or else the best little thing that was seen meanwhile (`small`,
// held in a slot of its own and replaced only by a better one), or, if nothing stirred at all, a quiet picture.
//
// Two rules hold everywhere here. It only reads the world, never changes it. And nothing in it may throw: a fault here
// costs some moments, never the game.
//
// What a moment begins with is a picture of the world as it was:
//   - a scene, an egg that was tapped and two who whirl announce themselves, so the picture is taken right then;
//   - the opening of a room in the old tree, too: the picture has everybody in the tree, and the rooms;
//   - a quarrel made up, a first time and the like are only known when they happen, so a picture is taken every now and
//     then, and the moment begins with the last one that is old enough (the "tape").
//
// Later: a creature could dream of a kept moment. The rows know who is in each (`who`), which is all that needs.
import path from 'node:path';
import { check, mend } from '../shared/check.ts';
import type { WorldEvent } from '../shared/event.ts';
import { FORMAT, News } from '../shared/messages.ts';
import type { Act } from '../shared/messages.ts';
import type { MomentKind, MomentsNow, Playback } from '../shared/moments.ts';
import { areaAt } from '../shared/place.ts';
import { lineFor } from './album-choose.ts';
import { AlbumStore, DAYS, MOST_KEPT } from './album-store.ts';
import type { Row } from './album-store.ts';
import { heard, hide, newsFor } from './called.ts';
import { actsNow, asNow, thingNow } from './life.ts';
import type { Life } from './life.ts';
import { sparksNow } from './shop.ts';
import { skyNow } from './sky.ts';
import { DAY, HOUR, MINUTE, SECOND, dayOf } from './state.ts';
import { darkNow } from './touched.ts';
import { endOf } from '../shared/ceremony.ts';
import { roomOf, treeNow } from './tree.ts';
import { asTold } from './visitors.ts';
import { wardrobeNow } from './wardrobe.ts';

/** News that replaying needs nothing of. Among them everything that holds your own words or what you named. */
const SKIPPED = new Set<News['kind']>(['welcome', 'together', 'shop', 'saying', 'named', 'name-wanted', 'heard', 'mind']); // mind: thoughts at nine hearts are for that moment and the owner only
export { dayOf };

const PICTURE_EVERY = 20 * SECOND; // of the tape
const LEAD = 6 * SECOND; // a moment from the tape begins at least so long before what made it
const TAIL = 5 * SECOND;
const LONGEST = 4 * MINUTE; // no moment is longer
const MOST_NEWS = 1200;
/** Verbs whose first time is worth seeing again. */
const FIRSTS = ['hug', 'dance', 'comfort', 'bow', 'make', 'toss', 'kick', 'give', 'show'];
const MAKING_UP = ['hug', 'bow', 'give', 'comfort'];
const TOGETHER = ['hug', 'dance', 'show', 'give'];
const TOGETHER_EVERY = 45 * MINUTE;
/** A home that has only just begun to remember has no first times: everything would be one. Newcomers have them at once. */
const SETTLING = 2 * DAY;
const SORE_REMEMBERED = 30 * MINUTE;
/** From this long away, you find something to watch. */
export const LONG_AWAY = HOUR;
const SETTLE = MINUTE; // after you have gone, nothing small is taken for so long: it would show your going
const SMALL = 20 * SECOND; // about how long a small one goes on
const QUIET_AFTER = 30 * MINUTE; // nothing small at all by then: a picture of how things are
/** How much there is to see in an act, if nothing better happens: with somebody (3), lively or with a thing (2), anything (1). */
const LIVELY = ['make', 'toss', 'kick', 'hop', 'dance', 'laugh', 'inspect', 'take', 'give', 'show', 'chase', 'hide', 'eat'];

/** `after`: the news with a higher count than this follow it. */
type Picture = { welcome: string; place: string; at: number; after: number };
type Open = {
  kind: MomentKind;
  verb: string;
  who: Set<string>; // whom it is about, the main one first
  cast: Set<string>; // everybody who takes part
  at: number;
  until: number;
  picture: Picture;
  news: string[];
  away: boolean;
  scene?: number;
  line?: string;
  acts: number;
  verbs: Set<string>;
  egg?: string;
  absence?: number;
  id?: string; // a small one's: a better one of the same time takes its place
};

export class Album {
  life: Life;
  private store: AlbumStore | null = null;
  trouble: string | undefined;
  private open: Open | null = null;
  private tape: { pictures: Picture[]; news: { count: number; data: string }[]; count: number } = { pictures: [], news: [], count: 0 };
  private firsts = new Set<string>();
  private began = 0;
  private sore = new Map<string, number>(); // a pair, and when it was last seen to be cross
  private clearedAt = -Infinity;
  private clearedDay = 0;
  private failures = 0;
  private counter = 0;
  private away: number | undefined; // since when you have been away
  private small: Open | null = null; // the little thing of this absence that is being taken down
  private taken = { id: '', rank: 0 }; // the best one of this absence and day so far
  private ensured = ''; // the absence and day that are known to have something

  constructor(folder: string, life: Life) {
    this.life = life;
    this.guard('opened', () => {
      this.store = new AlbumStore(folder);
      this.firsts = new Set(JSON.parse(this.store.get('firsts') ?? '[]'));
      this.began = Number(this.store.get('began') ?? life.world.now);
      this.store.set('began', String(this.began));
      this.away = Number(this.store.get('away')) || undefined;
    });
    if (!this.store) this.trouble = 'The moments cannot be kept: their file cannot be opened.';
  }
  /** Runs `work`; a fault is noted and nothing more. After many, the album gives up until the next start. */
  private guard<T>(what: string, work: () => T): T | undefined {
    try {
      return work();
    } catch (error) {
      if (this.failures++ < 3) console.error(`the moments: something went wrong when they were ${what}. The world goes on:`, error);
      this.trouble = 'Something went wrong while keeping moments. See the log of the server.';
      if (this.failures > 50) this.stopListening();
      return undefined;
    }
  }
  /** From here on it hears what happens. */
  listen(): void {
    if (this.store) this.life.watch = { told: (news) => this.guard('listening', () => this.told(news)), noted: (event) => this.guard('listening', () => this.noted(event)) };
  }
  private stopListening(): void {
    this.life.watch = undefined;
    this.open = null;
  }

  // ---- how things stand ------------------------------------------------------------------------------------------------

  /** As in welcome.ts, with only what replaying needs. It must not change the world. */
  private picture(number: number): Picture {
    const { life } = this, w = life.world, at = Math.round(w.now);
    const wardrobes = w.creatures.flatMap((c) => wardrobeNow(life, c) ?? []).slice(0, 12);
    const dark = darkNow(life), tree = treeNow(life);
    const welcome = {
      kind: 'welcome', number: Math.max(1, number), when: at, format: FORMAT, page: 'album', may: 'look', hour: life.hour(),
      creatures: w.creatures.map((c) => asNow(c, w.now)), things: w.things.slice(0, 200).map((t) => thingNow(life, t)), eggs: w.eggs, visitors: w.visitors.map(asTold), acts: actsNow(w),
      feel: w.settings.feel, sky: skyNow(w), sparks: sparksNow(w), ...(wardrobes.length && { wardrobes }), ...(w.ceremony && w.ceremony.until > w.now && { ceremony: w.ceremony }), ...(w.playing?.told && { scene: w.playing.told }), ...(dark.length && { dark }), ...(tree && { tree }), ...(w.tree?.opening && { opens: w.tree.opening.now }),
    };
    return { welcome: JSON.stringify(welcome), place: JSON.stringify(w.place), at, after: this.tape.count };
  }
  private lookForSore(): void {
    const now = this.life.world.now;
    for (const c of this.life.world.creatures) if (c.sore && c.sore.until > now) this.sore.set(pair(c.id, c.sore.who), now);
  }

  // ---- listening -------------------------------------------------------------------------------------------------------

  private told(news: News): void {
    if (!this.store || SKIPPED.has(news.kind)) return;
    this.attend();
    if (this.open && news.when > this.open.until) this.close();
    if (this.small && news.when > this.small.until) this.settle();
    this.lookForSore();
    const data = JSON.stringify(news);
    const { tape } = this;
    tape.news.push({ count: ++tape.count, data });
    const last = tape.pictures.at(-1);
    if (!last || news.when - last.at >= PICTURE_EVERY || news.when < last.at) {
      tape.pictures.push(this.picture(news.number)); // it shows what this news tells already
      tape.pictures.splice(0, tape.pictures.length - 3);
    }
    tape.news = tape.news.filter((n) => n.count > tape.pictures[0].after).slice(-MOST_NEWS);
    const had = this.open, little = this.small;
    this.follow(news);
    if (little && this.small === little && little.news.length < MOST_NEWS) little.news.push(data);
    // What began with this very news has it in its picture; what was open before gets it added.
    if (had && this.open === had && had.news.length < MOST_NEWS) had.news.push(data);
    else if (this.open && this.open !== had && news.kind === 'scene') this.open.news.push(data); // a picture taken before anything of the scene happened
  }

  private follow(news: News): void {
    const w = this.life.world, open = this.open;
    switch (news.kind) {
      case 'scene': {
        if (open && (open.kind === 'hatching' || open.kind === 'form' || open.kind === 'farewell' || open.kind === 'room')) return;
        const moment = this.begin(news.big === 'farewell' ? 'farewell' : 'scene', news.cast, news.when + LONGEST, this.picture(news.number));
        if (!moment) return;
        moment.scene = news.scene;
        moment.line = news.upto;
        if (news.big === 'farewell' && w.farewell) moment.who = new Set([w.farewell.who, ...news.cast]);
        return;
      }
      case 'scene-over':
        if (open?.scene === news.scene && open.kind !== 'farewell') open.until = Math.min(open.until, news.when + TAIL);
        return;
      case 'egg': {
        if (!news.egg.called) {
          if (open && open.egg === news.egg.id) this.open = null; // it rests again: nothing came of it
          return;
        }
        if (open?.egg === news.egg.id) return;
        const moment = this.begin(news.egg.of ? 'form' : 'hatching', news.egg.of ? [news.egg.of.who] : [], news.when + LONGEST, this.picture(news.number));
        if (moment) moment.egg = news.egg.id;
        return;
      }
      case 'hatch':
        if (open && open.egg === news.egg) {
          open.who = new Set([news.creature.id, ...open.who]);
          open.cast.add(news.creature.id);
          open.until = Math.min(open.until, news.when + 45 * SECOND);
          delete open.egg; // the egg news that follow say nothing any more
        }
        return;
      case 'ceremony': {
        const { ceremony } = news;
        if (!ceremony.whirl || open?.kind === 'matching') return;
        this.begin('matching', ceremony.who, ceremony.whirl.ends + TAIL, this.picture(news.number));
        return;
      }
      case 'room-opens': {
        if (news.opens) return void this.begin('room', [news.opens.who, ...news.opens.cast.map((s) => s.who)], endOf(news.opens) + TAIL, this.picture(news.number));
        // Over, with the party seen; or called off before that: then it comes again, and that one is kept.
        if (open?.kind !== 'room') return;
        if (roomOf(w, [...open.who][0])?.opened) open.until = Math.min(open.until, news.when + TAIL);
        else this.open = null;
        return;
      }
      case 'gone':
        if (news.what === 'creature' && open?.kind === 'farewell' && open.who.has(news.id)) open.until = news.when + TAIL;
        return;
      case 'act':
        return this.sawAct(news.act, news.when);
    }
  }

  private sawAct(act: Act, when: number): void {
    const w = this.life.world, open = this.open;
    if (open) {
      open.acts++;
      open.verbs.add(act.do);
      if (w.creatures.some((c) => c.id === act.who)) open.cast.add(act.who);
    }
    const to = act.to && act.to !== act.who && w.creatures.some((c) => c.id === act.to) ? act.to : undefined;
    this.sawLittle(act, to, when);
    if (!act.works) return;
    if (to && MAKING_UP.includes(act.do) && when - (this.sore.get(pair(act.who, to)) ?? -Infinity) < SORE_REMEMBERED) {
      this.sore.delete(pair(act.who, to));
      return this.found('made-up', [act.who, to], act, when);
    }
    if (FIRSTS.includes(act.do) && this.isFirst(`${act.do}:${act.who}`, act.who)) return this.found('first', to ? [act.who, to] : [act.who], act, when);
    if (to && TOGETHER.includes(act.do) && !this.open && when - Number(this.store!.get('together') ?? -Infinity) >= TOGETHER_EVERY) {
      this.store!.set('together', String(when));
      return this.found('together', [act.who, to], act, when);
    }
  }
  private isFirst(key: string, who: string): boolean {
    if (this.firsts.has(key)) return false;
    this.firsts.add(key);
    this.store!.set('firsts', JSON.stringify([...this.firsts]));
    const came = this.life.creature(who)?.came ?? 0;
    return this.life.world.now - this.began > SETTLING || came > this.began;
  }
  private noted(event: WorldEvent): void {
    this.attend();
    // A first thing made: it is an event of its own, and no act says it.
    if (event.kind === 'thing-made' && event.who && this.life.creature(event.who) && this.isFirst(`make:${event.who}`, event.who)) this.found('first', [event.who], { do: 'make', ends: event.when }, event.when);
  }

  // ---- while you are away -----------------------------------------------------------------------------------------------

  /** Have you gone, or come back? Asked before anything else is done. */
  private attend(): void {
    const { owner, now } = this.life.world;
    if (!this.store) return;
    if (!owner.watching && this.away === undefined) {
      this.away = owner.since;
      this.store.set('away', String(this.away));
    } else if (owner.watching && this.away !== undefined) {
      const since = this.away;
      this.settle();
      if (now - since >= LONG_AWAY) {
        this.ensure(since);
        this.store.set('back', String(since));
      } else for (const m of this.store.rows('kept = 0')) if (m.absence === since && m.kind === 'small') this.store.remove(m.id); // too short a time to tell of
      this.away = undefined;
      this.store.set('away', '');
    }
  }
  private sawLittle(act: Act, to: string | undefined, when: number): void {
    if (this.away === undefined || when - this.away < SETTLE || !act.works || !this.life.creature(act.who)) return;
    const rank = to ? 3 : LIVELY.includes(act.do) || this.life.thing(act.to ?? act.about) ? 2 : 1;
    // One for each day of the absence: a long one would otherwise have nothing left after five days.
    const id = `s-${this.away}-${dayOf(when, this.life.world.offset)}`;
    if (this.taken.id !== id) this.taken = { id, rank: this.store!.rows('id = ?', id)[0]?.score ?? 0 };
    if (rank <= this.taken.rank) return;
    this.settle();
    const picture = this.before(when);
    if (!picture) return;
    const who = to ? [act.who, to] : [act.who];
    this.taken.rank = rank;
    this.small = { kind: 'small', verb: act.do, who: new Set(who), cast: new Set(who), at: Math.max(picture.at, this.away), until: Math.min(Math.max(act.ends, when), when + SMALL) + TAIL, picture, news: this.since(picture), away: true, acts: rank, verbs: new Set(), absence: this.away, id };
  }
  /** Writes the small one down as far as it has got, in place of the lesser one before it. */
  private settle(): void {
    const m = this.small;
    this.small = null;
    if (m) this.save(m, m.id!, m.acts);
  }
  /** Nothing at all from the time since then: how things are now, which is as quiet as it was. */
  private ensure(since: number): void {
    const known = `${since}-${this.today}`;
    if (this.ensured === known) return;
    this.ensured = known;
    if (this.store!.rows('day > ?', this.today - DAYS).some((m) => m.absence === since)) return;
    const w = this.life.world, cast = w.creatures.map((c) => c.id);
    const picture = this.picture(w.count.news);
    this.save({ kind: 'small', verb: 'quiet', who: new Set(cast), cast: new Set(cast), at: picture.at, until: picture.at, picture, news: [], away: true, acts: 0, verbs: new Set(), absence: since }, `s-${since}-${this.today}`, 0);
  }

  // ---- beginning and ending --------------------------------------------------------------------------------------------

  /** A moment that announces itself. One that is open is ended first, or, if it matters more, goes on. */
  private begin(kind: MomentKind, cast: string[], until: number, picture: Picture): Open | null {
    if (this.open && weight(this.open.kind) > weight(kind)) return null;
    if (this.open) this.close(this.open.kind !== 'together');
    this.open = { kind, verb: '', who: new Set(cast), cast: new Set(cast), at: picture.at, until, picture, news: [], away: !this.life.world.owner.watching, acts: 0, verbs: new Set(), absence: this.away };
    return this.open;
  }
  /** Something that is only known as it happens. If a moment is open, that one is now this; otherwise it begins on the tape. */
  private found(kind: MomentKind, who: string[], act: { do: string; ends: number }, when: number): void {
    const open = this.open;
    if (open) {
      if (weight(kind) > weight(open.kind)) Object.assign(open, { kind, verb: act.do, who: new Set([...who, ...open.who]), line: kind === 'made-up' ? undefined : open.line });
      return;
    }
    const picture = this.before(when);
    if (!picture) return;
    this.open = { kind, verb: act.do, who: new Set(who), cast: new Set(who), at: picture.at, until: Math.min(Math.max(act.ends, when) + TAIL, picture.at + LONGEST), picture, news: this.since(picture), away: !this.life.world.owner.watching, acts: 1, verbs: new Set([act.do]), absence: this.away };
  }
  /** The last picture of the tape that was taken long enough before this moment, and the news after it. */
  private before(when: number): Picture | undefined {
    const { pictures } = this.tape;
    return [...pictures].reverse().find((p) => when - p.at >= LEAD) ?? pictures[0];
  }
  private since(picture: Picture): string[] {
    return this.tape.news.filter((n) => n.count > picture.after).map((n) => n.data);
  }
  private close(save = true): void {
    const m = this.open;
    this.open = null;
    if (!m || !save || !this.store) return;
    // A scene that was broken off before anything happened is nothing to see again.
    if (m.kind === 'scene' && m.acts < 3) return;
    if ((m.kind === 'hatching' || m.kind === 'form') && m.egg) return; // it never opened
    this.save(m, `m-${m.at}-${++this.counter}`, 3 * m.cast.size + 2 * m.verbs.size + Math.min(m.acts, 12) / 2 + (m.line ? 3 : 0));
  }
  private save(m: Open, id: string, score: number): void {
    const welcome = JSON.parse(m.picture.welcome) as Extract<News, { kind: 'welcome' }>;
    const known = new Map(welcome.creatures.map((c) => [c.id, c.record]));
    for (const data of m.news) {
      const n = JSON.parse(data) as News;
      if (n.kind === 'creature' || n.kind === 'hatch') known.set(n.creature.id, n.creature.record);
    }
    const who = [...new Set([...m.who, ...m.cast])].filter((id) => known.has(id));
    if (!who.length) return;
    const spot = welcome.creatures.find((c) => c.id === who[0])?.at ?? this.life.spotOf(who[0]);
    const place = this.life.world.place;
    const names = who.map((id) => known.get(id)!.name);
    this.store!.add({
      id, ...(m.absence !== undefined && { absence: m.absence }), day: dayOf(m.at, this.life.world.offset), at: m.at, kind: m.kind, score,
      who, line: (m.kind === 'scene' && m.line) || lineFor(m.kind, names, m.verb),
      // Where it is about two, the picture (and the view, when it is watched) is of them and not of everybody who was about.
      faces: (['made-up', 'first', 'together'].includes(m.kind) ? who.filter((id) => m.who.has(id)) : who).slice(0, 6).map((id) => ({ id, record: known.get(id)! })),
      hour: welcome.hour, cave: !!(spot && areaAt(place, spot.x)?.roof), away: m.away, kept: false, format: FORMAT,
      news: [m.picture.welcome, ...m.news], place: m.picture.place,
    });
  }

  // ---- as time goes by ---------------------------------------------------------------------------------------------------

  /** Called with every turn of the server: ends what is over, and clears what is old. */
  tick(now: number): void {
    this.guard('looked after', () => {
      this.attend();
      if (this.open && this.life.world.now > this.open.until) this.close();
      if (this.small && this.life.world.now > this.small.until) this.settle();
      // A long quiet absence has its picture while it lasts, so that it is from then and not from your coming back.
      if (!this.small && this.away !== undefined && this.life.world.now - this.away >= QUIET_AFTER) this.ensure(this.away);
      const today = dayOf(now, this.life.world.offset);
      if (this.store && (today !== this.clearedDay || now - this.clearedAt > HOUR)) {
        this.clearedAt = now;
        this.clearedDay = today;
        this.store.clear(today);
      }
    });
  }
  /** As the server stops: what is going on is kept as far as it got. */
  stop(): void {
    this.guard('closed', () => (this.close(), this.settle()));
    this.stopListening();
    this.guard('closed', () => this.store?.close());
    this.store = null;
  }
  /** Beside the nightly copy of the world, so that what you have kept is there twice. */
  copy(folder: string): void {
    this.guard('copied', () => this.store?.copy(path.join(folder, 'copies', 'moments.sqlite')));
  }

  // ---- for the page -------------------------------------------------------------------------------------------------------

  private get today(): number {
    return dayOf(this.life.world.now, this.life.world.offset);
  }
  /** What has a name in it gets the one the creatures call you, or "you": as for any news on your own pages. */
  private fill(line: string): string {
    const { called, settings } = this.life.world;
    return heard(hide(line, called), settings.world.callsYou, 90).slice(0, 90);
  }
  cards(): MomentsNow {
    const today = this.today;
    const moments = this.guard('listed', () => {
      if (!this.store) return [];
      // The page may ask before anything else has happened since you came or went.
      this.attend();
      this.settle();
      const looked = Number(this.store.get('looked') ?? 0);
      const card = (m: Row) => ({
        id: m.id, day: m.day, at: m.at, kind: m.kind, line: this.fill(m.line), faces: m.faces, hour: Math.min(24, Math.max(0, m.hour)), cave: m.cave,
        kept: m.kept, fresh: m.at > looked, away: m.away, stays: m.kept && this.store!.stays(m.id, today),
      });
      return this.store.shown(today).sort((a, b) => b.at - a.at).slice(0, 400).map(card);
    }) ?? [];
    return { today, moments, ...(this.trouble && { trouble: this.trouble }) };
  }
  looked(): void {
    this.guard('noted', () => this.store?.set('looked', String(Math.round(this.life.world.now))));
  }
  /** Keep it for good, or let it go. Gives why not, if not. */
  keep(id: string, on: boolean): string | null {
    const done = this.guard('kept', () => {
      const store = this.store;
      const row = store?.rows('id = ?', id)[0];
      if (!store || !row) return 'that moment is not here any more';
      if (on && !row.kept && store.rows('kept = 1').length >= MOST_KEPT) return `there is room for ${MOST_KEPT} kept moments: let one go first`;
      store.keep(id, on);
      if (!on && !store.stays(id, this.today)) store.remove(id);
      return null;
    });
    return done === undefined ? 'that could not be done' : done;
  }
  /** One to play. Whatever can no longer be understood is left out; without its beginning, all of it is, with why. */
  play(id: string): Playback {
    const cannot = (why: string): Playback => ({ news: [], why });
    return this.guard('read', () => {
      const found = this.store?.read(id);
      if (!found) return cannot(`This one is not here any more: moments that are not kept go after ${DAYS} days.`);
      if (found.format > FORMAT) return cannot('This one was kept by a newer version of the game.');
      const { called, settings } = this.life.world;
      const news: News[] = [];
      for (const [i, raw] of found.news.entries()) {
        const data = i ? raw : { ...(raw as object), place: found.place, format: FORMAT };
        // Fields that the game no longer knows are dropped, and what was left out is filled in.
        const read = mend(News, data);
        const shown = read.ok ? newsFor(read.value, settings.world.callsYou, called, [], true) : null;
        if (shown && check(News, shown).ok) news.push(shown);
        else if (!i) return cannot('This one is from an older version of the game, and cannot be played any more.');
      }
      return { news };
    }) ?? cannot('This one is damaged, and cannot be played.');
  }
}

const pair = (a: string, b: string) => [a, b].sort().join('+');
const weight = (kind: MomentKind) => ({ hatching: 5, form: 5, matching: 5, farewell: 6, room: 5, first: 3, 'made-up': 4, scene: 2, together: 1, small: 0 })[kind];
