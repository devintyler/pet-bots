// The colour of its room, and why (docs/notes/room-ceremony.md). A creature with three hearts has a room waiting to be opened; what it
// will choose there, and what it will say, is settled ahead and kept with the room (`choice`), so that the ceremony waits for nobody.
//
//   - Code decides what may happen: it offers a few wall colours, none of them a neighbour's, the first two near the creature's own
//     colours; and it picks rug, cushion and pattern to go with it. One that had a room before there were openings gets the very
//     colours it had: then there is one on offer, and only the reason is new.
//   - The model (mind/room.ts, only with `--paid rooms`; in a test home a pretend one) picks one of those and gives a short reason.
//     `heardWhy` checks it: a colour that was offered, a few plain words.
//   - Without a model, or if nothing usable comes, code picks and says plain words of its own (`like`, `says` of PAINTS).
//   - At most TRIES_EACH calls for a creature in its life, however often the server starts: counted in the saved world before each.
import { CUSHION_KINDS, ROOM_PATTERNS } from '../shared/tree.ts';
import { MOST_TRIES } from '../shared/ceremony.ts';
import { WHY_WORDS } from '../mind/prompts/room.ts';
import type { RoomMoment } from '../mind/prompts/room.ts';
import type { Why } from '../mind/room.ts';
import { ownThings } from './baskets.ts';
import { hide, holdsName } from './called.ts';
import type { Life } from './life.ts';
import { dice } from './luck.ts';
import { MINUTE } from './state.ts';
import type { Creature, World } from './state.ts';
import { temperOf } from './talk.ts';
import type { Look, Room } from './tree.ts';
import { blur } from './words.ts';

/** What it has settled on. `tries`: the wall colours it looks at first, the one it takes last. `says`: as it is said, at most 60 letters. */
export type Choice = { look: Look; tries: string[]; says: string; by: 'model' | 'code' };

/** The colours for a wall: soft paints (as on the look page, home/tree/look.ts), what each is called and like, and what it says without a model. */
export const PAINTS = [
  { hex: '#e9b8a0', name: 'peach', like: 'a ripe peach, the evening sun on a stone', says: 'Peach! Warm like your hand.' },
  { hex: '#e8cf8c', name: 'honey yellow', like: 'honey, sunshine on sand', says: 'Honey! I want to lick it.' },
  { hex: '#b9d49a', name: 'leaf green', like: 'new leaves in spring', says: 'Like new leaves. I can hide in it.' },
  { hex: '#8fcfc0', name: 'pond green', like: 'the pond early in the morning', says: 'Like the pond when it sleeps.' },
  { hex: '#8fb8e0', name: 'sky blue', like: 'the sky at noon', says: 'The sky can live with me now.' },
  { hex: '#b6a6e0', name: 'lilac', like: 'the light in the crystal cave', says: 'Like the cave crystals. They hum.' },
  { hex: '#e0a6c8', name: 'blossom pink', like: 'the petals of the blossom tree', says: 'Petals! All of them mine.' },
  { hex: '#f0a58a', name: 'ember orange', like: 'the embers of the fire in the old tree', says: 'The fire likes this one too.' },
  { hex: '#c9c08a', name: 'hay', like: 'dry grass, the nest under the blossom tree', says: 'Like hay. It smells of naps.' },
  { hex: '#9ccf9a', name: 'moss green', like: 'the soft moss on the big stone', says: 'Moss. Soft, soft moss.' },
  { hex: '#a0c4d8', name: 'rain blue', like: 'rain on the far side of the pond', says: 'Rain colour. But in here it is dry!' },
  { hex: '#d8b0a0', name: 'clay', like: 'the mud at the edge of the puddle', says: 'Like mud! Very good mud.' },
] as const;
export const RUGS = ['#c4584f', '#4f8fc4', '#d8a43c', '#6aa86a', '#9a6ac4', '#e27aa0', '#3fa8a0', '#d87a3c', '#7a8ad8', '#a8604a'];
export const CUSHIONS = ['#f4d27a', '#f2a0a8', '#a8d4f0', '#c8b4f0', '#b8e0a8', '#f6c49a', '#fff0d8', '#e8a8d8', '#9fd8d0', '#f0b878'];
type Paint = (typeof PAINTS)[number];

/** How well it speaks: it has thought about this line, and everybody is listening (talking is 0.5). */
const WELL = 0.7;
/** So many wall colours are offered. */
export const OFFERS = 4;
/** Calls for one creature, in its whole life: a second one only if the first came to nothing. */
export const TRIES_EACH = 2;
/** After a question that came to nothing, or could not be paid for, so long until the next. */
const AGAIN = 10 * MINUTE;

