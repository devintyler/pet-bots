// The owner's hand: one finger or the mouse, and two fingers for zooming.
//
//   a swipe that starts at once, wherever    move the view. Whoever or whatever it began on is not touched (I76)
//   on empty ground   hold still until a swirl shows, then swipe: a gust of wind
//   on a creature     tap: poke.  Hold still for a moment until it perks up and a ring shows: you have taken hold of it.  Then rub
//                     back and forth: pet.  Or pull it well away from where it is: pick it up, carry, drop (grip.ts tells these apart)
//                     One that does not know you yet (fewer than three hearts) comes only a short way, struggles and pops free
//                     Held still over another one until a sign shows on that one: letting go brings the two together
//                     Carried upwards it goes back into the depth, always over the ground that is seen under its feet.
//                     Carried to the side of the screen the view goes along, for a finger faster and faster
//   on a thing        tap: its card, and a present opens.  Hold in the same way, then drag: carry
//                     Let go over the basket button: into the basket. Let go on a creature: lend it
//                     Dragged out of a basket (`take`), yours or on somebody's card, it is carried at once
//                     Let go of while still moving, somebody or something drifts on a little that way: a soft throw, never back
//   on an egg         tap
//   on a spark        tap: it is yours
//   with the brush    rub somebody, at once and without a hold. Everything else is as always
//   two fingers, or the wheel: zoom
//
// The page answers every touch at once and then tells the server, which decides what it means.
import { eggState } from '../draw/things/egg.ts';
import { Raycaster, Vector2, Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';
import type { Stage } from '../shared/drawing.ts';
import type { Say } from './link.ts';
import type { Eye } from './eye.ts';
import { FAR_ENOUGH, Grip, drift } from './grip.ts';
import type { Body } from './grip.ts';
import { heightAt, spotBelow, spotSeen } from './ground.ts';
import type { Spot } from '../shared/place.ts';
import { OWNER } from '../shared/together.ts';
import { SHELF } from '../shared/furniture.ts';
import type { Room } from './room.ts';
import type { Furniture } from './furniture.ts';
import type { Line } from '../shared/wind.ts';
import { SHOP } from '../shared/shop.ts';

const WINDS = 250; // ms: a finger that rests this long on nothing has taken the wind
const GUST = 40; // pixels sideways, or it was no swipe
const PET_AGAIN = 550; // ms between two strokes that can be seen
const PERKS = 430; // ms that it perks up, once you have taken hold: the first stroke is not seen before
const TELL_PETS = 2500; // ms between two strokes that the server hears of
const STILL = 420; // ms that somebody has to be held still over another one, not to be just passing by
const TELL_OVER = 2000; // ms between two words to the server that it still hangs there
const STROKE = 24; // pixels that the brush has to move for the next stroke
const BRUSH_AGAIN = 160; // ms between two strokes that can be seen
const TELL_BRUSH = 550; // ms between two strokes that the server hears of
const CALM = 12; // pixels a finger may move and still be still
const IN_FRONT = 0.25; // carried this much nearer than the ground under it, so that a tuft of grass does not hide it
const SWIPE = 1.4; // a swipe of a finger travels on this much faster than the finger was
const FRESH = 90; // ms: a finger that rested this long before it let go has not swiped
const DRIFT = 0.12; // let go of in motion, it goes on as far as the finger would have in this many seconds
const FARTHEST = 0.55; // lengths: a soft throw, however hard the finger flicked
const SLOW = 60; // pixels a second: slower than this, it was let go of at rest
const ELSEWHERE = 1.2; // lengths: a drift that would land this far from where rest would (another floor, far back) is too much
const SHY_WAY = 1.1; // lengths: how far one that does not know you yet lets itself be carried (I33: longer than at first)
const SHY_UP = 0.55; // upwards a length counts this much, so it lets itself be lifted about twice as high as it is carried sideways
const SHY_TIME = 1500; // ms: and how long, before it struggles anyway
const STRUGGLE = 650; // ms of struggling (draw/acts: `struggle`), and then it pops free

export type HandParts = {
  canvas: HTMLElement;
  camera: PerspectiveCamera;
  eye: Eye;
  stage: Stage;
  room: Room;
  tell: (say: Say) => Promise<{ ok: boolean }>;
  chosen: (id: string | null) => void; // tapped somebody, something, or the ground
  waitingEgg?: (id: string) => void; // tapped a new egg that cannot be opened yet
  now: () => number; // the server's clock
  basket?: (x: number, y: number) => boolean; // is this spot of the screen over the owner's basket?
  furniture?: (x: number, y: number) => Furniture | null; // is it over the basket or the shelf that stand in the home?
  /** Something of the scenery that answers to a tap, such as the stone ring. True if it did. */
  scenery?: (x: number, y: number) => boolean;
  /** What answers to a tap before anybody under the finger does: the flame of a marshmallow, held right in front of its toaster. */
  first?: (x: number, y: number) => boolean;
  firstTouch: () => void; // sound may start now
  /** A swipe of wind from one x of the home to another, at the height of the swiped line. */
  gust?: (from: number, to: number, line: Line) => void;
  /** Is there something that a resting finger is meant for, such as a way through? Then it makes no wind (B42). */
  takesHold?: (x: number, y: number) => boolean;
  /** Where a creature let go of now comes down instead of under the finger (its own room in the tree, lit for it). */
  dropAt?: (id: string) => Spot | null;
  /** A thing is about to be handed to this one. */
  gives?: (thing: string, to: string) => void;
  /** Does it not know you yet (fewer than three hearts)? Then it lets itself be carried only a short way. */
  shy?: (id: string) => boolean;
};
type Finger = { x: number; y: number; fromX: number; fromY: number; since: number };
type Holding = { id: string; kind: 'creature' | 'thing'; feet: number; finger: Vector3; depth: number; at: Vector3; back?: () => void; shy?: Shy }; // back: it came out of the basket, and this is called when it is let go of
/** One that does not know you yet, in your hand: where it was picked up, when, and since when it struggles (0: not yet). */
type Shy = { from: Vector3; since: number; struggles: number };

/** What a finger did that had rested on nothing, from where it came down to where it let go. */
export const swipeOf = (dx: number, dy: number): 'gust' | 'tap' | 'none' => (Math.hypot(dx, dy) <= FAR_ENOUGH ? 'tap' : Math.abs(dx) >= GUST && Math.abs(dx) > Math.abs(dy) ? 'gust' : 'none');

export class Hand {
  #p: HandParts;
  #fingers = new Map<number, Finger>();
  #under: string | null = null; // what the first finger came down on
  #held = false; // the finger came down on something that takes a hold
  #from: string | undefined; // the part of the place in which it came down
  #grip: Grip | null = null; // what the first finger is doing with it, until it pans or carries
  #mode: 'none' | 'maybe-tap' | 'pan' | 'held' | 'pet' | 'brush' | 'carry' | 'pinch' | 'gust' = 'none';
  #holding: Holding | null = null;
  #landsAt: Spot | null = null; // where it would come down now
  #meets: { id: string; since: number; x: number; y: number; sure: boolean; told: number } | null = null; // whom it is held over
  #petted = { seen: 0, told: 0 };
  #touch = false; // the last move was a finger's
  #edge = { side: 0, since: 0 }; // at which side of the screen something is held, and since when
  #trail: { x: number; y: number; at: number }[] = []; // where a panning or carrying finger has just been: for its speed
  /** The owner has taken the brush. */
  brush = false;
  #brushed = { seen: 0, told: 0, x: 0, y: 0, who: null as string | null };
  /** Whom it has brushed last. */
  get brushed(): string | null {
    return this.#brushed.who;
  }
  /** The brush is put away: whoever was brushed may go on. */
  putBrushAway(): void {
    this.brush = false;
    if (this.#brushed.who) this.#p.tell({ kind: 'let-be', who: this.#brushed.who });
    this.#brushed.who = null;
  }

  constructor(parts: HandParts) {
    this.#p = parts;
    const c = parts.canvas;
    c.addEventListener('pointerdown', (e) => this.#down(e));
    c.addEventListener('pointermove', (e) => this.#move(e));
    c.addEventListener('pointerup', (e) => this.#up(e, false));
    c.addEventListener('pointercancel', (e) => this.#up(e, true));
    c.addEventListener('contextmenu', (e) => e.preventDefault()); // a long press on a phone means petting here
    c.addEventListener('wheel', (e) => this.#wheel(e), { passive: false });
  }
  /** What lies under this point of the screen: a creature, a thing, an egg, or nothing. */
  under(x: number, y: number): string | null {
    return this.#p.stage.under(this.#ray(x, y));
  }
  /** A finger is on the picture: then nothing moves it away from under it. */
  get busy(): boolean {
    return this.#fingers.size > 0;
  }
  /** Where the finger is that is about to make a gust of wind. */
  get winds(): { x: number; y: number } | null {
    return this.#mode === 'gust' ? ([...this.#fingers.values()][0] ?? null) : null;
  }
  /** Where the finger is that has taken hold of somebody or something, and has not done anything with it yet. */
  get holds(): { x: number; y: number } | null {
    return this.#mode === 'held' ? ([...this.#fingers.values()][0] ?? null) : null;
  }
  get carrying(): string | null {
    return this.#holding?.id ?? null;
  }

  /** Whoever would do something with the one in your hand if you let go now. The page puts a sign on them. */
  get over(): string | null {
    return this.#meets?.sure ? this.#meets.id : null;
  }

  /** Where the finger is that carries something. */
  get finger(): { x: number; y: number } | null {
    return this.#holding ? ([...this.#fingers.values()][0] ?? null) : null;
  }
  /** What it holds has been carried through the portal: it goes on at this depth, over there. */
  through(z: number): void {
    const h = this.#holding, [f] = this.#fingers.values();
    if (!h || !f) return;
    h.depth = z + IN_FRONT;
    h.at.copy(this.#onPlane(f.x, f.y, h.depth));
    h.finger.copy(h.at);
    this.#trail = [];
    this.#landsAt = this.#meets = null;
  }
  /** Something is dragged out of the basket: from here on the finger belongs to the home. `back` is called when it is let go of. */
  take(id: string, e: PointerEvent, back: () => void): void {
    const { room, stage, canvas } = this.#p, thing = room.things.get(id);
    if (!thing || !room.place || this.#mode !== 'none' || room.may !== 'act') return back();
    canvas.setPointerCapture?.(e.pointerId);
    const depth = 0.7 + IN_FRONT, at = this.#onPlane(e.clientX, e.clientY, depth), ground = spotBelow(room.place, { x: at.x, y: 0.1, z: 0.7 });
    const { in: basket, ...out } = thing;
    void basket;
    stage.thing({ ...out, at: ground });
    this.#fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, fromX: e.clientX, fromY: e.clientY, since: performance.now() });
    this.#holding = { id, kind: 'thing', feet: thing.record.size, depth, finger: at.clone(), at, back };
    this.#mode = 'carry';
  }

  #down(e: PointerEvent): void {
    if (e.button > 0) return;
    this.#p.firstTouch();
    this.#p.eye.stop();
    this.#trail = [];
    this.#p.canvas.setPointerCapture?.(e.pointerId);
    this.#fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, fromX: e.clientX, fromY: e.clientY, since: performance.now() });
    if (this.#fingers.size === 1) {
      this.#under = this.#p.stage.under(this.#ray(e.clientX, e.clientY));
      this.#mode = 'maybe-tap';
      this.#grip = new Grip(this.#takes(this.#under), e.clientX, e.clientY, performance.now());
      this.#held = !!this.#p.takesHold?.(e.clientX, e.clientY); // asked once: a door may open meanwhile, and something else be under the finger
      this.#from = this.#p.eye.area;
      if (this.brush && this.#p.room.may === 'act' && this.#under && this.#p.room.is(this.#under) === 'creature') {
        this.#mode = 'brush';
        this.#stroke(e.clientX, e.clientY, true);
      }
    } else if (this.#mode !== 'carry') {
      if (this.#mode === 'pet') this.#p.tell({ kind: 'let-be', who: this.#under! });
      this.#mode = 'pinch'; // a second finger does not take anything out of the hand
    }
  }
  /** Can this be taken hold of by you? */
  #takes(id: string | null): 'creature' | 'thing' | null {
    const { room } = this.#p, kind = id && room.may === 'act' ? room.is(id) : null;
    return kind === 'creature' || (kind === 'thing' && room.things.get(id!)?.in !== SHOP) ? kind : null;
  }
  /** What the grip has become, done: each only once. */
  #gripped(does: Grip['does']): void {
    const id = this.#under, now = performance.now();
    if (does === 'pans' && this.#mode === 'maybe-tap') this.#mode = 'pan';
    if (!id) return;
    if (this.#mode === 'maybe-tap' && does !== 'waits') {
      this.#mode = 'held';
      this.#petted.seen = now - PET_AGAIN + PERKS;
      this.#p.stage.touch(id, 'hold', this.#point(id, [...this.#fingers.values()][0]));
    }
    if (does === 'pets' && this.#mode === 'held') this.#mode = 'pet';
    if (does === 'pulls' && (this.#mode === 'held' || this.#mode === 'pet')) this.#pickUp(id, this.#takes(id) ?? 'thing');
  }
  #move(e: PointerEvent): void {
    const f = this.#fingers.get(e.pointerId);
    if (!f) return;
    const [dx, dy] = [e.clientX - f.x, e.clientY - f.y];
    this.#touch = e.pointerType === 'touch';
    if (this.#mode === 'pinch') return this.#pinch(f, e.clientX, e.clientY);
    [f.x, f.y] = [e.clientX, e.clientY];
    if (this.#grip && (this.#mode === 'maybe-tap' || this.#mode === 'held' || this.#mode === 'pet')) this.#gripped(this.#grip.moves(f.x, f.y, performance.now(), () => this.#body(this.#under)));
    const { eye, canvas } = this.#p;
    if (this.#mode === 'pan') {
      const touch = e.pointerType === 'touch';
      eye.pan(dx / canvas.clientHeight, dy / canvas.clientHeight, touch);
      if (touch) this.#follow(f, e.timeStamp);
    }
    if (this.#mode === 'carry') {
      this.#follow(f, e.timeStamp);
      this.#carry(f);
    }
    if (this.#mode === 'brush') this.#stroke(f.x, f.y);
  }
  /** Over whoever is under the brush now: one can go from one to the next. */
  #stroke(x: number, y: number, first = false): void {
    const { stage, room, tell } = this.#p, b = this.#brushed, now = performance.now();
    if (!first && (Math.hypot(x - b.x, y - b.y) < STROKE || now - b.seen < BRUSH_AGAIN)) return;
    const id = stage.under(this.#ray(x, y));
    if (!id || room.is(id) !== 'creature') return;
    if (b.who && b.who !== id) tell({ kind: 'let-be', who: b.who }); // on to the next one
    if (b.who !== id) b.told = 0;
    Object.assign(b, { seen: now, x, y, who: id });
    stage.touch(id, 'brush', this.#onPlane(x, y, stage.where(id)?.middle.z ?? 0));
    if (now - b.told < TELL_BRUSH) return;
    b.told = now;
    tell({ kind: 'brush', who: id });
  }
  #up(e: PointerEvent, cancelled: boolean): void {
    const f = this.#fingers.get(e.pointerId);
    if (!f) return;
    this.#fingers.delete(e.pointerId);
    if (this.#mode === 'pinch') {
      if (this.#fingers.size === 1) this.#mode = 'pan'; // the finger that stays moves the view
      if (this.#fingers.size === 0) this.#mode = 'none';
      return;
    }
    if (this.#fingers.size) return;
    if ((this.#mode === 'maybe-tap' || (this.#mode === 'held' && this.#takes(this.#under) === 'thing')) && !cancelled) this.#tap(f); // a thing that was held and not moved: its card, as ever
    if (this.#mode === 'gust' && !cancelled) this.#blow(f);
    if (this.#mode === 'pet' && this.#under) this.#p.tell({ kind: 'let-be', who: this.#under });
    if (this.#mode === 'carry') this.#letGo(cancelled, f, e.timeStamp);
    if (this.#mode === 'pan' && !cancelled) this.#swipe(e.timeStamp);
    this.#mode = 'none';
  }
  #follow(f: Finger, at: number): void {
    this.#trail = [...this.#trail.filter((t) => at - t.at < FRESH), { x: f.x, y: f.y, at }];
  }
  /** How fast the finger was in its last moment, in pixels a second. Nothing, if it had come to rest. */
  #speed(now: number): { x: number; y: number } {
    const recent = this.#trail.filter((t) => now - t.at < FRESH), first = recent[0], last = recent.at(-1);
    this.#trail = [];
    if (!first || !last || last.at - first.at < 8) return { x: 0, y: 0 };
    const by = 1000 / (last.at - first.at);
    return { x: (last.x - first.x) * by, y: (last.y - first.y) * by };
  }
  /** A finger that rested on nothing lets go: a gust of wind, a long tap, or neither. */
  #blow(f: Finger): void {
    const was = swipeOf(f.x - f.fromX, f.y - f.fromY);
    if (was === 'tap') return this.#tap(f);
    if (was === 'none') return;
    const to = (n: number, most: number) => Math.round(Math.max(-most, Math.min(most, n)) * 100) / 100;
    const [a, b] = [this.#onPlane(f.fromX, f.fromY, 0), this.#onPlane(f.x, f.y, 0)];
    // The line on the screen, taken into the home: how high it is at z = 0, and how much higher a step towards the eye.
    const eye = this.#p.camera.position, up = (a.y + b.y) / 2;
    this.#p.gust?.(to(a.x, 1000), to(b.x, 1000), { up: to(up, 60), slope: to((eye.y - up) / eye.z, 10) });
  }
  /** The view carries on as fast as the finger was in its last moment. */
  #swipe(now: number): void {
    const { eye, canvas } = this.#p, speed = this.#speed(now);
    if (!speed.x && !speed.y) return;
    eye.fling((speed.x * SWIPE) / canvas.clientHeight, (speed.y * SWIPE) / canvas.clientHeight);
  }
  #pinch(moved: Finger, x: number, y: number): void {
    const [a, b] = [...this.#fingers.values()];
    const { eye, canvas } = this.#p;
    const [apart, midX, midY] = [Math.hypot(a.x - b.x, a.y - b.y), (a.x + b.x) / 2, (a.y + b.y) / 2];
    [moved.x, moved.y] = [x, y];
    if (moved !== a && moved !== b) return; // a third finger
    const now = Math.hypot(a.x - b.x, a.y - b.y);
    const [toX, toY] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    if (!eye.following) eye.pan((toX - midX) / canvas.clientHeight, (toY - midY) / canvas.clientHeight, this.#touch);
    if (apart > 10 && now > 10) eye.zoom(apart / now, this.#part(toX, toY));
  }
  #wheel(e: WheelEvent): void {
    e.preventDefault();
    const lines = e.deltaMode === 1 ? 30 : 1; // some mice count in lines, others in pixels
    const by = Math.max(-150, Math.min(150, e.deltaY * lines));
    this.#p.eye.zoom(Math.exp(by * (e.ctrlKey ? 0.008 : 0.0016)), this.#part(e.clientX, e.clientY)); // ctrl: a pinch on a touchpad
  }

  #tap(f: Finger): void {
    if (this.#p.eye.area !== this.#from) return; // it has led through a door meanwhile: that was all it was for
    const { room, stage, tell, chosen } = this.#p;
    if (this.#p.first?.(f.x, f.y)) return;
    const id = this.#under;
    const kind = id && room.is(id);
    // A tap on your basket opens it, also where one of the things in it is hit: each of them is in the list.
    const nothing = !id || !kind || (kind === 'thing' && room.things.get(id)?.in === OWNER);
    if (nothing && this.#p.scenery?.(f.x, f.y)) return;
    if (!id || !kind) return chosen(null);
    if (kind === 'creature' || kind === 'thing' || room.eggs.get(id)?.of) chosen(id);
    else chosen(null); // a spark or an egg in the nest: that is somewhere else than the card that is open
    // whoever may only look is told as well, why nothing happens
    const egg = kind === 'egg' ? room.eggs.get(id)! : null;
    if (egg && !egg.of && (eggState(egg, this.#p.now()) === 'resting' || eggState(egg, this.#p.now()) === 'growing')) {
      stage.touch(id, 'poke', this.#point(id, f));
      return this.#p.waitingEgg?.(id);
    }
    if (room.may !== 'act') return;
    if (kind === 'spark') {
      room.takeSpark(id);
      return void tell({ kind: 'take-spark', spark: id });
    }
    if (kind === 'thing' && room.things.get(id)?.in === SHOP) return;
    stage.touch(id, 'poke', this.#point(id, f));
    if (kind === 'creature') tell({ kind: 'poke', who: id });
    if (kind === 'egg' && room.eggs.get(id)!.ready) tell({ kind: 'open-egg', egg: id });
  }
  #pickUp(id: string, kind: 'creature' | 'thing'): void {
    const { stage, eye, tell, room } = this.#p;
    const where = stage.where(id);
    if (!where) return void (this.#mode = 'pan');
    if (eye.following === id) eye.follow(null); // or hand and camera would chase each other
    // In front of the others, so that it is not hidden behind a bush while it is carried.
    const shy = kind === 'creature' && this.#p.shy?.(id) ? { from: where.middle.clone(), since: performance.now(), struggles: 0 } : undefined;
    this.#holding = { id, kind, feet: kind === 'creature' ? where.height * 0.72 : where.height * 0.5, depth: where.middle.z + IN_FRONT, finger: where.middle.clone(), at: where.middle.clone(), shy };
    this.#mode = 'carry';
    if (kind === 'creature') tell({ kind: 'pick-up', who: id }).then((a) => {
      if (a.ok) return;
      if (this.#holding?.id === id) [this.#holding, this.#mode] = [null, 'none'];
      room.putBack(id);
    });
  }
  #carry(f: Finger): void {
    const h = this.#holding;
    if (!h) return;
    const at = this.#onPlane(f.x, f.y, h.depth);
    h.finger.copy(at); // may be below the ground at this depth: then it is on its way to the front
    at.y = Math.max(at.y, 0.12);
    h.at.copy(at);
    this.#p.stage.carry(h.id, at, this.#landsAt);
  }
  async #letGo(cancelled: boolean, f: Finger, when: number): Promise<void> {
    const { stage, room, tell } = this.#p;
    const h = this.#holding;
    const speed = this.#speed(when);
    this.#holding = null;
    h?.back?.();
    if (!h || !room.place) return;
    const whose = room.things.get(h.id), basket = !cancelled && this.#p.basket?.(f.x, f.y);
    if (h.back && (cancelled || (basket && whose?.in === OWNER))) return room.putBack(h.id); // it stays in the basket
    const onto = cancelled ? null : this.over;
    this.#meets = null;
    if (h.kind === 'creature') {
      const there = cancelled || onto ? null : this.#p.dropAt?.(h.id);
      const { at, on } = there ? { at: there, on: new Vector3() } : this.#landing(h, f, cancelled || onto ? { x: 0, y: 0 } : speed);
      stage.release(h.id, on, at);
      if (!(await tell({ kind: 'drop', who: h.id, at, ...(onto && { onto }) })).ok) room.putBack(h.id);
      return;
    }
    if (!cancelled && this.#p.basket?.(f.x, f.y)) {
      const { ok } = await tell({ kind: 'keep-thing', thing: h.id });
      stage.carry(h.id, null);
      if (!ok) room.putBack(h.id);
      return;
    }
    const taker = this.#near(h);
    if (taker && !cancelled) {
      stage.carry(h.id, null);
      // Back to the one it was taken from: then nothing has happened.
      if (whose?.heldBy === taker || whose?.in === taker) return room.putBack(h.id);
      // Dragged onto somebody, it is lent: that one plays with it and sets it down. A present is made with "give it to".
      this.#p.gives?.(h.id, taker);
      if (!(await tell({ kind: 'give-thing', thing: h.id, to: taker, lend: true })).ok) room.putBack(h.id);
      return;
    }
    const into = cancelled || this.#invited(h) ? null : (this.#p.furniture?.(f.x, f.y) ?? null);
    if (into) {
      stage.carry(h.id, null);
      // Back to where it came from: then nothing has happened.
      if (whose?.in === (into === 'basket' ? OWNER : SHELF)) return room.putBack(h.id);
      if (!(await tell({ kind: into === 'basket' ? 'keep-thing' : 'shelve-thing', thing: h.id })).ok) room.putBack(h.id);
      return;
    }
    // Where it will come down is sent exactly there: the server only needs to know the end.
    const { at: spot, on } = this.#landing(h, f, cancelled ? { x: 0, y: 0 } : speed);
    // It falls by itself from here on. The server hears of it at once, and what it says does not disturb the fall.
    stage.release(h.id, on, spot);
    if (!(await tell({ kind: 'move-thing', thing: h.id, at: spot })).ok) room.putBack(h.id);
  }
  /**
   * Where what is let go of comes down: on the ground seen under it, and if the finger was still moving, a little farther that
   * way. `on` is that bit, as a speed for the fall. A drifted spot that would take it the other way is not taken.
   */
  #landing(h: Holding, f: Finger, speed: { x: number; y: number }): { at: Spot; on: Vector3 } {
    const rest = this.#underHeld(h) ?? this.#straightDown(h)!, still = { at: rest, on: new Vector3() };
    const fast = Math.hypot(speed.x, speed.y);
    if (fast < SLOW || (h.kind === 'creature' && this.#overTub(h))) return still;
    const off = this.#onPlane(f.x + speed.x * DRIFT, f.y + speed.y * DRIFT, h.depth).sub(this.#onPlane(f.x, f.y, h.depth)).setZ(0).clampLength(0, FARTHEST);
    const seen = (spot: Spot) => new Vector3(spot.x, heightAt(this.#p.room.place!, spot), spot.z).project(this.#p.camera), a = seen(rest);
    for (const part of [1, 0.5]) {
      const by = off.clone().multiplyScalar(part);
      const moved = { ...h, finger: h.finger.clone().add(by), at: h.at.clone().add(by) };
      const at = this.#underHeld(moved) ?? this.#straightDown(moved)!;
      const b = seen(at), onward = (b.x - a.x) * this.#p.camera.aspect * speed.x - (b.y - a.y) * speed.y;
      if (onward > 0 && Math.hypot(at.x - rest.x, at.z - rest.z) < ELSEWHERE) return { at, on: by.multiplyScalar(2) };
    }
    return still;
  }

  /** Every frame. */
  update(seconds: number): void {
    const { stage, canvas, eye, tell } = this.#p;
    const now = performance.now();
    const f = [...this.#fingers.values()][0];
    if (this.#mode === 'maybe-tap' && f && this.#grip) this.#gripped(this.#grip.rests(now));
    if (this.#mode === 'maybe-tap' && f && !this.#under && now - f.since > WINDS && this.#p.room.may === 'act' && this.#p.gust && !this.#held) this.#mode = 'gust';
    if ((this.#mode === 'pet' || this.#mode === 'held') && f && this.#ranOff(this.#under!, f)) this.#mode = 'none'; // a shy one has had enough, and is gone from under the hand
    if (this.#mode === 'pet' && f && now - this.#petted.seen > PET_AGAIN) {
      this.#petted.seen = now;
      stage.touch(this.#under!, 'pet', this.#point(this.#under!, f));
      if (now - this.#petted.told > TELL_PETS) {
        this.#petted.told = now;
        tell({ kind: 'pet', who: this.#under! });
      }
    }
    if (this.#mode === 'carry' && f) {
      // Carried to the edge of the screen, the home moves along: it is wider than the screen.
      const across = f.x / canvas.clientWidth, side = Math.sign(drift(across, 0, this.#touch));
      if (side !== this.#edge.side || this.#meets) this.#edge = { side, since: now };
      if (side && !this.#meets) eye.pan(drift(across, (now - this.#edge.since) / 1000, this.#touch) * seconds, 0);
      const h = this.#holding!;
      const below = this.#underHeld(h);
      // What is held in front of somebody is given to them, and does not land at all.
      const lands = below ?? this.#straightDown(h);
      this.#landsAt = h.kind === 'thing' && this.#near(h) ? null : lands;
      // Over somebody it hangs in front of them, whatever ground is seen under its feet.
      const other = this.#meets && stage.where(this.#meets.id), deep = Math.max(lands ? lands.z + IN_FRONT : -Infinity, other ? other.middle.z + IN_FRONT : -Infinity);
      if (deep > -Infinity) h.depth += (deep - h.depth) * (1 - Math.exp(-seconds * (other ? 14 : 6)));
      // A thing is held out to somebody, so it is never behind them, not even for a moment, nor behind a wing or a tail.
      if (h.kind === 'thing') h.depth = Math.max(h.depth, this.#frontOf(h) + IN_FRONT);
      const at = this.#onPlane(f.x, f.y, h.depth); // the hand moves with the camera
      h.finger.copy(at);
      h.at.set(at.x, Math.max(at.y, 0.12), h.depth);
      if (h.shy && this.#shy(h, h.shy, f, now)) return;
      stage.carry(h.id, h.at, this.#landsAt);
      if (h.kind === 'creature') this.#noticed(h, f, now);
    } else this.#meets = null;
  }

  /**
   * One that does not know you yet comes along a short way (SHY_WAY, on a short lead behind the finger), then struggles in
   * your hand, and pops free: it lands a little to the side, and the server has it say why and run off. True once it is free.
   */
  #shy(h: Holding, s: Shy, f: Finger, now: number): boolean {
    const dx = h.at.x - s.from.x, dy = h.at.y - s.from.y, far = Math.hypot(dx, dy > 0 ? dy * SHY_UP : dy);
    if (far > SHY_WAY) h.at.set(s.from.x + (dx * SHY_WAY) / far, Math.max(0.12, s.from.y + (dy * SHY_WAY) / far), h.at.z);
    if (!s.struggles && (now - s.since > SHY_TIME || far > SHY_WAY * 0.9)) {
      s.struggles = now;
      this.#p.stage.touch(h.id, 'struggle', h.at);
    }
    if (!s.struggles) return false;
    const part = (now - s.struggles) / STRUGGLE, side = Math.sign(dx) || 1;
    h.at.x += Math.sin(part * Math.PI * 9) * 0.05 * (1 - part * 0.4); // it tugs against the hand, from side to side
    if (part < 1) return false;
    // Free! It drops straight down a little to the side, away from the pull: at the depth it was held at, never as far back as
    // the ground under the finger (the finger is up the screen by now, and that ground would be far behind).
    this.#holding = null;
    this.#mode = 'none';
    this.#meets = null;
    this.#p.stage.onSound?.({ what: 'pop', id: h.id, strength: 1 });
    void f;
    const at = this.#straightDown({ ...h, at: h.at.clone().setX(h.at.x - side * 0.3) }) ?? this.#straightDown(h)!;
    this.#p.stage.release(h.id, new Vector3(), at);
    void this.#p.tell({ kind: 'drop', who: h.id, at }).then((a) => a.ok || this.#p.room.putBack(h.id));
    return true;
  }

  /** A creature as it is seen on the screen now, in pixels. */
  #body(id: string | null): Body | null {
    const w = id && this.#p.stage.where(id), { camera, canvas } = this.#p;
    if (!w) return null;
    const a = w.middle.clone().project(camera), top = w.middle.clone().setY(w.middle.y + w.height * 0.5).project(camera), r = canvas.getBoundingClientRect();
    return { x: r.left + (a.x * 0.5 + 0.5) * r.width, y: r.top + (0.5 - a.y * 0.5) * r.height, half: Math.abs(top.y - a.y) * 0.5 * r.height, screen: Math.min(r.width, r.height) };
  }
  /** Is it no longer under the finger: has it walked off? */
  #ranOff(id: string, f: Finger): boolean {
    if (this.#takes(id) === 'thing') return false;
    const b = this.#body(id);
    return !b || Math.hypot(f.x - b.x, f.y - b.y) > Math.max(70, b.half * 2.2); // farther than a stroke goes, or a pull
  }

  // ---- from the screen into the home ----
  /** The ground that is seen under what the hand holds. */
  #underHeld(h: Holding): Spot | null {
    const { room, camera } = this.#p, tub = h.kind === 'creature' && this.#overTub(h);
    return tub || (room.place && spotSeen(room.place, camera.position, { x: h.finger.x, y: h.finger.y - h.feet, z: h.finger.z }, h.kind === 'creature'));
  }
  /** Held in front of the bathtub it goes in, wherever its feet dangle: measured on the screen, as the eye does it. */
  #overTub(h: Holding): Spot | null {
    const { room, camera } = this.#p, tub = room.place?.points.find((p) => p.gives === 'foam')?.at;
    if (!room.place || !tub) return null;
    const look = (y: number) => new Vector3(tub.x, heightAt(room.place!, tub) + y, tub.z).project(camera), low = look(0.1), one = look(1.1).y - low.y, held = h.finger.clone().project(camera);
    const side = (Math.abs(held.x - low.x) * camera.aspect) / one, up = (held.y - low.y) / one;
    return side < 0.62 && up > -0.15 && up < 1.15 ? { ...tub } : null;
  }
  /** Where it lands if no ground is seen under it, only sky or bushes. */
  #straightDown(h: Holding): Spot | null {
    const { room, stage } = this.#p, half = h.kind === 'creature' ? (stage.where(h.id)?.height ?? 1) * 0.5 : 0;
    return room.place && spotBelow(room.place, { x: h.at.x, y: h.at.y - half, z: h.at.z - IN_FRONT });
  }
  #part(x: number, y: number): { x: number; y: number } {
    const { left, top, width, height } = this.#p.canvas.getBoundingClientRect();
    return { x: (x - left) / width - 0.5, y: 0.5 - (y - top) / height };
  }
  #ray(x: number, y: number): Raycaster {
    const at = this.#part(x, y);
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2(at.x * 2, at.y * 2), this.#p.camera);
    return ray;
  }
  /** Where the finger points, on an upright sheet at this depth. */
  #onPlane(x: number, y: number, z: number): Vector3 {
    const { origin, direction } = this.#ray(x, y).ray;
    return direction.clone().multiplyScalar((z - origin.z) / direction.z).add(origin);
  }
  #point(id: string, f: Finger): Vector3 {
    return this.#onPlane(f.x, f.y, this.#p.stage.where(id)?.middle.z ?? 0);
  }
  /** Is it held over somebody, and has it been held still there for a moment? Moving off that one ends it. */
  #noticed(h: Holding, { x, y }: Finger, now: number): void {
    const m = this.#meets, still = !!m && Math.hypot(x - m.x, y - m.y) < CALM;
    // Whoever has noticed may still take a step: only your hand ends it.
    const id = m?.sure && still && this.#p.stage.where(m.id) ? m.id : this.#below(h);
    if (!id) return void (this.#meets = null);
    if (m?.id !== id || (!m.sure && !still)) return void (this.#meets = { id, since: now, x, y, sure: false, told: 0 });
    m.sure ||= now - m.since > STILL;
    if (!m.sure) return;
    if (!still) [m.x, m.y] = [x, y];
    if (now - m.told < TELL_OVER) return;
    m.told = now;
    this.#p.tell({ kind: 'held-over', who: h.id, over: id });
  }
  /** Whom the creature in the hand hangs over on the screen: right in front of them, or up to its feet on their head. */
  #below(h: Holding): string | null {
    const { stage, room, camera } = this.#p, mine = h.at.clone().project(camera);
    let best: string | null = null, close = Infinity;
    for (const id of room.creatures.keys()) {
      const w = id === h.id ? null : stage.where(id);
      if (!w) continue;
      const a = w.middle.clone().project(camera), tall = w.middle.clone().setY(w.middle.y + w.height * 0.55).project(camera).y - a.y;
      const side = (Math.abs(mine.x - a.x) * camera.aspect) / tall, up = (mine.y - a.y) / tall, far = Math.hypot(side, up);
      if (side < 1 && up > -0.9 && up < 2.4 && far < close) [best, close] = [id, far];
    }
    return best;
  }
  /** How near the nearest creature stands that this could cover or be covered by, with everything that sticks out of it. */
  #frontOf(h: Holding): number {
    const { stage, room, camera } = this.#p, mine = h.at.clone().project(camera);
    let z = -Infinity;
    for (const id of room.creatures.keys()) {
      const w = stage.where(id);
      if (!w || w.middle.z <= z) continue;
      const a = w.middle.clone().project(camera), tall = w.middle.clone().setY(w.middle.y + w.height * 0.5).project(camera).y - a.y;
      if (Math.hypot((a.x - mine.x) * camera.aspect, a.y - mine.y) < 2.6 * tall) z = w.middle.z;
    }
    return z;
  }
  /** The creature that a thing is held in front of, measured on the screen: depth cannot be judged by eye. */
  /**
   * Somebody has asked you to throw it (heart 4): wherever it is let go of, it is thrown, never handed to whoever stands there
   * nor put into the basket or onto the shelf that stand by the front. Only the basket button still keeps it.
   */
  #invited(h: Holding): boolean {
    const now = this.#p.now();
    return h.kind === 'thing' && [...this.#p.room.creatures.values()].some((c) => c.invites?.thing === h.id && c.invites.until > now);
  }
  #near(h: Holding): string | null {
    const { stage, room, camera } = this.#p;
    if (this.#invited(h)) return null;
    const look = (at: Vector3) => at.clone().project(camera);
    const thing = look(h.at);
    let best: string | null = null;
    let close = 1;
    for (const id of room.creatures.keys()) {
      const w = stage.where(id);
      if (!w) continue;
      const a = look(w.middle);
      const tall = look(w.middle.clone().setY(w.middle.y + w.height * 0.55)).y - a.y;
      const d = Math.hypot((a.x - thing.x) * camera.aspect, a.y - thing.y) / tall;
      if (d < close) [best, close] = [id, d];
    }
    return best;
  }
}
