// Everything the world knows at one moment. It is plain data, without functions, so it can be saved as it is and goes on
// after a restart as if nothing had happened. That is also why a plan is a list of steps and not a running piece of code.
import type { CreatureFile, CreatureRecord, Tuned } from '../shared/creature.ts';
import type { WorldEvent } from '../shared/event.ts';
import type { Ceremony } from '../shared/forms.ts';
import type { ItemRecord, Taste } from '../shared/item.ts';
import type { Act, EggNow, GustHit, SceneNow, Upset } from '../shared/messages.ts';
import type { Jealousy } from './upset.ts';
import { isDoorway } from '../shared/place.ts';
import type { Place, Spot } from '../shared/place.ts';
import type { Beat, Scene } from '../shared/scene.ts';
import type { Settings } from '../shared/settings.ts';
import type { Feel, Verb } from '../shared/verbs.ts';
import type { Offer, SparkNow } from '../shared/shop.ts';
import type { Weather } from '../shared/sky.ts';
import type { VisitorNow } from '../shared/visitor.ts';
import type { TalkLine } from '../shared/talk.ts';
import type { Grown, Growth } from './growth.ts';
import type { Forms } from './forms.ts';
import type { After } from './after.ts';
import type { Dreams } from './dreams.ts';
import type { Wardrobe } from './wardrobe.ts';
import { between, one, weighted } from './luck.ts';
import type { Luck } from './luck.ts';
import { around, freeSpot } from './walk.ts';
import type { Nest } from '../studio/nest.ts';
import type { Tree } from './tree.ts';
import type { Asks } from '../shared/questions.ts';
import type { Asking, Kept } from './questions.ts';
import type { Rhythm } from './rhythm.ts';

export const SECOND = 1000,
  MINUTE = 60 * SECOND,
  HOUR = 60 * MINUTE,
  DAY = 24 * HOUR;

/** Which day of the home it is. It turns at four in the morning, as the nightly copy does. */
export const dayOf = (at: number, offset: number) => Math.floor((at + offset * MINUTE - 4 * HOUR) / DAY);

/** One thing to do. A beat of a scene is one too, so that habits and scenes are played by the same code (acts.ts). */
export type Step = Partial<Omit<Beat, 'do' | 'who' | 'with'>> & {
  do: Verb;
  at?: Spot; // for `go`: an open spot, instead of somebody or something
  takes?: number; // how many seconds it goes on: `busy`, or a look that is to be quicker than usual
  stay?: number; // seconds it stays like that afterwards
  fails?: true; // it tries, and it goes wrong
  main?: true; // what the idea is about: this step is written in the log
  game?: 'asks' | 'over'; // the throwing game at heart 4: here it begins to ask you, or it is over (you.ts)
  beats?: number[]; // `hop`: it lands on each of these, ms after it has begun (the rhythm game at heart 8, rhythm.ts)
  rhythm?: 'listens' | 'over'; // the rhythm game: here it begins to listen for your taps, or it is over (rhythm.ts)
  keep?: true; // `put`: into its own basket. `take` gets it out again
  builds?: true; // it pats the next piece onto the snowman
  away?: true; // `toss`: it lets go of it for good
  invites?: true; // it asks the other one to come along through the portal
  own?: true; // a bath of its own accord, which takes only the worst off
  opens?: true; // `inspect`: a present that is for it, which it unwraps
  meant?: string; // `make`: whom it is for
  gentle?: true; // `bump`: no harm meant and nothing learnt: no bond changes, and nothing is owed for it
  asks?: Asks; // a question to you, with pictures to tap (questions.ts); `question` says which one
  question?: string;
  swap?: string; // `put` on the shelf: in exchange for this thing that stands there, which it gets into its hands
  yours?: true; // `say`: its answer to what you typed (talk.ts). A page that only looks sees it talk, without the words (called.ts)
};
/** A small intention with a beginning and an end. */
export type Plan = {
  idea: string;
  steps: Step[];
  because?: number;
  // Staying with it (pace.ts):
  about?: string; // whom or what it is busy with
  rounds?: number; // how often the heart of it may come once more
  till?: number; // it has settled beside it, until then
  with?: { who: string; idea: string }; // it watches this one, for as long as that one is at it
};

