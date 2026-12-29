// What somebody who sleeps is dreaming, told to the page now and then while you look: one sleeper at a time.
//
// A dream comes from the last look back at night, if a model made one of it (`mind.dreamOf`, handed to the world in
// `world.dreams.said`). Without one, code picks the two things that the creature had most to do with that day. Dice of its
// own, so that dreaming changes nothing else in what happens.
import type { DreamNow } from '../shared/messages.ts';
import { areaAt } from '../shared/place.ts';
import type { Feel } from '../shared/verbs.ts';
import { bondOf } from './bonds.ts';
import { asleep, hatching, whereNow } from './life.ts';
import type { Life } from './life.ts';
import { between, chance, one } from './luck.ts';
import type { Luck } from './luck.ts';
import { SECOND } from './state.ts';
import type { Creature, World } from './state.ts';
import { mutter } from './words.ts';

export type Dream = { pictures: string[]; feel: Feel; words?: string };
export type Dreams = {
  luck: Luck;
  said: Record<string, Dream>; // of the last night, by who dreams it
  now?: DreamNow;
};
export const dreamsOf = (w: World): Dreams => (w.dreams ??= { luck: { at: (w.luck.at ^ 0xd7ea3) >>> 0 }, said: {} });

/** How long one dream is shown: at night, and in a nap by day, in seconds. Then a pause. */
const NIGHT = 20, NAP = 9, PAUSE: [number, number] = [20, 60];
const MARKS: Partial<Record<Feel, DreamNow['mark']>> = { love: 'love', sad: 'sad', scared: 'no', surprised: 'wow', curious: 'ask' };

/** Comes round again and again (run.ts). */
export function dreamNext(life: Life): void {
  const w = life.world, dreams = dreamsOf(w);
  const again = (seconds: number) => life.later({ when: w.now + seconds * SECOND, kind: 'dream' });
  delete dreams.now;
  const sleepers = w.owner.watching ? w.creatures.filter((c) => asleep(c) && !c.carried && !hatching(c, w.now)) : [];
  if (!sleepers.length) return again(15);
  // Rather somebody in the part of the place that you look at.
  const seen = sleepers.filter((c) => !w.owner.area || areaAt(w.place, whereNow(c, w.now).at.x)?.id === w.owner.area);
  const c = one(dreams.luck, seen.length ? seen : sleepers);
  const long = life.night ? NIGHT : NAP, dream = dreamFor(life, c);
  if (dream) {
    dreams.now = { who: c.id, ...dream, until: Math.round(w.now + long * SECOND) };
    life.tell({ kind: 'dream', ...dreams.now });
  }
  again(long + between(dreams.luck, ...PAUSE));
}

/** Can the page draw a picture of it? A thing that is wrapped, wished for or for sale is not for a dream to show. */
function shows(life: Life, id: string): boolean {
  const t = life.thing(id);
  if (t) return !t.wrapped && (!!t.at || !!t.heldBy || !!life.creature(t.in));
  return !!life.creature(id) || life.world.place.points.some((p) => p.id === id);
}

function dreamFor(life: Life, c: Creature): Omit<DreamNow, 'who' | 'until'> | null {
  const w = life.world, dreams = dreamsOf(w), said = dreams.said[c.id];
  const fine = (ids: (string | undefined)[]) => [...new Set(ids.filter((x): x is string => !!x && x !== c.id && shows(life, x)))];
  const own = said ? fine(said.pictures) : [];
  if (own.length) return { pictures: own.slice(0, 3), feel: said.feel, ...(MARKS[said.feel] && { mark: MARKS[said.feel] }), ...(said.words && { words: said.words.slice(0, 40) }) };
  // What it had most to do with today; and if today was nothing, what it likes best.
  const today = Object.entries(c.today ?? {}).sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const friend = w.creatures.filter((o) => o !== c).sort((a, b) => bondOf(life.world, c, b.id) - bondOf(life.world, c, a.id))[0]?.id;
  const pictures = fine([...today, c.dear.thing, friend, c.dear.point]).slice(0, 2);
  if (!pictures.length) return null;
  const feel: Feel = bondOf(life.world, c, pictures[0]) > 0.5 ? 'love' : c.mood.joy > 0.6 ? 'happy' : 'calm';
  return { pictures, feel, ...(MARKS[feel] && { mark: MARKS[feel] }), ...(chance(dreams.luck, 0.15) && { words: mutter(dreams.luck, 'song', undefined, 0.5).slice(0, 40) }) };
}

/** What is being dreamt at this moment, for a page that has just opened. */
export function dreamsNow(life: Life): DreamNow[] {
  const d = life.world.dreams?.now, c = life.creature(d?.who);
  return d && c && asleep(c) && d.until > life.world.now ? [d] : [];
}
