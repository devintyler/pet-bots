// What a creature does right after something was done to it, by you, by the weather or by one of the others.
import { apart } from '../walk.ts';
import { asleep } from '../life.ts';
import { somewhere } from '../state.ts';
import { isWinter } from '../sky.ts';
import { isFull, isIts } from '../care.ts';
import { bondOf, isClose, isNew } from '../bonds.ts';
import type { Creature, Step, Thing } from '../state.ts';
import type { Topic } from '../words.ts';
import { View } from './view.ts';
import { beside, dine, front, juggle, mayLeave, outOfHiding, shining } from './steps.ts';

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
  'rain begins': (v) => [
    [1, [{ do: 'look', stay: 1, ...v.feel('surprised') }, ...v.say('raining', undefined, 1.8, { main: true }), { do: 'hop', ...v.feel('happy') }]],
    [1.2 - v.mind.bold, [{ do: 'look', stay: 1, ...v.feel('surprised') }, { do: 'refuse' }, ...v.say('wet', undefined, 1.5)]],
  ],
  'snow begins': (v) => [[1, [{ do: 'look', stay: 1, ...v.feel('surprised') }, ...v.say('snowing', undefined, 1.8, { main: true }), { do: 'hop', ...v.feel('joy') }, { do: 'dance' }]]],
  'storm begins': (v) => [[1, [{ do: 'look', stay: 0.5, ...v.feel(v.mind.bold > 0.6 ? 'joy' : 'scared') }, ...v.say('storm', undefined, 2, { main: true }), ...(v.cover && v.out ? [{ do: 'go', to: v.cover, how: 'hurried' } as Step, v.sit(10, 25)] : [{ do: 'stomp' } as Step])]]],
  'it clears': (v) => [[1, [{ do: 'look', stay: 1.5, ...v.feel('calm') }, ...v.say('cleared', undefined, 1.6, { main: true }), ...v.maybe(0.5, { do: 'hop', ...v.feel('happy') })]]],
  'blown': (v) => [[1, [...v.say('blown', undefined, 1.8, { main: true }), { do: 'look', stay: 1, ...v.feel(v.mind.cheer > 0.5 ? 'joy' : 'cross') }]]],
  'snowman done': (v) => [[1, [{ do: 'look', stay: 0.5, ...v.feel('surprised') }, ...v.say('snowmanDone', undefined, 1.8, { main: true }), { do: 'dance', ...v.feel('joy') }]]],
  'snowman blown': (v) => [[1, [{ do: 'look', stay: 2, ...v.feel('sad') }, ...v.say('snowmanBlown', undefined, 2, { main: true }), { do: 'sit', stay: 3 }]]],
  'leaf on head': (v) => [[1, [{ do: 'look', stay: 1.5, ...v.feel('surprised') }, ...v.say(isWinter(v.w) ? 'snowOnHead' : 'leafOnHead', undefined, 1.8, { main: true }), { do: 'wait', stay: 3 }, { do: 'refuse' }, { do: 'laugh', ...v.feel('happy') }]]],
  'bubble on nose': (v) => [
    [1, [{ do: 'look', stay: 0.5, ...v.feel('surprised') }, ...v.say('bubbleOnNose', undefined, 2, { main: true }), { do: 'laugh', ...v.feel('joy') }]],
    [1.1 - v.mind.cheer, [{ do: 'refuse', ...v.feel('cross') }, ...v.say('bubbleOnNose', undefined, 1.5, { main: true }), { do: 'stomp' }]],
  ],
  'something landed': (v) => {
    const b = v.w.visitors.find((x) => x.on === v.me.id);
    return b ? [[1, [{ do: 'look', to: b.id, stay: 1.5, ...v.feel('surprised') }, ...v.say('onMe', b.id, 2.4), { do: 'sit', stay: 3, ...v.feel('love') }, { do: 'look', to: b.id, stay: 5, main: true }]]] : [];
  },
  'poked too much': (v) => [
    [1, [{ do: 'stomp', ...v.feel('cross') }, { do: 'go', at: somewhere(v.w, v.at.x), how: 'hurried' }, { do: 'sulk', stay: 12 }, { do: 'look' }]],
    [1 - v.mind.bold, [{ do: 'hide', how: 'hurried', stay: 4, ...v.feel('cross') }, { do: 'go', at: outOfHiding(v) }, { do: 'look' }]],
  ],
  /** You gave it something. What it likes it keeps. */
  gift: (v) => {
    const t = v.hand, keep: Step = { do: 'put', keep: true };
    if (t?.record.food) return [[1, [{ do: 'look', to: t.id, stay: 0.5, ...v.feel('curious') }, ...v.say('food', t.id, 1.6), ...dine(v, t), { do: 'look', stay: 1.5, ...v.feel('love') }]]];
    if (t && v.chance(0.55)) return [
      [1, [{ do: 'look', to: t.id, stay: 1, ...v.feel('love') }, ...v.say('thanks', t.id, 1.8), { do: 'dance' }, keep, { do: 'look', stay: 2 }]],
      [1, [{ do: 'look', stay: 1.5, ...v.feel('joy') }, ...juggle(v, t, 1), ...v.say('thanks', t.id, 1.4), keep, { do: 'wave' }]],
    ];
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
    [
      1.4 - v.mind.cheer,
      [
        { do: 'look', how: 'hard', ...v.feel('sad') },
        ...v.say('takenAway', undefined, 1.6),
        { do: 'sulk', stay: 5 },
        { do: 'look', stay: 1 },
        { do: 'nod', ...v.feel('calm') },
      ],
    ],
    [v.mind.bold, [{ do: 'stomp', ...v.feel('cross') }, ...v.say('takenAway', undefined, 1.6), { do: 'look', stay: 1.5, ...v.feel('calm') }]],
    [v.mind.cheer, [{ do: 'look', stay: 1.5 }, ...v.say('takenAway', undefined, 1.2), { do: 'laugh', ...v.feel('happy') }]],
  ],
  'no wish': (v) => [[1, [{ do: 'look', stay: 1, ...v.feel('sad') }, ...v.say('noWish', undefined, 2), { do: 'sit', stay: 6 }, { do: 'nod', ...v.feel('calm') }]]],
  'no matter': (v) => [[1, [{ do: 'look', stay: 1 }, ...v.say('noWish', undefined, 1.6), { do: 'nod' }]]],
  opened: (v) => [
    [1, [v.go(front(v), 'hurried'), { do: 'look', stay: 1.5, ...v.feel('proud') }, ...v.say('opened', undefined, 2), { do: 'dance', ...v.feel('joy') }]],
    [1, [{ do: 'look', stay: 1, ...v.feel('shy') }, ...v.say('opened', undefined, 1.8), { do: 'wave', ...v.feel('happy') }]],
  ],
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
  say: (v, o) => [
    [0.6 + v.mind.cheer, [{ do: 'nod', to: o?.id }]],
    [0.9 - v.mind.cheer, [{ do: 'refuse', to: o?.id }]],
    [0.8, v.say('hello', undefined, 2, { to: o?.id })],
    [0.6, [{ do: 'sit', stay: 8 }]],
  ],
  wave: (v, o) => [[2, [{ do: 'wave', to: o?.id, ...v.feel('happy') }]], [v.mind.cheer, [v.go(o!.id), { do: 'look', to: o?.id }]]],
  /** "Come along!": through the ring, and after the one who asked. */
  invited: (v, o) => (v.portal && mayLeave(v) && !v.justCame ? [[2.5 + 2 * bondOf(v.me, o!.id), [{ do: 'nod', to: o!.id, ...v.feel('happy') }, { do: 'go', at: beside(v), how: 'hurried' }, { do: 'look', stay: 2, ...v.feel('surprised') }, { do: 'wait', stay: v.between(7, 12) }, v.sit(6, 12)]], [1 - v.mind.bold, [{ do: 'refuse', to: o!.id, ...v.feel('shy') }]]] : []),
  hug: (v, o) => o && isNew(v.me, o) ? [[1, [{ do: 'look', to: o.id, ...v.feel('shy') }]], [1 - v.mind.bold, [{ do: 'flee', to: o.id }, { do: 'look', to: o.id }]], [v.mind.cheer, [{ do: 'laugh' }]]] : [[o && isClose(v.me, o) ? 2 : 0, [{ do: 'hug', to: o?.id, ...v.feel('love') }, { do: 'sit', stay: 6 }]], [v.mind.cheer, [{ do: 'hug', to: o?.id }]], [v.mind.cheer, [{ do: 'dance', to: o?.id, ...v.feel('joy') }]], [0.6, [{ do: 'look', to: o?.id, ...v.feel('shy') }]]],
  comfort: (v, o) => [
    [o && isClose(v.me, o) ? 2 : 0, [{ do: 'hug', to: o?.id, ...v.feel('love') }, { do: 'sit', stay: 8 }]],
    [1, [{ do: 'nod', to: o?.id, ...v.feel('happy') }]],
    [v.mind.cheer, [{ do: 'hug', to: o?.id, ...v.feel('love') }]],
  ],
  give: (v, o) => v.hand?.record.food ? [[1, [...v.say('thanks', v.hand.id, 1.5, { to: o?.id }), ...dine(v, v.hand)]]] : [
    [v.hand?.by ? 2.5 : 0.3, [{ do: 'look', to: v.hand?.id, stay: 1, ...v.feel('love') }, ...v.say('thanks', v.hand?.id, 1.5, { to: o?.id }), { do: 'put', keep: true }]],
    [1, [{ do: 'dance', ...v.feel('joy') }, { do: 'put' }]],
    [1, [{ do: 'toss' }, { do: 'toss' }, { do: 'put' }]],
    [v.mind.cheer, [{ do: 'put' }, { do: 'hug', to: o?.id, ...v.feel('love') }]],
  ],
  show: (v, o) => { const t = o && v.life.held(o); return [[1, [{ do: 'nod', to: o?.id }]], [v.mind.curious, [{ do: 'inspect', to: o?.id, ...v.feel('curious') }]], [t ? 1.2 * v.mind.bold : 0, [{ do: 'take', to: t?.id }, { do: 'laugh' }, { do: 'put' }]]]; },
  inspect: (v, o) => [
    [1, [{ do: 'look', to: o?.id }]],
    [v.mind.cheer, [{ do: 'laugh', ...v.feel('happy') }]],
    [1 - v.mind.bold, [{ do: 'flee', to: o?.id, ...v.feel('shy') }]],
  ],
  dance: (v) => [[1, [{ do: 'laugh', ...v.feel('joy') }]], [1, [{ do: 'wait' }]]],
  bow: (v, o) => [[1, [{ do: 'nod', to: o?.id, ...v.feel('calm') }]], [v.mind.cheer, [{ do: 'hug', to: o?.id, ...v.feel('happy') }]]],
  bump: (v, o) => [
    [2 * v.mind.bold, [{ do: 'bump', to: o?.id, how: 'playful' }]],
    [v.mind.bold, [{ do: 'chase', to: o?.id }]],
    [v.mind.cheer, [{ do: 'laugh' }]],
    [1.5 * (1 - v.mind.bold), [{ do: 'flee', to: o?.id }]],
  ],
  scare: (v, o) => [
    [1.6 * (1 - v.mind.bold), [{ do: 'flee', to: o?.id }, { do: 'hide', stay: 3 }]],
    [v.mind.cheer, [{ do: 'laugh', ...v.feel('happy') }]],
    [v.mind.bold, [{ do: 'chase', to: o?.id }]],
  ],
  chase: (v, o) => [[v.mind.cheer, [{ do: 'laugh', ...v.feel('happy') }]], [v.mind.bold, [{ do: 'chase', to: o?.id }]], [1, [{ do: 'sit', stay: 5 }]]],
  caught: (v, o) => [
    [1 + v.mind.bold, [{ do: 'chase', to: o?.id, ...v.feel('happy') }, { do: 'laugh' }]],
    [0.7, [{ do: 'laugh', ...v.feel('happy') }, { do: 'sit', stay: 5 }]],
  ],
  robbed: (v, o) => [
    [2 * v.mind.bold, [{ do: 'chase', to: o?.id, ...v.feel('cross') }]],
    [1.5 - v.mind.bold, [{ do: 'sulk', to: o?.id, stay: 12, ...v.feel('sad') }]],
    [v.mind.bold, [{ do: 'stomp', ...v.feel('cross') }]],
  ],
  kept: (v, o) => [[1, [{ do: 'refuse', to: o?.id }, { do: 'flee', to: o?.id }]], [v.mind.cheer, [{ do: 'show', to: o?.id }]]],
  take: () => [],
};