/** What it is busy with for a day or so. Each kind is a running story in ideas.ts. */
export type Project = { kind: 'gather' | 'friend' | 'practise' | 'seat' | 'stash'; thing?: string; point: string; done: number; since: number; finished?: number };

/** What a creature has earned with you, in points (bonds.ts). Whole points; the hearts are worked out from them. They never go down. */
export type Fond = {
  points: number; // 0 to the cost of nine hearts
  golden: boolean; // the tenth heart: not earned by points, only given (and for now set in a test home)
  day: number; // the day `today` and `done` are about (it turns at four in the morning)
  today: number; // points earned that day: at most 12
  done: Record<string, number>; // how often each kind of deed counted that day
  given: string[]; // things whose giving has counted already: a thing counts once in its life
};
export const newFond = (): Fond => ({ points: 0, golden: false, day: -1, today: 0, done: {}, given: [] });
/** How close two creatures are, one number for both. Up to 4 points a day, and down by rough things, one heart a day at most. `done`: how often each deed counted today. */
export type Pair = { points: number; day: number; gained: number; floor: number; done: Record<string, number> };

export type Creature = {
  id: string;
  record: CreatureRecord;
  voiceWas?: Tuned; // its voice before the owner changed it on its page (own.ts)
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
  cleanUntil?: number; // until then no dirt sticks: you have made it clean (care.ts)
  owed: { to: string; by?: string; because?: number; until: number } | null; // something was done to it, and it may answer
  stirred: number; // 0 to 1: after something lively it wants something calm

  bent: Record<string, number>; // its own taste: some ideas come up more often for this one
  dear: { thing?: string; point: string }; // its favourite thing and spot
  project: Project | null;
  skill: number; // at tossing things; grows with practice
  noticed: string | null; // a thing that was moved or is new
  lastTime: Record<string, number>; // when it last had each idea
  fond: Fond; // what it has earned with you, in points: see bonds.ts
  bonds?: Record<string, number>; // from before hearts were points (0 to 1 for each side): read once by `carryHearts`, then gone
  longing: number; // 0 to 1: how much it misses being stroked and played with. It passes as soon as you do
  past: Record<string, number>; // the same, counted for good. Growing up reads it
  came?: number; // when it came to live here
  wardrobe?: Wardrobe; // its forms, if it has more than the one it hatched with: see wardrobe.ts
  growth?: Growth; // how far it has grown up: see growth.ts. Missing until its first night of growing
  wish: { thing: string; since: number } | null;
  made?: { day: number; count: number; at: number }; // what it has made today (baskets.ts), and when the last
  dream?: ItemRecord; // what it will wish for next, if a model has thought something up
  sore: { who: string; until: number; because?: number } | null;
  metAt: Record<string, number>;
  opinions: { text: string; since: number }[];
  pokes: number[]; // when it was poked lately
  missed: { hours: number; because?: number; alone?: true } | null; // you are back after so many hours, and it has not greeted you yet
  dirt: number; // 0 to 1. Only to be seen: see care.ts
  washing: number; // how dirty it was when you began to wash it
  brushedAt: number;
  meals: number[]; // when it last ate something
  taste?: { loves: Taste; odd: Taste };
  glow: number; // from 1 on it leaves a spark behind: see shop.ts
  enjoys?: true; // it is being stroked or brushed: see enjoy.ts
  doing?: { act: number; step: Step }; // the step of its plan that this act is
  shinesAt?: number; // when it last became clean by your hand
  fancies?: string; // something in the shop that it cannot forget
  want?: { thing: string; day: number; asked: number }; // and this one it has asked you for, today: see wants.ts
  wantedOn?: number; // the last day on which it began to want something
  got?: string; // you have given it what it wanted, and it has not been happy about it yet
  strolls: number; // times it got up this night
  misses: Missed[]; // friends who have said goodbye
  // Upset (upset.ts). `strokedSince`: since when you have stroked it without a break.
  strokedSince?: number;
  upset?: { why: Upset; of?: string; since: number; way?: Jealousy };
  lastJealous?: number;
  // Sad, and sitting with it a while (console.ts): `until` it gets over it by itself, `by` the friend who comes over, `last` its last such time.
  low?: { until: number; by?: string };
  lastLow?: number;
  lastHurt?: number; // when it was last upset over a quarrel or over being left alone
  owedBy?: string; // who it was that the last answer was owed to: whom a glance goes to
  today?: Record<string, number>; // how often it had to do with whom or what, since the morning: what it may dream of
  whirls?: number; // until then it whirls round with a friend, and they change (forms.ts)
  hatches?: number; // until then it is busy coming out of its egg, and is left alone
  // Questions to you, from heart 5 (questions.ts): your answers, the one it is asking now, and when it asked lately.
  answers?: Kept[];
  asking?: Asking;
  asked?: number[];
  rhythm?: Rhythm; // it plays the rhythm game with you (rhythm.ts)
  invites?: { thing: string; until: number; rounds: number; asking?: boolean }; // it has asked you to throw this (you.ts); `asking`: it is asking now, not bringing or fetching
  talk?: Talk; // talking with you at nine hearts (talk.ts). PRIVATE: what you typed, and what it keeps about you
};
/**
 * Talking at nine hearts (talk.ts). `facts`: what it keeps about you from talking, the oldest first, at most TALK_FACTS; your name
 * is a SIGN in them (called.ts). `lines`: this visit, at most TALK_LINES, gone after ten quiet minutes. `waits`: your line is with
 * the model since then. `at`: the last line, yours or its. `owes`: an answer it could not say yet, and says once it can, until then.
 */
