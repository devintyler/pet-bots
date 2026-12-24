// While you are away: a few times a day something happens that a model has written, and it leaves a trace: a thing lies
// somewhere else, somebody is still cross. When you come back you see the trace first; "What happened?" tells the story.
//
// When a model is asked is decided here, what it is asked stands in mind/prompts/away.ts, and the scene is played by
// scenes.ts like any other: what cannot happen does not happen.
import type { Spot } from '../shared/place.ts';
import type { Scene } from '../shared/scene.ts';
import { asleep, hatching } from './life.ts';
import type { Life } from './life.ts';
import type { View } from './ideas.ts';
import { DAY, HOUR, MINUTE } from './state.ts';
import type { Creature, Playing, Step, Story, Thing, World } from './state.ts';
import { apart } from './walk.ts';

const FIRST = 3 * HOUR; // so long you have to be gone before anything happens. It is also when they greet you again
const LOOK = 15 * MINUTE; // so long the trace is left alone after you have come back
const CROSS = 10 * HOUR; // whoever is cross at the end of it still is when you come

/** After some days without you everyone goes to sleep, and time does them no harm. */
export function longSleep(life: Life): boolean {
  const { owner, settings, now } = life.world;
  return !owner.watching && now - owner.since > settings.world.awayDays * DAY;
}
/** Is it time to ask for something to happen? `mind/` counts the calls: only so many in 24 hours (AWAY_CALLS). */
export function happeningDue(life: Life): boolean {
  const w = life.world;
  if (w.owner.watching || w.now < w.owner.since + FIRST || w.now < w.nextHappening || life.night || longSleep(life) || w.playing || w.farewell || w.opening) return false;
  return w.creatures.some((c) => !c.carried && !asleep(c) && !hatching(c, w.now));
}

// ---- the story, and what is left of it -------------------------------------------------------------------------------

/** Where everything lay before it began. */
export const lying = (w: World): Record<string, Spot> => Object.fromEntries(w.things.flatMap((t) => (t.at ? [[t.id, { ...t.at }]] : [])));

/**
 * It was played to its end. If nothing lies somewhere else because of it, the main thing did not work out: somebody else had
 * the plum in its hands, for instance. Then it is not told, because it would not be true.
 */
export function keepStory(life: Life, scene: Scene, number: number, { began, before, moved }: NonNullable<Playing['away']>): void {
  const w = life.world, who = [...new Set(scene.beats.map((b) => b.who))];
  const left = w.things.flatMap((t) => (t.at && moved.includes(t.id) && !(before[t.id] && apart(before[t.id], t.at) < 0.3) ? [{ thing: t.id, at: { ...t.at } }] : []));
  for (const id of who) {
    const sore = life.creature(id)?.sore;
    if (sore) sore.until = Math.max(sore.until, w.now + CROSS);
  }
  if (!left.length && w.things.length) return;
  const fresh = w.stories.filter((s) => !s.found || w.now - s.found < DAY);
  w.stories = [...fresh, { scene: number, began, ended: w.now, who, text: scene.why, left }].slice(-12);
}
/** The things of a story that still lie where it left them. */
const stillThere = (life: Life, s: Story): Thing[] =>
  s.left.flatMap(({ thing, at }) => {
    const t = life.thing(thing);
    return t?.at && apart(t.at, at) < 0.05 ? [t] : [];
  });
/** Nobody tidies up what you should find. Only habits keep to this: the next story may use the same thing. */
export function isTrace(life: Life, thing: string): boolean {
  const { now, stories } = life.world;
  return stories.some((s) => (!s.found || now < s.found + LOOK) && stillThere(life, s).some((t) => t.id === thing));
}
/** You are back. */
export function foundThem(w: World): void {
  for (const s of w.stories) s.found ??= w.now;
}
/** Whoever began the latest story leads you to what is left of it, once. */
export function showsYou(v: View): Step[] {
  const s = v.w.stories.findLast((x) => stillThere(v.life, x).length);
  if (!s || s.shown || s.who[0] !== v.me.id) return [];
  s.shown = true;
  const [t] = stillThere(v.life, s);
  return [{ do: 'go', to: t.id }, { do: 'look', to: t.id, stay: 1 }, ...v.say('happened', t.id, 2.5), { do: 'look', stay: 3, main: true }, { do: 'look', to: t.id, stay: 3 }];
}

// ---- "What happened?" ------------------------------------------------------------------------------------------------

/** The stories you have come back to, in the last day; only those with this creature in them, if one is named. */
export const storiesToTell = ({ stories, now }: World, who?: string): Story[] => stories.filter((s) => (!s.found || now - s.found < DAY) && (!who || s.who.includes(who))).slice(-7);

/** One line: when it was, what a model says about it, and what code knows is still to be seen. */
export function storyLine(life: Life, s: Story): string {
  const w = life.world, day = (at: number) => Math.floor((at + w.offset * MINUTE) / DAY), ago = day(w.now) - day(s.began), hour = life.hour(s.began);
  const when = `${ago < 1 ? 'Today' : ago < 2 ? 'Yesterday' : `${ago} days ago`}, ${hour < 12 ? 'in the morning' : hour < 14 ? 'around noon' : hour < 18 ? 'in the afternoon' : 'in the evening'}`;
  const traces = stillThere(life, s).slice(0, 1).map((t) => {
    const near = w.place.points.filter((p) => p.at.patch === t.at!.patch).sort((a, b) => apart(a.at, t.at!) - apart(b.at, t.at!))[0];
    return ` The ${t.record.name} still lies ${near && apart(near.at, t.at!) < 1.5 ? `near the ${near.id.replaceAll('-', ' ')}` : 'where they left it'}.`;
  });
  const cross = s.who.flatMap((id) => {
    const c = life.creature(id) as Creature | undefined;
    return c?.sore && c.sore.until > w.now && s.who.includes(c.sore.who) ? [` ${c.record.name} is still cross with ${life.nameOf(c.sore.who)}.`] : [];
  });
  return `${when}: ${s.text}${[...traces, ...cross.slice(0, 1)].join('')}`;
}
