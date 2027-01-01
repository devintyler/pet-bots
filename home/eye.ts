// Where the camera is and where it is going, as plain numbers, so that it can be tested without a picture.
// The view never turns: it slides sideways and up, and comes nearer. That keeps the drawings facing the watcher.
import { reach } from './ground.ts';
import { areaAt, areasOf, onlyArea } from '../shared/place.ts';
import type { Place } from '../shared/place.ts';

export type Watched = { x: number; y: number; z: number; height: number };
type View = { x: number; y: number; far: number }; // looks at x, y from this far away

const NEAR = 3.2;
const FAR = 22; // a creature is then still about a twelfth of the picture: small, but not a dot
const START = 10.5; // the first view, and no nearer to anybody than following (9)
const FOLLOW = 9; // following somebody comes to this distance, until the setting says otherwise (feel.near)
const EASE = 5; // how quickly it gets where it wants to be; higher is quicker
const GLIDE = 1.6; // when it moves by itself: a slow slide that one can watch, never a jump
const SLOWS = 3; // a swipe loses its speed this quickly: it travels on for about a third of a second's worth of its speed

const clamp = (v: number, least: number, most: number) => Math.min(Math.max(v, least), Math.max(least, most));

export class Eye {
  is: View = { x: 0, y: 0.8, far: START };
  wants: View = { x: 0, y: 0.8, far: START };
  following: string | null = null;
  fov = 24;
  /** How often the owner has moved the view: whoever moves it by itself (director.ts) steps back when this goes up. */
  moved = 0;
  #near = FOLLOW;
  #ease = EASE;
  #wide = 16 / 9;
  #edge = { left: -3, right: 3, top: 0 };
  #place: Place | null = null;
  /** The part of the place that is shown. The camera never leaves it by itself. */
  area = '';
  /** What it should look at lies in another area: whoever draws the picture has to change over first, with `enter`. */
  goes: { x: number; y?: number; far?: number } | null = null;
  /**
   * Inside the old tree the view is the tree's own (home/tree/game.ts): the hand moves that one, and nothing moves it by
   * itself. Set by the page; used only while `area` is `insideArea`.
   */
  inner: { pan(dx: number, dy: number, atOnce?: boolean): void; zoomBy(by: number, at?: { x: number; y: number }): void; fling(x: number, y: number, atOnce?: boolean): void; stop(): void; past(left: number, right: number): void; nudge(dx: number, dy?: number): void } | null = null;
  insideArea = '';
  /** How the picture is shifted while a panel is open (beside.ts), as parts of the screen; and how far past the edges one may look. */
  slid = { x: 0, y: 0 };
  slides = { x: 0, y: 0 };
  #past = { left: 0, right: 0 };
  /** How often the hand itself has moved the view, also inside the tree. */
  byHand = 0;
  /** How often the view was sent to somebody or something (a face, a friend, a notice): it then begins afresh, without the old shift. */
  sent = 0;
  #sentLast = false; // sent there, and not moved by the hand since
  #touch = false; // the last move was a finger's: its glide keeps the ground under it
  get #within(): boolean {
    return !!this.inner && this.area === this.insideArea;
  }

  /** How near following comes. Changed while somebody is followed from there, the view goes along. */
  get near(): number {
    return this.#near;
  }
  set near(far: number) {
    if (this.following && this.wants.far === this.#near) this.wants.far = far;
    this.#near = far;
  }
  /** How near a great moment is seen from: the same. Nothing that moves the view comes nearer to anybody than following does. */
  get close(): number {
    return this.#near;
  }
  /** From how far so much is seen from top to bottom. */
  farForTall(up: number): number {
    return up / this.tall(1);
  }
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
    this.#ease = EASE;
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
    this.#touch = atOnce;
    this.#sentLast = false;
    this.byHand++;
    if (this.#within) return this.inner!.pan(dx, dy, atOnce);
    this.moved++;
    this.#ease = EASE;
    this.following = null;
    this.wants.x -= dx * this.tall();
    this.wants.y += dy * this.tall();
    this.#keepInside();
    if (atOnce) [this.is.x, this.is.y] = [this.wants.x, this.wants.y];
  }
  #coasts: { x: number; y: number } | null = null;
  /** A finger has let go of the picture while moving: it carries on by itself. In screen heights for each second. */
  fling(x: number, y: number): void {
    if (this.#within) return this.inner!.fling(x, y, this.#touch);
    this.#coasts = { x, y };
  }
  stop(): void {
    this.inner?.stop();
    this.#coasts = null;
  }
  /** Comes nearer (`by` below 1) or goes back. What is under the finger stays there: x and y from -0.5 to 0.5. */
  zoom(by: number, finger = { x: 0, y: 0 }): void {
    const at = { x: finger.x - this.slid.x, y: finger.y + this.slid.y }; // in the picture as it would be unshifted
    this.#sentLast = false;
    this.byHand++;
    if (this.#within) return this.inner!.zoomBy(by, at);
    this.moved++;
    this.#ease = EASE;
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
    if (!id) return;
    this.#isSent();
    this.moved++;
    this.#ease = EASE;
    this.wants.far = this.#near; // also back out from a closer look; pinching while following still comes in
  }
  #isSent(): void {
    this.sent++;
    this.#sentLast = true;
  }
  /** Glides there: something is happening that one should see. */
  show(x: number, y: number, far: number): void {
    this.#isSent();
    this.moved++;
    this.#ease = EASE;
    this.#go(x, y, far);
  }
  /** The same, slowly, and not on the owner's behalf: the view moving by itself. Called again and again it follows. */
  glide(x: number, y: number, far: number): void {
    if (this.#within) return; // inside the tree the view moves only by your hand
    this.#ease = GLIDE;
    this.#go(x, y, far);
  }
  #go(x: number, y: number, far: number): void {
    if (this.#within && !this.#elsewhere(x)) return; // inside the tree nothing moves the view but the hand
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
  /** Where you left it, at once: after a page was loaded anew. It counts as your own move. */
  restore(x: number, y: number, far: number): void {
    this.moved++;
    this.wants = { x, y, far };
    this.#keepInside();
    this.is = { ...this.wants };
  }
  /** One may look so much farther than the place goes, as parts of the screen, for a panel covers that much (beside.ts). */
  past(left: number, right: number): void {
    this.inner?.past(left, right);
    if (Math.abs(left - this.#past.left) + Math.abs(right - this.#past.right) < 1e-3) return;
    this.#past = { left, right };
    if (this.#place) this.#keepInside();
  }
  /**
   * The shift becomes the view's own place: the hand has moved it meanwhile, so it does not slide back. Not if it has been sent
   * somewhere since: where it goes was meant without any shift, and would be missed by as much (B64).
   */
  settle(): void {
    if (this.#within) this.inner!.nudge(this.slides.x * this.#wide);
    else if (!this.following && !this.#sentLast) (this.wants.x -= this.slides.x * this.tall(this.wants.far) * this.#wide), this.#keepInside();
    this.slides = { x: 0, y: 0 };
  }
  update(seconds: number, watched: Watched | null): void {
    const slide = 1 - Math.exp(-Math.min(seconds, 0.1) * EASE);
    for (const k of ['x', 'y'] as const) {
      this.slid[k] += (this.slides[k] - this.slid[k]) * slide;
      if (Math.abs(this.slides[k] - this.slid[k]) < 1e-4) this.slid[k] = this.slides[k];
    }
    if (this.#within) return void (this.following = null);
    if (this.following && watched && this.#elsewhere(watched.x)) this.goes = { x: watched.x };
    else if (this.following && watched) {
      this.wants.x = watched.x;
      // Near by, look at its middle; from far away, leave more of the ground and trees in the picture.
      this.wants.y = lookAt(watched, this.wants.far);
      this.#keepInside();
    }
    const coast = this.#coasts;
    if (coast) {
      const t = Math.min(seconds, 0.1);
      this.pan(coast.x * t, coast.y * t, true);
      this.moved--; // the same swipe, still
      coast.x *= Math.exp(-SLOWS * t);
      coast.y *= Math.exp(-SLOWS * t);
      if (Math.hypot(coast.x, coast.y) < 0.02) this.stop();
    }
    const part = 1 - Math.exp(-Math.min(seconds, 0.1) * this.#ease);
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
    const whole = right - left + 2 * spare <= 2 * half, middle = (left + right) / 2; // all of it fits: it stays in the middle
    v.x = clamp(v.x, (whole ? middle : left - spare + half) - this.#past.left * 2 * half, (whole ? middle : right + spare - half) + this.#past.right * 2 * half);
    const lowest = this.tall(v.far) * 0.5 - 1.5; // not under the ground, but down to the flowers in front
    v.y = clamp(v.y, Math.max(0.35, lowest * 0.7), Math.max(1.2, top + 1.2, lowest));
  }
}
/**
 * Where the sharp part of the picture lies, so that whoever is looked at is sharp: `depths` is how far each of them is from
 * the camera, and `range` how much in front of and behind the focus is sharp anyway. With nobody: at `otherwise`.
 */
export function sharpOn(depths: readonly number[], otherwise: number, range: number): { focus: number; range: number } {
  if (!depths.length) return { focus: otherwise, range };
  const least = Math.min(...depths), most = Math.max(...depths);
  return { focus: (least + most) / 2, range: Math.max(range, (most - least) / 2 + 0.2) };
}
/**
 * With nobody looked at and the view brought near: whatever the watcher has come to see may be at the very back, so
 * the sharp part spreads over all the ground one can stand on, from `front` to `back` (distances from the camera).
 * It comes on gradually between the usual distance and following distance. The scenery behind stays soft.
 */
export function sharpNear(far: number, front: number, back: number, usual: { focus: number; range: number }): { focus: number; range: number } {
  const near = clamp((8.2 - far) / 2.5, 0, 1);
  const [from, to] = [Math.min(front, usual.focus - usual.range), Math.max(back, usual.focus + usual.range)];
  const mix = (a: number, b: number) => a + (b - a) * near;
  return { focus: mix(usual.focus, (from + to) / 2), range: mix(usual.range, (to - from) / 2) };
}
/** At which height the view looks at somebody: at its middle near by, and from far away with more ground and trees. */
export const lookAt = (watched: { y: number; height: number }, far: number): number => watched.y + watched.height * 0.15 + (far - NEAR) * 0.06;