export type Talk = { facts: string[]; lines: TalkLine[]; at: number; waits?: number; owes?: { steps: Step[]; until: number; idea: string } };
/** Somebody is gone for good. It is sad about that for a day or three, less and less. */
export type Missed = { who: string; since: number; until: number; share: number; point: string }; // share: how much, 0 to 1. point: the other one's favourite spot
/** `in`: whose basket (OWNER, a creature), or DREAM. `record` is what it is, also while it is `wrapped`. See baskets.ts. */
export type Thing = { id: string; record: ItemRecord; at?: Spot; heldBy?: string; in?: string; by?: string; from?: string; for?: string; wrapped?: true; made?: number; slot?: number; // `slot`: its place on the counter, `in` the SHOP
  // You have handed it to `who`, and this says what becomes of it when `who` is done. `lent`: it is set down again, and never
  // put away. Otherwise it is a present: wherever `who` would set it down, it goes into its basket instead.
  hand?: { who: string; lent?: true };
  theirs?: true; // it has stood on the shelf: from then on it is theirs to move about too, and none of them ever throws it away
  bought?: true; // you bought it in the shop: given, it counts a little more (bonds.ts)
  room?: true; // `in` a creature: kept in its room in the old tree (what you gave it), not in its basket. See baskets.ts
};

/** A small animal that drops by. See visitors.ts. */
export type Visitor = VisitorNow & {
  leaves: number; // when it has seen enough
  sits?: boolean; // it has landed on the creature `on`
  going?: boolean; // on its way out
};

