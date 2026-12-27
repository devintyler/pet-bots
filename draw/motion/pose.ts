// The pose: a handful of plain numbers between "what it wants to do" and the springs that turn it into motion with weight.
import type { Face, Hands } from './feelings.ts';

export type Vec = { x: number; y: number; z: number };
const TRAILS = 0.18;
/** What your hand lets go of goes on from where it is seen, but no farther behind the finger than TRAILS: more would be catching up. */
export function within(seen: Vec, finger: Vec): Vec {
  const x = seen.x - finger.x, y = seen.y - finger.y, z = seen.z - finger.z, far = Math.hypot(x, y, z), part = far > TRAILS ? TRAILS / far : 1;
  return { x: finger.x + x * part, y: finger.y + y * part, z: finger.z + z * part };
}

export const REST = {
  leg: 1, // how long the legs are: 0.5 is a deep crouch
  hipX: 0,
  lean: 0, // the whole body tips forward, radians
  bend: 0, // it bends over
  stretch: 1,
  wide: 1,
  pear: 0,
  headX: 0.05, headY: 0, headA: 0, // in half-widths of the head, in its height, and in radians
  armOut: 0,
  armSwing: 0,
};
export type Target = typeof REST;
/** Everything the springs need. The second half moves by itself: breathing, wagging, looking. */
export type Pose = Target & {
  time: number;
  rootY: number; // how high the root is above the ground
  breath: number;
  turnC: number; // 1; goes to 0 and back in the "round" turn
  wrap: number;
  yaw: number; yawBody: number; // how far the face, and the body, are turned from the watcher
  earUp: number; earL: number; earR: number;
  tail: number;
  wing: number;
};
export const restingPose = (): Pose => ({ ...REST, time: 0, rootY: 0, breath: 0, turnC: 1, wrap: 0, yaw: 0.42, yawBody: 0.42, earUp: 0, earL: 0, earR: 0, tail: 0, wing: 0 });

/** What a script asks for, on top of the feeling and the walking. What it does not name stays as it is. */
export type Ask = Partial<Target> & {
  earUp?: number; earL?: number; earR?: number;
  tail?: number;
  wrap?: number;
  hands?: Hands;
  look?: () => Vec | null; // what it looks at, with the head and not only the eyes
  lift?: number; // holds the thing higher
  offer?: number; // holds it out in front, 0 to 1
  stomp?: number; // a foot in the air
  kick?: number; // a foot forward
};
export type FaceAsk = Partial<Face>;
