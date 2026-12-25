// Sparks: a nudge that dice give to each scene. Asked the same question every few minutes, a model drifts to its
// favourite story (one wants the plum, one gives it back). A spark says which kind of story it is this time, and leaves
// open what happens. The place to add to when evenings start to look alike.
import type { Situation } from '../../shared/scene.ts';
import { weighted } from '../../world/luck.ts';
import type { Luck } from '../../world/luck.ts';

export type Spark = {
  text: string;
  for?: 'alone' | 'together'; // left out: both
  when?: (s: Situation) => boolean;
  weight?: number;
};
export type SparkBook = Record<string, Spark>;
const loose = (s: Situation) => s.things.filter((t) => !t.heldBy && !t.fixed).length;
const held = (s: Situation) => s.things.some((t) => t.heldBy);
const evening = (s: Situation) => s.hour >= 18 || s.hour < 5;

export const SPARKS: SparkBook = {
  // both
  'wrong idea': { text: 'Somebody is quite sure about what a thing is for, and quite wrong.', when: (s) => loose(s) > 0 },
  'big plan': { text: 'Somebody has a big plan. The first half works.' },
  'new rule': { text: 'Somebody makes up a rule, and then finds the rule annoying.' },
  'lost and found': { text: 'Somebody looks for a thing in the wrong places first.', when: (s) => loose(s) > 0 },
  'best place': { text: 'A thing has to be put in its one right place. Which place that is changes on the way.', when: (s) => loose(s) > 0 },
  'show': { text: 'Somebody gives a show for the one who watches. It does not go as practised.' },
  'made it': { text: 'Somebody makes something with its own hands, and has an opinion about it afterwards.', weight: 0.3 },
  'weather': { text: 'Somebody feels or hears something that nobody else would have noticed, and takes it seriously.' },
  'small and important': { text: 'Something very small is treated as very important.' },
  'evening': { text: 'It gets late, and somebody does not want the day to be over.', when: evening, weight: 1.5 },
  'old opinion': { text: 'Something that somebody thinks (see what they carry in their heads) turns out right after all, or not so right.' },
  'project': { text: 'Somebody takes the next step in what it has been busy with for days, and something about it is unexpected.', weight: 1.5 },
  // alone
  'thing friend': { for: 'alone', text: 'It treats a thing as somebody: asks it, waits for the answer, and is content or offended.', when: (s) => loose(s) > 0 },
  'brave alone': { for: 'alone', text: 'It is a little afraid of something harmless, and goes there all the same.' },
  'practice': { for: 'alone', text: 'It practises something it cannot do yet, and hopes that nobody saw the bad tries.' },
  'where are they': { for: 'alone', text: 'It wonders about the one who watches: who that is, and what they want.' },
  'tidy': { for: 'alone', text: 'It brings order into something, by an order that only it understands.', when: (s) => loose(s) > 1 },
  // together
  'two wants': { for: 'together', text: 'Two want different things from the same thing.', when: (s) => loose(s) > 0 || held(s) },
  'misunderstood': { for: 'together', text: 'Something kindly meant is taken the wrong way, or the other way round.' },
  'secret': { for: 'together', text: 'One hides something from another, badly.', when: (s) => s.points.some((p) => p.hide) },
  'teacher': { for: 'together', text: 'One teaches another something it cannot really do itself.' },
  'left out': { for: 'together', text: 'Somebody feels left out, and shows it in its own way.' },
  'for you': { for: 'together', text: 'One makes something for another, who does not quite understand what it is.', weight: 0.3 },
  'trade': { for: 'together', text: 'A trade, in which one of the two believes to have been very clever.', when: (s) => loose(s) > 0 || held(s) },
  'dare': { for: 'together', text: 'One dares another to do something.' },
  'sorry': { for: 'together', text: 'Saying sorry, by somebody who is bad at it.', when: (s) => s.cast.some((c) => c.sore), weight: 3 },
  'copy': { for: 'together', text: 'One copies everything another does, until that is noticed.' },
  'guard': { for: 'together', text: 'One guards something that nobody wanted. Now somebody does.', when: (s) => loose(s) > 0 },
  'sleeper': { for: 'together', text: 'Somebody is asleep. The others do something about it, or around it.', when: (s) => s.cast.some((c) => c.asleep), weight: 4 },
  'quiet': { for: 'together', text: 'Hardly anything happens, and it is nice: they are simply near each other. One small surprise at the end.' },
};

/** One that fits this moment. Those used lately do not come up again until most of the others had their turn. */
export function pickSpark(s: Situation, used: string[], luck: Luck, book = SPARKS): string {
  const kind = s.cast.length > 1 ? 'together' : 'alone';
  const fits = Object.entries(book).filter(([, x]) => (!x.for || x.for === kind) && (x.when?.(s) ?? true));
  const rest = Math.floor(fits.length * 0.7), lately = used.filter((u) => fits.some(([name]) => name === u)).slice(-rest);
  return weighted(luck, fits.map(([name, x]) => [name, lately.includes(name) ? 0 : (x.weight ?? 1)] as const)) ?? fits[0][0];
}