/** Something that happens at its time in the middle of an act. If that act is broken off, it does not happen. */
export type Later = { when: number; by?: { who: string; act: number } } & (
  | { kind: 'hold'; thing: string; who: string; from?: string; gift: boolean }
  | { kind: 'put'; thing: string; who: string; at: Spot; keep?: true; fumble?: true; present?: true; shelve?: true; swap?: string }
  | { kind: 'made'; who: string; about?: string; meant?: string; words?: string }
  | { kind: 'thrown-away'; who: string; thing: string }
  | { kind: 'eaten'; who: string; thing: string }
  | { kind: 'unwrapped'; who: string; thing: string }
  | { kind: 'did'; who: string; step: Step; works: boolean; from: 'habit' | 'scene'; because?: number }
  | { kind: 'answer'; who: string; do: 'startled' | 'pushed' | 'hugged' | 'patted' | 'receive' | 'tug' | 'dance-along'; to: string; ends: number; feel?: Feel; push?: number }
  | { kind: 'let-down'; who: string }
  | { kind: 'let-be'; who: string } // nobody strokes it any more
  | { kind: 'beat' }
  | { kind: 'ask-scene' }
  | { kind: 'arrived'; came?: number } // you have looked for a few seconds: see `arrived` in scenes.ts
  | { kind: 'farewell' } // the goodbye goes on
  | { kind: 'shop' } // new things come to the shop
  | { kind: 'gust' } // wind, in a storm
  | { kind: 'built'; who: string } // somebody pats a piece onto the snowman
  | { kind: 'visitors' } // somebody may come by
  | { kind: 'grow' } // once a night, if the owner has turned growing up on
  | { kind: 'visitor'; who: string } // this one thinks about where to go next
  | { kind: 'startle'; who: string }
  | { kind: 'forms' } // a second egg or a matching pair goes on: see forms.ts
  | { kind: 'egg' } // an egg is opening: how far is it?
  | { kind: 'dream' } // somebody asleep may be dreaming
  | { kind: 'relight'; point: string } // a lamp that you have put out lights itself
  | { kind: 'over-it'; who: string } // it is not upset any more
  | { kind: 'low'; who: string } // it has just turned sad: it sits with it, and a friend may come over (console.ts)
  | { kind: 'envy'; who: string } // you have been stroking this one for a while: who can tell?
  | { kind: 'hurt'; who: string; until: number } // a friend was rough with it: it may come to you about that
  | { kind: 'hear-said' } // your line waits for a chance to be asked about
  | { kind: 'blown'; who: string; how: GustHit; from: number; to?: Spot; then?: Step[] } // a gust of wind gets to it. `from`: 1 it blows to the right, -1 to the left
  | { kind: 'name-itself' } // you have said nothing: it thinks of a name itself
  | { kind: 'room' } // somebody has moved: is anybody hidden behind the others now?
  | { kind: 'heart'; who: string; hearts: number } // a heart with you has just filled: the moment of it (moment.ts)
);
/** An egg that you have tapped, until the newcomer has been welcomed. The three stages are told in eggs.ts. */
export type Opening = { egg: string; stage: 'coming' | 'hatching' | 'welcome'; until: number; at?: Spot; second?: true; sixth?: true; hatched?: string; because?: number }; // sixth: its first form, at heart 6 // at: where it lies. second: somebody who has lived here already comes out
export type Hush = { acts: number[]; scenes: number[]; names: string[] };
export type Playing = { number: number; scene: Scene; next: number; last?: number; held?: { beat: number; times: number }; waiting?: boolean; cast: string[]; because?: number; tries: number; area?: string; away?: { began: number; before: Record<string, Spot>; moved: string[] }; told?: SceneNow; begins?: number; mine?: boolean; fright?: { who: string[]; jumped?: true }; fled?: true }; // fright, fled: the echo stone (echo.ts). away: nobody watches, so it becomes a story. begins: until then its cast is still taking in your line

/** Something that happened while you were away. See away.ts. */
export type Story = {
  scene: number;
  began: number;
  ended: number;
  who: string[]; // the one who began it first
  text: string;
  left: { thing: string; at: Spot }[]; // what lay somewhere else afterwards
  found?: number; // when you came back
  shown?: boolean; // somebody has led you to it
};
/** A goodbye that is going on. See farewell.ts. */
export type Farewell = { who: string; since: number; stage: 'gather' | 'party' | 'go'; words?: string; steps?: number };
/** Somebody who does not live here any more, just as it was. Nothing is ever taken out of this list. */
export type Left = { creature: Creature; when: number; words?: string };

/** The weather, and the snowman. See sky.ts. */
export type Sky = { luck: Luck; weather: Weather; until: number; snowman: number; snowmanSince: number };
export const newSky = (seed: number, now: number): Sky => ({ luck: { at: (seed ^ 0x51ee7) >>> 0 }, weather: 'clear', until: now + 25 * 60_000, snowman: 0, snowmanSince: 0 });
/** The stall in the glade and your sparks. See shop.ts. */
export type Shop = {
  luck: Luck;
  has: number; // your sparks
  lying: SparkNow[];
  goods: (Offer & { slot: number })[];
  next: number; // when the snail puts out new things. 0: as soon as possible
  egg?: { creature: CreatureFile; since: number }; // who is in the one that is for sale. NEVER in any news
  wantsEgg?: true; // there is a place for one
  eggAt: number; // when the last one was offered
  dream?: ItemRecord; // something that a model has thought up for the counter
  lately: string[]; // names, the newest last
  count: number;
};
export const newShop = (seed: number): Shop => ({ luck: { at: (seed ^ 0x5b0b) >>> 0 }, has: 5, lying: [], goods: [], next: 0, eggAt: 0, lately: [], count: 0 });

