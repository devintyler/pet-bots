// What a creature thinks of when somebody else is around.
import { asleep, walking } from '../life.ts';
import { OWNER } from '../../shared/together.ts';
import { bondOf, isClose, isNew } from '../bonds.ts';
import type { Creature, Step, World } from '../state.ts';
import { View } from './view.ts';
import type { Idea } from './view.ts';
import { goTogether, mayLeave } from './steps.ts';

/** With somebody else around. The other one answers with REPLIES. */
export const TOGETHER: Record<string, Idea> = {
  meet: {
    rest: 6, wants: (v) => (v.friend ? 1 + (v.me.record.mind.cheer) : 0),
    steps: (v) => {
      const o = v.friend!;
      // Strangers keep their distance and look twice. Close friends come running.
      if (isNew(v.w, v.me, o)) return [
        { do: 'look', to: o.id, how: 'secretly', ...v.feel(v.mind.bold > 0.5 ? 'curious' : 'shy') },
        v.go(o.id, v.mind.bold > 0.5 ? undefined : 'sneaky'),
        v.one<Step>({ do: 'inspect', to: o.id }, { do: 'wait', stay: 1 }),
        ...v.say('stranger', undefined, 1.6, { to: o.id, main: true }),
        { do: 'look', to: o.id, stay: 2 },
        ...v.maybe(0.5, { do: 'nod', to: o.id }),
      ];
      if (isClose(v.w, v.me, o) && !v.me.sore) return [
        { do: 'look', to: o.id, ...v.feel('joy') },
        { do: 'wave', to: o.id },
        { do: 'go', to: o.id, how: v.one('hurried', 'bouncy') },
        ...v.say('closeFriend', undefined, 1.6, { to: o.id }),
        { do: v.one('hug', 'hug', 'dance'), to: o.id, main: true, ...v.feel('love') },
        { do: 'sit', stay: v.between(3, 8) },
      ];
      return [
        { do: 'look', to: o.id },
        v.one<Step>({ do: 'wave', to: o.id }, { do: 'wait' }),
        v.go(o.id),
        ...v.say('hello', undefined, 1.4, { to: o.id, main: true }),
        { do: 'look', to: o.id, stay: 2 },
      ];
    },
  },
  'watch them': {
    calm: true, rest: 4, wants: (v) => (v.friend ? 0.5 + 0.6 * v.mind.curious : 0),
    steps: (v) => {
      const o = v.friend!;
      return [
        { do: 'look', to: o.id, how: v.mind.bold < 0.5 ? 'secretly' : undefined },
        ...v.maybe(0.6, v.go(o.id, v.mind.bold < 0.5 ? 'sneaky' : undefined)),
        { do: 'sit', stay: 2 },
        { do: 'look', to: o.id, stay: v.between(4, 9), main: true },
        ...v.maybe(0.4, v.think(o.id, v.one('ask', 'love'))),
      ];
    },
  },
  follow: {
    rest: 8, wants: (v) => (v.others.some((o) => walking(o, v.w.now)) ? 1.6 : 0.4) * (v.friend ? 1 : 0),
    steps: (v) => {
      const o = v.others.find((x) => walking(x, v.w.now) && !asleep(x)) ?? v.friend!;
      const how = v.mind.bold < 0.5 ? 'sneaky' : undefined;
      const after = (): Step => ({ do: 'go', to: o.id, how, stay: v.between(1, 3) });
      return [
        { do: 'look', to: o.id },
        after(),
        after(),
        { do: 'look', to: o.id, how: 'secretly' },
        after(),
        ...v.maybe(0.6, after()),
        v.one<Step>({ do: 'laugh', main: true, ...v.feel('happy') }, { do: 'wave', to: o.id, main: true }, { do: 'sit', stay: 5, main: true }),
      ];
    },
  },
  'play beside': {
    rest: 5, wants: (v) => (v.friend && v.loose.length ? 0.7 + v.mood.joy : 0),
    steps: (v) => {
      const o = v.friend!, t = v.hand ?? v.thing();
      if (!t) return null;
      return [
        ...(v.hand ? [] : [{ do: 'take', to: t.id } as Step]),
        v.go(o.id),
        ...v.say('invite', t.id, 0.8, { to: o.id }),
        { do: 'toss', main: true, ...v.feel('happy') },
        { do: 'look', to: o.id },
        v.one<Step>({ do: 'toss' }, { do: 'kick' }),
        ...v.maybe(0.4, { do: 'give', to: o.id }),
        { do: 'put' },
      ];
    },
  },
  /** Two go through the ring together. */
  'come along': {
    only: (v) => mayLeave(v) && !v.justCame,
    rest: 35,
    wants: (v) => (v.friend && !isNew(v.w, v.me, v.friend) && !new View(v.life, v.friend).justCame ? 0.3 + bondOf(v.w, v.me, v.friend.id) : 0),
    steps: (v) => goTogether(v, v.friend!),
  },
  'sit together': {
    calm: true, rest: 9, wants: (v) => (v.friend ? 0.2 + 1.2 * bondOf(v.w, v.me, v.friend.id) : 0),
    steps: (v) => {
      const o = v.friend!;
      return [
        v.go(o.id),
        { do: 'sit', stay: 3 },
        { do: 'say', to: o.id, words: v.mutter('invite', undefined, 0.35), main: true },
        { do: 'look', to: v.point(), stay: v.between(6, 14) },
        { do: 'look', to: o.id, stay: 3 },
        v.sit(4, 10),
      ];
    },
  },
  gift: {
    rest: 15, wants: (v) => (v.friend && v.loose.length ? 0.2 + bondOf(v.w, v.me, v.friend.id) * (0.4 + v.mind.cheer) : 0),
    steps: (v) => {
      // For a close friend it has something better than what lies about.
      const o = v.friend!, own = v.basket.filter((x) => x.from !== OWNER), t = own.length && isClose(v.w, v.me, o) ? v.one(...own) : v.thing();
      return t && t !== v.hand ? [
        v.think(o.id, 'love'),
        { do: 'take', to: t.id },
        { do: 'give', to: o.id, main: true, ...v.feel('happy') },
        { do: 'look', to: o.id, stay: 3 },
      ] : null;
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
    rest: 12, wants: (v) => (v.friend ? 1.2 * v.mood.joy * v.mood.energy * (0.4 + v.mind.bold) * (0.6 + 0.8 * bondOf(v.w, v.me, v.friend.id)) : 0),
    steps: (v) => {
      const o = v.friend!;
      const again: Step[] = isClose(v.w, v.me, o) ? [{ do: 'chase', to: o.id }, { do: 'laugh' }, { do: 'hug', to: o.id }] : []; // friends do not stop after one round
      return [
        ...(isNew(v.w, v.me, o) ? [{ do: 'show', to: o.id }, { do: 'say', to: o.id, words: v.one('play?', 'can you run') }] as Step[] : [v.one<Step>({ do: 'bump', to: o.id, how: 'playful' }, { do: 'say', to: o.id, words: v.one('catch me!', 'run!', 'you are it') })]),
        { do: 'chase', to: o.id, main: true, ...v.feel('happy') },
        { do: 'laugh' },
        ...v.maybe(0.7, ...again),
      ];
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
      return [
        { do: 'look', to: t.id, how: v.one('secretly', 'hard') },
        { do: 'take', to: t.id, main: true, how: v.one('sneaky', undefined) },
        { do: 'laugh' },
        { do: 'put' },
      ];
    },
  },
  comfort: {
    calm: true, rest: 4, wants: (v) => (unhappy(v) ? 2.5 * (0.3 + v.mind.cheer) * (0.5 + 1.2 * bondOf(v.w, v.me, unhappy(v)!.id)) : 0),
    steps: (v) => comfortSteps(v, unhappy(v)!),
  },
  'keep away': {
    calm: true, rest: 5, wants: (v) => (v.me.sore ? 2 : 0),
    steps: (v) => {
      const o = v.life.creature(v.me.sore!.who);
      return o ? [
        { do: 'look', to: o.id, how: 'hard', ...v.feel('cross') },
        { do: 'flee', to: o.id },
        { do: 'sulk', to: o.id, stay: v.between(8, 18), main: true },
      ] : null;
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
// Never a crowd: whoever already has somebody coming over to it is left to that one (console.ts).
const unhappy = (v: View) => v.others.find((o) => !asleep(o) && ['sad', 'scared'].includes(o.feel.is) && o.feel.until > v.w.now && !consoledBy(v.w, o, v.me));
/** The plan of a friend that has seen one sitting sad and comes over to it (console.ts). */
export const CONSOLES = 'comes to console';
/** Somebody other than `me` is already on its way to comfort `o`, or with it. */
export const consoledBy = (w: World, o: Creature, me?: Creature): boolean =>
  (!!o.low?.by && o.low.by !== me?.id) || w.creatures.some((x) => x !== me && x !== o && (x.plan?.idea === 'comfort' || x.plan?.idea === CONSOLES) && x.plan.steps.some((s) => s.to === o.id));
/** Going over to `o`, who is sad or scared, and what it does there: by how well the two know each other. */
export function comfortSteps(v: View, o: Creature): Step[] {
  const own = v.basket.filter((x) => x.from !== OWNER)[0];
  // Somebody it hardly knows: it sits down not too near, and that has to do.
  if (isNew(v.w, v.me, o)) return [
    { do: 'look', to: o.id, how: 'secretly', ...v.feel('shy') },
    v.go(o.id, 'sneaky'),
    ...v.say('shyComfort', undefined, 1.6, { to: o.id, main: true }),
    { do: 'sit', stay: 8 },
    { do: 'look', to: o.id, stay: 3 },
  ];
  if (!isClose(v.w, v.me, o)) return [{ do: 'look', to: o.id }, { do: v.one('comfort', 'comfort', 'hug'), to: o.id, main: true }, { do: 'sit', stay: 6 }];
  const present: Step[] = own && !v.life.held(o) ? [{ do: 'take', to: own.id }, { do: 'give', to: o.id }] : [];
  return [
    { do: 'look', to: o.id, ...v.feel('surprised') },
    { do: 'go', to: o.id, how: 'hurried' },
    { do: 'hug', to: o.id, main: true, ...v.feel('love') },
    ...v.say('soothe', undefined, 1.8, { to: o.id }),
    ...v.maybe(0.6, ...present),
    { do: 'sit', stay: 12 },
    { do: 'look', to: o.id, stay: 3 },
    ...v.maybe(0.5, { do: 'comfort', to: o.id }),
  ];
}

