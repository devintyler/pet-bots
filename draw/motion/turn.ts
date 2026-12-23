// Turning round. The owner's choice is the card flip: the whole drawing turns like a thin card. (The other way, "round",
// rolls the face round the head and mirrors the drawing while it looks straight at you.)
//
// The spin follows the way the creature faces. The side with its face always comes towards the watcher first, so turning
// from left to right is the exact mirror image of turning from right to left.
import { lerp } from '../ink/maths.ts';

export type Side = -1 | 1; // -1 looks to the left

export class Turn {
  /** The side it looks to now: the drawing is mirrored with this. It changes in the middle of a turn. */
  facing: Side;
  #from: Side;
  #part = 1; // of the turn it is in; 1 = it stands

  constructor(facing: Side) {
    this.facing = facing;
    this.#from = facing;
  }
  get busy(): boolean {
    return this.#part < 1;
  }
  get part(): number {
    return this.#part;
  }
  /** Where it looks once it is done. */
  get towards(): Side {
    return this.busy ? (-this.#from as Side) : this.facing;
  }
  /** True if this makes it turn. In the middle of a turn it can change its mind, and turns back from where it is. */
  to(side: Side): boolean {
    if (side === this.towards) return false;
    this.#from = this.towards;
    this.#part = this.busy ? 1 - this.#part : 0;
    return true;
  }
  /** Without turning: for whoever has just appeared. */
  set(side: Side): void {
    this.facing = this.#from = side;
    this.#part = 1;
  }
  /** `seconds` is how long a whole turn takes. Gives 'middle' and 'done' at those moments. */
  step(dt: number, seconds: number): 'middle' | 'done' | null {
    if (!this.busy) return null;
    this.#part = Math.min(1, this.#part + dt / seconds);
    const before = this.facing;
    this.facing = (this.#part >= 0.5 ? -this.#from : this.#from) as Side;
    return this.#part >= 1 ? 'done' : this.facing !== before ? 'middle' : null;
  }
  /**
   * How far the card is turned about its upright axis, in radians. Seen from above, a creature that looks right begins
   * clockwise, so its face, on the right, swings towards us. After the middle the drawing is mirrored, and the same spin
   * goes on.
   */
  angle(): number {
    if (!this.busy) return 0;
    const f = this.#part,
      e = f * f * (3 - 2 * f);
    return f < 0.5 ? -this.#from * e * Math.PI : this.#from * (1 - e) * Math.PI;
  }
}
/** Light ones whirl round, heavy ones take their time. In seconds at speed 1. */
export const turnSeconds = ({ tempo, weight }: { tempo: number; weight: number }, way: 'card' | 'round'): number =>
  (way === 'card' ? 0.34 : 0.46) * lerp(1.35, 0.85, tempo) * lerp(0.9, 1.15, weight);
