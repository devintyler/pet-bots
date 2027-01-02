// What this page knows of the home: who and what is here. News go in, and the stage is told at the right moment.
import type { Line } from '../shared/wind.ts';
import type { SkyNow } from '../shared/sky.ts';
import type { Act, CreatureNow, DreamNow, EggNow, News, SayingNow, SceneNow, ThingNow } from '../shared/messages.ts';
import type { Stage } from '../shared/drawing.ts';
import type { Place, Spot } from '../shared/place.ts';
import type { ShopNow, SparkNow } from '../shared/shop.ts';
import type { FeelSettings } from '../shared/settings.ts';
import type { Together } from '../shared/together.ts';
import type { TreeNow } from '../shared/tree.ts';
import type { ToastNow } from '../shared/toasting.ts';
import type { OnMind } from '../shared/mind.ts';
import type { TalkNow } from '../shared/talk.ts';
import type { Ceremony, Wardrobe } from '../shared/forms.ts';
import type { VisitorNow } from '../shared/visitor.ts';
import type { CeremonyNow } from '../shared/ceremony.ts';
import type { Clock } from './clock.ts';

type Welcome = Extract<News, { kind: 'welcome' }>;
export type RoomEvents = {
  welcome(news: Welcome, first: boolean): void;
  act(act: Act): void;
  feel(feel: FeelSettings): void;
  together(): void; // hearts, wishes, or what is new
  tree?(): void; // the rooms in the old tree
  opens?(c: CeremonyNow | null): void; // one of them is being opened; null: that is over, or was called off
  sky?(sky: SkyNow): void; // the weather has turned, or the snowman has grown
  farewell(who: CreatureNow): void; // it sets off for good
  left(who: CreatureNow): void; // and now it is gone
  changed(): void; // somebody or something came, went, or changed
  scene?(scene: SceneNow, playing: boolean): void; // one begins; `playing`: it had begun before this page saw it
  sceneOver?(scene: number): void;
  dream?(dream: DreamNow): void;
  /** Somebody's finger has been at the scenery: yours here or on another page. `fresh`: it has only just happened. */
  touched?(news: Extract<News, { kind: 'touched' }>, fresh: boolean): void;
  gusted?(from: number, to: number, line: Partial<Line>): void;
  lamps?(): void; // which lamps are dark has changed
  words?(): void; // a name, the lines left, or somebody asking for a name
  heard?(who: string[]): void; // your line has reached these
  heart?(who: string, hearts: number): void; // this one's heart has just filled: show the moment
};

export class Room {
  may: 'act' | 'look' = 'look';
  place: Place | null = null;
  creatures = new Map<string, CreatureNow>();
  things = new Map<string, ThingNow>();
  eggs = new Map<string, EggNow>();
  wardrobes = new Map<string, Wardrobe>(); // of those who have more than their original form
  ceremony: Ceremony | null = null; // the latest; it is over when its `until` is
  opened: { egg: string; who: string; when: number; at: Spot; again: boolean } | null = null; // the egg that opened last; again: a second egg
  hatched = new Set<string>(); // came out of an egg while this page was open
  together: Together | null = null;
  /** The rooms in the old tree (shared/tree.ts); left out where the place has no tree home. */
  tree: TreeNow | undefined = undefined;
  /** The room in the old tree that is being opened now (world/ceremony.ts; home/ceremony/ plays it). */
  opens: CeremonyNow | null = null;
  /** Marshmallows being toasted by the fire in the old tree now (world/toasting.ts; home/toasting/ plays them). */
  toasting: ToastNow[] = [];
  acts = new Map<string, Act>(); // the latest of each creature, also when it is over
  scene: SceneNow | null = null; // the one that is being played
  visitors = new Map<string, VisitorNow>(); // butterflies and the like: to look at only
  sparks = new Map<string, SparkNow>();
  shop: ShopNow | null = null; // null: there is none here
  names = new Map<string, string>(); // that you or they have given, to things, points and kinds of visitor. The owner's pages only
  saying: SayingNow | null = null; // lines left to say today
  minds = new Map<string, OnMind>(); // what those with nine hearts have on their minds (world/mind.ts). The owner's pages only
  talks: Map<string, TalkNow> | null = null; // talking at nine hearts (world/talk.ts). null: nobody can talk in this home, or this page only looks
  nameWanted: { who: string; what: string } | null = null;
  dark = new Map<string, number>(); // lamps you have put out: the point, and until when
  #stage: Stage;
  #clock: Clock;
  #events: RoomEvents;
  #later: News[] = [];
  #waits = false;
  #time = 0;