export type World = {
  version: 1;
  now: number;
  offset: number; // minutes that the clock on the wall is ahead of UTC
  luck: Luck;
  place: Place;
  settings: Settings;
  creatures: Creature[];
  things: Thing[];
  eggs: EggNow[]; // what the page may know
  nest?: Nest; // and who is in the egg: NEVER in any news. Missing in a world from before there were eggs
  tree?: Tree; // the rooms in the old tree (tree.ts). Missing until the place has a tree home
  opening?: Opening;
  after?: After; // a big moment that the home still stays with: after.ts
  dreams?: Dreams; // what sleepers dream: dreams.ts
  // Your finger and your word: touched.ts, names.ts, saying.ts. All left out until first used.
  touched?: Record<string, number>; // when a spot last got an answer
  dark?: Record<string, number>; // lamps that you have put out, until when
  given?: Record<string, { name: string; since: number; by?: string }>; // names. PRIVATE, like what they call you
  everGiven?: string[]; // every given name there has been, as written and as said. PRIVATE, like `called`
  toName?: { who: string; thing: string; at: number }; // made or found just now: it may want a name for it
  wanted?: { who: string; what: string }; // it has asked you for one
  askedName?: number; // when somebody last asked
  said?: { words: string; to?: string; heard?: string[]; at: number; asked?: boolean }; // your line, until a scene has heard it. `heard`: who, if it was to all. PRIVATE
  sayings?: number[]; // when you said something, in the last 24 hours
  talked?: { day: string; lines: number; tired?: true }; // lines you typed to those at nine hearts on that day of the wall clock (talk.ts); `tired`: a line got no answer for want of money or a pause
  // What a scene may have taken from your line, kept from a page that only looks (called.ts): the numbers of the acts with
  // words and of the scenes, the last ones, and every name such a scene has given to what was made. PRIVATE
  hush?: Hush;
  incubating?: { egg: string; since: number; about: number }; // the egg of the nest, while it grows. None: it can be opened as soon as there is room
  ceremony?: Ceremony; // what nobody should miss, going on now or lately
  forms?: Forms; // second eggs and matching pairs. Missing as long as there never was one
  visitors: Visitor[];
  later: Later[];
  playing: Playing | null;
  owner: { watching: boolean; since: number; came?: number; area?: string; active?: boolean; idleSince?: number; askedAt?: number; arrivals?: number[]; hours?: number[] }; // hours: the hour of day of your last visits (you.ts) // arrivals: when a scene was asked for because you came, in the last 24 hours. active: they have moved the mouse or touched something lately. Left out: nobody can say. area: the part of the place that you look at
  // since: when they came, or left. came: that event
  seen: boolean; // somebody has the page open, a guest counts too. Unseen, life goes on at a slower pace
  stories: Story[]; // what happened while you were away, as long as it can be told
  nextHappening: number; // no model is asked for the next one before this
  farewell: Farewell | null;
  left: Left[];
  reached: Record<string, number>; // the most hearts every pair has ever had
  before: Record<string, number>; // the same, when you left
  found: { number: number; kind: 'present' | 'made' | 'closer' | 'grew'; thing?: string; who: string[]; when: number; grown?: Grown }[]; // new for you
  slowBonds: boolean; // bonds grow over weeks here. A world without this begins again, once
  pairs: Record<string, Pair>; // how close each two creatures are: one number for both, by their two ids sorted (bonds.ts)
  bondsBefore?: Record<string, Record<string, number>>; // how they were until then
  sinceDrawing?: number; // things made since the last drawing
  madeLately: string[]; // names of what was made or wished for, the newest last: rather something else next time
  shop: Shop;
  sky: Sky;
  called: string[]; // every name they have had for the owner. PRIVATE, like the setting: see called.ts
  names: Record<string, string>; // of things that are gone, for the log
  recent: WorldEvent[]; // the last few events, for whoever writes a scene
  count: { news: number; event: number; act: number; scene: number; visitor: number; thing: number; found: number };
};

