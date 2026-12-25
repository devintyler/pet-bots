// The running stories: one of them at a time goes on from one idea to the next, for a day or so.
import { apart } from '../walk.ts';
import { somewhere } from '../state.ts';
import type { Step } from '../state.ts';
import { View } from './view.ts';
import type { Idea } from './view.ts';
import { intoView } from './steps.ts';

/** The running stories. Each time a little further; `project.done` counts. */
export const STORIES: Record<string, Idea> = {
  gather: {
    rest: 1.2, wants: story('gather', 1.5),
    steps: (v) => {
      const p = v.me.project!, nest = v.life.spotOf(p.point)!;
      const away = v.loose.filter((t) => apart(t.at!, nest) > 0.75);
      if (!away.length) {
        p.finished = v.w.now;
        return [
          v.go(p.point, 'proud'),
          ...v.loose.slice(0, 3).map((t): Step => ({ do: 'look', to: t.id })),
          ...v.say('gathered', undefined, 2),
          { do: 'dance', main: true, ...v.feel('joy') },
          v.sit(8, 16),
        ];
      }
      const t = away.sort((a, b) => apart(a.at!, v.at) - apart(b.at!, v.at))[0];
      p.done++;
      return [
        { do: 'look', to: t.id },
        ...v.maybe(0.5, v.think(t.id, 'love')),
        { do: 'take', to: t.id },
        ...v.say('gather', t.id, 0.7),
        { do: 'put', to: p.point, main: true, stay: 0.8 },
        { do: 'look', to: t.id },
        ...v.one<Step[]>([{ do: 'nod', ...v.feel('proud') }], v.say('place', t.id), []),
      ];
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
        ...v.maybe(0.5, { do: 'wave' }),
        { do: 'take', to: t.id, ...v.feel('love') },
        ...v.say('friend', t.id),
        v.go(goal),
        { do: 'put' },
        { do: 'sit', stay: 2 },
        { do: 'look', to: v.point(), stay: 2 },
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
      const tries = 2 + Math.floor(v.between(0, 2)), out: Step[] = [
        { do: 'look', to: t.id, how: 'hard' },
        ...(v.hand === t ? [] : [{ do: 'take', to: t.id } as Step, ...intoView(v, t)]),
      ];
      for (let i = 0; i < tries; i++) {
        if (v.chance(v.me.skill)) {
          out.push({ do: 'toss', main: true, ...v.feel('proud') }, ...v.say('managed', t.id, 0.8));
          if (v.me.skill > 0.85) p.finished = v.w.now;
          break;
        }
        out.push(
          { do: 'toss', fails: true, main: true },
          ...v.say('dropped', t.id, 0.7),
          ...v.maybe(0.35, { do: 'stomp', ...v.feel('cross') }),
          { do: 'take', to: t.id },
        );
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
        return [
          ...about(),
          { do: 'take', to: t.id, how: 'sneaky' },
          ...v.say('secret', t.id),
          { do: 'put', to: p.point, how: 'sneaky', main: true },
          ...about(),
          v.go(v.point('view', 'open')!, 'proud'),
          { do: 'say', words: v.one('la la la', 'I did noffing', 'what? nuffin') },
        ];
      if (++p.done > 4) p.finished = v.w.now;
      return [
        ...about(),
        v.go(p.point, 'sneaky'),
        { do: 'inspect', to: t.id },
        { do: 'nod', main: true, ...v.feel('happy') },
        ...v.maybe(0.5, ...v.say('secret', t.id)),
        v.go(v.point('view', 'open')!, v.one('sneaky', undefined)),
      ];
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
