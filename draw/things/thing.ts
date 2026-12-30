// A thing in motion: it lies, is held, flies from hand to hand, bounces. Who has it is decided by the server; everything
// in between is worked out here. Nothing here draws.
import type { ItemRecord } from '../../shared/item.ts';
import { isLeap } from '../../shared/place.ts';
import { clamp, closing, lerp } from '../ink/maths.ts';
import type { Course } from '../motion/course.ts';
import type { Mover } from '../motion/mover.ts';
import { within } from '../motion/pose.ts';
import type { Vec } from '../motion/pose.ts';

type Ground = { x: number; z: number; ground: number };
/** Gravity when the owner lets go of something. It feels right to a hand, which knows how things fall; the creatures' own throws are softer. */
const FALLS = 18;
const SOFT = 9.5;
const GLIDES = 0.3; // seconds: so long it takes at least to reach its spot sideways, so that it never snaps there
type Flight = { from: Vec; part: number; seconds: number; high: number };
/**
 * Put away (I42): thrown up out of the hands, over to where it belongs (`to`), where it is gone. `vanishes`: it belongs nowhere
 * that is seen, so `to` is the top of the throw, and the flight is only its rising half.
 */
type Off = Flight & { to: Vec; vanishes: boolean };

export class Thing {
  readonly record: ItemRecord;
  readonly low: number;
  at: Vec;
  before: Vec;
  turned = 0;
  stretch = 1;
  /** How much of it has been eaten, 0 to 1. */
  bitten = 0;
  /** Who has it, or null: then it is at its spot. */
  holder: Mover | null = null;
  spot: Ground;
  /** The owner has it on their finger. */
  carried: Vec | null = null;
  /** It was kicked, and rolls along here. */
  rolls: Course | null = null;
  /** For the painter: it is in somebody's hands and is drawn with them, here in their frame. */
  inHand: { x: number; y: number; vx: number; vy: number } | null = null;
  sound: (what: 'thing-hits' | 'thing-taken', strength: number) => void = () => {};
  #flight: Flight | null = null;
  #off: Off | null = null;
  #toss: { v: number; y: number } | null = null;
  #vy = 0;
  #gravity = SOFT;
  /** Until it hits the ground for the first time it keeps its speed to the side. */
  #aside: { x: number; z: number } | null = null;
  #squash = 0;
  #skid = 0; // lengths per second, from a gust
  #spin = 0;

  constructor(record: ItemRecord, spot: Ground, low: number) {
    this.record = record;
    this.spot = spot;
    this.low = low;
    this.at = { x: spot.x, y: spot.ground + low, z: spot.z };
    this.before = { ...this.at };
  }
  get tossed(): boolean {
    return !!this.#toss;
  }
  /** Its middle, wherever it is. */
  point = (): Vec => this.at;