const far = (a: string, b: string) => [1, 3, 5].reduce((sum, i) => sum + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0);
const nearest = <T>(all: readonly T[], of: (x: T) => string, to: string | undefined): T[] => (to ? [...all].sort((a, b) => far(of(a), to) - far(of(b), to)) : [...all]);
const paintOf = (hex: string): Paint => nearest(PAINTS, (p) => p.hex, hex)[0];

/** What a room looks like to the one who gets it: the look it had, or the one it has settled on. Used so that no two neighbours are alike. */
const lookOf = (r: Room | undefined): Look | undefined => r && (r.built ? r : (r.was ?? r.choice?.look));

/** The paints on offer, the code's own pick first. Always the same for the same room, so that a late answer still fits. */
export function offersFor(w: World, c: Creature, room: Room): Paint[] {
  if (room.was) return [paintOf(room.was.wall)];
  const rooms = w.tree!.rooms, k = rooms.indexOf(room), roll = dice(`${c.id} ${room.since} ${room.earned ?? 0}`);
  const near = [rooms[k - 1], rooms[k + 1]].map(lookOf), free = nearest(PAINTS.filter((p) => !near.some((l) => l?.wall === p.hex)), (p) => p.hex, c.record.colors?.main);
  const own = free.splice(0, 2);
  if (roll() < 0.5) own.reverse();
  while (own.length < OFFERS) own.push(...free.splice(Math.floor(roll() * free.length), 1));
  return own;
}

/** The whole look that goes with this wall: a cushion near its second colour, a rug and a pattern of its liking. The round cushion for now. */
function lookWith(w: World, c: Creature, room: Room, wall: string): Look {
  if (room.was) return { ...room.was };
  const rooms = w.tree!.rooms, k = rooms.indexOf(room), roll = dice(`${c.id} ${room.since} ${room.earned ?? 0} look`);
  const near = [rooms[k - 1], rooms[k + 1]].map(lookOf), free = (all: string[], of: 'rug' | 'cushion') => all.filter((x) => !near.some((l) => l?.[of] === x));
  const rugs = free(RUGS, 'rug');
  return {
    wall,
    cushion: nearest(free(CUSHIONS, 'cushion'), (x) => x, c.record.colors?.second)[Math.floor(roll() * 2)],
    rug: rugs[Math.floor(roll() * rugs.length)],
    pattern: ROOM_PATTERNS[Math.floor(roll() * ROOM_PATTERNS.length)],
    cushionKind: CUSHION_KINDS[0],
  };
}
/** It looks at two others first: those on offer, or, if there is only its own, two that are quite unlike it. */
function settle(w: World, c: Creature, room: Room, paint: Paint, says: string, by: Choice['by']): Choice {
  const look = lookWith(w, c, room, paint.hex), offers = offersFor(w, c, room).filter((p) => p !== paint);
  const others = offers.length ? offers : nearest(PAINTS, (p) => p.hex, paint.hex).slice(-4).filter((_, i) => i % 2 === 0);
  return { look, tries: [...others.slice(1 - MOST_TRIES).map((p) => p.hex), look.wall], says, by };
}

/** What code settles on by itself: its first offer, and the plain words that go with it. */
export function codeChooses(life: Life, c: Creature, room: Room): Choice {
  const w = life.world, paint = offersFor(w, c, room)[0];
  return settle(w, c, room, paint, blur({ at: Math.floor(dice(`${c.id} ${room.since} says`)() * 2 ** 32) }, paint.says, WELL).slice(0, LETTERS), 'code');
}

// ---- the model -----------------------------------------------------------------------------------------------------------

