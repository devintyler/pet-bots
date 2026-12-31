// Growing up: small steady changes to a creature's record, chosen by code from how it lives. On from the start; while the
// owner has it switched off (settings.world.growing), nothing in here does anything.
//
//   you          shape its temperament: closeness makes it cheerful and brave and opens its eyes; playing makes it bouncy,
//                stroking calm, presents curious, and teasing cheeky
//   its friend   shapes its habits and its looks: from its first close friend it takes over a favourite pastime, a little of
//                the temperament, the friend's colour on hands and feet, and then something to wear
//   time         makes it a little bigger, and its voice a little lower
//
// Three things keep this safe:
//   - The record it hatched with (`born`) is kept and never changed. What it is now is always worked out anew from that and
//     from a few numbers, so nothing can drift away, and turning growing off shows everybody as they hatched.
//   - Each number has a limit, and goes there by one small step a night.
//   - Only what cannot hide a face is touched: numbers, the ends of arms and legs, and one small thing at the neck or on a
//     bare head. A great change is a transformation, and those are not made here.
import { must } from '../shared/check.ts';
import { CreatureRecord } from '../shared/creature.ts';
import { changes } from '../shared/grown.ts';
import { OWNER } from '../shared/together.ts';
import { CLOSE, addFound, bondOf, gamesWith } from './bonds.ts';
import type { Life } from './life.ts';
import { DAY, HOUR } from './state.ts';
import type { Creature } from './state.ts';
import { dress, originalOf } from './wardrobe.ts';

/** How far it may go from how it was born, up or down. */
const MOST = { bold: 0.25, cheer: 0.25, curious: 0.25, bounce: 0.15, tempo: 0.12, awake: 0.6 } as const;
type Trait = keyof typeof MOST;
/** What a night can change at most, as a part of that. So a trait takes at least 25 nights to go all the way. */
const A_NIGHT = 1 / 25;
const GROWN_UP = 60; // nights until it has its full size
const COLOUR_NIGHTS = 20, WEAR_NIGHTS = 12, HABIT_NIGHTS = 15;
const MOST_COLOUR = 0.8; // how much of the friend's colour there is on its hands in the end
const MOST_HABIT = 0.8; // comes on top of its own taste, which goes from 0.3 to 1.8 (habits.ts)
const BETWEEN_SIGNS = 5; // nights at least between two signs that one has grown, unless it has something new on

/** Something of the friend's that it can wear too. */
// What fits was looked at in stills. A bow is hardly seen below a head, so it is left out. Where head and body are one,
// anything at the neck lies across the face, and a mushroom or an acorn cap comes down over the brows: only small things there.
const FOR_THE_NECK = ['scarf', 'leaves'], FOR_THE_HEAD = ['sprout', 'flower', 'tuft'], AND_ON_A_HEAD = ['mushroom', 'acorn'];
type Wear = { on: 'neck' | 'top'; kind: string; color: string };

export type Growth = {
  born: CreatureRecord;
  nights: number; // in which it has grown
  traits: Record<Trait, number>; // from -1 to 1, as a part of MOST
  friend?: { who: string; color: string; near: number; habit?: string; wears?: Wear }; // near: nights as close friends
  counted: number; // everything that had ever been done to it, when it last grew
  told?: { record: CreatureRecord; nights: number }; // how it was when the owner was last told. Left out: never, so as it hatched
};
/** What the sign shows: how it was and how it is, and whom it has been taking after. */
export type Grown = { was: CreatureRecord; now: CreatureRecord; friend?: string };

/** A life in a few numbers: all that growing looks at. */
export type Lived = {
  you: number; // the bond with the owner, 0 to 1
  shares: { strokes: number; games: number; presents: number; teasing: number }; // of what you do with it; together 1, or all 0
  friend?: { who: string; record: CreatureRecord; bond: number; habit?: string }; // somebody close, who lives here
};

// ---- one night -------------------------------------------------------------------------------------------------------

