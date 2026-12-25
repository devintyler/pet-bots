// Where the camera is and where it is going, as plain numbers, so that it can be tested without a picture.
// The view never turns: it slides sideways and up, and comes nearer. That keeps the drawings facing the watcher.
import { reach } from './ground.ts';
import { areaAt, areasOf, onlyArea } from '../shared/place.ts';
import type { Place } from '../shared/place.ts';

export type Watched = { x: number; y: number; z: number; height: number };
type View = { x: number; y: number; far: number }; // looks at x, y from this far away

const NEAR = 3.2;
const FAR = 22; // a creature is then still about a twelfth of the picture: small, but not a dot
const START = 8.2; // the distance the owner liked in the visual test
const FOLLOW = 5.6; // following somebody comes at least this near
const EASE = 5; // how quickly it gets where it wants to be; higher is quicker
const SLOWS = 3; // a swipe loses its speed this quickly: it travels on for about a third of a second's worth of its speed

const clamp = (v: number, least: number, most: number) => Math.min(Math.max(v, least), Math.max(least, most));

export class Eye {
  is: View = { x: 0, y: 0.8, far: START };
  wants: View = { x: 0, y: 0.8, far: START };
  following: string | null = null;
  fov = 24;
  #wide = 16 / 9;
  #edge = { left: -3, right: 3, top: 0 };
  #place: Place | null = null;
  /** The part of the place that is shown. The camera never leaves it by itself. */
  area = '';
  /** What it should look at lies in another area: whoever draws the picture has to change over first, with `enter`. */
  goes: { x: number; y?: number; far?: number } | null = null;

  place(place: Place, area = areasOf(place)[0].id): void {
    this.#place = place;
    const zone = areasOf(place).find((a) => a.id === area) ?? areasOf(place)[0];
    this.area = zone.id;
    this.#edge = reach(onlyArea(place, zone));
    this.#keepInside();
  }
  /** Shows another area, at once. Whoever it follows it goes on following. */
  enter(area: string, x: number, y = this.wants.y, far = this.wants.far): void {
    if (!this.#place) return;
    this.goes = null;
    this.stop();
    this.wants = { x, y, far };
    this.place(this.#place, area);
    this.is = { ...this.wants };
  }
  #elsewhere(x: number): boolean {
    const area = this.#place?.areas && areaAt(this.#place, x);
    return !!area && area.id !== this.area;
  }
  /** A narrow screen (a phone held upright) sees a little more height, or it would show almost nothing. */
  shape(width: number, height: number): void {
    this.#wide = width / Math.max(1, height);
    this.fov = clamp(33 - ((this.#wide - 0.6) / 0.65) * 9, 24, 33);
    this.#keepInside();
  }
  /** How much of the world fits on the screen, from top to bottom, at this distance. */
  tall(far = this.is.far): number {
    return 2 * far * Math.tan((this.fov * Math.PI) / 360);
  }
  /** Is this spot in the picture, sideways? What lies in another area never is. */
  sees(x: number): boolean {
    return !this.#elsewhere(x) && Math.abs(x - this.is.x) < (this.tall() * this.#wide) / 2 - 0.3;
  }
  /** From how far away so much of the place is seen from left to right: an upright phone has to go farther back. */
  farFor(across: number): number {
    return across / this.#wide / (2 * Math.tan((this.fov * Math.PI) / 360));
  }
  /**
   * The hand has moved the picture by a part of the screen's height. `atOnce`: without gliding after it, for a finger, which
   * expects the ground to stay under it.
   */
  pan(dx: number, dy: number, atOnce = false): void {
    this.following = null;
    this.wants.x -= dx * this.tall();
    this.wants.y += dy * this.tall();
    this.#keepInside();
    if (atOnce) [this.is.x, this.is.y] = [this.wants.x, this.wants.y];
  }
  #coasts: { x: number; y: number } | null = null;
  /** A finger has let go of the picture while moving: it carries on by itself. In screen heights for each second. */
  fling(x: number, y: number): void {
    this.#coasts = { x, y };
  }
  stop(): void {
    this.#coasts = null;
  }
  /** Comes nearer (`by` below 1) or goes back. What is under the finger stays there: x and y from -0.5 to 0.5. */
  zoom(by: number, at = { x: 0, y: 0 }): void {
    const before = this.tall(this.wants.far);
    this.wants.far = clamp(this.wants.far * by, NEAR, this.#furthest());
    const less = before - this.tall(this.wants.far);
    if (!this.following) {
      this.wants.x += at.x * this.#wide * less;
      this.wants.y += at.y * less;
    }
    this.#keepInside();
  }
  follow(id: string | null): void {
    this.stop();
    this.following = id;
    if (id) this.wants.far = Math.min(this.wants.far, FOLLOW);
  }
  /** Glides there: something is happening that one should see. */
  show(x: number, y: number, far: number): void {
    this.stop();
    this.following = null;
    if (this.#elsewhere(x)) return void (this.goes = { x, y, far });
    this.wants = { x, y, far };
    this.#keepInside();
  }
  /** At once, without gliding: for the first picture. */
  jump(x: number): void {
    this.wants.x = x;
    this.#keepInside();
    this.is = { ...this.wants };
  }
  update(seconds: number, watched: Watched | null): void {
    if (this.following && watched && this.#elsewhere(watched.x)) this.goes = { x: watched.x };
    else if (this.following && watched) {
      this.wants.x = watched.x;
      // Near by, look at its middle; from far away, leave more of the ground and trees in the picture.
      this.wants.y = watched.y + watched.height * 0.15 + (this.wants.far - NEAR) * 0.06;
      this.#keepInside();
    }
    const coast = this.#coasts;
    if (coast) {
      const t = Math.min(seconds, 0.1);
      this.pan(coast.x * t, coast.y * t, true);
      coast.x *= Math.exp(-SLOWS * t);
      coast.y *= Math.exp(-SLOWS * t);
      if (Math.hypot(coast.x, coast.y) < 0.02) this.stop();
    }
    const part = 1 - Math.exp(-Math.min(seconds, 0.1) * EASE);
    for (const k of ['x', 'y', 'far'] as const) this.is[k] += (this.wants[k] - this.is[k]) * part;
  }
  #furthest(): number {
    // As far as the place is wide, but never farther than FAR.
    const all = (this.#edge.right - this.#edge.left) / this.#wide / (2 * Math.tan((this.fov * Math.PI) / 360));
    return clamp(all, START, FAR);
  }
  #keepInside(): void {
    const v = this.wants;
    v.far = clamp(v.far, NEAR, this.#furthest());
    const half = (this.tall(v.far) * this.#wide) / 2;
    const { left, right, top } = this.#edge;
    const spare = this.following ? Math.min(half, 1.4) : 0.4; // how much of what lies beyond may be seen: more, to keep somebody in the middle
    if (right - left + 2 * spare <= 2 * half) v.x = (left + right) / 2;
    else v.x = clamp(v.x, left - spare + half, right + spare - half);
    const lowest = this.tall(v.far) * 0.5 - 1.5; // not under the ground, but down to the flowers in front
    v.y = clamp(v.y, Math.max(0.35, lowest * 0.7), Math.max(1.2, top + 1.2, lowest));
  }
}
