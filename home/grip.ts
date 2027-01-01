// What a finger (or the mouse) on somebody or something is doing. Four things look much alike and have to stay apart (I76):
//
//   a tap       down and up again
//   panning     it moves off at once: the view goes with it, and nobody is touched, whatever it began on
//   petting     it rests for HOLD until it has taken hold, and then rubs back and forth
//   picking up  it has taken hold, and is pulled well away from where it was: farther than even a big stroke goes.
//               A thing cannot be petted, so the first small move carries it
//
// Only numbers, no page and no picture: hand.ts asks, and does it.

/** Pixels: less than this is a finger that rests. */
export const FAR_ENOUGH = 9;
/** ms of resting until it has taken hold. */
export const HOLD = 250;
const RUBS = 14; // pixels that it has gone more than it has got away: then it has turned back, and is stroking
const LEAST = 56, MOST = 0.34; // a pull is never shorter than so many pixels, and never longer than this part of the screen's shorter side

/** What it is on: somebody, something that can be carried, or nothing that takes a hold. */
export type On = 'creature' | 'thing' | null;
/** `holds`: it has taken hold, and has not done anything with it yet. */
export type Does = 'waits' | 'pans' | 'holds' | 'pets' | 'pulls';
/** The creature on the screen now: its middle, half its height, and the screen's shorter side. In pixels. */
export type Body = { x: number; y: number; half: number; screen: number };

/** How far it has to be pulled until it comes along. Close up it fills the screen, and has to come along all the same. */
export const pullOf = ({ half, screen }: Body): number => Math.max(LEAST, Math.min(half * 1.1, screen * MOST));

export class Grip {
  does: Does = 'waits';
  #on: On;
  #since: number;
  #from: { x: number; y: number };
  #last: { x: number; y: number };
  #went = 0; // how long its way was since it has taken hold

  constructor(on: On, x: number, y: number, now: number) {
    this.#on = on;
    this.#since = now;
    this.#from = this.#last = { x, y };
  }
  /** Time has passed. */
  rests(now: number): Does {
    if (this.does === 'waits' && this.#on && now - this.#since > HOLD) {
      this.does = 'holds';
      this.#from = this.#last; // what it drifted while it rested is no pull
    }
    return this.does;
  }
  /** It has moved. `body` is asked for only when it matters. */
  moves(x: number, y: number, now: number, body: () => Body | null): Does {
    this.rests(now); // it may have rested long enough since the last picture
    const far = Math.hypot(x - this.#from.x, y - this.#from.y);
    if (this.does === 'waits' && far > FAR_ENOUGH) this.does = 'pans';
    if (this.does === 'holds' || this.does === 'pets') {
      this.#went += Math.hypot(x - this.#last.x, y - this.#last.y);
      if (this.#on === 'thing') {
        if (far > FAR_ENOUGH) this.does = 'pulls';
      } else {
        const b = body();
        if (b && this.#pulled(x, y, far, b)) this.does = 'pulls';
        else if (this.#went - far > RUBS) this.does = 'pets';
      }
    }
    this.#last = { x, y };
    return this.does;
  }
  /** Far enough from where it took hold, and off its body too, unless that fills the screen. */
  #pulled(x: number, y: number, far: number, b: Body): boolean {
    return far > pullOf(b) && (far > b.screen * MOST || Math.hypot(x - b.x, y - b.y) > b.half * 0.9);
  }
}

/** What is carried to the edge of the screen takes the home along: it is wider than the screen. */
const EDGE = { mouse: 0.1, finger: 0.14 }; // parts of the width
const SLOWEST = 0.5, FASTEST = 1.9; // heights of the screen in a second, right at the edge
const QUICKENS = 2; // s until it is at its fastest
/**
 * How quickly the view goes along, in heights of the screen a second: `at` is how far across the screen the finger is (0 to 1),
 * `held` for how many seconds it has been at this side. For a finger it goes faster the longer it stays there (I78).
 */
export function drift(at: number, held: number, finger: boolean): number {
  const wide = finger ? EDGE.finger : EDGE.mouse, deep = at < wide ? (wide - at) / wide : at > 1 - wide ? (1 - wide - at) / wide : 0;
  const quick = finger ? Math.min(1, held / QUICKENS) ** 1.5 : 0;
  return Math.max(-1, Math.min(1, deep)) * (SLOWEST + (FASTEST - SLOWEST) * quick);
}
