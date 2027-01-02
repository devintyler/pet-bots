// What every part of the world works with: the world itself, the news and events that come out of it, and a few small
// questions that everybody asks. No clock, no network and no files in here: whoever runs the world says what time it is.
import { SNOWMAN } from '../shared/sky.ts';
import { TREE, TREE_FIRE, fireAt } from '../shared/tree.ts';
import type { WorldEvent } from '../shared/event.ts';
import { OWNER } from '../shared/together.ts';
import { modelOf, paper } from './making.ts';
import type { Act, CreatureNow, News, ThingNow } from '../shared/messages.ts';
import { canStand, groundAt } from '../shared/place.ts';
import type { Spot } from '../shared/place.ts';
import type { Scene, Situation } from '../shared/scene.ts';
import type { Feel } from '../shared/verbs.ts';
import { visitorAt, visitorKind } from '../shared/visitor.ts';
import { dirtSeen } from './care.ts';
import { givenName } from './names.ts';
import { between } from './luck.ts';
import { HOUR, MINUTE, SECOND } from './state.ts';
import type { Creature, Later, Thing, Visitor, World } from './state.ts';
import { along } from './walk.ts';

type Told = News extends infer N ? (N extends News ? Omit<N, 'number' | 'when'> : never) : never;

/** A scene as the model wrote it, with the moment it was asked about. */
export type Kept = { scene: Scene; asked: Situation; area?: string; until: number };

export class Life {
  world: World;
  news: News[] = []; // for the page; whoever runs the world takes them out
  events: WorldEvent[] = []; // for the log
  /** Called when it is time for a scene. Whoever writes them answers, now or later, with `startScene`. */
  onScene: ((situation: Situation) => void) | null = null;

  /** A model is writing a scene for this area right now: nobody walks out of it meanwhile. Not saved. */
  asking: string | null = null;
  /** While a question about a scene is out: who stops now and then to think (answers.ts). Not saved. */
  question: { who: string; next: number } | null = null;
  /** An answer that came when it could not be played, kept for a little while (answers.ts). Not saved. */
  kept: Kept | null = null;
  /**
   * A scene to watch in a test home has just set its stage (staged.ts): until then the world's own big moments wait (a heart
   * filling, a transformation), so that they do not overtake the scene (I45). Not saved; never set in the real game.
   */
  staged: { until: number } | null = null;
  /** A model may be asked why a creature takes the colour of its room (choosing.ts; the server says so). Not saved. */
  asksWhy = false;
  /** Does one of the owner's pages show the old tree now? The server says so; undefined: nobody has, and `owner.area` counts. Not saved. */
  treeSeen: boolean | undefined = undefined;
  /** Called when somebody has come out of an egg, so that its record can be kept. */
  onHatched: ((c: Creature) => void) | null = null;

  /** Called when somebody has changed by growing up, for the same reason. */
  onGrown: ((c: Creature) => void) | null = null;

  /** Hears everything that is told and noted, as it happens (album.ts). It only looks, and must not throw. */
  watch?: { told(news: News): void; noted(event: WorldEvent): void };