  /** Whose it is from now on. `quietly`: it was so all along, so nothing is seen to happen. */
  give(holder: Mover | null, spot: Ground | null, quietly = false): void {
    if (spot) this.spot = spot;
    this.#off = null;
    if (this.falls && !holder && !this.holder && !quietly) return; // the server agrees to where it is falling already
    this.#rest();
    if (holder === this.holder && !spot) return;
    if (this.holder) this.holder.held = null;
    this.holder = holder;
    if (holder) holder.held = { size: this.record.size };
    this.inHand = this.#toss = this.rolls = null;
    if (quietly) {
      this.#flight = null;
      if (holder) this.#take();
      else this.at = { x: this.spot.x, y: this.spot.ground + this.low, z: this.spot.z };
      this.before = { ...this.at };
      return;
    }
    if (isLeap(this.#goal(), this.at)) this.at = this.#goal(); // on the other side of the portal
    const to = this.#goal(),
      far = Math.hypot(to.x - this.at.x, to.z - this.at.z, to.y - this.at.y);
    // dropped by the owner: it falls. Everything else is passed on in a small arc
    this.#flight = { from: { ...this.at }, part: 0, seconds: clamp(0.16 + far * 0.3, 0.16, 0.8), high: clamp(far * 0.35, 0.03, 0.6) };
    this.jolt(3);
  }
  /** The owner has let go of it: it is on its way to its spot by itself, and still bouncing. */
  get falls(): boolean {
    return this.#gravity === FALLS;
  }
  #rest(): void {
    this.#gravity = SOFT;
    this.#aside = null;
  }
  /** Out of the owner's hand, from where it is seen. The speeds are for one second of its own time. */
  release(vx: number, vy: number, spot: Ground): void {
    if (this.carried) this.before = { ...(this.at = within(this.at, this.carried)) };
    if (this.holder) this.holder.held = null;
    this.holder = this.carried = this.rolls = this.inHand = this.#flight = this.#toss = this.#off = null;
    this.spot = spot;
    this.#gravity = FALLS;
    this.#vy = vy;
    const g = FALLS * this.#light, high = Math.max(0, this.at.y - spot.ground - this.low);
    const time = Math.max(GLIDES, (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * high))) / g);
    // Something thrown comes down a little short of its spot, and gets there with its bounces.
    const share = Math.abs(vx) > 0.4 ? 1 - 0.3 * this.record.bounce : 1;
    this.#aside = { x: ((spot.x - this.at.x) * share) / time, z: ((spot.z - this.at.z) * share) / time };
    this.#spin = -vx * 2;
  }
  /** It comes down on its spot from so high above. */
  fallsFrom(height: number): void {
    this.at.y = this.spot.ground + this.low + height;
    this.before = { ...this.at };
    this.release(0, 0, this.spot);
  }
  get #light(): number {
    return this.record.floats ? 0.35 : 1;
  }
  /** Throws it up, to be caught again by whoever holds it. */
  toss(speed: number): void {
    if (!this.holder || this.#toss) return;
    this.#toss = { v: speed, y: 0 };
    this.#spin = -(5 + speed) * this.holder.facing;
    this.jolt(4);
  }
  /**
   * Put away (I42): out of the hands and up into the air in a high arc, spinning, down to `to` (its shelf in the tree),
   * growing smaller as it gets there. With nowhere to go (`to` null: out in the glade or the cave), the same throw, but it
   * is gone at the top of it, where the stage bursts it into sparkles. `gone` says when it has arrived, or vanished.
   */
  putAway(to: Vec | null): void {
    const m = this.holder;
    if (m) m.held = null;
    const facing = m?.facing ?? 1;
    this.holder = this.carried = this.rolls = this.inHand = this.#flight = this.#toss = null;
    const from = { ...this.at };
    if (to) {
      const far = Math.hypot(to.x - from.x, to.z - from.z);
      // Always up first, higher the farther it goes; never so slow that the eye loses it.
      const high = clamp(0.8 + far * 0.12 + Math.max(0, to.y - from.y), 0.8, 2.4);
      this.#off = { from, to, part: 0, seconds: clamp(0.7 + far * 0.06, 0.7, 1.3), high, vanishes: false };
    } else {
      // As high and as quick to the top as the shortest throw to a shelf (0.8 up, half of 0.7 s), a little forward.
      this.#off = { from, to: { x: from.x + 0.3 * facing, y: from.y + 0.85, z: from.z }, part: 0, seconds: 0.4, high: 0.85, vanishes: true };
    }
    this.#spin = -7 * facing;
    this.jolt(5);
  }
  /** On its way to where it belongs. */
  get away(): boolean {
    return !!this.#off;
  }
  /** It has got to where it belongs: the stage takes it away. */
  get gone(): boolean {
    return !!this.#off && this.#off.part >= 1;
  }
  /** It is gone into thin air, not onto a shelf: the stage bursts it into sparkles. */
  get vanishes(): boolean {
    return !!this.#off?.vanishes;
  }
  /** How large it is drawn: smaller towards the end of its way home (only a little, if it vanishes at the top). */
  get scale(): number {
    const f = this.#off;
    if (!f) return 1;
    return f.vanishes ? 1 - 0.25 * clamp((f.part - 0.7) / 0.3, 0, 1) : 1 - 0.6 * clamp((f.part - 0.6) / 0.4, 0, 1) ** 2;
  }
  #flyOff(dt: number): void {
    const f = this.#off!;
    f.part = Math.min(1, f.part + dt / f.seconds);
    const t = f.part;
    // The rising half of the same arc: quick out of the hands, slowing to the top.
    const up = f.vanishes ? f.high * (1 - (1 - t) ** 2) : lerp(f.from.y, f.to.y, t) - f.from.y + f.high * 4 * t * (1 - t);
    this.at = { x: lerp(f.from.x, f.to.x, t), y: f.from.y + up, z: lerp(f.from.z, f.to.z, t) };
    this.turned += this.#spin * dt;
  }
  jolt(strength: number): void {
    this.#squash += strength;
  }
  /** A gust: what lies about hops, skids a little downwind and rocks; the small and the floating more. It finds its spot again. */
  blown(way: 1 | -1): void {
    this.jolt(way * 2);
    if (this.holder || this.carried || this.rolls || this.#flight || this.falls) return;
    const light = clamp(0.34 / this.record.size, 0.4, 1.6) * (this.record.floats ? 1.5 : 1);
    this.#vy = 1.3 * light;
    this.at.x += way * 0.02;
    this.#skid = way * 1.5 * light;
    this.turned += way * 0.5 * light;
  }
  /** A carried thing trails behind the finger. Let go of, it starts from where the finger is, or it would catch up after. */
  #fromHand(): void {
    if (this.carried) this.before = { ...(this.at = { ...this.carried }) };
  }
  drop(): void {
    this.#off = null;
    this.#fromHand();
    this.#rest();
    this.carried = null;
    this.#vy = 0;
    if (this.holder) this.#flight = { from: { ...this.at }, part: 0, seconds: 0.35, high: 0.1 }; // back into the hands it came from
  }

  #goal(): Vec {
    if (!this.holder) return { x: this.spot.x, y: this.spot.ground + this.low, z: this.spot.z };
    const p = this.holder.holdPoint(this.record.size);
    return this.holder.toWorld(p.x, p.y);
  }
  #take(): void {
    this.#flight = null;
    const p = this.holder!.holdPoint(this.record.size);
    this.inHand = { x: p.x, y: p.y, vx: 0, vy: 0 };
    this.at = this.holder!.toWorld(p.x, p.y);
    this.turned = 0;
  }

  tick(dt: number, now: number): void {
    if (this.#off) return void ((this.before = { ...this.at }), this.#flyOff(dt));
    if (this.#flight && isLeap(this.#flight.from, this.#goal())) this.#flight = null;
    if (!this.holder && !this.carried && isLeap(this.spot, this.at)) this.at = { x: this.spot.x, y: this.spot.ground + this.low, z: this.spot.z };
    this.before = { ...this.at };
    this.#squash += ((1 - this.stretch) * 900 - this.#squash * 14) * dt;
    this.stretch = clamp(this.stretch + this.#squash * dt, 0.6, 1.4);
    if (this.carried) {
      this.inHand = null;
      if (isLeap(this.carried, this.at)) this.before = { ...(this.at = { ...this.carried }) };
      for (const k of ['x', 'y', 'z'] as const) this.at[k] += (this.carried[k] - this.at[k]) * 0.25;
      this.turned *= 1 - closing(dt, 6);
      return;
    }
    if (this.rolls) return this.#roll(now);
    if (this.#flight) return this.#fly(dt);
    if (this.#toss) return this.#up(dt);
    if (this.holder) return this.#held(dt);
    this.#lie(dt);
  }
  #fly(dt: number): void {
    const f = this.#flight!;
    f.part = Math.min(1, f.part + dt / f.seconds);
    const to = this.#goal(),
      t = f.part;
    this.at = { x: lerp(f.from.x, to.x, t), y: lerp(f.from.y, to.y, t) + f.high * 4 * t * (1 - t), z: lerp(f.from.z, to.z, t) };
    this.turned = this.turned * (1 - closing(dt, 10));
    if (t < 1) return;
    if (this.holder) {
      this.#take();
      this.holder.jolt(0.4);
      this.sound('thing-taken', 0.5);
    } else {
      this.#flight = null;
      this.#hits((f.high * 8) / f.seconds / 2);
    }
    this.jolt(-3);
  }
  #hits(speed: number): void {
    if (speed > 0.35) {
      this.jolt(-Math.min(9, speed * 3.4));
      this.sound('thing-hits', clamp(speed / 4, 0.1, 1));
      this.#vy = Math.min(speed, 3) * this.record.bounce;
    } else this.#vy = 0;
  }
  /** Against the ground after a fall: a rock thuds, a ball comes up nearly as high as it was. */
  #bounces(speed: number): void {
    this.#aside = null;
    if (speed > 0.3) {
      this.jolt(-Math.min(11, speed * 1.9));
      this.sound('thing-hits', clamp(speed / 7, 0.06, 1));
    }
    this.#vy = speed * (0.12 + 0.72 * this.record.bounce);
    this.#spin *= 0.5;
    if (this.#vy < 0.55) {
      this.#vy = 0;
      this.#rest();
    }
  }
  #lie(dt: number): void {
    const low = this.spot.ground + this.low,
      light = this.#light;
    if (this.at.y > low || this.#vy > 0) {
      this.#vy -= this.#gravity * light * dt;
      this.at.y += this.#vy * dt;
      if (this.at.y <= low) {
        this.at.y = low;
        if (this.falls) this.#bounces(-this.#vy);
        else this.#hits(-this.#vy);
      }
    } else if (this.falls) this.#rest();
    // Let go of under a spot that is high up, such as in the shelf: it comes back up.
    else if (this.at.y < low - 0.001) this.at.y += (low - this.at.y) * closing(dt, 6);
    if (this.#aside) {
      this.at.x += this.#aside.x * dt;
      this.at.z += this.#aside.z * dt;
      this.turned += this.#spin * dt;
      return;
    }
    this.at.x += this.#skid * dt;
    this.#skid *= 1 - closing(dt, 3.5);
    // it may have been let go beside its spot
    this.at.x += (this.spot.x - this.at.x) * closing(dt, Math.abs(this.#skid) > 0.1 ? 1 : 6);
    this.at.z += (this.spot.z - this.at.z) * closing(dt, 6);
    this.turned -= Math.sin(this.turned) * closing(dt, 6); // upright again, by the shorter way
  }
  #held(dt: number): void {
    const m = this.holder!;
    if (!this.inHand) this.#take();
    const h = this.inHand!,
      to = m.holdPoint(this.record.size),
      f = 2 * Math.PI * 7;
    h.vx += ((to.x - h.x) * f * f - h.vx * f * 1.1) * dt;
    h.vy += ((to.y - h.y) * f * f - h.vy * f * 1.1) * dt;
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    this.turned = h.vx * 0.18 + m.tilt;
    this.at = m.toWorld(h.x, h.y);
  }
  #up(dt: number): void {
    const t = this.#toss!;
    t.v -= 9.5 * (this.record.floats ? 0.5 : 1) * dt;
    t.y += t.v * dt;
    this.inHand = null;
    const to = this.#goal();
    this.at = { x: this.at.x + (to.x - this.at.x) * 0.05, y: to.y + Math.max(0, t.y), z: to.z + 0.02 };
    this.turned += this.#spin * dt;
    if (t.y > 0) return;
    this.#toss = null;
    this.#take();
    this.jolt(-4);
    this.sound('thing-taken', 0.4);
  }
  #roll(now: number): void {
    const w = this.rolls!.at(now);
    this.inHand = null;
    const x = this.at.x;
    this.at = { x: w.x, y: w.ground + this.low + w.lift, z: w.z };
    this.turned -= (this.at.x - x) / this.record.size;
    if (now < this.rolls!.arrives) return;
    this.rolls = null;
    if (this.holder) this.#flight = { from: { ...this.at }, part: 0, seconds: 0.2, high: 0.1 };
  }
}