/** Letters in one bubble (shared/messages.ts, an act's `words`). */
const LETTERS = 60;
/** What no small creature says: numbers, addresses, markup, and what a model says of itself. */
const ODD = /[@<>{}\\#_~`|]|\d{3,}|https?:|www\.|\b(ai|a\.i\.|language model|assistant|chatbot|json|prompt|user)\b/i;

/**
 * Its words as they will be said, or why they are not used: a few plain ones, without written actions; anything odd is refused. Ten
 * words (as many as are asked for) may be more than a bubble holds: then the first sentence is enough, if that one fits.
 */
export function heardWhy(w: Pick<World, 'luck' | 'called'>, why: string): { says: string } | { not: string } {
  const plain = why.replace(/\*[^*]{1,40}\*|\([^()]{1,40}\)|\[[^\]]{1,40}\]/g, ' ').replace(/["“”*~]/g, '').replace(/\p{Extended_Pictographic}/gu, '').replace(/\s+([.,!?])/g, '$1').replace(/\s+/g, ' ').trim();
  const odd = ODD.exec(plain)?.[0];
  if (odd) return { not: `holds ${JSON.stringify(odd.slice(0, 20))}` };
  if (!/\p{L}/u.test(plain)) return { not: 'no words' };
  const many = (s: string) => s.split(' ').length, fits = (s: string) => many(s) >= 2 && many(s) <= WHY_WORDS.most && s.length <= LETTERS;
  const short = [plain, /^.*?[.!?]+(?= )/.exec(plain)?.[0] ?? ''].find(fits);
  if (!short) return { not: `${many(plain)} words and ${plain.length} letters, and 2 to ${WHY_WORDS.most} and at most ${LETTERS} fit` };
  const said = blur({ ...w.luck }, hide(short, w.called), WELL);
  return { says: said.length <= LETTERS ? said : hide(short, w.called) };
}
/**
 * Which of the paints on offer it means. A model may write the whole line of the offer, a full stop, or only "honey".
 * If there is only one on offer code knows the colour, and how it is written does not matter; only if it clearly names another one of
 * the paints is the answer not for this wall.
 */
export function paintMeant(offers: readonly Paint[], colour: string): Paint | undefined {
  const plain = (s: string) => s.toLowerCase().replace(/\(.*/s, '').replace(/[^\p{L}]+/gu, ' ').trim(), it = ` ${plain(colour)} `;
  const named = (all: readonly Paint[]) => all.filter((p) => it.includes(` ${p.name} `));
  if (offers.length === 1) return named(PAINTS).some((p) => p !== offers[0]) && !named(offers).length ? undefined : offers[0];
  const whole = named(offers), meant = whole.length ? whole : offers.filter((p) => it.trim() && ` ${p.name} `.includes(it));
  return meant.length === 1 ? meant[0] : undefined;
}
/** What a model wrote, for the log: one short line, and never what you are called (called.ts). */
const quoted = (w: World, text: string) => JSON.stringify(hide(text, [...w.called, ...(w.everGiven ?? [])]).replace(/\s+/g, ' ').trim().slice(0, 80));

/** Whose reason a model is to be asked for now: a room that waits, whose words are still none or plain ones. One at a time; null: nobody's. */
export function wantsWhy(life: Life): Creature | null {
  const w = life.world;
  if (!life.asksWhy || w.tree?.opening) return null;
  const room = w.tree?.rooms.find((r) => r.earned !== undefined && !r.opened && r.choice?.by !== 'model' && (r.asked?.times ?? 0) < TRIES_EACH && w.now - (r.asked?.at ?? -Infinity) >= AGAIN && life.creature(r.who));
  return room ? life.creature(room.who)! : null;
}
/** It is being asked: counted before, so that a server that stops in the middle does not ask for ever. Gives what the model is told. */
export function asksWhy(life: Life, c: Creature): RoomMoment {
  const w = life.world, room = w.tree!.rooms.find((r) => r.who === c.id)!;
  room.asked = { times: (room.asked?.times ?? 0) + 1, at: w.now };
  const point = w.place.points.find((p) => p.id === c.dear.point);
  return {
    name: c.record.name, note: c.record.note, temper: temperOf(c), own: paintOf(c.record.colors?.main ?? '#c9c08a').name,
    offers: offersFor(w, c, room).map(({ name, like }) => ({ name, like })),
    ...(point && { place: point.text.split(';')[0] }),
    things: ownThings(w, c.id).filter((t) => !t.wrapped && !holdsName(t.record.name, w.called)).slice(0, 4).map((t) => `the ${t.record.name.toLowerCase()}`),
    others: w.creatures.filter((o) => o !== c).map((o) => o.record.name),
  };
}
/** What came back. Gives why it is not used, if it is not: then code's own words stay, or come. */
export function toldWhy(life: Life, who: string, answer: Why): string | null {
  const w = life.world, c = life.creature(who), room = w.tree?.rooms.find((r) => r.who === who);
  if (!c || !room || room.opened || room.earned === undefined || w.tree!.opening?.now.who === who) return 'it is too late for it';
  const plainWords = (why: string) => ((room.choice ??= codeChooses(life, c, room)), why);
  if ('none' in answer) {
    if (answer.none === 'money') room.asked!.times--; // nobody was asked
    return plainWords(answer.why);
  }
  const { colour, why } = answer.answer, offers = offersFor(w, c, room), paint = paintMeant(offers, colour), heard = heardWhy(w, why), says = 'says' in heard ? heard.says : null;
  if (!paint || says === null) return plainWords([
    ...(paint ? [] : [`colour not on offer: ${quoted(w, colour)}, and there was ${offers.map((p) => p.name).join(', ')}`]),
    ...('not' in heard ? [`words it would not say (${heard.not}): ${quoted(w, why)}`] : []),
  ].join('; '));
  room.choice = settle(w, c, room, paint, says, 'model');
  return null;
}
