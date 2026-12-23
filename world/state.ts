// Everything the world knows at one moment. It is plain data, without functions, so it can be saved as it is and goes on
// after a restart as if nothing had happened. That is also why a plan is a list of steps and not a running piece of code.
import type { CreatureFile, CreatureRecord } from '../shared/creature.ts';
import type { WorldEvent } from '../shared/event.ts';
import type { ItemRecord } from '../shared/item.ts';
import type { Act, EggNow } from '../shared/messages.ts';
import type { Place, Spot } from '../shared/place.ts';
import type { Beat, Scene } from '../shared/scene.ts';
import type { Settings } from '../shared/settings.ts';
import type { Feel, Verb } from '../shared/verbs.ts';
import { between, one } from './luck.ts';
import type { Luck } from './luck.ts';
import { freeSpot } from './walk.ts';

export const SECOND = 1000,
  MINUTE = 60 * SECOND,
  HOUR = 60 * MINUTE,
  DAY = 24 * HOUR;

/** One thing to do. A beat of a scene is one too, so that habits and scenes are played by the same code (acts.ts). */
export type Step = Partial<Omit<Beat, 'do' | 'who' | 'with'>> & {
  do: Verb;
  at?: Spot; // for `go`: an open spot, instead of somebody or something
  stay?: number; // seconds it stays like that afterwards
  fails?: true; // it tries, and it goes wrong
  main?: true; // what the idea is about: this step is written in the log
};
/** A small intention with a beginning and an end. */
export type Plan = { idea: string; steps: Step[]; because?: number };

/** What it is busy with for a day or so. Each kind is a running story in ideas.ts. */
export type Project = { kind: 'gather' | 'friend' | 'practise' | 'seat' | 'stash'; thing?: string; point: string; done: number; since: number; finished?: number };

export type Creature = {
  id: string;
  record: CreatureRecord;
  at: Spot; // where it stood when its act began; ask `whereNow` for this moment
  facing: 'left' | 'right';
  stance: 'stand' | 'sit' | 'nap' | 'sleep';
  carried: boolean;
  act: Act | null; // the latest one, also when it is over
  freeAt: number; // when it can think of something again
  plan: Plan | null;
  waited: number; // how often it has stepped back for somebody in a row

  mood: { joy: number; energy: number; curiosity: number; affection: number }; // 0 to 1; affection: how close it feels to you
  moodAt: number;
  feel: { is: Feel; until: number; because?: number };
  owed: { to: string; by?: string; because?: number; until: number } | null; // something was done to it, and it may answer
  stirred: number; // 0 to 1: after something lively it wants something calm

  bent: Record<string, number>; // its own taste: some ideas come up more often for this one
  dear: { thing?: string; point: string }; // its favourite thing and spot
  project: Project | null;
  skill: number; // at tossing things; grows with practice
  noticed: string | null; // a thing that was moved or is new
  lastTime: Record<string, number>; // when it last had each idea
  bonds: Record<string, number>; // how much it likes the others, 0 to 1
  sore: { who: string; until: number; because?: number } | null;
  metAt: Record<string, number>;
  opinions: { text: string; since: number }[];
  pokes: number[]; // when it was poked lately
  missed: { hours: number; because?: number } | null; // you are back after so many hours, and it has not greeted you yet
  strolls: number; // times it got up this night
};
export type Thing = { id: string; record: ItemRecord; at?: Spot; heldBy?: string };

/** Something that happens at its time in the middle of an act. If that act is broken off, it does not happen. */
export type Later = { when: number; by?: { who: string; act: number } } & (
  | { kind: 'hold'; thing: string; who: string; from?: string; gift: boolean }
  | { kind: 'put'; thing: string; who: string; at: Spot }
  | { kind: 'did'; who: string; step: Step; works: boolean; from: 'habit' | 'scene'; because?: number }
  | { kind: 'answer'; who: string; do: 'startled' | 'pushed' | 'hugged' | 'patted' | 'receive' | 'tug' | 'dance-along'; to: string; ends: number; feel?: Feel; push?: number }
  | { kind: 'let-down'; who: string }
  | { kind: 'beat' }
  | { kind: 'ask-scene' }
);
export type Playing = { number: number; scene: Scene; next: number; cast: string[]; because?: number; tries: number };