/** Rules only, so that months can be tried out in no time. */
export function oneNight(g: Growth, { you, shares, friend }: Lived): Growth {
  const like = (trait: 'bold' | 'cheer' | 'curious') => (friend ? 0.8 * friend.bond * (friend.record.mind[trait] - g.born.mind[trait]) : 0); // friends become a little alike
  const goal: Record<Trait, number> = {
    cheer: 0.8 * you + like('cheer'),
    bold: you * (0.3 + 0.6 * shares.games) + 0.5 * shares.teasing + like('bold'),
    curious: you * (0.2 + 0.8 * shares.presents) + like('curious'),
    bounce: you * shares.games,
    tempo: you * (shares.games - shares.strokes),
    awake: you,
  };
  const traits = Object.fromEntries(Object.entries(goal).map(([name, to]) => {
    const is = g.traits[name as Trait], way = Math.min(1, Math.max(-1, to)) - is;
    return [name, is + Math.sign(way) * Math.min(Math.abs(way), A_NIGHT)];
  })) as Growth['traits'];

  let mark = g.friend;
  if (friend) {
    // The first close friend leaves its mark for good. If it is not here any more, the mark stays as far as it has come.
    mark ??= { who: friend.who, color: colourOf(friend.record), near: 0, habit: friend.habit, wears: toWear(g.born, friend.record) };
    if (mark.who === friend.who) mark = { ...mark, near: mark.near + 1 };
  }
  return { ...g, nights: g.nights + 1, traits, ...(mark && { friend: mark }) };
}

/** The friend's own scarf or flower, if there is a free place for it. Otherwise something simple in the friend's bright colour. */
function toWear(born: CreatureRecord, friend: CreatureRecord): Wear | undefined {
  const headless = born.body.plan === 'blob' || born.body.plan === 'float';
  const bareNeck = !born.neck && !headless;
  const bareHead = !born.top && !born.own.some((p) => p.on === 'head' && Math.abs(p.at) < 60);
  const onTop = headless ? FOR_THE_HEAD : [...FOR_THE_HEAD, ...AND_ON_A_HEAD];
  const { accent } = friend.colors;
  if (bareNeck && friend.neck && FOR_THE_NECK.includes(friend.neck.kind)) return { on: 'neck', kind: friend.neck.kind, color: friend.neck.color ?? accent };
  if (bareHead && friend.top && onTop.includes(friend.top.kind)) return { on: 'top', kind: friend.top.kind, color: friend.top.color ?? accent };
  if (bareNeck) return { on: 'neck', kind: born.moves.weight > 0.5 ? 'scarf' : 'leaves', color: accent };
  return bareHead ? { on: 'top', kind: 'flower', color: accent } : undefined;
}
/** The colour one would name first: the skin, or the bright accent if the skin is pale or greyish. */
function colourOf({ colors: { main, accent } }: CreatureRecord): string {
  const rgb = [1, 3, 5].map((i) => parseInt(main.slice(i, i + 2), 16)), most = Math.max(...rgb, 1);
  return (most - Math.min(...rgb)) / most < 0.3 ? accent : main;
}

// ---- what it looks like now ------------------------------------------------------------------------------------------

const part = (nights: number, of: number) => Math.min(1, Math.max(0, nights / of));
const round = (n: number, least = 0, most = 1) => Math.round(Math.min(most, Math.max(least, n)) * 1000) / 1000;