/** The owner is back. After a long time a creature may be a little offended first, and it always comes round. */
export function welcomeBack(v: View, hours: number): Step[] {
  const hello: Step[] = [
    { do: 'look', ...v.feel(hours > 20 ? 'joy' : 'happy') }, v.go(front(v, true), v.me.record.moves.weight > 0.8 ? undefined : 'hurried'), { do: 'wave', main: true },
    ...v.say('glad', undefined, 2),
    ...(hours > 12 ? [{ do: 'dance', ...v.feel('joy') } as Step] : []),
    { do: 'sit', stay: 3 },
    { do: 'look', stay: 6, ...v.feel('love') },
  ];
  const hurt = hours > 20 && v.chance(0.75 - 0.5 * v.mind.cheer + Math.min(0.3, hours / 240));
  if (!hurt) return hello;
  const peek = (): Step[] => [{ do: 'look', how: 'secretly' }, { do: 'sulk', stay: v.between(5, 11) }];
  return [
    { do: 'look', how: 'hard', stay: 1 },
    ...v.say('sulk', undefined, 2),
    { do: 'sulk', stay: v.between(8, 14), main: true, ...v.feel('cross') },
    ...peek(),
    ...v.maybe(0.6, ...peek()),
    { do: 'look', stay: 2, ...v.feel('shy') },
    ...hello.slice(1),
  ];
}
/** Something was put somewhere else while it was not looking. */
export function somethingMoved(v: View, t: Thing): Step[] {
  if (isIts(v.me, t) && !isFull(v.w, v.me) && !v.hand) return [
    { do: 'look', to: t.id, ...v.feel('curious') },
    ...v.say('smell', t.id, 1.6),
    { do: 'take', to: t.id, how: 'hurried' },
    ...dine(v, t),
  ];
  return [
    { do: 'look', to: t.id, ...v.feel('surprised') },
    ...v.say('moved', t.id, 1.6),
    { do: 'inspect', to: t.id, main: true, ...v.feel('curious') },
    v.one<Step>({ do: 'nod' }, { do: 'refuse' }, { do: 'look', stay: 1 }),
  ];
}
