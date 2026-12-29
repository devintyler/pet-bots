// Where the rooms of the tree home stand. Plain sums, no drawing, so that they can be tested.
//
// The world here is flat: x to the right, y towards whoever looks (the door is at the bottom), a room's floor is a circle
// of radius 1. The ring is *tight*: the rooms touch their neighbours, and the door takes the place of one more room.
// Looked at from a slant (`TILT`), every circle becomes an ellipse a little over half as tall as it is wide.

/** How tall a circle on the floor looks, compared with how wide: the slant, "like the glade and a little higher". */
export const TILT = 0.56;
/** The rooms the ring can hold, for this page. */
export const MOST_ROOMS = 12;

/** The ring's radius, to the middle of its rooms, when `rooms` rooms stand in it. */
export function ringRadius(rooms: number): number {
  if (rooms <= 0) return 1.3;
  // n rooms and the door are n + 1 places; neighbours touch when the chord between two middles is 2 (two radii of 1)
  return Math.max(1 / Math.sin(Math.PI / (rooms + 1)), 1.15);
}

/** The angle of room `k` of `rooms`: the door is at pi / 2 (down on the screen); the first room is next to it. */
export const slotAngle = (k: number, rooms: number): number => Math.PI / 2 + (2 * Math.PI * (k + 1)) / (rooms + 1);

/** Where a point of the ring is on the floor. */
export const onFloor = (angle: number, radius: number): { x: number; y: number } => ({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });

const smooth = (v: number) => v * v * (3 - 2 * v);
/**
 * How tall the wall stands at an angle of the ring, in room radii: tall at the back, low at the door, so that nobody hides
 * the room behind it. It is one curve for the whole ring, so that the top of one room's wall meets its neighbour's.
 */
export function wallHeight(angle: number): number {
  const back = Math.min(1, Math.max(0, (-Math.sin(angle) + 0.35) / 1.2)); // 1 at the back, 0 from the sides to the front
  return 0.2 + 0.95 * smooth(back);
}

/** How big the picture is: pixels to a room radius. A room has one full size and the view steps back only when the ring is too big. */
export function scaleFor(rooms: number, width: number, height: number, full: number): number {
  const reach = ringRadius(rooms) + 1.15; // from the middle to the edge of the outermost room, and a little wood
  const wide = (width * 0.5) / reach;
  const high = (height * 0.86) / ((2 * reach * TILT) + wallHeight(-Math.PI / 2) + 0.9); // the back wall and the flames stand above
  return Math.min(full, wide, high);
}

/**
 * How high a room's wall stands at a point of its rim, in room radii, for the looks that draw walls round each room. `phi`
 * is the direction of that point from the room's middle (the angle as `slotAngle`), `angle` the room's own angle in the ring
 * and `radius` the ring's radius. In the ring the wall stands on the room's outer side only, high at the back of the ring and
 * low at the front (one curve for all, `wallHeight`), its top rounded like an alcove. Close (`close` 1) it stands at the far
 * side from the camera instead, so that every room has its far wall.
 */
export function rimHeight(phi: number, angle: number, radius: number, close: number): number {
  const c = Math.cos(phi), s = Math.sin(phi);
  const x = Math.cos(angle) * radius + c * 0.985, y = Math.sin(angle) * radius + s * 0.985;
  const out = c * Math.cos(angle) + s * Math.sin(angle);
  const soft = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };
  const inRing = soft((out + 0.12) / 0.3) * (0.32 + 1.6 * (0.82 + 0.18 * Math.max(0, out)) * soft((wallHeight(Math.atan2(y, x)) - 0.2) / 0.95));
  const near = 0.3 + 1.6 * (0.82 + 0.18 * Math.max(0, -s)) * soft((-s + 0.15) / 0.9);
  return inRing + (near - inRing) * close;
}
/** The direction from a room's middle in which its wall is highest: outwards in the ring, away from the camera when close. */
export function farSide(angle: number, close: number): number {
  const turn = ((-Math.PI / 2 - angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return angle + turn * close;
}
