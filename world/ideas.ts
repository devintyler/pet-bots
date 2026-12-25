// What a creature may take into its head. Every idea is a small intention: something wakes its interest, it does
// something about it, and it comes to an end, with a look, a word or a sit-down.
//
// An idea says how much it feels like it now (`wants`, 0 = not at all, 1 = ordinary, more = eager) and then gives its
// steps. `calm` ideas are preferred after lively ones. `rest` is how many minutes it keeps away from the same idea.
// The running stories (gather, friend, practise, seat, stash) go on from one idea to the next for a day or so.
import type { Place, Spot } from '../shared/place.ts';
import type { Feel, How, MARKS } from '../shared/verbs.ts';
import { apart, around, portalFrom, together } from './walk.ts';
import { areaAt, areasOf } from '../shared/place.ts';
import { seasonNow } from '../shared/season.ts';
import { CROSSED } from './acts.ts';
import { asleep, hatching, walking, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { between, chance, one, weighted } from './luck.ts';
import { behindCover, somewhere } from './state.ts';
import { missing } from './habits.ts';
import { OWNER } from '../shared/together.ts';
import { VIEW } from './making.ts';
import { LYING_ABOUT, PRESENTS, UNPACKS, basketOf, drawingIsDue, freeOnShelf, hasMadeEnough, full, isScrap, isYours, lyingAbout, startWish } from './baskets.ts';
import { SHELF } from '../shared/furniture.ts';
import { SNOWMAN_DONE } from '../shared/sky.ts';
import { canBuild, isWinter, outside } from './sky.ts';
import { BATH, besideTub, isFull, isIts, tasteOf, tubAt, tubOf } from './care.ts';
import { bondOf, isClose, isLonely, isNew } from './bonds.ts';
import type { Creature, Plan, Step, Thing, Visitor, World } from './state.ts';
import { mutter } from './words.ts';
import type { Topic } from './words.ts';

/** Between two things that somebody makes of its own accord. */
const APART = 5 * 60 * 60_000;
/** Where one stands to build on the snowman: just behind it, so that it is not in the way of the watcher's eye. */
const snowmanSpot = (w: World): Spot | undefined => w.place.snowman && { patch: 'glade', x: w.place.snowman.x, z: w.place.snowman.z - 0.35 };

/** The moment, as one creature sees it. */
export class View {
  life: Life;
  me: Creature;
  at: Spot;
  constructor(life: Life, me: Creature) {
    this.life = life;
    this.me = me;
    this.at = whereNow(me, life.world.now).at;
  }
  get w() { return this.life.world; }
  get luck() { return this.w.luck; }
  get mind() { return this.me.record.mind; }
  get mood() { return this.me.mood; }
  get hand(): Thing | undefined { return this.life.held(this.me); }
  /** What lies around it. What is on the other side of a portal it neither sees nor goes to without a reason. */
  get place(): Place { return around(this.w.place, this.at.x); }
  /** You look, and at this part of the place. */
  get watched() { return this.w.owner.watching && (!this.w.owner.area || areaAt(this.w.place, this.at.x)?.id === this.w.owner.area); }
  /** You look, but at the other side of the portal. */
  get missed() { return this.w.owner.watching && !this.watched; }
  get season() { return seasonNow(this.w.settings.feel.season, this.w.now); }
  get portal() { return portalFrom(this.w.place, this.at.x); }
  get dusk() {
    const left = (this.w.settings.world.nightFrom - this.life.hour() + 24) % 24;
    return left < 3 && !this.life.night;
  }
  /** Things on the ground that anybody may take: a present that waits for you is not one of them. */
  get loose(): Thing[] {
    return this.w.things.filter((t) => t.at && !t.wrapped && together(this.w.place, t.at, this.at));
  }
  /** One to do something with: rather its favourite or a near one, and hardly ever one from its own collection. */
  thing(fits = (_: Thing) => true): Thing | undefined {
    const p = this.me.project, heap = p && !p.finished && ['gather', 'stash'].includes(p.kind) ? this.life.spotOf(p.point) : undefined;
    return weighted(this.luck, this.loose.filter(fits).map((t) => {
      const much = (t.id === this.me.dear.thing ? 1.6 : 1) + 1 / (0.6 + apart(t.at!, this.at));
      return [t, heap && apart(t.at!, heap) < 0.75 ? much * 0.1 : much];
    }));
  }
  point(...kinds: string[]): string | undefined {
    // Hiding places only when asked for: whoever strolls there cannot be seen. And nobody strolls into the bathtub.
    const able = this.place.points.filter((p) => (kinds.length ? kinds.includes(p.kind) : p.kind !== 'hide' && p.kind !== 'bath'));
    // Not the one it stands at: an idea should lead somewhere.
    const far = able.filter((p) => apart(p.at, this.at) > 0.5);
    // Rather a near one, but it does get about: the glade is wide.
    return weighted(this.luck, far.map((p) => [p.id, 1 / (2.5 + apart(p.at, this.at))])) ?? able[0]?.id;
  }
  /** A butterfly or the like that is near enough to be interesting; rather the nearest. */
  visitor(...kinds: Visitor['kind'][]): Visitor | undefined {
    return weighted(this.luck, this.w.visitors.map((v) => {
      const far = apart(this.life.spotOf(v.id)!, this.at);
      return [v, v.going || v.on || far > 6 || (kinds.length && !kinds.includes(v.kind)) ? 0 : 1 / (0.5 + far)];
    }));
  }
  get others(): Creature[] {
    return this.w.creatures.filter((c) => c !== this.me && !c.carried && !hatching(c, this.w.now) && together(this.w.place, whereNow(c, this.w.now).at, this.at));
  }
  /** Somebody awake to do something with; rather one it likes. */
  get friend(): Creature | undefined {
    return weighted(this.luck, this.others.filter((o) => !asleep(o) && !o.missed).map((o) => [o, 0.2 + bondOf(this.me, o.id)]));
  }
  /** What it has put away. */
  get basket(): Thing[] { return basketOf(this.w, this.me.id); }
  /** Where presents for you are laid out, as long as there is room. */
  get giftStone(): string | undefined {
    return this.w.things.filter(isYours).length < PRESENTS ? this.w.place.points.find((p) => p.kind === 'gifts' && !(this.justCame && !this.here(p.id)))?.id : undefined;
  }
  /** The shelf, if it has room and is in this part of the place. */
  get shelf(): string | undefined {
    const at = this.w.place.points.find((p) => p.kind === 'shelf')?.id;
    return at && this.here(at) && freeOnShelf(this.w) !== null ? at : undefined;
  }
  /** Is it out in the weather? */
  get out(): boolean { return outside(this.life, this.me); }
  /** Somewhere to get out of the rain and the wind, on this side of the portal. */
  get cover(): string | undefined {
    const all = this.w.place.points.filter((p) => (p.kind === 'sleep' || p.kind === 'hide') && this.here(p.id));
    return all.find((p) => p.at.patch === 'hollow')?.id ?? (all.length ? this.one(...all).id : undefined);
  }
  /** It came through the portal only a while ago. The cave is worth a longer stay. */
  get justCame(): boolean {
    const stay = areaAt(this.w.place, this.at.x)?.roof ? 14 : 6;
    return !!this.portal && this.w.now - (this.me.lastTime[CROSSED] ?? -Infinity) < stay * 60_000;
  }
  /** Is that on this side of the portal? */
  here(id: string | undefined): boolean {
    const at = this.life.spotOf(id);
    return !at || together(this.w.place, at, this.at);
  }
  /** The point where the portal is, on this side. */
  get ring(): string | undefined { return this.place.points.find((p) => p.kind === 'portal')?.id; }
  /** Somewhere on its other side. */
  beyond(): string | undefined {
    const there = this.portal && around(this.w.place, this.portal.there.x);
    return there ? weighted(this.luck, there.points.map((p) => [p.id, ['open', 'view', 'water', 'play'].includes(p.kind) ? 1 / (4 + apart(p.at, this.portal!.there)) : 0])) : undefined;
  }
  chance(share: number) { return chance(this.luck, share); }
  between(a: number, b: number) { return between(this.luck, a, b); }
  one<T>(...list: T[]): T { return one(this.luck, list); }
  /** The step, or nothing. For `[...maybe(0.5, step)]`. */
  maybe(share: number, ...steps: (Step | null)[]): Step[] {
    return this.chance(share) ? steps.filter((s) => s !== null) : [];
  }
  /** How it walks when nothing special is the matter. */
  get gait(): How | undefined {
    const { bold } = this.mind, { weight, bounce } = this.me.record.moves, { joy, energy } = this.mood, { is, until } = this.me.feel;
    if ((until > this.w.now && ['cross', 'sad', 'sleepy'].includes(is)) || isLonely(this.me)) return this.one('heavy', undefined); // nobody skips along when cross
    return weighted(this.luck, [[undefined, 2], ['bouncy', joy * bounce * 2.4], ['proud', bold * joy], ['heavy', weight * (1.1 - energy)], ['sneaky', (1 - bold) * 0.4]] as [How | undefined, number][]);
  }

  // ---- steps that many ideas share ----
  go(to: string | Spot, how = this.gait): Step {
    return typeof to === 'string' ? { do: 'go', to, how } : { do: 'go', at: to, how };
  }
  /** Says something, now and then only with a picture. The owner's setting decides how often it speaks at all. */
  say(topic: Topic, about?: string, share = 1, extra: Partial<Step> = {}): Step[] {
    if (!this.chance(Math.min(1, this.w.settings.pace.talk * 1.1 * share))) return [];
    const name = about && this.life.nameOf(about);
    // Said to one of the others, it is not about you.
    return [{ do: 'say', words: extra.to ? mutter(this.luck, topic, name, 0.35) : this.mutter(topic, name, 0.35), about, ...extra }];
  }
  /** Words for nobody in particular, or for you: then your name may be in them, if you have told them one. */
  mutter(topic: Topic, about: string | undefined, skill: number): string { return mutter(this.luck, topic, about, skill, !!this.w.settings.world.callsYou); }
  think(about: string, mark?: keyof typeof MARKS): Step { return { do: 'think', about, mark }; }
  sit(least = 6, most = 18): Step { return { do: 'sit', stay: this.between(least, most) }; }
  feel(feel: Feel): { feel: Feel } { return { feel }; }
}

/** `only`: when it can come up at all. For what most creatures never have on their minds. */
export type Idea = { only?: (v: View) => boolean; wants: (v: View) => number; calm?: boolean; rest: number; steps: (v: View) => Step[] | null };

/** Alone, on an ordinary day. */
const ALONE: Record<string, Idea> = {
  stroll: {
    calm: true, rest: 1.5, wants: () => 0.8,
    steps: (v) => {
      const seen = v.thing();
      return [v.go(v.chance(0.6) ? v.point()! : somewhere(v.w, v.at.x)), ...v.maybe(0.6, { do: 'look', to: seen?.id ?? v.point(), stay: v.between(1, 3) }), ...v.maybe(0.35, v.go(somewhere(v.w, v.at.x)), { do: 'look', to: v.point() })];
    },
  },
  'sit and look': {
    calm: true, rest: 3, wants: (v) => 1.2 - v.mood.energy * 0.4,
    steps: (v) => {
      const far = v.point()!, about = v.thing();
      return [
        v.go(v.point('view', 'open', 'water') ?? somewhere(v.w, v.at.x)), v.sit(3, 8), { do: 'look', to: far, stay: v.between(2, 6) },
        ...(about ? v.maybe(0.6, v.think(about.id, v.one('love', 'ask', undefined)), { do: 'look', to: about.id, stay: v.between(2, 5) }) : []),
        ...v.maybe(0.35, { do: 'say', words: v.mutter('song', undefined, 0.6), main: true }), v.sit(3, 10),
      ];
    },
  },
  study: {
    calm: true, rest: 2.5, wants: (v) => 0.5 + v.mind.curious + v.mood.curiosity * 0.6,
    steps: (v) => {
      const t = v.loose.find((x) => x.id === v.me.noticed) ?? v.thing();
      if (!t) return null;
      const end = v.one<Step[]>([{ do: 'nod', main: true }, ...v.say('verdict', t.id)], [{ do: 'refuse', main: true }, ...v.say('suspicious', t.id)], [{ do: 'laugh', main: true, ...v.feel('happy') }], [v.think(t.id, 'ask'), { do: 'wait', main: true }]);
      return [{ do: 'look', to: t.id }, { do: 'inspect', to: t.id, ...v.feel('curious') }, ...v.say('study', t.id, 0.8), ...v.maybe(0.5, { do: 'look', to: t.id, how: 'hard' }, { do: 'inspect', to: t.id }), ...end];
    },
  },
  toss: {
    rest: 4, wants: (v) => (v.loose.length || v.hand ? 0.4 + v.mood.joy * v.mood.energy : 0),
    steps: (v) => {
      const t = v.hand ?? v.thing();
      if (!t) return null;
      return [...(v.hand ? [] : [{ do: 'take', to: t.id } as Step, ...intoView(v, t), ...v.say('take', t.id, 0.4)]), ...juggle(v, t), { do: 'put' }];
    },
  },
  kick: {
    rest: 5, wants: (v) => (v.loose.some((t) => t.record.rolls) ? 0.3 + 0.9 * v.mood.joy * v.mood.energy : 0),
    steps: (v) => {
      const t = v.thing((x) => x.record.rolls);
      if (!t) return null;
      return [{ do: 'take', to: t.id }, v.go(somewhere(v.w, v.at.x), undefined), { do: 'kick', main: true, ...v.feel('happy') }, ...v.maybe(0.6, { do: 'kick' }), ...v.maybe(0.5, { do: 'laugh' }), { do: 'put', stay: 1 }];
    },
  },
  'jump out': {
    rest: 25, wants: (v) => (hideout(v) < 6 ? 0.6 * (v.mood.joy + v.mind.cheer) : 0),
    steps: (v) => [
      { do: 'look', to: v.point('hide'), how: 'secretly' }, { do: 'hide', how: v.one('sneaky', 'hurried'), stay: v.between(2, 4) },
      { do: 'go', at: outOfHiding(v), how: 'hurried' }, { do: 'laugh', main: true, ...v.feel('happy') },
      ...v.one<Step[]>([{ do: 'look' }, { do: 'say', words: v.one('boo!', 'boo?', 'nobody? oh') }], [{ do: 'look' }, ...v.say('peek', undefined, 1.6)], [{ do: 'look', to: v.point('hide') }]),
    ],
  },
  stalk: {
    rest: 16, wants: (v) => (v.loose.length ? 0.35 + 0.5 * v.mood.energy : 0),
    steps: (v) => {
      const t = v.thing();
      if (!t) return null;
      return [
        { do: 'look', to: t.id, how: 'secretly' }, ...v.maybe(hideout(v) < 4 ? 0.5 : 0, { do: 'hide', how: 'sneaky', stay: 1 }),
        { do: 'take', to: t.id, how: v.one('sneaky', 'hurried'), main: true, ...v.feel('proud') }, ...v.say('take', t.id), { do: 'toss' }, { do: 'put' },
      ];
    },
  },
  dance: {
    rest: 18, wants: (v) => v.mood.joy * v.mood.energy * 0.9,
    steps: (v) => [
      ...v.maybe(0.6, { do: 'say', words: v.mutter('song', undefined, 0.6) }), { do: 'dance', main: true, ...v.feel('joy') },
      // Did anybody see that?
      ...(v.watched && v.chance(0.6) ? [{ do: 'look', ...v.feel('shy'), stay: 1.5 } as Step, v.one<Step>({ do: 'wave' }, { do: 'hide', how: 'hurried', stay: 2.5 }, v.go(v.point()!, 'proud'))] : [{ do: 'wait' } as Step]),
    ],
  },
  forgot: {
    calm: true, rest: 50, wants: () => 0.45,
    steps: (v) => {
      const goal = v.point()!, half = v.life.spotOf(goal)!;
      const middle = { ...v.at, x: (v.at.x + half.x) / 2, z: (v.at.z + half.z) / 2 };
      return [v.think(v.thing()?.id ?? v.me.id, 'wow'), { do: 'go', at: middle, how: 'hurried' }, { do: 'wait', stay: 1 }, { do: 'look', to: goal }, ...v.say('forgot', undefined, 1.5), { do: 'refuse', main: true }, v.go(v.at, 'heavy')];
    },
  },
  noise: {
    rest: 60, wants: (v) => 0.3 + 0.2 * (1 - v.mind.bold),
    steps: (v) => {
      const from = v.point('hide', 'nest', 'portal', 'shop') ?? v.point()!;
      return [
        { do: 'look', to: from, how: 'hard', ...v.feel('surprised') }, ...v.say('noise', undefined, 1.5),
        ...(v.mind.bold > 0.35 || v.chance(0.4) ? [{ do: 'go', to: from, how: 'sneaky' } as Step, { do: 'look', to: from, how: 'hard' } as Step] : [{ do: 'hide', how: 'hurried', stay: 3, ...v.feel('scared') } as Step]),
        v.go(v.point()!, v.one('proud', undefined)), { do: 'wait', main: true }, ...v.say('nothing', undefined, 1.2),
      ];
    },
  },
  patrol: {
    calm: true, rest: 30, wants: (v) => 0.7 * v.mind.bold,
    steps: (v) => {
      const ends = [...v.place.points].sort((a, b) => a.at.x - b.at.x);
      const [a, b] = v.at.x < (ends[0].at.x + ends.at(-1)!.at.x) / 2 ? [ends[0], ends.at(-1)!] : [ends.at(-1)!, ends[0]];
      return [v.go(a.id, 'proud'), { do: 'look', to: b.id, how: 'hard' }, v.go(b.id, 'proud'), { do: 'look', to: a.id }, { do: 'nod', main: true, ...v.feel('proud') }];
    },
  },
  'think aloud': {
    calm: true, rest: 3, wants: () => 0.6,
    steps: (v) => {
      const t = v.thing() ?? v.hand;
      if (!t) return null;
      return [v.think(t.id, v.one('love', 'ask', 'wow', undefined)), { do: 'look', to: t.id }, ...v.say('look', t.id, 1.3), { do: 'wait', main: true }];
    },
  },
  stomp: {
    rest: 12, wants: (v) => (v.me.feel.is === 'cross' ? 3 : v.mood.joy < 0.3 ? 0.8 : 0.05),
    steps: (v) => [{ do: 'stomp', main: true, ...v.feel('cross') }, v.go(v.point()!, 'heavy'), v.one<Step>({ do: 'sulk', stay: 8 }, { do: 'sit', stay: 10 }), { do: 'wait', ...v.feel('calm') }],
  },
  nap: {
    calm: true, rest: 45, wants: (v) => (v.mood.energy < 0.2 ? 5 : v.mood.energy < 0.42 ? 0.8 : 0) * (v.watched ? 0.6 : 1),
    steps: (v) => {
      const bed = v.point('sleep');
      return [
        ...(bed && v.chance(0.7) ? [v.go(bed, 'heavy')] : v.maybe(v.here(v.me.dear.point) ? 0.6 : 0, v.go(v.me.dear.point, 'heavy'))), { do: 'sit', stay: 3, ...v.feel('sleepy') },
        { do: 'nap', main: true, stay: v.watched ? v.between(80, 200) : v.between(500, 1300) }, { do: 'look', to: v.point(), ...v.feel('sleepy') },
      ];
    },
  },
  'evening light': {
    calm: true, rest: 40, wants: (v) => (v.dusk && v.loose.some((t) => t.record.light) ? 2 : 0),
    steps: (v) => {
      const lamp = v.loose.find((t) => t.record.light);
      if (!lamp) return null;
      return [...v.say('evening', lamp.id), { do: 'take', to: lamp.id }, v.go(v.point('view', 'open', 'sleep')!), { do: 'put' }, v.sit(4, 8), { do: 'look', to: lamp.id, stay: 5, main: true, ...v.feel('love') }, v.sit(8, 20)];
    },
  },
  // ---- somewhere to play ----
  play: {
    rest: 7, wants: (v) => (v.place.points.some((p) => p.gives && p.gives !== 'foam') ? 0.5 + 1.6 * v.mood.joy * v.mood.energy : 0),
    steps: (v) => {
      const spots = v.place.points.filter((p) => p.gives && p.gives !== 'foam'); // a bath is something else
      const p = weighted(v.luck, spots.map((x) => [x, 1 / (2 + apart(x.at, v.at))]));
      if (!p) return null;
      const more = (): Step[] => [{ do: 'hop', to: p.id, ...v.feel('happy') }];
      return [
        ...(v.hand ? [{ do: 'put' } as Step] : []), { do: 'look', to: p.id, ...v.feel('curious') }, v.go(p.id, v.one('hurried', 'bouncy', undefined)),
        { do: 'hop', to: p.id, main: true, ...v.feel('joy') }, ...v.say(p.gives === 'leaves' ? ({ winter: 'snow', spring: 'petals' } as const)[v.season as 'winter'] ?? 'leaves' : p.gives!, undefined, 1.5), ...v.maybe(0.7, ...more()), ...v.maybe(0.35, ...more()),
        ...v.one<Step[]>([{ do: 'laugh' }], [{ do: 'look' }, ...(v.watched ? [{ do: 'wave' } as Step] : [])], [{ do: 'sit', stay: 4 }]),
      ];
    },
  },
  // ---- only in the cave ----
  /** It calls to the stone with the open mouth, and the stone says the same. The page answers (home/page.ts). */
  echo: {
    only: (v) => v.place.points.some((p) => p.id === ECHO), rest: 16, wants: (v) => 0.7 + 0.8 * v.mind.curious,
    steps: (v) => {
      const at = v.life.spotOf(ECHO)!; // it stands beside the stone and faces it, so that one sees the open mouth
      const call = (): Step[] => [{ do: 'say', words: v.one('hallo?', 'hoo!', 'who is it', 'me!', 'la la', 'boo!'), ...v.feel('curious') }, { do: 'look', to: ECHO, how: 'hard', stay: 2.5, ...v.feel('surprised') }];
      return [
        ...(v.hand ? [{ do: 'put' } as Step] : []), { do: 'go', at: { ...at, x: at.x + 0.95, z: at.z + 0.15 }, how: v.one('sneaky', undefined) }, { do: 'look', to: ECHO, main: true, stay: 1 }, ...call(), ...v.maybe(0.8, ...call()), ...v.maybe(0.35, ...call()),
        ...v.one<Step[]>([{ do: 'laugh', ...v.feel('happy') }], [{ do: 'wave', ...v.feel('happy') }], v.mind.bold < 0.5 ? [{ do: 'go', at: somewhere(v.w, v.at.x), how: 'hurried', ...v.feel('scared') }, { do: 'look', to: ECHO, how: 'secretly' }] : [{ do: 'nod', ...v.feel('proud') }]),
      ];
    },
  },
  /** A small concert: it listens to a crystal, plays, and bows to whoever is there. */
  concert: {
    only: (v) => v.place.points.some((p) => p.gives === 'chime'), rest: 20, wants: (v) => 0.6 + 0.9 * v.mood.joy,
    steps: (v) => {
      const p = v.place.points.find((x) => x.gives === 'chime')!.id, o = v.friend, play = (): Step => ({ do: 'hop', to: p, ...v.feel('joy') });
      return [
        ...(v.hand ? [{ do: 'put' } as Step] : []), ...(o ? v.maybe(0.6, { do: 'say', to: o.id, words: v.one('listen!', 'song now', 'sit and hear') }) : []), v.go(p), { do: 'look', to: p, how: 'hard', stay: 1, ...v.feel('curious') }, ...v.say('crystals', undefined, 1.5),
        { ...play(), main: true }, ...v.say('chime', undefined, 1.3), play(), ...v.maybe(0.5, play()), ...(o ? [{ do: 'bow', to: o.id, ...v.feel('proud') } as Step] : [{ do: v.watched ? 'wave' : 'nod', ...v.feel('proud') } as Step]), v.sit(3, 8),
      ];
    },
  },
  // ---- small visitors: they cannot be had, only met ----
  'watch a visitor': {
    calm: true, rest: 1.8, wants: (v) => (v.visitor() ? 0.7 + v.mind.curious + 0.4 * v.mood.curiosity : 0),
    steps: (v) => {
      const b = v.visitor()!, low = b.kind === 'frog' || b.kind === 'ladybird';
      const end = v.one<Step[]>([{ do: 'wave' }], [v.think(b.id, v.one('love', 'ask', 'wow'))], [{ do: 'nod' }], low ? [{ do: 'laugh', ...v.feel('happy') }] : [v.sit(3, 8)]);
      return [
        { do: 'look', to: b.id, ...v.feel(v.one('curious', 'surprised')) }, ...v.say(b.kind, b.id, 1.4),
        ...(low ? [{ do: 'inspect', to: b.id, main: true } as Step, ...v.say(b.kind, b.id, 0.7)] : [...v.maybe(0.6, v.go(b.id, 'sneaky')), { do: 'look', to: b.id, stay: v.between(3, 7), main: true } as Step]),
        ...end,
      ];
    },
  },
  'after a visitor': {
    rest: 4, wants: (v) => (v.visitor('butterfly', 'firefly', 'dragonfly', 'frog') ? 0.4 + 2 * v.mood.joy * v.mood.energy : 0),
    steps: (v) => {
      const b = v.visitor('butterfly', 'firefly', 'dragonfly', 'frog')!;
      const jump = (main?: true): Step => ({ do: 'hop', to: b.id, how: undefined, main, ...v.feel('happy') });
      return [
        ...(v.hand ? [{ do: 'put' } as Step] : []), { do: 'look', to: b.id, how: 'hard' }, { do: 'go', to: b.id, how: v.one('hurried', 'bouncy') }, jump(true), ...v.say('missed', b.id, 1.2),
        ...v.maybe(0.7, { do: 'go', to: b.id, how: 'hurried' }, jump()), ...v.maybe(0.35, { do: 'go', to: b.id, how: 'hurried' }, jump()),
        ...v.one<Step[]>([{ do: 'laugh' }], [{ do: 'look', to: b.id, stay: 2 }, { do: 'wave' }], [{ do: 'stomp' }, { do: 'wait' }], [v.sit(4, 8), { do: 'look', to: b.id }]),
      ];
    },
  },
  /** Butterflies come to whoever keeps still (visitors.ts). Now and then it even works. */
  'sit still': {
    calm: true, rest: 9, wants: (v) => (v.visitor('butterfly') ? 0.7 + 0.5 * v.mind.curious + 0.3 * (1 - v.mood.energy) : 0),
    steps: (v) => {
      const b = v.visitor('butterfly')!;
      if (v.w.place.points.some((p) => p.kind === 'hide' && apart(p.at, b.path.at(-1)!) < 1.1)) return null; // it could be a long wait, and nobody would see it
      return [v.go(b.id, 'sneaky'), { do: 'sit', stay: 1 }, ...v.say('hush', undefined, 1.8), { do: 'look', to: b.id, stay: v.between(6, 10), main: true }, { do: 'look', to: b.id, stay: v.between(3, 7) }, v.think(b.id, v.one('sad', 'ask'))];
    },
  },
  // ---- you, on the other side of the glass ----
  'look at you': {
    calm: true, rest: 5, wants: (v) => (v.watched ? 0.4 + v.mood.affection * 0.9 : 0),
    steps: (v) => [
      v.go(front(v)), { do: 'look', stay: v.between(1, 3) }, ...v.maybe(0.6, { do: 'wave', main: true, ...v.feel('happy') }), ...v.say('watcher', undefined, 0.9),
      ...v.maybe(0.5, { do: 'sit', stay: v.between(3, 6) }, { do: 'look', stay: v.between(3, 8), main: true }),
    ],
  },
  'show you': {
    rest: 18, wants: (v) => (v.watched && v.loose.length ? v.mood.affection * 0.8 : 0),
    steps: (v) => {
      const t = v.thing();
      if (!t) return null;
      return [{ do: 'take', to: t.id }, v.go(front(v)), { do: 'look' }, { do: 'say', about: t.id, mark: 'love', main: true, ...v.feel('proud') }, ...juggle(v, t, 1), { do: 'put' }, { do: 'look', stay: 2 }];
    },
  },
  /** Nobody has stroked it or played with it for a long time: it comes and says so. A few strokes, and it is all right again. */
  'wants to be stroked': {
    only: (v) => v.w.owner.watching && isLonely(v.me), calm: true, rest: 5, wants: (v) => 2 + 3 * v.me.longing,
    steps: (v) => [
      v.go(front(v, true), 'heavy'), { do: 'look', stay: v.between(2, 4), main: true, ...v.feel('sad') }, { do: 'say', words: v.mutter('lonely', undefined, 0.35), ...v.feel('sad') },
      ...v.one<Step[]>([{ do: 'sit', stay: v.between(8, 14) }, { do: 'look', stay: 4 }], [{ do: 'wave' }, v.sit(6, 12), { do: 'look', stay: 3 }], v.mind.bold > 0.5 ? [{ do: 'stomp' }, { do: 'sulk', stay: 8 }, { do: 'look', stay: 4 }] : [{ do: 'look', how: 'secretly' }, v.sit(8, 14)]),
    ],
  },
  /** It asks for something that nobody here can make. Your answer is on its card. */
  wish: {
    only: (v) => v.watched && !v.me.wish && !hasMadeEnough(v.w, v.me) && !isLonely(v.me) && bondOf(v.me, OWNER) > 0.15, rest: 14 * 60, wants: (v) => 0.5 + 0.5 * v.mind.curious,
    steps: (v) => {
      const t = startWish(v.life, v.me);
      return [v.think(t.id, 'love'), v.go(front(v)), { do: 'look', stay: 1 }, { do: 'say', about: t.id, mark: 'love', words: v.mutter('wish', t.record.name, 0.45), main: true, ...v.feel('shy') }, { do: 'look', stay: 5 }];
    },
  },
  'still wishes': {
    only: (v) => v.watched && !!v.me.wish, calm: true, rest: 25, wants: () => 0.5,
    steps: (v) => [v.think(v.me.wish!.thing, 'love'), ...v.maybe(0.6, v.go(front(v)), { do: 'say', about: v.me.wish!.thing, mark: 'ask', main: true }), { do: 'look', stay: 3 }],
  },
  // ---- food, a bath, and the shop ----
  /** Something to eat, if there is any: out of its basket, or from the ground. Nobody is ever hungry. */
  snack: {
    only: (v) => !v.hand && !isFull(v.w, v.me) && (v.basket.some((t) => t.record.food) || v.loose.some((t) => isIts(v.me, t))), rest: 70, wants: (v) => 0.6 + 0.4 * v.mood.joy,
    steps: (v) => {
      const own = v.basket.filter((t) => t.record.food), t = own.length ? v.one(...own) : v.thing((x) => isIts(v.me, x)), o = v.friend;
      if (!t) return null;
      return [{ do: 'take', to: t.id }, ...(o && !isNew(v.me, o) ? v.maybe(0.5, { do: 'go', to: o.id }) : []), { do: 'sit', stay: 1 }, ...dine(v, t)];
    },
  },
  /** When it is really dirty it gets into the tub by itself, and never gets at its back. */
  'takes a bath': {
    only: (v) => v.me.dirt > 0.6 && !v.life.night && !!tubOf(v.place) && !!tubAt(v.w, tubOf(v.place)!.at, v.me), rest: 9 * 60, wants: (v) => 0.4 + 0.8 * v.me.dirt,
    steps: (v) => {
      const { id } = tubOf(v.place)!;
      return [
        ...(v.hand ? [{ do: 'put' } as Step] : []), v.go(id), { do: 'hop', to: id, own: true, main: true, ...v.feel('happy') }, ...v.say('foam', undefined, 1.6), { do: 'sit', stay: v.between(5, 12) }, ...v.maybe(0.6, { do: 'say', words: v.mutter('song', undefined, 0.6) }),
        ...outOfTub(v), ...(v.watched && v.me.dirt > 0.3 ? [v.go(front(v)), { do: 'look', stay: 1.5, ...v.feel('shy') } as Step, ...v.say('bathPlease', undefined, 1.8), { do: 'look', stay: 4 } as Step] : []),
      ];
    },
  },
  /** It only looks. One of the things it cannot forget: if you give it that one, it counts for more. */
  'at the shop': {
    only: (v) => v.w.shop.goods.length > 0 && v.place.points.some((p) => p.kind === 'shop'), calm: true, rest: 170, wants: (v) => 0.3 + 0.5 * v.mind.curious,
    steps: (v) => {
      const at = v.place.points.find((p) => p.kind === 'shop')!.id, all = v.w.shop.goods.map((g) => g.thing), first = v.one(...all), last = v.one(...all);
      v.me.fancies = last;
      return [v.go(at), { do: 'look', to: at, how: 'hard', ...v.feel('curious') }, v.think(first, v.one('ask', undefined)), ...v.say('shop', undefined, 1.6, { main: true }), v.think(last, 'love'), ...(v.watched ? v.maybe(0.5, { do: 'look', stay: 2 }) : []), v.one<Step>({ do: 'nod' }, { do: 'wave' }, { do: 'wait', stay: 2 })];
    },
  },
  // ---- making things, and what becomes of them ----
  make: {
    // Rarely, and hours apart: of its own accord about one a day, so that there is room for what a scene brings.
    only: (v) => !v.life.night && !hasMadeEnough(v.w, v.me) && v.w.now - (v.me.made?.at ?? -Infinity) > APART && lyingAbout(v.w).length < LYING_ABOUT, rest: 5 * 60,
    wants: (v) => 0.15 + 0.15 * v.mind.curious + 0.15 * v.me.longing + (v.watched ? 0 : 0.1),
    steps: (v) => {
      const best = v.others.filter((o) => !isNew(v.me, o)).sort((a, b) => bondOf(v.me, b.id) - bondOf(v.me, a.id))[0], stone = v.giftStone;
      const who = weighted(v.luck, [[OWNER, stone ? 0.5 + 1.2 * bondOf(v.me, OWNER) + v.me.longing : 0], [best?.id ?? '', best ? 0.9 * bondOf(v.me, best.id) + (isClose(v.me, best) ? 0.4 : 0) : 0], ['', 0.6]] as const)!;
      // Mostly things, rarely a drawing.
      const seen = v.visitor()?.id, drawn = drawingIsDue(v.w) && v.chance(0.6);
      const about = drawn ? v.one(VIEW, who || undefined, v.one(...v.others.map((o) => o.id), OWNER), seen ?? v.w.eggs[0]?.id) : undefined;
      const work: Step[] = [
        ...(v.hand ? [{ do: 'put' } as Step] : []), ...(about && about !== OWNER && v.life.spotOf(about) ? [{ do: 'look', to: about, how: 'hard', stay: 1 } as Step] : []),
        v.go(v.point('water', 'open', 'play', 'view') ?? somewhere(v.w, v.at.x)), ...v.say('make', undefined, 1.3), { do: 'make', about, meant: who || undefined, main: true, ...v.feel('curious') }, ...v.say('made', undefined, 1.4, v.feel('proud')),
      ];
      if (who === OWNER) return [...work, { do: 'look', to: stone, how: 'secretly' }, { do: 'put', to: stone, ...v.feel('happy') }, ...v.say('forYou', undefined, 1.5), ...(v.watched ? [{ do: 'wave' } as Step] : [{ do: 'nod' } as Step])];
      if (who) return [...work, { do: 'give', to: who, ...v.feel('love') }, { do: 'look', to: who, stay: 3 }];
      const shelf = v.shelf;
      if (shelf && v.chance(0.6)) return [...work, { do: 'go', to: shelf }, { do: 'put', to: shelf, ...v.feel('proud') }, ...v.say('onShelf', undefined, 1.6), { do: 'look', stay: 2 }];
      return [...work, ...(v.watched ? [v.go(front(v)), { do: 'look', stay: 1.5 } as Step] : []), v.chance(0.45) ? { do: 'put', keep: true } : { do: 'put', to: v.point('open', 'view', 'water', 'shelf') }, { do: 'nod', ...v.feel('proud') }];
    },
  },
  /** What is shown off on the shelf is looked at, by whoever made it with some pride. */
  'admire the shelf': {
    only: (v) => v.w.things.some((t) => t.in === SHELF) && v.here(v.w.place.points.find((p) => p.kind === 'shelf')?.id), calm: true, rest: 90, wants: (v) => 0.25 + 0.5 * v.mind.curious,
    steps: (v) => {
      const at = v.w.place.points.find((p) => p.kind === 'shelf')!.id, t = v.one(...v.w.things.filter((x) => x.in === SHELF)), own = t.by === v.me.id;
      return [v.go(at), { do: 'look', to: t.id, how: 'hard', stay: 1.5, ...v.feel(own ? 'proud' : 'curious') }, ...v.say(own ? 'onShelf' : 'shelf', t.id, 1.8, { main: true }), ...(v.watched ? [{ do: 'wave' } as Step] : [{ do: 'nod' } as Step])];
    },
  },
  /** Takes something out of its basket, has a look at it or plays with it, and puts it back, or does not. */
  'look into its basket': {
    only: (v) => v.basket.length > 0 && !v.hand, rest: 22, wants: (v) => 0.5 + 0.12 * v.basket.length,
    steps: (v) => {
      const t = v.one(...v.basket);
      return [
        { do: 'take', to: t.id }, ...v.say('basket', t.id, 1.3, { main: true }), ...v.one<Step[]>(juggle(v, t, 1), [{ do: 'dance', ...v.feel('happy') }], [{ do: 'sit', stay: 3 }, { do: 'look', to: t.id, stay: 3, ...v.feel(t.from ? 'love' : 'calm') }]),
        v.chance(0.75) ? { do: 'put', keep: true } : { do: 'put' },
      ];
    },
  },
  /** Things of their own making do not lie about for ever: whoever made them, or was given them, puts them away. */
  'tidy away': {
    only: (v) => !v.hand && !full(v.w, v.me.id) && v.loose.some((t) => mine(v, t)), calm: true, rest: 18, wants: (v) => 0.4 + 0.12 * lyingAbout(v.w).length,
    steps: (v) => {
      const t = v.one(...v.loose.filter((x) => mine(v, x)));
      const shelf = v.shelf; // one of its own that is worth showing goes up there
      if (shelf && t.by === v.me.id && v.chance(0.5)) return [{ do: 'take', to: t.id }, { do: 'go', to: shelf }, { do: 'put', to: shelf, main: true, ...v.feel('proud') }, ...v.say('onShelf', undefined, 1.6), { do: 'look', stay: 2 }];
      return [{ do: 'take', to: t.id }, ...v.say('take', t.id, 0.5), { do: 'look', stay: 0.5 }, { do: 'put', keep: true, main: true }];
    },
  },
  /** No more room: something goes to a friend, and if there is none, away. */
  'full basket': {
    only: (v) => !v.hand && full(v.w, v.me.id), rest: 20, wants: () => 1.6,
    steps: (v) => {
      const give = v.one(...v.basket), scrap = v.basket.filter(isScrap).sort((a, b) => (a.made ?? 0) - (b.made ?? 0))[0], friend = v.friend && !v.life.held(v.friend) ? v.friend : undefined;
      if (friend && give.from !== OWNER && v.chance(0.65)) return [{ do: 'take', to: give.id }, ...v.say('full', give.id), { do: 'give', to: friend.id, main: true, ...v.feel('happy') }, { do: 'look', to: friend.id, stay: 2 }];
      if (scrap) return [{ do: 'take', to: scrap.id }, ...v.say('full', scrap.id, 1.6), { do: 'toss', away: true }, { do: 'wave' }, { do: 'wait' }];
      return [{ do: 'take', to: give.id }, { do: 'put' }];
    },
  },
  'miss you': {
    calm: true, rest: 90, wants: (v) => { const h = (v.w.now - v.w.owner.since) / 3.6e6; return v.watched || h < 5 ? 0 : Math.min(2.5, h / 12); },
    steps: (v) => [v.go(front(v), 'heavy'), { do: 'look', stay: 4, main: true, ...v.feel('sad') }, ...v.say('missing', undefined, 1.2), v.sit(15, 40), { do: 'look', stay: 3 }],
  },
  // ---- what the sky does, and the snow that lies there ----
  'catch drops': {
    only: (v) => (v.w.sky.weather === 'rain' || v.w.sky.weather === 'snow') && v.out, rest: 3, wants: (v) => 0.8 + v.mind.curious,
    steps: (v) => {
      const snow = isWinter(v.w);
      return [v.go(v.point('open', 'view', 'play') ?? somewhere(v.w, v.at.x)), { do: 'look', stay: 1.5, ...v.feel('curious') }, { do: 'hop', main: true, ...v.feel('joy') }, ...v.say(snow ? 'snowing' : 'raining', undefined, 1.6), ...v.maybe(0.5, { do: 'dance', ...v.feel('happy') }), { do: 'look', stay: 2 }];
    },
  },
  'under cover': {
    only: (v) => (v.w.sky.weather === 'rain' || v.w.sky.weather === 'storm') && v.out && !!v.cover, rest: 4, wants: (v) => (v.w.sky.weather === 'storm' ? 2.4 : 1.4) - v.mind.bold,
    steps: (v) => [{ do: 'go', to: v.cover, how: 'hurried', ...v.feel(v.w.sky.weather === 'storm' ? 'scared' : 'surprised') }, ...v.say('shelter', undefined, 1.3, { main: true }), v.sit(12, 30), { do: 'look', stay: 4, ...v.feel('calm') }],
  },
  'shake dry': {
    only: (v) => v.w.sky.weather === 'rain' && !isWinter(v.w) && v.out, rest: 6, wants: () => 0.8,
    steps: (v) => [{ do: 'refuse' }, { do: 'hop', main: true }, ...v.say('wet', undefined, 1.4), { do: 'laugh', ...v.feel('happy') }],
  },
  'build the snowman': {
    only: (v) => canBuild(v.w) && v.out && !v.hand && !v.life.night && together(v.w.place, snowmanSpot(v.w)!, v.at), rest: 7,
    // One that has been begun draws the others too.
    wants: (v) => (v.w.sky.snowman ? 1.5 : 0.7) + 0.4 * v.mind.curious,
    steps: (v) => {
      const s = v.w.place.snowman!, side = v.at.x < s.x ? -1 : 1, beside = { patch: snowmanSpot(v.w)!.patch, x: s.x + side * v.between(0.5, 0.75), z: snowmanSpot(v.w)!.z };
      return [{ do: 'go', at: beside, how: 'bouncy' }, ...v.say('snowman', undefined, 1.1), { do: 'stomp', ...v.feel('curious') }, { do: 'hop', builds: true, main: true, ...v.feel('happy') }, { do: 'look', stay: 2.5, ...v.feel('proud') }];
    },
  },
  'see the snowman': {
    only: (v) => v.w.sky.snowman === SNOWMAN_DONE && v.out && together(v.w.place, snowmanSpot(v.w)!, v.at), calm: true, rest: 80, wants: () => 0.6,
    steps: (v) => [{ do: 'go', at: { ...snowmanSpot(v.w)!, x: v.w.place.snowman!.x + v.one(-0.75, 0.75) } }, { do: 'wave', main: true, ...v.feel('happy') }, ...v.say('snowmanDone', undefined, 1.6), { do: 'look', stay: 3 }],
  },
  // ---- the pond ----
  /** A friend is in its second egg. Somebody has to keep it company. */
  'wait for it': {
    only: (v) => !!v.w.forms?.wrapped && together(v.w.place, v.w.forms.wrapped.at, v.at), calm: true, rest: 25, wants: (v) => 0.5 + 1.6 * bondOf(v.me, v.w.forms!.wrapped!.creature.id),
    steps: (v) => {
      const { egg } = v.w.forms!.wrapped!;
      return [v.go(egg), { do: 'look', to: egg, stay: 2, ...v.feel('curious') }, ...v.say('waitFor', undefined, 2, { main: true }), v.one<Step>({ do: 'inspect', to: egg }, { do: 'nod', to: egg }), v.sit(8, 20), { do: 'look', to: egg, stay: v.between(2, 6), ...v.feel('love') }];
    },
  },
  swim: {
    only: (v) => v.place.patches.some((p) => p.water), rest: 20, wants: (v) => (v.life.night || v.dusk ? 0 : 0.4 + v.mind.bold + 0.8 * v.mood.joy * v.mind.cheer),
    steps: (v) => {
      const { patch, from } = pond(v)!, edge = v.one(...from.slice(0, 2)); // from up high: the jetty, or the bank
      const somewhere = (): Spot => ({ patch: patch.id, x: v.between(Math.min(...patch.corners.map((c) => c.x)), Math.max(...patch.corners.map((c) => c.x))), z: v.between(Math.min(...patch.corners.map((c) => c.z)), Math.max(...patch.corners.map((c) => c.z))) });
      const dive = (): Step => ({ do: 'go', at: edge.in, how: 'hurried', main: true, ...v.feel('joy') });
      return [
        ...(v.hand ? [{ do: 'put' } as Step] : []), { do: 'go', at: edge.dry }, { do: 'look', stay: v.between(0.5, 2) }, ...v.say('dive', undefined, 1.2),
        ...v.maybe(0.35 * (1 - v.mind.bold), { do: 'refuse' }, { do: 'wait', stay: 1 }), // is it cold?
        dive(), { do: 'laugh', ...v.feel('joy') }, { do: 'go', at: somewhere() }, ...v.say('swim', undefined, 1.4), { do: 'look', to: v.point(), stay: v.between(2, 6) },
        ...v.maybe(0.6, { do: 'go', at: somewhere() }, { do: 'hop', ...v.feel('happy') }), ...v.maybe(0.5, { do: 'go', at: somewhere() }, { do: 'look', stay: v.between(2, 5) }),
        ...outOfWater(v, patch.id), ...v.maybe(0.3 + 0.4 * v.mind.bold, { do: 'go', at: edge.dry, how: 'hurried' }, dive(), { do: 'laugh' }, ...outOfWater(v, patch.id)), // again!
        v.sit(4, 10),
      ];
    },
  },
  // ---- the portal ----
  /** Off to the other side, to see what is there; sooner if you or a good friend are there. */
  'through the ring': {
    only: (v) => mayLeave(v) && !v.justCame, rest: 38,
    wants: (v) => {
      const friend = v.w.creatures.filter((o) => o !== v.me && !v.others.includes(o)).map((o) => bondOf(v.me, o.id));
      const curious = (0.3 + 0.5 * v.mind.curious) * (v.watched ? 0.35 : 1); // where you are is a good place to be
      return curious + (v.missed ? 1.5 + 2 * v.mood.affection : 0) + 0.7 * Math.max(0, ...friend);
    },
    steps: (v) => {
      const goal = v.beyond()!, o = v.friend;
      // Nobody is over there: then it is nicer with company, but now and then it goes alone all the same.
      if (o && !v.me.sore && !new View(v.life, o).justCame && v.w.creatures.every((c) => c === v.me || v.others.includes(c)) && v.chance(0.6)) return goTogether(v, o);
      return [{ do: 'look', to: v.ring }, v.go(v.ring!), ...v.say('ring', undefined, 1.6, v.feel('curious')), { do: 'look', to: v.ring, stay: 1 }, { do: 'go', to: goal, main: true, how: v.one('bouncy', undefined) }, { do: 'look', stay: 1.5, ...v.feel('surprised') }, ...v.say('otherSide', undefined, 1.6), v.sit(4, 10)];
    },
  },
  // ---- somebody who has said goodbye ----
  'miss a friend': {
    only: (v) => v.me.misses.length > 0, calm: true, rest: 40, wants: (v) => 0.5 + 2 * missing(v.me, v.w.now),
    steps: (v) => {
      const gone = v.one(...v.me.misses), gate = v.w.place.points.find((p) => p.kind === 'farewell')?.id;
      const there = gate && v.chance(0.5) ? gate : v.w.place.points.some((p) => p.id === gone.point) ? gone.point : v.point()!;
      return [
        v.go(there, 'heavy'), { do: 'look', to: v.point(), stay: v.between(2, 5), main: true, ...v.feel('sad') }, { do: 'say', words: v.mutter('absent', v.life.nameOf(gone.who), 0.35) },
        v.sit(10, 25), ...v.maybe(0.5, { do: 'look', stay: 2 }), ...v.maybe(0.3, { do: 'nod', ...v.feel('calm') }),
      ];
    },
  },
};

/**
 * What it wished for has fallen from above, or still lies there wrapped because something came in between: that comes before
 * anything else it could think of. Not again and again, if there is no way to get there.
 */
export function itsPresent(life: Life, c: Creature): Plan | null {
  const { now, things, place } = life.world, t = things.find((x) => x.wrapped && x.for === c.id && x.at && together(place, x.at, whereNow(c, now).at));
  if (!t || now - (c.lastTime[UNPACKS] ?? -Infinity) < 8000) return null;
  c.lastTime[UNPACKS] = now;
  return { idea: UNPACKS, steps: openIt(new View(life, c), t) };
}
/** It runs to its present, tears it open, cannot believe it, and plays with what was inside. */
function openIt(v: View, t: Thing): Step[] {
  return [
    ...(v.hand ? [{ do: 'put' } as Step] : []), { do: 'look', to: t.id, ...v.feel('surprised') }, { do: 'go', to: t.id, how: 'hurried' }, { do: 'inspect', to: t.id, opens: true, main: true, ...v.feel('curious') },
    { do: 'look', to: t.id, stay: 0.6, ...v.feel('joy') }, { do: 'say', words: v.mutter('wishCame', t.record.name, 0.45), ...v.feel('joy') }, { do: 'hop', ...v.feel('joy') }, { do: 'take', to: t.id, ...v.feel('love') }, { do: 'dance', ...v.feel('joy') },
    ...juggle(v, t, 2), { do: 'look', stay: 2.5, ...v.feel('love') }, { do: 'wave' }, v.chance(0.7) ? { do: 'put', keep: true } : { do: 'put' },
  ];
}
/** It eats what it holds, or has just picked up. How it likes that depends on its taste; nobody has to finish anything. */
export function dine(v: View, t: Thing): Step[] {
  if (isFull(v.w, v.me)) return [{ do: 'look', to: t.id, stay: 1 }, ...v.say('tooRound', t.id, 2), { do: 'put', keep: true }];
  const { loves, odd } = tasteOf(v.w, v.me), { food, name } = t.record;
  const eat: Step = { do: 'eat', main: true, ...(food === loves && v.feel('love')) };
  if (food === loves) return [eat, { do: 'say', words: v.mutter('yum', name, 0.35), ...v.feel('joy') }, v.one<Step>({ do: 'hop', ...v.feel('joy') }, { do: 'dance', ...v.feel('joy') })];
  if (food === odd) return [eat, { do: 'wait', ...v.feel('surprised') }, { do: 'say', words: v.mutter('strangeFood', name, 0.35) }, { do: 'refuse' }, { do: 'laugh', ...v.feel('happy') }];
  return [eat, ...v.say('tasty', undefined, 1.8, v.feel('happy')), { do: 'nod', ...v.feel('happy') }];
}
/** The last speck is off: that has to be shown. */
const shining = (v: View): Step[] => [{ do: 'hop', ...v.feel('joy') }, { do: 'say', words: v.mutter('clean', undefined, 0.35), ...v.feel('proud') }, ...v.maybe(0.5, { do: 'dance', ...v.feel('joy') }), { do: 'look', stay: 1.5, ...v.feel('love') }];
export const howItShines = (life: Life, c: Creature): Step[] => shining(new View(life, c));
/** You have put it into the tub. */
export function bathTime(life: Life, c: Creature): Plan | null {
  const v = new View(life, c), t = tubOf(v.place);
  if (!t) return null;
  const soap: Step = { do: 'hop', to: t.id, main: true, ...v.feel('happy') };
  return { idea: BATH, steps: [
    { do: 'look', stay: 0.6, ...v.feel('surprised') }, soap, ...v.say('foam', undefined, 1.8), { do: 'sit', stay: 3 }, ...v.maybe(0.7, { do: 'say', words: v.mutter('song', undefined, 0.6) }), { do: 'laugh', ...v.feel('happy') }, { do: 'look', stay: 2, ...v.feel('love') },
    soap, ...outOfTub(v), ...v.say('clean', undefined, 2, v.feel('proud')), v.one<Step>({ do: 'dance', ...v.feel('joy') }, { do: 'hop', ...v.feel('joy') }),
  ] };
}
/** Over the edge, and it shakes the foam off. */
function outOfTub(v: View): Step[] {
  const at = besideTub(v.place);
  return at ? [{ do: 'go', at }, { do: 'stomp', ...v.feel('happy') }] : [];
}
/** Made by it, or given to it, and nobody has told it to leave it there. */
const mine = (v: View, t: Thing) => (t.for ?? t.by) === v.me.id && (!!t.made || t.from === OWNER) && !(t.at && apart(t.at, v.at) > 14);

/** Not while everybody is wanted here, nor while a model writes a scene for those who are here. */
const mayLeave = (v: View) => !!v.ring && !v.w.opening && !v.w.farewell && !v.life.night && !v.dusk && (!v.life.asking || v.life.asking !== areaAt(v.w.place, v.at.x)?.id);

/** Over there, a few steps from the ring, so that the next one can come out. */
function beside(v: View): Spot {
  const { x, z, patch } = v.portal!.there, area = areaAt(v.w.place, x)!;
  return { patch, x: x + Math.sign((area.left + area.right) / 2 - x) * 1.7, z: z + 0.8 };
}
/** It asks somebody to come along through the ring. The quicker one is there first and waits a little. */
function goTogether(v: View, o: Creature): Step[] {
  return [{ do: 'wave', to: o.id, invites: true, ...v.feel('happy') }, ...v.say('comeAlong', undefined, 2), v.go(v.ring!, 'bouncy'), { do: 'wait', stay: 1 }, { do: 'go', to: v.beyond()!, main: true }, { do: 'look', stay: 1.5, ...v.feel('surprised') }, { do: 'go', to: o.id }, { do: 'laugh', ...v.feel('happy') }, v.sit(6, 14)];
}

/** The water, if there is any, and the ways into it: the highest first. */
function pond(v: View, which?: string) {
  // The one it is in, or one of them: the large one more often, where one can jump from high up.
  const { place } = v, waters = place.patches.filter((p) => p.water), patch = waters.find((p) => p.id === (which ?? v.at.patch)) ?? (v.chance(0.62) ? waters[0] : waters.at(-1)), high = (id: string) => place.patches.find((p) => p.id === id)!.height;
  if (!patch) return null;
  const from = place.joins.flatMap((j) => (j.to.patch === patch.id ? [{ dry: j.from, in: j.to }] : j.from.patch === patch.id ? [{ dry: j.to, in: j.from }] : []));
  return { patch, from: from.sort((a, b) => high(b.dry.patch) - high(a.dry.patch)) };
}
/** Up the bank, and it shakes the drops off. */
export function outOfWater(v: View, which?: string): Step[] {
  const all = pond(v, which)?.from ?? [], banks = all.filter((f) => f.dry.patch === v.place.patches[0].id), ways = banks.length ? banks : all;
  return ways.length ? [{ do: 'go', at: v.one(...ways).dry }, { do: 'stomp', ...v.feel('happy') }] : [];
}
/** The stone in the cave that answers. */
const ECHO = 'echo-stone';
/** A few throws. How they end depends on practice; the last word is always a good one, or a cross one. */
function juggle(v: View, t: Thing, throws = 1 + Math.floor(v.between(0, 2.6))): Step[] {
  const out: Step[] = [];
  for (let i = 0; i < throws; i++) {
    if (v.chance(v.me.skill)) out.push({ do: 'toss', main: true, ...v.feel('happy') });
    else out.push({ do: 'toss', fails: true, main: true }, ...v.say('dropped', t.id, 0.8), ...v.maybe(0.3, { do: 'stomp', ...v.feel('cross') }), { do: 'take', to: t.id });
  }
  return out;
}
/** What it found behind the bush it takes out to where it can be seen, before it plays with it. */
const intoView = (v: View, t: Thing): Step[] => (t.at && behindCover(v.w.place, t.at) ? [{ do: 'go', at: outOfHiding(v, t.at) }] : []);
/** How far it is to somewhere to hide. */
const hideout = (v: View) => Math.min(...v.place.points.filter((p) => p.kind === 'hide').map((p) => apart(p.at, v.at)));
/** In front of the bush, where the watcher can see it again. */
export function outOfHiding(v: View, from = v.at): Spot {
  const p = [...v.place.points].filter((x) => x.kind === 'hide').sort((a, b) => apart(a.at, from) - apart(b.at, from))[0]?.at ?? from;
  return { patch: p.patch, x: p.x + (v.chance(0.5) ? 1 : -1) * v.between(0.8, 1.5), z: p.z + v.between(0.9, 1.5) };
}
/** An open spot close to the watcher; with `toYou` also if you look at the other side of the portal. */
function front(v: View, toYou = false): Spot {
  const yours = toYou && v.missed ? areasOf(v.w.place).find((a) => a.id === v.w.owner.area) : undefined;
  if (yours) {
    const x = v.portal!.there.x, { corners, id } = around(v.w.place, x).patches[0];
    return { patch: id, x: x + ((yours.left + yours.right) / 2 - x) * v.between(0.3, 0.6), z: Math.max(...corners.map((c) => c.z)) - v.between(0.12, 0.3) };
  }
  const patch = v.w.place.patches.find((p) => p.id === v.at.patch)!, { left, right } = areaAt(v.w.place, v.at.x) ?? { left: 0, right: 0 }, middle = (left + right) / 2;
  const near = Math.max(...patch.corners.map((c) => c.z));
  return { patch: patch.id, x: middle + (v.at.x - middle) * 0.6 + v.between(-0.3, 0.3), z: near - v.between(0.12, 0.3) };
}

/** The running stories. Each time a little further; `project.done` counts. */
const STORIES: Record<string, Idea> = {
  gather: {
    rest: 1.2, wants: story('gather', 1.5),
    steps: (v) => {
      const p = v.me.project!, nest = v.life.spotOf(p.point)!;
      const away = v.loose.filter((t) => apart(t.at!, nest) > 0.75);
      if (!away.length) {
        p.finished = v.w.now;
        return [v.go(p.point, 'proud'), ...v.loose.slice(0, 3).map((t): Step => ({ do: 'look', to: t.id })), ...v.say('gathered', undefined, 2), { do: 'dance', main: true, ...v.feel('joy') }, v.sit(8, 16)];
      }
      const t = away.sort((a, b) => apart(a.at!, v.at) - apart(b.at!, v.at))[0];
      p.done++;
      return [{ do: 'look', to: t.id }, ...v.maybe(0.5, v.think(t.id, 'love')), { do: 'take', to: t.id }, ...v.say('gather', t.id, 0.7), { do: 'put', to: p.point, main: true, stay: 0.8 }, { do: 'look', to: t.id }, ...v.one<Step[]>([{ do: 'nod', ...v.feel('proud') }], v.say('place', t.id), [])];
    },
  },
  friend: {
    calm: true, rest: 2.5, wants: story('friend', 1.3),
    steps: (v) => {
      const p = v.me.project!, t = v.life.thing(p.thing);
      if (!t || (t.heldBy && t.heldBy !== v.me.id)) return null;
      const goal = v.point('view', 'open', 'water', 'play')!;
      if (++p.done > 7) p.finished = v.w.now;
      return [
        ...v.maybe(0.5, { do: 'wave' }), { do: 'take', to: t.id, ...v.feel('love') }, ...v.say('friend', t.id), v.go(goal), { do: 'put' }, { do: 'sit', stay: 2 }, { do: 'look', to: v.point(), stay: 2 },
        ...v.say('friend', t.id, 1.2, { main: true }), { do: 'look', to: t.id, stay: v.between(2, 5) }, ...v.maybe(0.4, { do: 'laugh' }), v.sit(4, 12),
      ];
    },
  },
  practise: {
    rest: 3, wants: story('practise', 1.3),
    steps: (v) => {
      const p = v.me.project!, t = v.life.thing(p.thing);
      if (!t || (t.heldBy && t.heldBy !== v.me.id)) return null;
      p.done++;
      const tries = 2 + Math.floor(v.between(0, 2)), out: Step[] = [{ do: 'look', to: t.id, how: 'hard' }, ...(v.hand === t ? [] : [{ do: 'take', to: t.id } as Step, ...intoView(v, t)])];
      for (let i = 0; i < tries; i++) {
        if (v.chance(v.me.skill)) {
          out.push({ do: 'toss', main: true, ...v.feel('proud') }, ...v.say('managed', t.id, 0.8));
          if (v.me.skill > 0.85) p.finished = v.w.now;
          break;
        }
        out.push({ do: 'toss', fails: true, main: true }, ...v.say('dropped', t.id, 0.7), ...v.maybe(0.35, { do: 'stomp', ...v.feel('cross') }), { do: 'take', to: t.id });
      }
      return [...out, { do: 'put' }];
    },
  },
  seat: {
    calm: true, rest: 5, wants: story('seat', 1.2),
    steps: (v) => {
      const p = v.me.project!, out: Step[] = [];
      for (let i = 0; i < 2; i++) out.push(v.go(somewhere(v.w, v.at.x)), { do: 'sit', stay: v.between(2, 4) }, { do: 'refuse' }, ...v.say('seat', undefined, 0.7));
      p.done++;
      if (p.done < 3 && v.chance(0.5)) return [...out, { do: 'stomp', main: true }, { do: 'wait' }];
      p.finished = v.w.now;
      return [...out, v.go(p.point), { do: 'sit', stay: 3 }, { do: 'nod', main: true, ...v.feel('happy') }, ...v.say('seatFound', undefined, 2), v.sit(15, 35)];
    },
  },
  stash: {
    rest: 5, wants: story('stash', 1.3),
    steps: (v) => {
      const p = v.me.project!, t = v.life.thing(p.thing), spot = v.life.spotOf(p.point)!;
      if (!t || (t.heldBy && t.heldBy !== v.me.id)) return null;
      const about = (): Step[] => [{ do: 'look', to: v.point(), how: 'secretly' }, ...v.maybe(0.6, { do: 'look', to: v.point(), how: 'secretly' })];
      if (!t.at || apart(t.at, spot) > 0.75)
        return [...about(), { do: 'take', to: t.id, how: 'sneaky' }, ...v.say('secret', t.id), { do: 'put', to: p.point, how: 'sneaky', main: true }, ...about(), v.go(v.point('view', 'open')!, 'proud'), { do: 'say', words: v.one('la la la', 'I did noffing', 'what? nuffin') }];
      if (++p.done > 4) p.finished = v.w.now;
      return [...about(), v.go(p.point, 'sneaky'), { do: 'inspect', to: t.id }, { do: 'nod', main: true, ...v.feel('happy') }, ...v.maybe(0.5, ...v.say('secret', t.id)), v.go(v.point('view', 'open')!, v.one('sneaky', undefined))];
    },
  },
};
function story(kind: string, much: number) {
  return (v: View) => {
    const p = v.me.project;
    if (p?.kind !== kind || p.finished) return 0;
    return v.justCame && !(v.here(p.point) && v.here(p.thing)) ? 0 : much; // it goes on with that when it is back
  };
}

/** With somebody else around. The other one answers with REPLIES. */
const TOGETHER: Record<string, Idea> = {
  meet: {
    rest: 6, wants: (v) => (v.friend ? 1 + (v.me.record.mind.cheer) : 0),
    steps: (v) => {
      const o = v.friend!;
      // Strangers keep their distance and look twice. Close friends come running.
      if (isNew(v.me, o)) return [{ do: 'look', to: o.id, how: 'secretly', ...v.feel(v.mind.bold > 0.5 ? 'curious' : 'shy') }, v.go(o.id, v.mind.bold > 0.5 ? undefined : 'sneaky'), v.one<Step>({ do: 'inspect', to: o.id }, { do: 'wait', stay: 1 }), ...v.say('stranger', undefined, 1.6, { to: o.id, main: true }), { do: 'look', to: o.id, stay: 2 }, ...v.maybe(0.5, { do: 'nod', to: o.id })];
      if (isClose(v.me, o) && !v.me.sore) return [{ do: 'look', to: o.id, ...v.feel('joy') }, { do: 'wave', to: o.id }, { do: 'go', to: o.id, how: v.one('hurried', 'bouncy') }, ...v.say('closeFriend', undefined, 1.6, { to: o.id }), { do: v.one('hug', 'hug', 'dance'), to: o.id, main: true, ...v.feel('love') }, { do: 'sit', stay: v.between(3, 8) }];
      return [{ do: 'look', to: o.id }, v.one<Step>({ do: 'wave', to: o.id }, { do: 'wait' }), v.go(o.id), ...v.say('hello', undefined, 1.4, { to: o.id, main: true }), { do: 'look', to: o.id, stay: 2 }];
    },
  },
  'watch them': {
    calm: true, rest: 4, wants: (v) => (v.friend ? 0.5 + 0.6 * v.mind.curious : 0),
    steps: (v) => {
      const o = v.friend!;
      return [{ do: 'look', to: o.id, how: v.mind.bold < 0.5 ? 'secretly' : undefined }, ...v.maybe(0.6, v.go(o.id, v.mind.bold < 0.5 ? 'sneaky' : undefined)), { do: 'sit', stay: 2 }, { do: 'look', to: o.id, stay: v.between(4, 9), main: true }, ...v.maybe(0.4, v.think(o.id, v.one('ask', 'love')))];
    },
  },
  follow: {
    rest: 8, wants: (v) => (v.others.some((o) => walking(o, v.w.now)) ? 1.6 : 0.4) * (v.friend ? 1 : 0),
    steps: (v) => {
      const o = v.others.find((x) => walking(x, v.w.now) && !asleep(x)) ?? v.friend!;
      const how = v.mind.bold < 0.5 ? 'sneaky' : undefined;
      const after = (): Step => ({ do: 'go', to: o.id, how, stay: v.between(1, 3) });
      return [{ do: 'look', to: o.id }, after(), after(), { do: 'look', to: o.id, how: 'secretly' }, after(), ...v.maybe(0.6, after()), v.one<Step>({ do: 'laugh', main: true, ...v.feel('happy') }, { do: 'wave', to: o.id, main: true }, { do: 'sit', stay: 5, main: true })];
    },
  },
  'play beside': {
    rest: 5, wants: (v) => (v.friend && v.loose.length ? 0.7 + v.mood.joy : 0),
    steps: (v) => {
      const o = v.friend!, t = v.hand ?? v.thing();
      if (!t) return null;
      return [...(v.hand ? [] : [{ do: 'take', to: t.id } as Step]), v.go(o.id), ...v.say('invite', t.id, 0.8, { to: o.id }), { do: 'toss', main: true, ...v.feel('happy') }, { do: 'look', to: o.id }, v.one<Step>({ do: 'toss' }, { do: 'kick' }), ...v.maybe(0.4, { do: 'give', to: o.id }), { do: 'put' }];
    },
  },
  /** Two go through the ring together. */
  'come along': {
    only: (v) => mayLeave(v) && !v.justCame, rest: 35, wants: (v) => (v.friend && !isNew(v.me, v.friend) && !new View(v.life, v.friend).justCame ? 0.3 + bondOf(v.me, v.friend.id) : 0),
    steps: (v) => goTogether(v, v.friend!),
  },
  'sit together': {
    calm: true, rest: 9, wants: (v) => (v.friend ? 0.2 + 1.2 * bondOf(v.me, v.friend.id) : 0),
    steps: (v) => {
      const o = v.friend!;
      return [v.go(o.id), { do: 'sit', stay: 3 }, { do: 'say', to: o.id, words: v.mutter('invite', undefined, 0.35), main: true }, { do: 'look', to: v.point(), stay: v.between(6, 14) }, { do: 'look', to: o.id, stay: 3 }, v.sit(4, 10)];
    },
  },
  gift: {
    rest: 15, wants: (v) => (v.friend && v.loose.length ? 0.2 + bondOf(v.me, v.friend.id) * (0.4 + v.mind.cheer) : 0),
    steps: (v) => {
      // For a close friend it has something better than what lies about.
      const o = v.friend!, own = v.basket.filter((x) => x.from !== OWNER), t = own.length && isClose(v.me, o) ? v.one(...own) : v.thing();
      return t && t !== v.hand ? [v.think(o.id, 'love'), { do: 'take', to: t.id }, { do: 'give', to: o.id, main: true, ...v.feel('happy') }, { do: 'look', to: o.id, stay: 3 }] : null;
    },
  },
  show: {
    rest: 9, wants: (v) => (v.friend && v.loose.length ? 0.6 : 0),
    steps: (v) => {
      const o = v.friend!, t = v.thing();
      return t ? [{ do: 'take', to: t.id }, { do: 'show', to: o.id, main: true, ...v.feel('proud') }, { do: 'wait', stay: 2 }, { do: 'put' }] : null;
    },
  },
  tag: {
    rest: 12, wants: (v) => (v.friend ? 1.2 * v.mood.joy * v.mood.energy * (0.4 + v.mind.bold) * (0.6 + 0.8 * bondOf(v.me, v.friend.id)) : 0),
    steps: (v) => {
      const o = v.friend!;
      const again: Step[] = isClose(v.me, o) ? [{ do: 'chase', to: o.id }, { do: 'laugh' }, { do: 'hug', to: o.id }] : []; // friends do not stop after one round
      return [...(isNew(v.me, o) ? [{ do: 'show', to: o.id }, { do: 'say', to: o.id, words: v.one('play?', 'can you run') }] as Step[] : [v.one<Step>({ do: 'bump', to: o.id, how: 'playful' }, { do: 'say', to: o.id, words: v.one('catch me!', 'run!', 'you are it') })]), { do: 'chase', to: o.id, main: true, ...v.feel('happy') }, { do: 'laugh' }, ...v.maybe(0.7, ...again)];
    },
  },
  'dance together': {
    rest: 15, wants: (v) => (v.friend && !v.me.sore ? 1.1 * v.mood.joy * v.mind.cheer : 0),
    steps: (v) => {
      const o = v.friend!;
      return [{ do: 'wave', to: o.id }, { do: 'dance', to: o.id, main: true, ...v.feel('joy') }, { do: 'laugh' }];
    },
  },
  boo: {
    rest: 30, wants: (v) => (v.friend ? 0.8 * v.mind.bold * v.mind.cheer : 0),
    steps: (v) => [{ do: 'look', to: v.friend!.id, how: 'secretly' }, { do: 'scare', to: v.friend!.id, main: true }, { do: 'laugh', ...v.feel('happy') }],
  },
  grab: {
    rest: 12, wants: (v) => (v.others.some((o) => v.life.held(o)) ? 0.9 * v.mind.bold : 0),
    steps: (v) => {
      const o = v.others.find((x) => v.life.held(x))!, t = v.life.held(o)!;
      return [{ do: 'look', to: t.id, how: v.one('secretly', 'hard') }, { do: 'take', to: t.id, main: true, how: v.one('sneaky', undefined) }, { do: 'laugh' }, { do: 'put' }];
    },
  },
  comfort: {
    calm: true, rest: 4, wants: (v) => (unhappy(v) ? 2.5 * (0.3 + v.mind.cheer) * (0.5 + 1.2 * bondOf(v.me, unhappy(v)!.id)) : 0),
    steps: (v) => {
      const o = unhappy(v)!, own = v.basket.filter((x) => x.from !== OWNER)[0];
      // Somebody it hardly knows: it sits down not too near, and that has to do.
      if (isNew(v.me, o)) return [{ do: 'look', to: o.id, how: 'secretly', ...v.feel('shy') }, v.go(o.id, 'sneaky'), ...v.say('shyComfort', undefined, 1.6, { to: o.id, main: true }), { do: 'sit', stay: 8 }, { do: 'look', to: o.id, stay: 3 }];
      if (!isClose(v.me, o)) return [{ do: 'look', to: o.id }, { do: v.one('comfort', 'comfort', 'hug'), to: o.id, main: true }, { do: 'sit', stay: 6 }];
      const present: Step[] = own && !v.life.held(o) ? [{ do: 'take', to: own.id }, { do: 'give', to: o.id }] : [];
      return [{ do: 'look', to: o.id, ...v.feel('surprised') }, { do: 'go', to: o.id, how: 'hurried' }, { do: 'hug', to: o.id, main: true, ...v.feel('love') }, ...v.say('soothe', undefined, 1.8, { to: o.id }), ...v.maybe(0.6, ...present), { do: 'sit', stay: 12 }, { do: 'look', to: o.id, stay: 3 }, ...v.maybe(0.5, { do: 'comfort', to: o.id })];
    },
  },
  'keep away': {
    calm: true, rest: 5, wants: (v) => (v.me.sore ? 2 : 0),
    steps: (v) => {
      const o = v.life.creature(v.me.sore!.who);
      return o ? [{ do: 'look', to: o.id, how: 'hard', ...v.feel('cross') }, { do: 'flee', to: o.id }, { do: 'sulk', to: o.id, stay: v.between(8, 18), main: true }] : null;
    },
  },
  sorry: {
    calm: true, rest: 6, wants: (v) => (v.others.some((o) => o.sore?.who === v.me.id) ? 0.6 + v.mind.cheer : 0),
    steps: (v) => {
      const o = v.others.find((x) => x.sore?.who === v.me.id)!;
      return [{ do: 'look', to: o.id, how: 'secretly' }, { do: 'bow', to: o.id, main: true, ...v.feel('shy') }, { do: 'wait', stay: 2 }];
    },
  },
};
const unhappy = (v: View) => v.others.find((o) => !asleep(o) && ['sad', 'scared'].includes(o.feel.is) && o.feel.until > v.w.now);

export const IDEAS: Record<string, Idea> = { ...ALONE, ...STORIES, ...TOGETHER };

/** What somebody may do right after something was done to it: [weight, steps]. `o` is who did it, if anybody did. */
export const REPLIES: Record<string, (v: View, o: Creature | undefined) => [number, Step[]][]> = {
  // ---- from the owner ----
  landed: (v) => {
    const near = v.loose.filter((t) => apart(t.at!, v.at) < 0.9)[0];
    return [
      [near ? 3 : 0, [{ do: 'look', to: near?.id, ...v.feel('surprised') }, { do: 'inspect', to: near?.id, ...v.feel('curious') }, ...v.say('verdict', near?.id)]],
      [1, [{ do: 'look', to: v.point() }, { do: 'look', to: v.point() }, ...v.say('landed', undefined, 1.6), { do: 'look', stay: 1 }]],
      [v.mind.cheer, [{ do: 'laugh', ...v.feel('happy') }, { do: 'look' }, ...v.say('landed', undefined, 1.2)]],
      [1 - v.mind.cheer, [{ do: 'look', how: 'hard' }, { do: 'stomp' }, v.go(v.point()!, 'proud')]],
    ];
  },
  poked: (v) => [
    [v.mind.cheer, [{ do: 'laugh', ...v.feel('happy') }, { do: 'look', stay: 1 }]],
    [1 - v.mind.bold, [{ do: 'look', stay: 1, ...v.feel('shy') }]],
    [v.mind.bold, [{ do: 'look', how: 'hard' }]],
  ],
  // ---- a butterfly on its head ----
  'rain begins': (v) => [[1, [{ do: 'look', stay: 1, ...v.feel('surprised') }, ...v.say('raining', undefined, 1.8, { main: true }), { do: 'hop', ...v.feel('happy') }]], [1.2 - v.mind.bold, [{ do: 'look', stay: 1, ...v.feel('surprised') }, { do: 'refuse' }, ...v.say('wet', undefined, 1.5)]]],
  'snow begins': (v) => [[1, [{ do: 'look', stay: 1, ...v.feel('surprised') }, ...v.say('snowing', undefined, 1.8, { main: true }), { do: 'hop', ...v.feel('joy') }, { do: 'dance' }]]],
  'storm begins': (v) => [[1, [{ do: 'look', stay: 0.5, ...v.feel(v.mind.bold > 0.6 ? 'joy' : 'scared') }, ...v.say('storm', undefined, 2, { main: true }), ...(v.cover && v.out ? [{ do: 'go', to: v.cover, how: 'hurried' } as Step, v.sit(10, 25)] : [{ do: 'stomp' } as Step])]]],
  'it clears': (v) => [[1, [{ do: 'look', stay: 1.5, ...v.feel('calm') }, ...v.say('cleared', undefined, 1.6, { main: true }), ...v.maybe(0.5, { do: 'hop', ...v.feel('happy') })]]],
  'blown': (v) => [[1, [...v.say('blown', undefined, 1.8, { main: true }), { do: 'look', stay: 1, ...v.feel(v.mind.cheer > 0.5 ? 'joy' : 'cross') }]]],
  'snowman done': (v) => [[1, [{ do: 'look', stay: 0.5, ...v.feel('surprised') }, ...v.say('snowmanDone', undefined, 1.8, { main: true }), { do: 'dance', ...v.feel('joy') }]]],
  'snowman blown': (v) => [[1, [{ do: 'look', stay: 2, ...v.feel('sad') }, ...v.say('snowmanBlown', undefined, 2, { main: true }), { do: 'sit', stay: 3 }]]],
  'leaf on head': (v) => [[1, [{ do: 'look', stay: 1.5, ...v.feel('surprised') }, ...v.say(isWinter(v.w) ? 'snowOnHead' : 'leafOnHead', undefined, 1.8, { main: true }), { do: 'wait', stay: 3 }, { do: 'refuse' }, { do: 'laugh', ...v.feel('happy') }]]],
  'bubble on nose': (v) => [[1, [{ do: 'look', stay: 0.5, ...v.feel('surprised') }, ...v.say('bubbleOnNose', undefined, 2, { main: true }), { do: 'laugh', ...v.feel('joy') }]], [1.1 - v.mind.cheer, [{ do: 'refuse', ...v.feel('cross') }, ...v.say('bubbleOnNose', undefined, 1.5, { main: true }), { do: 'stomp' }]]],
  'something landed': (v) => {
    const b = v.w.visitors.find((x) => x.on === v.me.id);
    return b ? [[1, [{ do: 'look', to: b.id, stay: 1.5, ...v.feel('surprised') }, ...v.say('onMe', b.id, 2.4), { do: 'sit', stay: 3, ...v.feel('love') }, { do: 'look', to: b.id, stay: 5, main: true }]]] : [];
  },
  'poked too much': (v) => [[1, [{ do: 'stomp', ...v.feel('cross') }, { do: 'go', at: somewhere(v.w, v.at.x), how: 'hurried' }, { do: 'sulk', stay: 12 }, { do: 'look' }]], [1 - v.mind.bold, [{ do: 'hide', how: 'hurried', stay: 4, ...v.feel('cross') }, { do: 'go', at: outOfHiding(v) }, { do: 'look' }]]],
  /** You gave it something. What it likes it keeps. */
  gift: (v) => {
    const t = v.hand, keep: Step = { do: 'put', keep: true };
    if (t?.record.food) return [[1, [{ do: 'look', to: t.id, stay: 0.5, ...v.feel('curious') }, ...v.say('food', t.id, 1.6), ...dine(v, t), { do: 'look', stay: 1.5, ...v.feel('love') }]]];
    if (t && v.chance(0.55)) return [[1, [{ do: 'look', to: t.id, stay: 1, ...v.feel('love') }, ...v.say('thanks', t.id, 1.8), { do: 'dance' }, keep, { do: 'look', stay: 2 }]], [1, [{ do: 'look', stay: 1.5, ...v.feel('joy') }, ...juggle(v, t, 1), ...v.say('thanks', t.id, 1.4), keep, { do: 'wave' }]]];
    return [
      [1, [...v.say('thanks', t?.id, 1.6), { do: 'look', stay: 1.5, ...v.feel('love') }, { do: 'dance' }, { do: 'put' }]],
      [1, [{ do: 'look', stay: 1, ...v.feel('joy') }, ...(t ? juggle(v, t) : []), ...v.say('thanks', t?.id), { do: 'put' }]],
      [v.mind.curious, [{ do: 'wave', ...v.feel('happy') }, { do: 'put' }, ...(t ? [{ do: 'inspect', to: t.id } as Step, { do: 'nod' } as Step] : [])]],
    ];
  },
  /** The last speck came off in the pond. */
  clean: (v) => [[1, shining(v)]],
  /** You took something away from it. It minds a little, and only for a moment. */
  'taken away': (v) => [
    [1.4 - v.mind.cheer, [{ do: 'look', how: 'hard', ...v.feel('sad') }, ...v.say('takenAway', undefined, 1.6), { do: 'sulk', stay: 5 }, { do: 'look', stay: 1 }, { do: 'nod', ...v.feel('calm') }]],
    [v.mind.bold, [{ do: 'stomp', ...v.feel('cross') }, ...v.say('takenAway', undefined, 1.6), { do: 'look', stay: 1.5, ...v.feel('calm') }]],
    [v.mind.cheer, [{ do: 'look', stay: 1.5 }, ...v.say('takenAway', undefined, 1.2), { do: 'laugh', ...v.feel('happy') }]],
  ],
  'no wish': (v) => [[1, [{ do: 'look', stay: 1, ...v.feel('sad') }, ...v.say('noWish', undefined, 2), { do: 'sit', stay: 6 }, { do: 'nod', ...v.feel('calm') }]]],
  'no matter': (v) => [[1, [{ do: 'look', stay: 1 }, ...v.say('noWish', undefined, 1.6), { do: 'nod' }]]],
  opened: (v) => [[1, [v.go(front(v), 'hurried'), { do: 'look', stay: 1.5, ...v.feel('proud') }, ...v.say('opened', undefined, 2), { do: 'dance', ...v.feel('joy') }]], [1, [{ do: 'look', stay: 1, ...v.feel('shy') }, ...v.say('opened', undefined, 1.8), { do: 'wave', ...v.feel('happy') }]]],
  /** It had felt alone, and now it does not any more. */
  cheered: (v) => [[1, [{ do: 'look', stay: 1.5, ...v.feel('love') }, ...v.say('cheered', undefined, 2), v.one<Step>({ do: 'dance', ...v.feel('joy') }, { do: 'hop', ...v.feel('happy') }), { do: 'look', stay: 4, ...v.feel('love') }]]],
  /** You have carried it to somebody and let go. What comes of it depends on how close they are. */
  'brought together': (v, o) => {
    if (!o) return [];
    const to = o.id, t = v.hand, say = (topic: Topic): Step => ({ do: 'say', to, words: v.mutter(topic, undefined, 0.35) });
    if (asleep(o)) return isClose(v.me, o)
      ? [[1, [{ do: 'look', to, ...v.feel('love') }, { do: 'comfort', to, main: true }, { do: 'sit', stay: 14 }]]]
      : [[1, [{ do: 'look', to, how: 'secretly', main: true }, { do: 'say', words: v.mutter('hush', undefined, 0.35) }, { do: 'sit', stay: 5 }, v.go(v.point()!, 'sneaky')]]];
    if (o.sore?.who === v.me.id) return [[1, [{ do: 'look', to, ...v.feel('shy') }, { do: 'bow', to, main: true }, { do: 'look', to, stay: 2 }]]]; // you wanted them to make up
    if (v.me.sore?.who === to) return [[1, [{ do: 'look', to, how: 'hard', ...v.feel('cross') }, { do: 'stomp' }, { do: 'comfort', to, main: true, ...v.feel('shy') }, { do: 'nod', to, ...v.feel('calm') }]]];
    if (isNew(v.me, o)) return [
      [1, [{ do: 'look', to, ...v.feel('shy') }, say('stranger'), { do: 'inspect', to, main: true, ...v.feel('curious') }, { do: 'nod', to }]],
      [v.mind.bold, [{ do: 'look', to, ...v.feel('curious') }, { do: 'inspect', to, main: true }, say('stranger'), { do: 'wave', to }]],
      [1 - v.mind.bold, [{ do: 'look', to, how: 'secretly', ...v.feel('shy') }, { do: 'bow', to, main: true }, say('stranger')]],
    ];
    if (isClose(v.me, o)) return [
      [2, [{ do: 'hug', to, main: true, ...v.feel('love') }, say('closeFriend'), { do: 'dance', to, ...v.feel('joy') }, { do: 'sit', stay: 8 }]],
      [2 * v.mood.energy, [{ do: 'hug', to, main: true, ...v.feel('joy') }, { do: 'chase', to }, { do: 'laugh' }]],
      [t && !v.life.held(o) ? 2 : 0, [{ do: 'give', to, main: true, ...v.feel('love') }, { do: 'hug', to }]],
    ];
    return [
      [1, [{ do: 'wave', to, ...v.feel('happy') }, say('hello'), { do: 'dance', to, main: true }, { do: 'laugh' }]],
      [0.5 + v.mind.bold, [{ do: 'bump', to, how: 'playful', ...v.feel('happy') }, { do: 'chase', to, main: true }, { do: 'laugh' }]],
      [0.7, [say('hello'), { do: 'comfort', to, main: true, ...v.feel('happy') }, { do: 'sit', stay: 8 }]],
      [t ? 1 : 0, [{ do: 'show', to, main: true, ...v.feel('proud') }, { do: 'nod', to }]],
    ];
  },
  // ---- from the others ----
  say: (v, o) => [[0.6 + v.mind.cheer, [{ do: 'nod', to: o?.id }]], [0.9 - v.mind.cheer, [{ do: 'refuse', to: o?.id }]], [0.8, v.say('hello', undefined, 2, { to: o?.id })], [0.6, [{ do: 'sit', stay: 8 }]]],
  wave: (v, o) => [[2, [{ do: 'wave', to: o?.id, ...v.feel('happy') }]], [v.mind.cheer, [v.go(o!.id), { do: 'look', to: o?.id }]]],
  /** "Come along!": through the ring, and after the one who asked. */
  invited: (v, o) => (v.portal && mayLeave(v) && !v.justCame ? [[2.5 + 2 * bondOf(v.me, o!.id), [{ do: 'nod', to: o!.id, ...v.feel('happy') }, { do: 'go', at: beside(v), how: 'hurried' }, { do: 'look', stay: 2, ...v.feel('surprised') }, { do: 'wait', stay: v.between(7, 12) }, v.sit(6, 12)]], [1 - v.mind.bold, [{ do: 'refuse', to: o!.id, ...v.feel('shy') }]]] : []),
  hug: (v, o) => o && isNew(v.me, o) ? [[1, [{ do: 'look', to: o.id, ...v.feel('shy') }]], [1 - v.mind.bold, [{ do: 'flee', to: o.id }, { do: 'look', to: o.id }]], [v.mind.cheer, [{ do: 'laugh' }]]] : [[o && isClose(v.me, o) ? 2 : 0, [{ do: 'hug', to: o?.id, ...v.feel('love') }, { do: 'sit', stay: 6 }]], [v.mind.cheer, [{ do: 'hug', to: o?.id }]], [v.mind.cheer, [{ do: 'dance', to: o?.id, ...v.feel('joy') }]], [0.6, [{ do: 'look', to: o?.id, ...v.feel('shy') }]]],
  comfort: (v, o) => [[o && isClose(v.me, o) ? 2 : 0, [{ do: 'hug', to: o?.id, ...v.feel('love') }, { do: 'sit', stay: 8 }]], [1, [{ do: 'nod', to: o?.id, ...v.feel('happy') }]], [v.mind.cheer, [{ do: 'hug', to: o?.id, ...v.feel('love') }]]],
  give: (v, o) => v.hand?.record.food ? [[1, [...v.say('thanks', v.hand.id, 1.5, { to: o?.id }), ...dine(v, v.hand)]]] : [[v.hand?.by ? 2.5 : 0.3, [{ do: 'look', to: v.hand?.id, stay: 1, ...v.feel('love') }, ...v.say('thanks', v.hand?.id, 1.5, { to: o?.id }), { do: 'put', keep: true }]], [1, [{ do: 'dance', ...v.feel('joy') }, { do: 'put' }]], [1, [{ do: 'toss' }, { do: 'toss' }, { do: 'put' }]], [v.mind.cheer, [{ do: 'put' }, { do: 'hug', to: o?.id, ...v.feel('love') }]]],
  show: (v, o) => { const t = o && v.life.held(o); return [[1, [{ do: 'nod', to: o?.id }]], [v.mind.curious, [{ do: 'inspect', to: o?.id, ...v.feel('curious') }]], [t ? 1.2 * v.mind.bold : 0, [{ do: 'take', to: t?.id }, { do: 'laugh' }, { do: 'put' }]]]; },
  inspect: (v, o) => [[1, [{ do: 'look', to: o?.id }]], [v.mind.cheer, [{ do: 'laugh', ...v.feel('happy') }]], [1 - v.mind.bold, [{ do: 'flee', to: o?.id, ...v.feel('shy') }]]],
  dance: (v) => [[1, [{ do: 'laugh', ...v.feel('joy') }]], [1, [{ do: 'wait' }]]],
  bow: (v, o) => [[1, [{ do: 'nod', to: o?.id, ...v.feel('calm') }]], [v.mind.cheer, [{ do: 'hug', to: o?.id, ...v.feel('happy') }]]],
  bump: (v, o) => [[2 * v.mind.bold, [{ do: 'bump', to: o?.id, how: 'playful' }]], [v.mind.bold, [{ do: 'chase', to: o?.id }]], [v.mind.cheer, [{ do: 'laugh' }]], [1.5 * (1 - v.mind.bold), [{ do: 'flee', to: o?.id }]]],
  scare: (v, o) => [[1.6 * (1 - v.mind.bold), [{ do: 'flee', to: o?.id }, { do: 'hide', stay: 3 }]], [v.mind.cheer, [{ do: 'laugh', ...v.feel('happy') }]], [v.mind.bold, [{ do: 'chase', to: o?.id }]]],
  chase: (v, o) => [[v.mind.cheer, [{ do: 'laugh', ...v.feel('happy') }]], [v.mind.bold, [{ do: 'chase', to: o?.id }]], [1, [{ do: 'sit', stay: 5 }]]],
  caught: (v, o) => [[1 + v.mind.bold, [{ do: 'chase', to: o?.id, ...v.feel('happy') }, { do: 'laugh' }]], [0.7, [{ do: 'laugh', ...v.feel('happy') }, { do: 'sit', stay: 5 }]]],
  robbed: (v, o) => [[2 * v.mind.bold, [{ do: 'chase', to: o?.id, ...v.feel('cross') }]], [1.5 - v.mind.bold, [{ do: 'sulk', to: o?.id, stay: 12, ...v.feel('sad') }]], [v.mind.bold, [{ do: 'stomp', ...v.feel('cross') }]]],
  kept: (v, o) => [[1, [{ do: 'refuse', to: o?.id }, { do: 'flee', to: o?.id }]], [v.mind.cheer, [{ do: 'show', to: o?.id }]]],
  take: () => [],
};

/** The owner is back. After a long time a creature may be a little offended first, and it always comes round. */
export function welcomeBack(v: View, hours: number): Step[] {
  const hello: Step[] = [
    { do: 'look', ...v.feel(hours > 20 ? 'joy' : 'happy') }, v.go(front(v, true), v.me.record.moves.weight > 0.8 ? undefined : 'hurried'), { do: 'wave', main: true },
    ...v.say('glad', undefined, 2), ...(hours > 12 ? [{ do: 'dance', ...v.feel('joy') } as Step] : []), { do: 'sit', stay: 3 }, { do: 'look', stay: 6, ...v.feel('love') },
  ];
  const hurt = hours > 20 && v.chance(0.75 - 0.5 * v.mind.cheer + Math.min(0.3, hours / 240));
  if (!hurt) return hello;
  const peek = (): Step[] => [{ do: 'look', how: 'secretly' }, { do: 'sulk', stay: v.between(5, 11) }];
  return [{ do: 'look', how: 'hard', stay: 1 }, ...v.say('sulk', undefined, 2), { do: 'sulk', stay: v.between(8, 14), main: true, ...v.feel('cross') }, ...peek(), ...v.maybe(0.6, ...peek()), { do: 'look', stay: 2, ...v.feel('shy') }, ...hello.slice(1)];
}
/** Something was put somewhere else while it was not looking. */
export function somethingMoved(v: View, t: Thing): Step[] {
  if (isIts(v.me, t) && !isFull(v.w, v.me) && !v.hand) return [{ do: 'look', to: t.id, ...v.feel('curious') }, ...v.say('smell', t.id, 1.6), { do: 'take', to: t.id, how: 'hurried' }, ...dine(v, t)];
  return [{ do: 'look', to: t.id, ...v.feel('surprised') }, ...v.say('moved', t.id, 1.6), { do: 'inspect', to: t.id, main: true, ...v.feel('curious') }, v.one<Step>({ do: 'nod' }, { do: 'refuse' }, { do: 'look', stay: 1 })];
}