export type Start = { now: number; offset: number; seed: number; place: Place; settings: Settings; creatures: CreatureFile[]; things: { id: string; record: ItemRecord }[] };

export function newWorld(start: Start): World {
  const { now, offset, seed, place, settings } = start;
  const w: World = {
    version: 1, now, offset, luck: { at: seed >>> 0 }, place, settings,
    creatures: [], things: [], eggs: [], visitors: [], later: [], playing: null,
    owner: { watching: false, since: now }, seen: false, stories: [], nextHappening: 0, farewell: null, left: [], reached: {}, before: {}, found: [], slowBonds: true, pairs: {}, madeLately: [], shop: newShop(seed), sky: newSky(seed, now), called: [], names: {}, recent: [], count: { news: 0, event: 0, act: 0, scene: 0, visitor: 0, thing: 0, found: 0 },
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
  const at = freeSpot(w.place, one(luck, around(w.place, w.place.points[0].at.x).points).at, w.creatures.map((o) => ({ ...o.at, r: 0.7, flat: 2 })), luck);
  const { cheer } = file.record.mind;
  const c: Creature = {
    id: file.id, record: file.record, came: w.now, at, facing: 'right', stance: 'stand', carried: false, act: null, freeAt: w.now + 1500, plan: null, waited: 0,
    mood: { joy: 0.4 + 0.3 * cheer, energy: 0.85, curiosity: 0.8, affection: 0.4 }, moodAt: w.now,
    feel: { is: 'calm', until: 0 }, owed: null, stirred: 0,
    bent: {}, dear: { thing: w.things.length ? one(luck, w.things).id : undefined, point: one(luck, w.place.points.filter((p) => p.kind !== 'hide' && p.kind !== 'bath')).id },
    project: null, skill: 0.25, noticed: null, lastTime: {}, fond: newFond(), longing: 0, past: {}, wish: null, sore: null, metAt: {}, opinions: [], pokes: [], missed: null, dirt: 0, washing: 0, brushedAt: 0, meals: [], glow: 0, strolls: 0, misses: [],
  };
  w.creatures.push(c);
  return c;
}
export const nearThings = (w: World, but?: string) => w.things.flatMap((t) => (t.at && t.id !== but ? [{ ...t.at, r: 0.32, flat: 1.6 }] : []));
/**
 * Any open spot in the area around this x, not too close to the edge of its patch. Large patches come up more often than a
 * stone in the pond. Not the nook with the door to the homes: one goes there to rest or is put there, not on a stroll (with a
 * single narrow way in and out, strolls there kept scenes waiting).
 */
export function somewhere(w: World, x = w.place.points[0].at.x): Spot {
  const patch = weighted(w.luck, around(w.place, x).patches.filter((p) => !p.water && !isDoorway(w.place, p.id) && !w.place.points.some((q) => q.kind === 'bath' && q.at.patch === p.id)).map((p) => {
    const xs = p.corners.map((c) => c.x), zs = p.corners.map((c) => c.z);
    return [{ id: p.id, xs, zs }, Math.sqrt((Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs)))];
  }))!;
  for (let tries = 0; ; tries++) {
    const x = between(w.luck, Math.min(...patch.xs) + 0.15, Math.max(...patch.xs) - 0.15), z = between(w.luck, Math.min(...patch.zs) + 0.1, Math.max(...patch.zs) - 0.1);
    const spot = freeSpot(w.place, { patch: patch.id, x, z }, [], w.luck);
    if (tries > 4 || !behindCover(w.place, spot)) return spot;
  }
}
/** Is this behind the bush, or wherever else one can hide? The watcher cannot see who is there. */
export const behindCover = (place: Place, at: Spot) => place.points.some((p) => p.kind === 'hide' && p.at.patch === at.patch && Math.abs(p.at.x - at.x) < 0.6 && Math.abs(p.at.z - at.z) < 0.35);
