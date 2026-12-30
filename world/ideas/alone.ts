// What a creature thinks of by itself: with things, with visitors, with you, with the weather, the pond and the ring.
import type { Spot } from '../../shared/place.ts';
import { apart, together } from '../walk.ts';
import { weighted } from '../luck.ts';
import { somewhere } from '../state.ts';
import { missing } from '../habits.ts';
import { OWNER } from '../../shared/together.ts';
import { VIEW } from '../making.ts';
import { LYING_ABOUT, drawingIsDue, freeOnShelf, hasMadeEnough, full, isScrap, lyingAbout, startWish } from '../baskets.ts';
import { SHELF } from '../../shared/furniture.ts';
import { SNOWMAN_DONE } from '../../shared/sky.ts';
import { canBuild, isWinter } from '../sky.ts';
import { isFull, isIts, tubAt, tubOf } from '../care.ts';
import { MOST_ASKS, beginWant, mayWant, wantShown } from '../wants.ts';
import { calmness } from '../pace.ts';
import { ONE_HEART, bondOf, isClose, isLonely, isNew } from '../bonds.ts';
import type { Step, World } from '../state.ts';
import { heartsOf, onlyWatches, shyOf } from '../shy.ts';
import { View } from './view.ts';
import { ASKS_FROM, likedThing } from '../questions.ts';
import { STARTS_FROM } from '../you.ts';
import type { Idea } from './view.ts';
import { dine, front, goTogether, hideout, intoView, juggle, mayLeave, mine, outOfHiding, outOfTub, outOfWater, pond } from './steps.ts';

/** So many visits to the shop, of those on which it may, end in asking for something. */
const WANTS = 0.4;
/** It comes to the front and says what it would love to have, with the picture of it. In the evening it is calm about it. */
function askFor(v: View, thing: string): Step[] {
  v.me.want!.asked++;
  return [v.go(front(v)), { do: 'say', about: thing, mark: 'love', words: v.mutter(v.dusk ? 'wantLater' : 'want', v.life.nameOf(thing, false), 0.45), main: true, ...v.feel(v.dusk ? 'calm' : 'shy') }];
}
/** Between two things that somebody makes of its own accord. */
const APART = 5 * 60 * 60_000;
/** Where one stands to build on the snowman: just behind it, so that it is not in the way of the watcher's eye. */
const snowmanSpot = (w: World): Spot | undefined => w.place.snowman && { patch: 'glade', x: w.place.snowman.x, z: w.place.snowman.z - 0.35 };
/** The stone in the cave that answers. */
const ECHO = 'echo-stone';

/** Heavy after a meal, or after a swim: a good time to lie down. */
const drowsy = (v: View) => v.w.now - Math.max(v.me.meals.at(-1) ?? -Infinity, v.me.lastTime.swim ?? -Infinity) < 15 * 60_000;

/** What it could put up instead: its own, though nothing that you gave it, and nothing that it has only borrowed. */
const toOffer = (v: View) => (v.hand ? [v.hand] : v.basket).filter((t) => t.from !== OWNER && !t.record.food && !t.wrapped && t.hand?.who !== v.me.id);
const toHave = (v: View) => v.w.things.filter((t) => t.in === SHELF && t.by !== v.me.id);
const shelfPoint = (v: View) => v.w.place.points.find((p) => p.kind === 'shelf')?.id;
/** What has stood on the shelf and now lies about. */
const cameDown = (v: View) => v.loose.filter((t) => t.theirs);