  constructor(world: World) {
    this.world = world;
  }
  tell(news: Told): void {
    const whole = { number: ++this.world.count.news, when: Math.round(this.world.now), ...news } as News;
    this.news.push(whole);
    this.watch?.told(whole);
  }
  /** Writes an event down and gives its number, so that what follows from it can point back. */
  note(event: Omit<WorldEvent, 'number' | 'when'>): number {
    const w = this.world;
    const whole = { number: ++w.count.event, when: Math.round(w.now), ...event };
    for (const key of Object.keys(whole) as (keyof typeof whole)[]) if (whole[key] === undefined) delete whole[key];
    this.events.push(whole);
    w.recent.push(whole);
    if (w.recent.length > 60) w.recent.shift();
    this.watch?.noted(whole);
    // Whom or what somebody had to do with today, for its dreams.
    const who = this.creature(whole.who), with_ = whole.thing ?? whole.whom ?? whole.point;
    if (who && with_) (who.today ??= {})[with_] = (who.today[with_] ?? 0) + 1;
    return whole.number;
  }
  later(later: Later): void {
    this.world.later.push(later);
  }
  creature(id: string | undefined): Creature | undefined {
    return this.world.creatures.find((c) => c.id === id);
  }
  thing(id: string | undefined): Thing | undefined {
    return this.world.things.find((t) => t.id === id);
  }
  visitor(id: string | undefined): Visitor | undefined {
    return this.world.visitors.find((v) => v.id === id);
  }
  /** For sentences. Whoever has said goodbye keeps the name, and a visitor that has long left is still called what it was. */
  /** `given`: false where the names that you gave are not to be used (see names.ts). */
  nameOf(id: string | undefined, given = true): string | undefined {
    const own = given ? givenName(this, id ?? '') : undefined;
    if (own) return own;
    const wrapped = this.world.forms?.wrapped?.creature;
    return this.creature(id)?.record.name ?? (wrapped && wrapped.id === id ? wrapped.record.name : undefined) ?? this.world.left.find((l) => l.creature.id === id)?.creature.record.name ?? (this.thing(id)?.wrapped ? 'Present' : this.thing(id)?.record.name) ?? this.world.names[id ?? ''] ?? visitorKind(id) ?? (id === TREE_FIRE ? 'the fire' : id);
  }
  held(c: Creature): Thing | undefined {
    return this.world.things.find((t) => t.heldBy === c.id);
  }
  /** Where somebody, something, an egg, a visitor or a point is right now. For a visitor: the ground below it. */
  spotOf(id: string | undefined): Spot | undefined {
    const c = this.creature(id);
    if (c) return whereNow(c, this.world.now).at;
    const t = this.thing(id);
    if (t) return t.at ?? this.spotOf(t.heldBy ?? t.in); // OWNER's basket is nowhere in the home
    const v = this.visitor(id);
    if (v) return v.sits ? this.spotOf(v.on) : below(this.world, visitorAt(v, this.world.now));
    if (id === SNOWMAN) return this.snowman;
    if (id === TREE_FIRE && this.world.tree?.rooms.length) return { patch: TREE.area, ...fireAt(this.world.tree.rooms.length) };
    return (this.world.eggs.find((e) => e.id === id) ?? this.world.place.points.find((p) => p.id === id))?.at;
  }
  /** Just behind it, where one stands to build, so that nobody is in the way of the watcher's eye. */
  get snowman(): Spot | undefined {
    const at = this.world.place.snowman;
    return at && this.world.sky.snowman ? { patch: 'glade', x: at.x, z: at.z - 0.35 } : undefined;
  }
  tellCreature(c: Creature): void {
    this.tell({ kind: 'creature', creature: asNow(c, this.world.now) });
  }
  tellThing(t: Thing): void {
    this.tell({ kind: 'thing', thing: thingNow(this, t) });
  }
  /** The hour in the home, 0 to 24. */
  hour(at = this.world.now): number {
    return hourAt(at, this.world.offset);
  }
  get night(): boolean {
    return isNight(this.hour(), this.world.settings.world);
  }
  /** The moment when the clock next shows this hour. */
  nextTime(hour: number): number {
    return this.world.now + ((hour - this.hour() + 24) % 24) * HOUR;
  }
  /** A feeling begins. It has a cause and wears off by itself: a fright in seconds, being cross takes longer. */
  feels(c: Creature, is: Feel, from: WorldEvent['from'], because?: number): void {
    const { now, luck } = this.world;
    const wasSame = c.feel.is === is && c.feel.until > now;
    c.feel = { is, until: now + LASTS[is] * between(luck, 0.7, 1.4) * SECOND, because };
    if (!wasSame && is !== 'calm') c.feel.because = this.note({ kind: 'felt', from, who: c.id, feel: is, because });
    // Newly sad: in a moment it sits with it, and a friend may come over (console.ts says whether, and who).
    if (!wasSame && is === 'sad') this.later({ when: now + LOW_AFTER, kind: 'low', who: c.id });
  }
}

/** The ground below a point in the air. It may be water: whoever goes there looks for the nearest free spot. */
export function below(w: World, { x, y, z }: { x: number; y: number; z: number }): Spot {
  const able = w.place.patches.filter((p) => !p.water && p.height <= y + 0.1 && canStand(w.place, { patch: p.id, x, z })).sort((a, b) => b.height - a.height);
  return { patch: (able[0] ?? groundAt(w.place, x)).id, x, z };
}