export type World = {
  version: 1;
  now: number;
  offset: number; // minutes that the clock on the wall is ahead of UTC
  luck: Luck;
  place: Place;
  settings: Settings;
  creatures: Creature[];
  things: Thing[];
  eggs: EggNow[];
  later: Later[];
  playing: Playing | null;
  owner: { watching: boolean; since: number; came?: number }; // since: when they came, or left. came: that event
  seen: boolean; // somebody has the page open, a guest counts too. Unseen, life goes on at a slower pace
  recent: WorldEvent[]; // the last few events, for whoever writes a scene
  count: { news: number; event: number; act: number; scene: number };
};

export type Start = { now: number; offset: number; seed: number; place: Place; settings: Settings; creatures: CreatureFile[]; things: { id: string; record: ItemRecord }[] };

export function newWorld(start: Start): World {
  const { now, offset, seed, place, settings } = start;
  const w: World = {
    version: 1, now, offset, luck: { at: seed >>> 0 }, place, settings,
    creatures: [], things: [], eggs: [], later: [], playing: null,
    owner: { watching: false, since: now }, seen: false, recent: [], count: { news: 0, event: 0, act: 0, scene: 0 },
  };
  for (const t of start.things) addThing(w, t.id, t.record);
  for (const c of start.creatures) addCreature(w, c);
  return w;
}
/** Things turn up spread over the place. */
export function addThing(w: World, id: string, record: ItemRecord): Thing {
  const thing: Thing = { id, record, at: freeSpot(w.place, somewhere(w), nearThings(w), w.luck) };
  w.things.push(thing);
  return thing;
}
/** Takes a whole file, not only a record: no creature gets in that nobody has looked at. */
export function addCreature(w: World, file: CreatureFile): Creature {
  const { luck } = w;
  const at = freeSpot(w.place, one(luck, w.place.points).at, w.creatures.map((o) => ({ ...o.at, r: 0.7, flat: 2 })), luck);
  const { cheer } = file.record.mind;
  const c: Creature = {
    id: file.id, record: file.record, at, facing: 'right', stance: 'stand', carried: false, act: null, freeAt: w.now + 1500, plan: null, waited: 0,
    mood: { joy: 0.4 + 0.3 * cheer, energy: 0.85, curiosity: 0.8, affection: 0.4 }, moodAt: w.now,
    feel: { is: 'calm', until: 0 }, owed: null, stirred: 0,
    bent: {}, dear: { thing: w.things.length ? one(luck, w.things).id : undefined, point: one(luck, w.place.points).id },
    project: null, skill: 0.25, noticed: null, lastTime: {}, bonds: {}, sore: null, metAt: {}, opinions: [], pokes: [], missed: null, strolls: 0,
  };
  w.creatures.push(c);
  return c;
}
export const nearThings = (w: World, but?: string) => w.things.flatMap((t) => (t.at && t.id !== but ? [{ ...t.at, r: 0.32, flat: 1.6 }] : []));
/** Any open spot, not too close to the edge of its patch. */
export function somewhere(w: World): Spot {
  const patch = one(w.luck, w.place.patches);
  const xs = patch.corners.map((c) => c.x), zs = patch.corners.map((c) => c.z);
  const spot = { patch: patch.id, x: between(w.luck, Math.min(...xs) + 0.15, Math.max(...xs) - 0.15), z: between(w.luck, Math.min(...zs) + 0.1, Math.max(...zs) - 0.1) };
  return freeSpot(w.place, spot, [], w.luck);
}