/** Alone, on an ordinary day. */
export const ALONE: Record<string, Idea> = {
  stroll: {
    calm: true, rest: 1.5, wants: () => 0.8,
    steps: (v) => {
      const seen = v.thing();
      return [
        v.go(v.chance(0.6) ? v.point()! : somewhere(v.w, v.at.x)),
        ...v.maybe(0.6, { do: 'look', to: seen?.id ?? v.point(), stay: v.between(1, 3) }),
        ...v.maybe(0.35, v.go(somewhere(v.w, v.at.x)), { do: 'look', to: v.point() }),
      ];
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
      const end = v.one<Step[]>(
        [{ do: 'nod', main: true }, ...v.say('verdict', t.id)],
        [{ do: 'refuse', main: true }, ...v.say('suspicious', t.id)],
        [{ do: 'laugh', main: true, ...v.feel('happy') }],
        [v.think(t.id, 'ask'), { do: 'wait', main: true }],
      );
      return [
        { do: 'look', to: t.id },
        { do: 'inspect', to: t.id, ...v.feel('curious') },
        ...v.say('study', t.id, 0.8),
        ...v.maybe(0.5, { do: 'look', to: t.id, how: 'hard' }, { do: 'inspect', to: t.id }),
        ...end,
      ];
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
      return [
        { do: 'take', to: t.id },
        v.go(somewhere(v.w, v.at.x), undefined),
        { do: 'kick', main: true, ...v.feel('happy') },
        ...v.maybe(0.6, { do: 'kick' }),
        ...v.maybe(0.5, { do: 'laugh' }),
        { do: 'put', stay: 1 },
      ];
    },
  },
  'jump out': {
    rest: 25, wants: (v) => (hideout(v) < 6 ? 0.6 * (v.mood.joy + v.mind.cheer) : 0),
    steps: (v) => [
      { do: 'look', to: v.point('hide'), how: 'secretly' }, { do: 'hide', how: v.one('sneaky', 'hurried'), stay: v.between(2, 4) },
      { do: 'go', at: outOfHiding(v), how: 'hurried' }, { do: 'laugh', main: true, ...v.feel('happy') },
      ...v.one<Step[]>(
        [{ do: 'look' }, { do: 'say', words: v.one('boo!', 'boo?', 'nobody? oh') }],
        [{ do: 'look' }, ...v.say('peek', undefined, 1.6)],
        [{ do: 'look', to: v.point('hide') }],
      ),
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
      return [
        v.think(v.thing()?.id ?? v.me.id, 'wow'),
        { do: 'go', at: middle, how: 'hurried' },
        { do: 'wait', stay: 1 },
        { do: 'look', to: goal },
        ...v.say('forgot', undefined, 1.5),
        { do: 'refuse', main: true },
        v.go(v.at, 'heavy'),
      ];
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
    steps: (v) => [
      { do: 'stomp', main: true, ...v.feel('cross') },
      v.go(v.point()!, 'heavy'),
      v.one<Step>({ do: 'sulk', stay: 8 }, { do: 'sit', stay: 10 }),
      { do: 'wait', ...v.feel('calm') },
    ],
  },
  nap: {
    calm: true, rest: 45, wants: (v) => (v.mood.energy < 0.2 ? 5 : v.mood.energy < 0.42 ? 0.8 : calmness(v.w) && drowsy(v) ? 1.2 : 0) * (v.watched ? 0.6 : 1),
    steps: (v) => {
      const bed = v.point('sleep');
      return [
        ...(bed && v.chance(0.7) ? [v.go(bed, 'heavy')] : v.maybe(v.here(v.me.dear.point) ? 0.6 : 0, v.go(v.me.dear.point, 'heavy'))),
        { do: 'sit', stay: 3, ...v.feel('sleepy') },
        // With time to stay in the moment, a nap by day is a real one: five to fifteen minutes.
        { do: 'nap', main: true, stay: calmness(v.w) ? v.between(300, 900) : v.watched ? v.between(80, 200) : v.between(500, 1300) }, { do: 'look', to: v.point(), ...v.feel('sleepy') },
      ];
    },
  },
  'evening light': {
    calm: true, rest: 40, wants: (v) => (v.dusk && v.loose.some((t) => t.record.light) ? 2 : 0),
    steps: (v) => {
      const lamp = v.loose.find((t) => t.record.light);
      if (!lamp) return null;
      return [
        ...v.say('evening', lamp.id),
        { do: 'take', to: lamp.id },
        v.go(v.point('view', 'open', 'sleep')!),
        { do: 'put' },
        v.sit(4, 8),
        { do: 'look', to: lamp.id, stay: 5, main: true, ...v.feel('love') },
        v.sit(8, 20),
      ];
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
        { do: 'hop', to: p.id, main: true, ...v.feel('joy') },
        ...v.say(p.gives === 'leaves' ? ({ winter: 'snow', spring: 'petals' } as const)[v.season as 'winter'] ?? 'leaves' : p.gives!, undefined, 1.5),
        ...v.maybe(0.7, ...more()),
        ...v.maybe(0.35, ...more()),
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
      const call = (): Step[] => [
        { do: 'say', words: v.one('hallo?', 'hoo!', 'who is it', 'me!', 'la la', 'boo!'), ...v.feel('curious') },
        { do: 'look', to: ECHO, how: 'hard', stay: 2.5, ...v.feel('surprised') },
      ];
      return [
        ...(v.hand ? [{ do: 'put' } as Step] : []),
        { do: 'go', at: { ...at, x: at.x + 0.95, z: at.z + 0.15 }, how: v.one('sneaky', undefined) },
        { do: 'look', to: ECHO, main: true, stay: 1 },
        ...call(),
        ...v.maybe(0.8, ...call()),
        ...v.maybe(0.35, ...call()),
        ...v.one<Step[]>(
          [{ do: 'laugh', ...v.feel('happy') }],
          [{ do: 'wave', ...v.feel('happy') }],
          v.mind.bold < 0.5 ? [
            { do: 'go', at: somewhere(v.w, v.at.x), how: 'hurried', ...v.feel('scared') },
            { do: 'look', to: ECHO, how: 'secretly' },
          ] : [{ do: 'nod', ...v.feel('proud') }],
        ),
      ];
    },
  },
  /** A small concert: it listens to a crystal, plays, and bows to whoever is there. */
  concert: {
    only: (v) => v.place.points.some((p) => p.gives === 'chime'), rest: 20, wants: (v) => 0.6 + 0.9 * v.mood.joy,
    steps: (v) => {
      const p = v.place.points.find((x) => x.gives === 'chime')!.id, o = v.friend, play = (): Step => ({ do: 'hop', to: p, ...v.feel('joy') });
      return [
        ...(v.hand ? [{ do: 'put' } as Step] : []),
        ...(o ? v.maybe(0.6, { do: 'say', to: o.id, words: v.one('listen!', 'song now', 'sit and hear') }) : []),
        v.go(p),
        { do: 'look', to: p, how: 'hard', stay: 1, ...v.feel('curious') },
        ...v.say('crystals', undefined, 1.5),
        { ...play(), main: true },
        ...v.say('chime', undefined, 1.3),
        play(),
        ...v.maybe(0.5, play()),
        ...(o ? [{ do: 'bow', to: o.id, ...v.feel('proud') } as Step] : [{ do: v.watched ? 'wave' : 'nod', ...v.feel('proud') } as Step]),
        v.sit(3, 8),
      ];
    },
  },
  // ---- small visitors: they cannot be had, only met ----
  'watch a visitor': {
    calm: true, rest: 1.8, wants: (v) => (v.visitor() ? 0.7 + v.mind.curious + 0.4 * v.mood.curiosity : 0),
    steps: (v) => {
      const b = v.visitor()!, low = b.kind === 'frog' || b.kind === 'ladybird';
      const end = v.one<Step[]>(
        [{ do: 'wave' }],
        [v.think(b.id, v.one('love', 'ask', 'wow'))],
        [{ do: 'nod' }],
        low ? [{ do: 'laugh', ...v.feel('happy') }] : [v.sit(3, 8)],
      );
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
        ...(v.hand ? [{ do: 'put' } as Step] : []),
        { do: 'look', to: b.id, how: 'hard' },
        { do: 'go', to: b.id, how: v.one('hurried', 'bouncy') },
        jump(true),
        ...v.say('missed', b.id, 1.2),
        ...v.maybe(0.7, { do: 'go', to: b.id, how: 'hurried' }, jump()), ...v.maybe(0.35, { do: 'go', to: b.id, how: 'hurried' }, jump()),
        ...v.one<Step[]>(
          [{ do: 'laugh' }],
          [{ do: 'look', to: b.id, stay: 2 }, { do: 'wave' }],
          [{ do: 'stomp' }, { do: 'wait' }],
          [v.sit(4, 8), { do: 'look', to: b.id }],
        ),
      ];
    },
  },
  /** Butterflies come to whoever keeps still (visitors.ts). Now and then it even works. */
  'sit still': {
    calm: true, rest: 9, wants: (v) => (v.visitor('butterfly') ? 0.7 + 0.5 * v.mind.curious + 0.3 * (1 - v.mood.energy) : 0),
    steps: (v) => {
      const b = v.visitor('butterfly')!;
      if (v.w.place.points.some((p) => p.kind === 'hide' && apart(p.at, b.path.at(-1)!) < 1.1)) return null; // it could be a long wait, and nobody would see it
      return [
        v.go(b.id, 'sneaky'),
        { do: 'sit', stay: 1 },
        ...v.say('hush', undefined, 1.8),
        { do: 'look', to: b.id, stay: v.between(6, 10), main: true },
        { do: 'look', to: b.id, stay: v.between(3, 7) },
        v.think(b.id, v.one('sad', 'ask')),
      ];
    },
  },
  // ---- you, on the other side of the glass ----
  // Hearts 0: it has hardly met you. It watches from behind something, and the others too, and does not yet start anything with them (habits.ts).
  'watches from behind': {
    only: (v) => onlyWatches(v.me) && !!v.point('hide'), calm: true, rest: 6, wants: (v) => (v.watched ? 1.8 : 0.4),
    steps: (v) => [{ do: 'hide', to: v.point('hide'), how: 'sneaky' }, { do: 'look', how: 'secretly', stay: v.between(4, 9), ...v.feel('shy') }, ...v.maybe(0.4, { do: 'look', to: v.others[0]?.id, how: 'secretly', stay: v.between(2, 4) })],
  },
  'look at you': {
    calm: true, rest: 5, wants: (v) => (v.watched ? 0.4 + v.mood.affection * 0.9 : 0),
    // Shy of you: it comes only part of the way and peeks, instead of waving. It still comes: it is never too shy to be seen.
    steps: (v) => shyOf(v.me) > 0 ? [
      v.go(front(v)), { do: 'look', how: 'secretly', stay: v.between(1.5, 3), main: true, ...v.feel('shy') },
      ...v.maybe(0.5, { do: 'sit', stay: v.between(3, 6) }), { do: 'look', how: 'secretly', stay: v.between(2, 5), ...v.feel(heartsOf(v.me) >= 2 ? 'love' : 'shy') },
    ] : [
      v.go(front(v)), { do: 'look', stay: v.between(1, 3) }, ...v.maybe(0.6, { do: 'wave', main: true, ...v.feel('happy') }), ...v.say('watcher', undefined, 0.9),
      ...v.maybe(0.5, { do: 'sit', stay: v.between(3, 6) }, { do: 'look', stay: v.between(3, 8), main: true }),
    ],
  },
  'show you': {
    rest: 18, wants: (v) => (v.watched && v.loose.length ? v.mood.affection * 0.8 + (heartsOf(v.me) >= STARTS_FROM ? 0.5 : 0) : 0), // from heart 4 it shows you more
    steps: (v) => {
      const t = v.thing();
      if (!t) return null;
      return [
        { do: 'take', to: t.id },
        v.go(front(v)),
        { do: 'look' },
        { do: 'say', about: t.id, mark: 'love', main: true, ...v.feel('proud') },
        ...juggle(v, t, 1),
        { do: 'put' },
        { do: 'look', stay: 2 },
      ];
    },
  },
  /** Nobody has stroked it or played with it for a long time: it comes and says so. A few strokes, and it is all right again. */
  'wants to be stroked': {
    only: (v) => v.w.owner.watching && isLonely(v.me), calm: true, rest: 5, wants: (v) => 2 + 3 * v.me.longing,
    steps: (v) => [
      v.go(front(v, true), 'heavy'),
      { do: 'look', stay: v.between(2, 4), main: true, ...v.feel('sad') },
      { do: 'say', words: v.mutter('lonely', undefined, 0.35), ...v.feel('sad') },
      ...v.one<Step[]>(
        [{ do: 'sit', stay: v.between(8, 14) }, { do: 'look', stay: 4 }],
        [{ do: 'wave' }, v.sit(6, 12), { do: 'look', stay: 3 }],
        v.mind.bold > 0.5 ? [{ do: 'stomp' }, { do: 'sulk', stay: 8 }, { do: 'look', stay: 4 }] : [{ do: 'look', how: 'secretly' }, v.sit(8, 14)],
      ),
    ],
  },
  /** It asks for something that nobody here can make. Your answer is on its card. */
  wish: {
    only: (v) => v.watched && !v.me.wish && !hasMadeEnough(v.w, v.me) && !isLonely(v.me) && bondOf(v.w, v.me, OWNER) >= ONE_HEART,
    rest: 14 * 60,
    wants: (v) => 0.5 + 0.5 * v.mind.curious,
    steps: (v) => {
      const t = startWish(v.life, v.me);
      return [
        v.think(t.id, 'love'),
        v.go(front(v)),
        { do: 'look', stay: 1 },
        { do: 'say', about: t.id, mark: 'love', words: v.mutter('wish', t.record.name, 0.45), main: true, ...v.feel('shy') },
        { do: 'look', stay: 5 },
      ];
    },
  },
  'still wishes': {
    only: (v) => v.watched && !!v.me.wish, calm: true, rest: 25, wants: () => 0.5,
    steps: (v) => [
      v.think(v.me.wish!.thing, 'love'),
      ...v.maybe(0.6, v.go(front(v)), { do: 'say', about: v.me.wish!.thing, mark: 'ask', main: true }),
      { do: 'look', stay: 3 },
    ],
  },
  // ---- food, a bath, and the shop ----
  /** Something to eat, if there is any: out of its basket, or from the ground. Nobody is ever hungry. */
  snack: {
    only: (v) => !v.hand && !isFull(v.w, v.me) && (v.basket.some((t) => t.record.food) || v.loose.some((t) => isIts(v.me, t))),
    rest: 70,
    wants: (v) => 0.6 + 0.4 * v.mood.joy,
    steps: (v) => {
      const own = v.basket.filter((t) => t.record.food), t = own.length ? v.one(...own) : v.thing((x) => isIts(v.me, x)), o = v.friend;
      if (!t) return null;
      return [{ do: 'take', to: t.id }, ...(o && !isNew(v.w, v.me, o) ? v.maybe(0.5, { do: 'go', to: o.id }) : []), { do: 'sit', stay: 1 }, ...dine(v, t)];
    },
  },
  /** When it is really dirty it gets into the tub by itself, and never gets at its back. */
  'takes a bath': {
    only: (v) => v.me.dirt > 0.6 && !v.life.night && !!tubOf(v.place) && !!tubAt(v.w, tubOf(v.place)!.at, v.me), rest: 9 * 60, wants: (v) => 0.4 + 0.8 * v.me.dirt,
    steps: (v) => {
      const { id } = tubOf(v.place)!;
      return [
        ...(v.hand ? [{ do: 'put' } as Step] : []),
        v.go(id),
        { do: 'hop', to: id, own: true, main: true, ...v.feel('happy') },
        ...v.say('foam', undefined, 1.6),
        { do: 'sit', stay: v.between(5, 12) },
        ...v.maybe(0.6, { do: 'say', words: v.mutter('song', undefined, 0.6) }),
        ...outOfTub(v),
        ...(v.watched && v.me.dirt > 0.3 ? [v.go(front(v)), { do: 'look', stay: 1.5, ...v.feel('shy') } as Step, ...v.say('bathPlease', undefined, 1.8), { do: 'look', stay: 4 } as Step] : []),
      ];
    },
  },
  /** It only looks. One of the things it cannot forget: if you give it that one, it counts for more. */
  'at the shop': {
    only: (v) => v.w.shop.goods.length > 0 && v.place.points.some((p) => p.kind === 'shop'), calm: true, rest: 170, wants: (v) => 0.3 + 0.5 * v.mind.curious,
    steps: (v) => {
      const at = v.place.points.find((p) => p.kind === 'shop')!.id, all = v.w.shop.goods.map((g) => g.thing), first = v.one(...all), last = v.one(...all);
      // Mostly it only cannot forget one of them. Now and then it asks you for it.
      const asks = mayWant(v.w, v.me, last) && v.chance(WANTS);
      if (asks) beginWant(v.life, v.me, last);
      else if (!v.me.want) v.me.fancies = last;
      return [
        v.go(at),
        { do: 'look', to: at, how: 'hard', ...v.feel('curious') },
        v.think(first, v.one('ask', undefined)),
        ...v.say('shop', undefined, 1.6, { main: true }),
        v.think(last, 'love'),
        ...(v.watched ? v.maybe(0.5, { do: 'look', stay: 2 }) : []),
        ...(asks && v.watched ? askFor(v, last) : [v.one<Step>({ do: 'nod' }, { do: 'wave' }, { do: 'wait', stay: 2 })]),
      ];
    },
  },
  /** It still would love to have it, and says so: a few times in a day at most (wants.ts). */
  'still wants': {
    only: (v) => v.watched && !!wantShown(v.w, v.me) && v.me.want!.asked < MOST_ASKS, calm: true, rest: 50, wants: () => 1.2,
    steps: (v) => {
      const { thing } = v.me.want!;
      return [v.think(thing, 'love'), ...askFor(v, thing), { do: 'look', stay: 3 }];
    },
  },
  // ---- making things, and what becomes of them ----
  make: {
    // Rarely, and hours apart: of its own accord about one a day, so that there is room for what a scene brings.
    only: (v) => !v.life.night && !hasMadeEnough(v.w, v.me) && v.w.now - (v.me.made?.at ?? -Infinity) > APART && lyingAbout(v.w).length < LYING_ABOUT, rest: 5 * 60,
    wants: (v) => 0.15 + 0.15 * v.mind.curious + 0.15 * v.me.longing + (v.watched ? 0 : 0.1),
    steps: (v) => {
      const best = v.others.filter((o) => !isNew(v.w, v.me, o)).sort((a, b) => bondOf(v.w, v.me, b.id) - bondOf(v.w, v.me, a.id))[0], stone = v.giftStone;
      const who = weighted(
        v.luck,
        [
          [OWNER, stone ? 0.5 + 1.2 * bondOf(v.w, v.me, OWNER) + v.me.longing + (heartsOf(v.me) >= ASKS_FROM ? 0.8 : 0) : 0], // from heart 5 it makes you things
          [best?.id ?? '', best ? 0.9 * bondOf(v.w, v.me, best.id) + (isClose(v.w, v.me, best) ? 0.4 : 0) : 0],
          ['', 0.6],
        ] as const,
      )!;
      // Mostly things, rarely a drawing.
      const seen = v.visitor()?.id, drawn = drawingIsDue(v.w) && v.chance(0.6);
      // From heart 7 what it makes for you leans to what you said you like: a drawing of it (questions.ts).
      const liked = who === OWNER ? likedThing(v.life, v.me) : undefined;
      const about = liked && v.chance(0.6) ? liked : drawn ? v.one(VIEW, who || undefined, v.one(...v.others.map((o) => o.id), OWNER), seen ?? v.w.eggs[0]?.id) : undefined;
      const work: Step[] = [
        ...(v.hand ? [{ do: 'put' } as Step] : []),
        ...(about && about !== OWNER && v.life.spotOf(about) ? [{ do: 'look', to: about, how: 'hard', stay: 1 } as Step] : []),
        v.go(v.point('water', 'open', 'play', 'view') ?? somewhere(v.w, v.at.x)),
        ...v.say('make', undefined, 1.3),
        { do: 'make', about, meant: who || undefined, main: true, ...v.feel('curious') },
        ...v.say('made', undefined, 1.4, v.feel('proud')),
      ];
      if (who === OWNER) return [
        ...work,
        { do: 'look', to: stone, how: 'secretly' },
        { do: 'put', to: stone, ...v.feel('happy') },
        ...v.say('forYou', undefined, 1.5),
        ...(v.watched ? [{ do: 'wave' } as Step] : [{ do: 'nod' } as Step]),
      ];
      if (who) return [...work, { do: 'give', to: who, ...v.feel('love') }, { do: 'look', to: who, stay: 3 }];
      const shelf = v.shelf;
      if (shelf && v.chance(0.6)) return [
        ...work,
        { do: 'go', to: shelf },
        { do: 'put', to: shelf, ...v.feel('proud') },
        ...v.say('onShelf', undefined, 1.6),
        { do: 'look', stay: 2 },
      ];
      return [
        ...work,
        ...(v.watched ? [v.go(front(v)), { do: 'look', stay: 1.5 } as Step] : []),
        v.chance(0.45) ? { do: 'put', keep: true } : { do: 'put', to: v.point('open', 'view', 'water', 'shelf') },
        { do: 'nod', ...v.feel('proud') },
      ];
    },
  },
  /** What is shown off on the shelf is looked at, by whoever made it with some pride. */
  'admire the shelf': {
    only: (v) => v.w.things.some((t) => t.in === SHELF) && v.here(v.w.place.points.find((p) => p.kind === 'shelf')?.id),
    calm: true,
    rest: 90,
    wants: (v) => 0.25 + 0.5 * v.mind.curious,
    steps: (v) => {
      const at = v.w.place.points.find((p) => p.kind === 'shelf')!.id, t = v.one(...v.w.things.filter((x) => x.in === SHELF)), own = t.by === v.me.id;
      return [
        v.go(at),
        { do: 'look', to: t.id, how: 'hard', stay: 1.5, ...v.feel(own ? 'proud' : 'curious') },
        ...v.say(own ? 'onShelf' : 'shelf', t.id, 1.8, { main: true }),
        ...(v.watched ? [{ do: 'wave' } as Step] : [{ do: 'nod' } as Step]),
      ];
    },
  },
  /** Puts something of its own on the shelf, and takes what stood there, whoever had put it up: you too. */
  'swap on the shelf': {
    only: (v) => v.here(v.w.place.points.find((p) => p.kind === 'shelf')?.id) && toOffer(v).length > 0 && toHave(v).length > 0,
    rest: 120,
    wants: (v) => 0.15 + 0.3 * v.mind.curious,
    steps: (v) => {
      const at = v.w.place.points.find((p) => p.kind === 'shelf')!.id, mine = v.hand ?? v.one(...toOffer(v)), theirs = v.one(...toHave(v));
      return [
        ...(v.hand ? [] : [{ do: 'take', to: mine.id } as Step]),
        v.go(at),
        { do: 'look', to: theirs.id, how: 'hard', stay: 1.5, ...v.feel('curious') },
        { do: 'put', to: at, swap: theirs.id, main: true },
        ...v.say('shelf', theirs.id, 1.8),
        { do: 'look', to: theirs.id, ...v.feel('happy') },
        { do: 'put', keep: true },
      ];
    },
  },
  /**
   * Takes a thing down, also one that you put up, and then does with it as it likes: keeps it, plays with it, gives it to a
   * friend or stands it beside the shelf. Seldom, so that the shelf is not bare; rather when there is no room left on it.
   */
  'take off the shelf': {
    only: (v) => !v.hand && !full(v.w, v.me.id) && v.here(shelfPoint(v)) && v.w.things.some((t) => t.in === SHELF),
    rest: 240,
    wants: (v) => 0.08 + 0.12 * v.mind.curious + (freeOnShelf(v.w) === null ? 0.15 : 0),
    steps: (v) => {
      const t = v.one(...v.w.things.filter((x) => x.in === SHELF)), friend = v.friend;
      return [
        v.go(shelfPoint(v)!),
        { do: 'look', to: t.id, how: 'hard', stay: 1.5, ...v.feel('curious') },
        { do: 'take', to: t.id, main: true },
        ...v.say('take', t.id, 1.6),
        ...v.one<Step[]>(
          [{ do: 'put', keep: true }],
          [...juggle(v, t, 1), { do: 'put', keep: true }],
          friend ? [{ do: 'give', to: friend.id, ...v.feel('happy') }] : [{ do: 'put', keep: true }],
          [{ do: 'put' }, { do: 'look', to: t.id, ...v.feel('happy') }],
        ),
      ];
    },
  },
  /** What has been taken down from the shelf and lies there, by you too: it may go up again, or into its basket. */
  'what came down': {
    only: (v) => !v.hand && cameDown(v).length > 0,
    rest: 120,
    wants: (v) => 0.2 + 0.3 * v.mind.curious,
    steps: (v) => {
      const t = v.one(...cameDown(v)), shelf = v.shelf, up = !!shelf && v.chance(0.5);
      if (!up && full(v.w, v.me.id)) return null;
      return [
        { do: 'take', to: t.id },
        ...v.say('take', t.id, 1),
        ...(up ? [{ do: 'go', to: shelf! } as Step, { do: 'put', to: shelf!, main: true, ...v.feel('proud') } as Step, ...v.say('onShelf', undefined, 1)] : [{ do: 'put', keep: true, main: true } as Step]),
      ];
    },
  },
  /** Takes something out of its basket or its room (wherever it is), has a look at it or plays with it, and puts it back, or does not. */
  'look into its basket': {
    only: (v) => v.basket.length + v.kept.length > 0 && !v.hand, rest: 22, wants: (v) => 0.5 + 0.12 * Math.min(4, v.basket.length + v.kept.length),
    steps: (v) => {
      const t = v.one(...v.basket, ...v.kept);
      return [
        { do: 'take', to: t.id }, ...v.say('basket', t.id, 1.3, { main: true }), ...v.one<Step[]>(
          juggle(v, t, 1),
          [{ do: 'dance', ...v.feel('happy') }],
          [{ do: 'sit', stay: 3 }, { do: 'look', to: t.id, stay: 3, ...v.feel(t.from ? 'love' : 'calm') }],
        ),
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
      if (shelf && t.by === v.me.id && v.chance(0.5)) return [
        { do: 'take', to: t.id },
        { do: 'go', to: shelf },
        { do: 'put', to: shelf, main: true, ...v.feel('proud') },
        ...v.say('onShelf', undefined, 1.6),
        { do: 'look', stay: 2 },
      ];
      return [{ do: 'take', to: t.id }, ...v.say('take', t.id, 0.5), { do: 'look', stay: 0.5 }, { do: 'put', keep: true, main: true }];
    },
  },
  /** No more room: something goes to a friend, and if there is none, away. */
  'full basket': {
    only: (v) => !v.hand && full(v.w, v.me.id), rest: 20, wants: () => 1.6,
    steps: (v) => {
      const give = v.one(...v.basket), scrap = v.basket.filter(isScrap).sort((a, b) => (a.made ?? 0) - (b.made ?? 0))[0], friend = v.friend && !v.life.held(v.friend) ? v.friend : undefined;
      if (friend && give.from !== OWNER && v.chance(0.65)) return [
        { do: 'take', to: give.id },
        ...v.say('full', give.id),
        { do: 'give', to: friend.id, main: true, ...v.feel('happy') },
        { do: 'look', to: friend.id, stay: 2 },
      ];
      if (scrap) return [{ do: 'take', to: scrap.id }, ...v.say('full', scrap.id, 1.6), { do: 'toss', away: true }, { do: 'wave' }, { do: 'wait' }];
      return [{ do: 'take', to: give.id }, { do: 'put' }];
    },
  },
  'miss you': {
    calm: true, rest: 90, wants: (v) => { const h = (v.w.now - v.w.owner.since) / 3.6e6; return v.watched || h < 5 ? 0 : Math.min(2.5, h / 12); },
    steps: (v) => [
      v.go(front(v), 'heavy'),
      { do: 'look', stay: 4, main: true, ...v.feel('sad') },
      ...v.say('missing', undefined, 1.2),
      v.sit(15, 40),
      { do: 'look', stay: 3 },
    ],
  },
  // ---- what the sky does, and the snow that lies there ----
  'catch drops': {
    only: (v) => (v.w.sky.weather === 'rain' || v.w.sky.weather === 'snow') && v.out, rest: 3, wants: (v) => 0.8 + v.mind.curious,
    steps: (v) => {
      const snow = isWinter(v.w);
      return [
        v.go(v.point('open', 'view', 'play') ?? somewhere(v.w, v.at.x)),
        { do: 'look', stay: 1.5, ...v.feel('curious') },
        { do: 'hop', main: true, ...v.feel('joy') },
        ...v.say(snow ? 'snowing' : 'raining', undefined, 1.6),
        ...v.maybe(0.5, { do: 'dance', ...v.feel('happy') }),
        { do: 'look', stay: 2 },
      ];
    },
  },
  'under cover': {
    only: (v) => (v.w.sky.weather === 'rain' || v.w.sky.weather === 'storm') && v.out && !!v.cover,
    rest: 4,
    wants: (v) => (v.w.sky.weather === 'storm' ? 2.4 : 1.4) - v.mind.bold,
    steps: (v) => [
      { do: 'go', to: v.cover, how: 'hurried', ...v.feel(v.w.sky.weather === 'storm' ? 'scared' : 'surprised') },
      ...v.say('shelter', undefined, 1.3, { main: true }),
      v.sit(12, 30),
      { do: 'look', stay: 4, ...v.feel('calm') },
    ],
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
      return [
        { do: 'go', at: beside, how: 'bouncy' },
        ...v.say('snowman', undefined, 1.1),
        { do: 'stomp', ...v.feel('curious') },
        { do: 'hop', builds: true, main: true, ...v.feel('happy') },
        { do: 'look', stay: 2.5, ...v.feel('proud') },
      ];
    },
  },
  'see the snowman': {
    only: (v) => v.w.sky.snowman === SNOWMAN_DONE && v.out && together(v.w.place, snowmanSpot(v.w)!, v.at), calm: true, rest: 80, wants: () => 0.6,
    steps: (v) => [
      { do: 'go', at: { ...snowmanSpot(v.w)!, x: v.w.place.snowman!.x + v.one(-0.75, 0.75) } },
      { do: 'wave', main: true, ...v.feel('happy') },
      ...v.say('snowmanDone', undefined, 1.6),
      { do: 'look', stay: 3 },
    ],
  },
  // ---- the pond ----
  /** A friend is in its second egg. Somebody has to keep it company. */
  'wait for it': {
    only: (v) => !!v.w.forms?.wrapped && together(v.w.place, v.w.forms.wrapped.at, v.at),
    calm: true,
    rest: 25,
    wants: (v) => 0.5 + 1.6 * bondOf(v.w, v.me, v.w.forms!.wrapped!.creature.id),
    steps: (v) => {
      const { egg } = v.w.forms!.wrapped!;
      return [
        v.go(egg),
        { do: 'look', to: egg, stay: 2, ...v.feel('curious') },
        ...v.say('waitFor', undefined, 2, { main: true }),
        v.one<Step>({ do: 'inspect', to: egg }, { do: 'nod', to: egg }),
        v.sit(8, 20),
        { do: 'look', to: egg, stay: v.between(2, 6), ...v.feel('love') },
      ];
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
        ...v.maybe(0.6, { do: 'go', at: somewhere() }, { do: 'hop', ...v.feel('happy') }),
        ...v.maybe(0.5, { do: 'go', at: somewhere() }, { do: 'look', stay: v.between(2, 5) }),
        ...outOfWater(v, patch.id), ...v.maybe(
          0.3 + 0.4 * v.mind.bold,
          { do: 'go', at: edge.dry, how: 'hurried' },
          dive(),
          { do: 'laugh' },
          ...outOfWater(v, patch.id),
        ), // again!
        v.sit(4, 10),
      ];
    },
  },
  // ---- the portal ----
  /** Off to the other side, to see what is there; sooner if you or a good friend are there. */
  'through the ring': {
    only: (v) => mayLeave(v) && !v.justCame, rest: 38,
    wants: (v) => {
      const friend = v.w.creatures.filter((o) => o !== v.me && !v.others.includes(o)).map((o) => bondOf(v.w, v.me, o.id));
      const curious = (0.3 + 0.5 * v.mind.curious) * (v.watched ? 0.35 : 1); // where you are is a good place to be
      return curious + (v.missed ? 1.5 + 2 * v.mood.affection : 0) + 0.7 * Math.max(0, ...friend);
    },
    steps: (v) => {
      const goal = v.beyond()!, o = v.friend;
      // Nobody is over there: then it is nicer with company, but now and then it goes alone all the same.
      if (o && !v.me.sore && !new View(v.life, o).justCame && v.w.creatures.every((c) => c === v.me || v.others.includes(c)) && v.chance(0.6)) return goTogether(v, o);
      return [
        { do: 'look', to: v.ring },
        v.go(v.ring!),
        ...v.say('ring', undefined, 1.6, v.feel('curious')),
        { do: 'look', to: v.ring, stay: 1 },
        { do: 'go', to: goal, main: true, how: v.one('bouncy', undefined) },
        { do: 'look', stay: 1.5, ...v.feel('surprised') },
        ...v.say('otherSide', undefined, 1.6),
        v.sit(4, 10),
      ];
    },
  },
  // ---- somebody who has said goodbye ----
  'miss a friend': {
    only: (v) => v.me.misses.length > 0, calm: true, rest: 40, wants: (v) => 0.5 + 2 * missing(v.me, v.w.now),
    steps: (v) => {
      const gone = v.one(...v.me.misses), gate = v.w.place.points.find((p) => p.kind === 'farewell')?.id;
      const there = gate && v.chance(0.5) ? gate : v.w.place.points.some((p) => p.id === gone.point) ? gone.point : v.point()!;
      return [
        v.go(there, 'heavy'),
        { do: 'look', to: v.point(), stay: v.between(2, 5), main: true, ...v.feel('sad') },
        { do: 'say', words: v.mutter('absent', v.life.nameOf(gone.who), 0.35) },
        v.sit(10, 25), ...v.maybe(0.5, { do: 'look', stay: 2 }), ...v.maybe(0.3, { do: 'nod', ...v.feel('calm') }),
      ];
    },
  },
};