export function grownRecord({ born, nights, traits, friend }: Growth): CreatureRecord {
  const { mind, moves, eyes, body, voice, colors } = born, old = part(nights, GROWN_UP);
  const add = (is: number, trait: Trait) => round(is + traits[trait] * MOST[trait]);
  const near = friend?.near ?? 0, colour = MOST_COLOUR * part(near, COLOUR_NIGHTS), wears = near > COLOUR_NIGHTS / 2 ? friend!.wears : undefined;
  const tint = (is: string | undefined) => mixed(is ?? colors.main, friend!.color, colour);
  return must(CreatureRecord, {
    ...born,
    mind: { bold: add(mind.bold, 'bold'), cheer: add(mind.cheer, 'cheer'), curious: add(mind.curious, 'curious') },
    moves: { ...moves, bounce: add(moves.bounce, 'bounce'), tempo: add(moves.tempo, 'tempo') },
    eyes: { ...eyes, sleepy: round(eyes.sleepy * (1 - Math.max(0, traits.awake) * MOST.awake)) },
    body: { ...body, size: round(body.size * (1 + 0.06 * old), 0, 1.3) },
    voice: { ...voice, pitch: round(voice.pitch - 0.08 * old) },
    ...(friend && { colors: { ...colors, hands: tint(colors.hands), paws: tint(colors.paws) } }),
    ...(wears && { [wears.on]: { kind: wears.kind, color: wears.color, size: round(0.5 + 0.4 * part(near - COLOUR_NIGHTS / 2, WEAR_NIGHTS), 0.5, 1.5) } }),
  }, `${born.name}, grown`);
}
/** Between two colours such as `#8fb8d6`. */
function mixed(a: string, b: string, share: number): string {
  const [x, y] = [a, b].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * share).toString(16).padStart(2, '0')).join('')}`;
}

// ---- in the world ----------------------------------------------------------------------------------------------------

/** What has been done to it so far, in the measure of a visit: one stroking is many strokes. */
function livedSoFar(life: Life, c: Creature): Lived {
  const n = (deed: string) => c.past[`${OWNER} ${deed}`] ?? 0;
  const much = { strokes: n('pet') / 8 + n('lift') / 4, games: gamesWith(c), presents: n('gift') + 2 * (n('wish') + n('want')), teasing: n('pester') / 2 };
  const all = Object.values(much).reduce((sum, m) => sum + m, 0) || 1;
  // Its mark comes from one friend; as long as that one is close, nobody else counts.
  const close = life.world.creatures.filter((o) => o !== c && bondOf(life.world, c, o.id) >= CLOSE).sort((a, b) => bondOf(life.world, c, b.id) - bondOf(life.world, c, a.id));
  const o = close.find((x) => x.id === c.growth?.friend?.who) ?? close[0];
  return {
    you: bondOf(life.world, c, OWNER),
    shares: { strokes: much.strokes / all, games: much.games / all, presents: much.presents / all, teasing: much.teasing / all },
    // What the friend was born as: otherwise two friends would hand the same thing back and forth, a little more each night.
    ...(o && { friend: { who: o.id, record: originalOf(o), bond: bondOf(life.world, c, o.id), habit: pastime(o, c) } }),
  };
}
/** What the friend loves to do, and this one does not much care for yet. */
function pastime(friend: Creature, c: Creature): string | undefined {
  const gap = (name: string) => friend.bent[name] - c.bent[name];
  return Object.keys(friend.bent).filter((name) => !name.startsWith('with ') && name in c.bent && gap(name) > 0.3).sort((a, b) => gap(b) - gap(a))[0];
}
/** How much more often it has this idea because of its friend. */
export function habitOf(life: Life, c: Creature, idea: string): number {
  const mark = c.growth?.friend;
  return life.world.settings.world.growing && mark?.habit === idea ? MOST_HABIT * part(mark.near, HABIT_NIGHTS) : 0;
}

/** An hour before the night ends: whoever has changed wakes up like that. */
export function nextGrowing(life: Life): number {
  const at = life.nextTime((life.world.settings.world.nightTo + 23) % 24);
  return at - life.world.now < HOUR ? at + DAY : at; // this night's turn has just been
}
export function growAtNight(life: Life): void {
  const { settings, creatures } = life.world;
  if (!settings.world.growing) return; // turned off since; `advance` plans the next one when it is on again
  for (const c of creatures) growOne(life, c);
  life.later({ when: nextGrowing(life), kind: 'grow' });
}
function growOne(life: Life, c: Creature): void {
  const counted = Object.values(c.past).reduce((sum, n) => sum + n, 0), was = c.growth;
  // A day on which nobody did anything with it leaves no mark. So nobody grows up while everyone sleeps because you are away.
  if (counted === (was?.counted ?? 0)) return;
  const start: Growth = was ?? { born: originalOf(c), nights: 0, traits: { bold: 0, cheer: 0, curious: 0, bounce: 0, tempo: 0, awake: 0 }, counted: 0 };
  const g: Growth = (c.growth = { ...oneNight(start, livedSoFar(life, c)), counted });
  dress(life, c);
  showOwner(life, c, g);
  // Most nights change too little to speak of.
  const near = g.friend?.near ?? 0;
  if (near !== (was?.friend?.near ?? 0) && near === COLOUR_NIGHTS / 2 + 1) life.note({ kind: 'grew', from: 'world', who: c.id, whom: g.friend!.who });
  else if (g.nights % 10 === 0) life.note({ kind: 'grew', from: 'world', who: c.id });
}
/** A sign among what is new, once enough has changed to be seen or said (shared/grown.ts). */
function showOwner(life: Life, c: Creature, g: Growth): void {
  const now = grownRecord(g), told = g.told ?? { record: g.born, nights: 0 }, what = changes(told.record, now);
  if (!what.length || (g.nights - told.nights < BETWEEN_SIGNS && !what.some((x) => x.what === 'wears'))) return;
  g.told = { record: now, nights: g.nights };
  // A sign that nobody has looked at yet goes on from where it began.
  const unseen = life.world.found.find((f) => f.kind === 'grew' && f.who[0] === c.id)?.grown;
  addFound(life.world, { kind: 'grew', who: [c.id], grown: { was: unseen?.was ?? told.record, now, ...(g.friend && { friend: g.friend.who }) } });
}
/** The owner has turned growing up on or off. Off, everybody is as they hatched; on again, they are as far as they were. */
export function showGrowth(life: Life): void {
  for (const c of life.world.creatures) if (c.growth) dress(life, c);
}