/** Newly sad, so long before it sits down with it (console.ts): what it was at ends first. */
const LOW_AFTER = 1500;
/** How many seconds a feeling lasts, about. */
const LASTS: Record<Feel, number> = { calm: 0, happy: 40, joy: 45, love: 40, curious: 14, surprised: 7, proud: 25, shy: 14, sad: 90, scared: 18, cross: 28, sleepy: 40 };

export const hourAt = (at: number, offset: number) => (((at + offset * MINUTE) / HOUR) % 24 + 24) % 24;
export const isNight = (hour: number, { nightFrom, nightTo }: { nightFrom: number; nightTo: number }) =>
  nightFrom < nightTo ? hour >= nightFrom && hour < nightTo : hour >= nightFrom || hour < nightTo;

/** Verbs that hold on after they end, until the creature does something else. */
export const HOLDS: readonly string[] = ['guard', 'hide', 'sulk', 'sit', 'nap'];

export function whereNow(c: Creature, now: number): { at: Spot; facing: Creature['facing'] } {
  const a = c.act;
  if (!a) return { at: c.at, facing: c.facing };
  if (now >= a.arrives) return { at: a.path.at(-1) ?? c.at, facing: a.faces ?? c.facing };
  if (!a.path.length) return { at: c.at, facing: c.facing };
  const { at, dx } = along(a.path, (now - a.starts) / (a.arrives - a.starts));
  return { at, facing: Math.abs(dx) < 0.02 ? c.facing : dx > 0 ? 'right' : 'left' };
}
/** Where it will be when it has finished walking. */
export const whereTo = (c: Creature): Spot => c.act?.path.at(-1) ?? c.at;
export const walking = (c: Creature, now: number) => !!c.act?.path.length && now < c.act.arrives;
/** Still coming out of its egg, or whirling round with a friend: it is left alone. */
export const hatching = (c: Creature, now: number) => Math.max(c.hatches ?? 0, c.whirls ?? 0) > now;
/** Is a scene in a test home still holding the world's own big moments back (`staged`)? */
export const staging = (life: Life): boolean => !!life.staged && life.world.now < life.staged.until;
export const asleep = (c: Creature) => c.stance === 'nap' || c.stance === 'sleep';
export const actsNow = (w: World): Act[] => w.creatures.flatMap((c) => (c.act && !c.carried && (w.now < c.act.ends || HOLDS.includes(c.act.do)) ? [c.act] : []));
export const asNow = (c: Creature, now: number): CreatureNow => ({
  id: c.id, record: c.record, ...(dirtSeen(c) > 0 && { dirt: dirtSeen(c) }), ...(c.upset && { upset: { why: c.upset.why, ...(c.upset.of && { of: c.upset.of }), since: c.upset.since, ...(c.upset.way === 'peeks' && { shy: true }) } }), ...(c.voiceWas && { voiceWas: c.voiceWas }), ...whereNow(c, now), feel: c.feel.until > now ? c.feel.is : 'calm', stance: c.stance, carried: c.carried,
  ...(c.invites?.asking && c.invites.until > now && { invites: { thing: c.invites.thing, until: c.invites.until } }),
  ...(c.rhythm?.listening && c.rhythm.until > now && { rhythm: { beats: c.rhythm.beats, until: c.rhythm.until } }),
});
/** What the page may know of a thing: not what is in a present. */
export function thingNow(life: Pick<Life, 'creature'>, { made, hand, theirs, bought, record, room, ...t }: Thing): ThingNow {
  void made, hand, theirs, bought;
  const maker = life.creature(t.from ?? t.by), whose = t.for === OWNER ? undefined : life.creature(t.for)?.record.name;
  return { ...t, ...(room && t.in && { room }), record: t.wrapped ? paper(maker && modelOf(maker.record), whose) : record };
}
/** Half of how wide a creature stands. The world knows no drawings, so this is a rule of thumb. */
export const half = (c: Creature) => 0.3 * c.record.body.size;
export const seconds = (n: number) => n * SECOND;