  constructor(stage: Stage, clock: Clock, events: RoomEvents) {
    this.#stage = stage;
    this.#clock = clock;
    this.#events = events;
  }

  /** Nobody has looked for a while: what has piled up is not played any more. The next welcome says how things are now. */
  startAfresh(): void {
    this.#later = [];
    this.#waits = true;
  }

  hear(news: News): void {
    if (this.#waits && news.kind !== 'welcome') return;
    if (news.kind === 'welcome') {
      this.#later = [];
      this.#clock.set(news.when, news.hour);
      this.#welcome(news);
      return;
    }
    // An act may be told long before it starts: the stage waits by itself. Anything else is shown at its own moment, for
    // instance a plum that changes hands in the middle of an act.
    this.#later.push(news);
    this.#later.sort((a, b) => a.when - b.when || a.number - b.number);
  }
  /** Every frame: passes on whatever is due by now. */
  update(now: number): void {
    this.#time = now;
    for (const [point, until] of this.dark) if (now >= until) this.lamp(point, null); // it lights itself again
    while (this.#later.length && this.#later[0].when <= now) this.#apply(this.#later.shift()!);
  }
  is(id: string): 'creature' | 'thing' | 'egg' | 'spark' | null {
    return this.creatures.has(id) ? 'creature' : this.things.has(id) ? 'thing' : this.eggs.has(id) ? 'egg' : this.sparks.has(id) ? 'spark' : null;
  }
  /**
   * The egg in which this creature is: its second one, or the one it is coming out of just now. There is no picture of it then, and it
   * is shown as that egg. An id that the stage does not know any more, some time after it hatched, does no harm.
   */
  eggOf(id: string): string | null {
    for (const e of this.eggs.values()) if (e.of?.who === id) return e.id;
    return this.opened && this.opened.who === id ? this.opened.egg : null; // asked with no id at all (a dream of nobody) it once took nothing for a match
  }
  /** The name of a creature, also while it is an egg and changes; nothing for anybody who is not here. */
  nameOf(id: string): string | undefined {
    return this.creatures.get(id)?.record.name ?? [...this.eggs.values()].find((e) => e.of?.who === id)?.of?.name;
  }
  /** What you have just done to a lamp, before the server has heard of it. */
  lamp(point: string, until: number | null): void {
    if (until) this.dark.set(point, until);
    else this.dark.delete(point);
    this.#events.lamps?.();
  }
  /** It has been tapped: it flies up at once, before the server has heard of it. */
  takeSpark(id: string): void {
    if (this.sparks.delete(id)) this.#stage.gone(id);
  }
  /** The server said no, or nothing at all: shows it again as it was last known. */
  putBack(id: string): void {
    this.#stage.carry(id, null);
    const creature = this.creatures.get(id);
    const thing = this.things.get(id);
    if (creature) this.#stage.creature({ ...creature, carried: false });
    if (thing) this.#stage.thing(thing);
  }

  #welcome(news: Welcome): void {
    const first = !this.place;
    this.may = news.may;
    this.place = news.place;
    if (this.#waits) this.#stage.afresh(); // everybody appears where they are now, instead of hurrying there
    this.#waits = false;
    this.#stage.place(news.place);
    this.#stage.feel(news.feel);
    // After a break the same stage goes on, so that nobody flickers: take away who left, and update the rest.
    const here = new Set([...news.creatures, ...news.things, ...news.eggs, ...news.visitors, ...(news.sparks ?? [])].map((x) => x.id));
    for (const store of [this.creatures, this.things, this.eggs, this.visitors, this.sparks])
      for (const id of [...store.keys()])
        if (!here.has(id)) {
          store.delete(id);
          const inside = news.eggs.find((e) => e.of?.who === id); // it has wrapped itself up meanwhile
          if (inside) this.#stage.wrap(id, inside, 0);
          else this.#stage.gone(id);
        }
    for (const c of news.creatures) this.#creature(c);
    for (const t of news.things) this.#thing(t);
    for (const e of news.eggs) this.#egg(e);
    for (const v of news.visitors) this.#visitor(v);
    for (const s of news.sparks ?? []) this.#spark(s);
    this.shop = news.shop ?? null;
    this.together = news.together ?? null;
    this.tree = news.tree;
    this.toasting = news.toasting ?? [];
    this.names = new Map((news.names ?? []).map((n) => [n.what, n.name]));
    this.saying = news.saying ?? null;
    this.minds = new Map((news.minds ?? []).map((m) => [m.who, m.mind]));
    this.talks = news.talks ? new Map(news.talks.map((t) => [t.who, t])) : null;
    this.nameWanted = news.nameWanted ?? null;
    this.dark = new Map((news.dark ?? []).map((d) => [d.point, d.until]));
    this.wardrobes = new Map((news.wardrobes ?? []).map((w) => [w.who, w]));
    this.opens = news.opens ?? null;
    this.#events.welcome(news, first);
    this.#events.opens?.(this.opens);
    this.#events.feel(news.feel);
    this.scene = null;
    this.acts.clear();
    for (const act of news.acts) this.#act(act);
    if (news.scene) this.#scene(news.scene, true);
    for (const d of news.dreams ?? []) this.#events.dream?.(d);
    this.ceremony = null;
    if (news.ceremony) this.#ceremony(news.ceremony);
    this.#events.lamps?.();
    this.#events.words?.();
    this.#events.changed();
  }
  #apply(news: News): void {
    switch (news.kind) {
      case 'act':
        return this.#act(news.act);
      case 'feel':
        this.#stage.feel(news.feel);
        return this.#events.feel(news.feel);
      case 'tree':
        this.tree = news.tree;
        this.#events.tree?.();
        break;
      case 'room-opens':
        this.opens = news.opens ?? null;
        return this.#events.opens?.(this.opens);
      case 'toasting':
        this.toasting = news.toasting;
        break;
      case 'together':
        this.together = news.together;
        return this.#events.together();
      case 'creature':
        this.#creature(news.creature);
        break;
      case 'thing':
        this.#thing(news.thing);
        break;
      case 'egg':
        this.#egg(news.egg);
        break;
      case 'spark':
        return this.#spark(news.spark);
      case 'sky':
        return this.#events.sky?.(news.sky);
      case 'shop':
        this.shop = news.shop;
        break;
      case 'wardrobe':
        this.wardrobes.set(news.wardrobe.who, news.wardrobe);
        break;
      case 'ceremony':
        return this.#ceremony(news.ceremony);
      case 'scene':
        return this.#scene(news, false);
      case 'scene-over':
        if (this.scene?.scene === news.scene) this.scene = null;
        return this.#events.sceneOver?.(news.scene);
      case 'dream':
        return this.#events.dream?.(news);
      case 'touched':
        if (news.how === 'light') {
          if (news.until) this.dark.set(news.point, news.until);
          else this.dark.delete(news.point);
          this.#events.lamps?.();
        }
        return this.#events.touched?.(news, this.#time - news.when < 3000);
      case 'gusted':
        if (this.#time - news.when < 3000) this.#events.gusted?.(news.from, news.to, { up: news.up, slope: news.slope });
        return;
      case 'named':
        if (news.name) this.names.set(news.what, news.name);
        else this.names.delete(news.what);
        this.#events.words?.();
        break;
      case 'name-wanted':
        if (news.who) this.nameWanted = { who: news.who, what: news.what };
        else if (this.nameWanted?.what === news.what) this.nameWanted = null;
        return this.#events.words?.();
      case 'heard':
        // late news: that moment has passed
        if (this.#time - news.when < 4000) this.#events.heard?.(news.who);
        return;
      case 'heart':
        // late news: that moment has passed (it waits for you, and is told when you are there)
        if (this.#time - news.when < 4000 && this.creatures.has(news.who)) this.#events.heart?.(news.who, news.hearts);
        return;
      case 'mind':
        if (news.mind) this.minds.set(news.who, news.mind);
        else this.minds.delete(news.who);
        return;
      case 'talk':
        (this.talks ??= new Map()).set(news.talk.who, news.talk);
        return this.#events.together(); // what it keeps about you is on its card (the lines are drawn every frame: talk.ts)
      case 'saying':
        this.saying = { left: news.left, perDay: news.perDay };
        return this.#events.words?.();
      case 'wrap':
        // It is not gone: its egg says who is in there.
        this.creatures.delete(news.who);
        this.eggs.set(news.egg.id, news.egg);
        this.#stage.wrap(news.who, news.egg, news.when);
        break;
      case 'visitor':
        return this.#visitor(news.visitor); // comes often, and changes nothing in the lists on the page
      case 'hatch':
        this.opened = { egg: news.egg, who: news.creature.id, when: news.when, at: news.creature.at, again: !!this.eggs.get(news.egg)?.of };
        this.eggs.delete(news.egg);
        this.creatures.set(news.creature.id, news.creature);
        this.hatched.add(news.creature.id);
        this.#stage.hatch(news.egg, news.creature, news.when);
        break;
      case 'farewell': {
        const who = this.creatures.get(news.who);
        if (who && this.#time - news.when < 3000) this.#events.farewell(who);
        return;
      }
      case 'gone': {
        const who = this.creatures.get(news.id);
        if (news.what === 'spark') return this.takeSpark(news.id);
        for (const store of [this.creatures, this.things, this.eggs, this.visitors, this.minds]) store.delete(news.id);
        this.talks?.delete(news.id); // a goodbye: what it kept of your talks goes with it
        this.#stage.gone(news.id);
        if (who && this.#time - news.when < 3000) this.#events.left(who);
        if (news.what === 'visitor') return;
        break;
      }
    }
    this.#events.changed();
  }
  #act(act: Act): void {
    const c = this.creatures.get(act.who);
    if (!c) return;
    // Waking is told only as an act: without this the Zs went on over its room in the tree.
    if ((c.stance === 'sleep' || c.stance === 'nap') && act.do !== 'nap') this.creatures.set(act.who, { ...c, stance: 'stand' });
    this.#stage.act(act);
    this.acts.set(act.who, act);
    if (act.ends > this.#time) this.#events.act(act); // what is over is not said any more
  }
  #scene(scene: SceneNow, playing: boolean): void {
    this.scene = scene;
    this.#events.scene?.(scene, playing);
  }
  #ceremony(c: Ceremony): void {
    this.ceremony = c;
    if (c.whirl) this.#stage.whirl(c.who as [string, string], c.whirl);
  }
  #creature(c: CreatureNow): void {
    this.creatures.set(c.id, c);
    this.#stage.creature(c);
  }
  #thing(t: ThingNow): void {
    this.things.set(t.id, t);
    this.#stage.thing(t);
  }
  #visitor(v: VisitorNow): void {
    this.visitors.set(v.id, v);
    this.#stage.visitor(v);
  }
  #spark(s: SparkNow): void {
    this.sparks.set(s.id, s);
    this.#stage.spark(s);
  }
  #egg(e: EggNow): void {
    this.eggs.set(e.id, e);
    this.#stage.egg(e);
  }
}
