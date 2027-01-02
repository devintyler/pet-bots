// The homes in the old tree: a ring of rooms round a fire, inside the trunk. A creature's room is being built from the day
// it moves in, and at three hearts with you it waits for you to see it opened (ceremony.ts): from then on it is built. The world keeps
// the rooms and says where each stands; the page draws them (home/tree/). World → home.
//
// The inside is an area of the place of its own (`TREE.area`), far off to the right like the cave, joined to the hollow at
// the foot of the old tree by a portal: whoever goes home walks to the door and through it, by the game's own movement.
import { also, colour, id, list, maybe, moment, object, oneOf, yesNo } from './check.ts';
import type { Typed } from './check.ts';

/** The patterns a room's wall can have, and the cushions it can sleep on (the game uses the round one for now). */
export const ROOM_PATTERNS = ['plain', 'stripes', 'dots', 'diamonds', 'waves', 'leaves'] as const;
export const CUSHION_KINDS = ['round', 'square', 'cloud'] as const;
/** As many rooms as there can be creatures. */
export const MOST_ROOMS = 12;
/**
 * So many of the things you gave it stand on its shelf, two rows of four, in the order of the things; the rest are in the
 * chest in the corner, which shows how many (a thing's `room`, in messages.ts).
 */
export const ROOM_SHELF = 8;

/**
 * One room, in the order of the ring (the first next to the door, on its left as you look in). `built`: false while it is
 * being built, dark with a hammer and saw lying in it. `since`: when its creature moved in. `lit`: when it was built, as it
 * was opened. `home`: its creature is in it now ("in its room"). `ready`: it has its three hearts, and its opening has been
 * waiting for your tap since then ("…'s room is ready"); it is still being built for everybody. Only one of them at a time.
 */
export const RoomNow = also(
  object({
    who: id(),
    built: yesNo(false),
    wall: colour(), pattern: oneOf(ROOM_PATTERNS, 'plain'), rug: colour(), cushion: colour(), cushionKind: oneOf(CUSHION_KINDS, 'round'),
    since: moment(),
    lit: maybe(moment()),
    home: yesNo(false),
    ready: maybe(moment()),
  }),
  (r, problem) => {
    if (r.built !== (r.lit !== undefined)) problem('a built room says when it was lit, and only a built one');
    if (r.home && !r.built) problem('nobody lives in a room that is being built');
    if (r.built && r.ready !== undefined) problem('a built room does not wait to be opened');
  },
);
export type RoomNow = Typed<typeof RoomNow>;

/** All the rooms. The door opens once one of them is built, or waits for you to open it. */
export const TreeNow = also(object({ rooms: list(RoomNow, { most: MOST_ROOMS }) }), ({ rooms }, problem) => {
  if (new Set(rooms.map((r) => r.who)).size < rooms.length) problem('one room for each creature');
  if (rooms.filter((r) => r.ready !== undefined).length > 1) problem('only one room waits for you at a time');
});
export type TreeNow = Typed<typeof TreeNow>;

export const doorOpen = (tree: TreeNow | undefined | null): boolean => !!tree?.rooms.some((r) => r.built || r.ready !== undefined);

// ---- where everything stands -------------------------------------------------------------------------------------------
//
// In the world's measure (a middling creature is about 1 tall). The look page drew the tree in a smaller measure, with its
// creatures at FOLK of their size; here the creatures keep their size and the tree is that much larger. The door stays where
// it is and the trunk grows backwards from it, so the portal's inner end never moves. The rooms stand round the fire with
// the door in the gap towards the watcher (+z).

export const TREE = {
  area: 'tree',
  x: 175, // the middle of the trunk, sideways
  door: 4, // z of the door, in the front of the trunk
  folk: 0.58, // the creatures on the look page, against the rooms
  room: 0.95 / 0.58, // a room's radius
} as const;

/** How far from the fire the rooms stand, in room radii: against the trunk's wall, spread out with a little space between. */
export const spreadFor = (rooms: number): number => Math.max(1.9 + 0.2 * rooms, ((rooms + 1) * 2.3) / (Math.PI * 2));
/** The trunk's inside, in room radii. */
export const trunkFor = (rooms: number): number => spreadFor(rooms) + 1.12;
/** The angle of room `k` of `rooms` round the fire: the door is at pi / 2 (towards the watcher); the first room is next to it. */
export const slotAngle = (k: number, rooms: number): number => Math.PI / 2 + (2 * Math.PI * (k + 1)) / (rooms + 1);

type Flat = { x: number; z: number };
/** The fire, in the middle of the trunk's floor. */
export const fireAt = (rooms: number): Flat => ({ x: TREE.x, z: TREE.door - trunkFor(Math.max(1, rooms)) * TREE.room });
/** The middle of room `k`'s floor. */
export function roomAt(k: number, rooms: number): Flat {
  const f = fireAt(rooms), a = slotAngle(k, rooms), r = spreadFor(rooms) * TREE.room;
  return { x: f.x + Math.cos(a) * r, z: f.z + Math.sin(a) * r };
}
/** Its cushion, a little in front of the room's middle, in room radii; whoever lives there sits and sleeps on it. */
export const CUSHION = { x: 0.04, z: 0.14, r: 0.36, high: 0.3 / 0.58 } as const;
export function cushionAt(k: number, rooms: number): Flat {
  const m = roomAt(k, rooms);
  return { x: m.x + CUSHION.x * TREE.room, z: m.z + CUSHION.z * TREE.room };
}
/**
 * The fire, by the number of rooms (it grows with the ring, as on the look page). `flames`: the space of the flames, where
 * nobody belongs: whoever finds itself there (walked in, or put down by you) is scorched a little and jumps out. `seat`: how
 * far from its middle one sits by the fire, warm and at a comfortable distance; `seats` places round it, none in the way to
 * the door.
 */
export const fireWide = (rooms: number): number => Math.min(2, 1 + 0.09 * Math.max(0, rooms - 1));
export const flamesFor = (rooms: number): number => 0.63 * fireWide(rooms);
export const seatFor = (rooms: number): number => flamesFor(rooms) + 1.05;
export const FIRE_SEATS = 5;
export function fireSeat(i: number, rooms: number): Flat {
  const f = fireAt(rooms), a = Math.PI / 2 + ((i + 1) * 2 * Math.PI) / (FIRE_SEATS + 1), r = seatFor(rooms); // the gap is towards the door
  return { x: f.x + Math.cos(a) * r, z: f.z + Math.sin(a) * r };
}
/** The fire can be named, as a spot of the place is (world/names.ts). It is not a point of the place: it moves as the ring grows. */
export const TREE_FIRE = 'tree-fire';

/** Just inside the door, where whoever comes in appears. */
export const doorInside: Flat = { x: TREE.x, z: TREE.door - 0.8 };
/** Is this x inside the tree? */
export const inTree = (x: number): boolean => Math.abs(x - TREE.x) < 15;
