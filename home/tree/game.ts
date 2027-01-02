// The homes in the old tree, in the game. The world says who has a room, whether it is built and in it (shared/tree.ts);
// this turns that into the rooms the chosen look draws (`Inside3D` in its game mode: hollow/inside.ts), keeps where the
// view is inside (the whole tree, moved and brought nearer by hand, or one room opened), and answers what a finger
// touched. The game's own renderer, lens, camera and stage do the rest, so the creatures inside are the real ones.
//
// The look is Deep with the "picture" fire and the round cushion (the owner's choice, 2026-12-29); the other looks of the
// look page stay out of the game.
import * as THREE from 'three';
import type { Built } from '../scenery/glade.ts';
import type { Lens } from '../lens.ts';
import type { HourLook } from '../../draw/ink/index.ts';
import { STEPS, trying } from '../../shared/ceremony.ts';
import { ROOM_SHELF, TREE, doorOpen, roomAt, slotAngle } from '../../shared/tree.ts';
import type { RoomNow, TreeNow } from '../../shared/tree.ts';
import { Inside3D, INSIDE_LOOK } from './hollow/inside.ts';
import type { Frame, RoomIn } from './hollow/inside.ts';
import { PATTERNS } from './look.ts';
import type { Rgb } from './look.ts';
import type { Hour } from './paint.ts';
import type { ItemRecord } from '../../shared/item.ts';
import type { CreatureRecord } from '../../shared/creature.ts';
import { drawsYou } from './hollow/drawing-of-you.ts';

const hex = (text: string): Rgb => [1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16)) as Rgb;
const ease = (v: number) => (v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2);
/** How quickly a room opens and closes (the look page: about half a second). */
const OPENS = 2.2;
/** So much of the world's height is seen round somebody the view goes up to: a little more than when one is followed in the glade. */
const NEAR_TALL = 4.6;

export const hourOf = (hour: number): Hour => (hour >= 7.5 && hour < 18.5 ? 'day' : (hour >= 18.5 && hour < 21) || (hour >= 5.5 && hour < 7.5) ? 'dusk' : 'night');

/**
 * Who is in a room, as the page knows it: asleep or awake, and its name for the room. `record` and `hearts` (with you): from
 * eight hearts its drawing of you hangs on its wall (hollow/drawing-of-you.ts).
 */
export type Dweller = { name: string; asleep: boolean; record?: CreatureRecord; hearts?: number };
/** What the owner gave it, kept in its room (`room` of a thing), in the order of the things. */
export type Gifts = (who: string) => readonly { id: string; record: ItemRecord }[];

/**
 * A room that is being opened: which, how far the ceremony is (STEPS of shared/ceremony.ts, in seconds), and the
 * view that goes with it (`gather` in hollow/inside.ts).
 */
export type Opening = { who: string; time: number; tries: readonly string[]; gather: NonNullable<Frame['gather']> };
/** A room before its creature has chosen its colours: everything in it is bare wood and undyed wool. */
const BARE = { wall: [222, 186, 138] as Rgb, rug: [214, 190, 150] as Rgb, cushion: [240, 226, 200] as Rgb };

export class TreeHome {
  readonly inside: Inside3D;
  #tree: TreeNow = { rooms: [] };
  #rooms: RoomIn[] = [];
  #grow = new Map<string, number>(); // a new room swells out of the wood
  #angle = new Map<string, number>(); // and the others shuffle round
  focus: number | null = null; // the room that is opened, by its place in the ring
  #welcome: number | null = null; // the room lit for its creature, held over it in your hand
  /** Lights a room up as if its creature were in: it is held over it, and letting go will put it there. */
  welcome(k: number | null): void {
    this.#welcome = k;
  }
  /** The opening of a room that is going on (home/ceremony/play.ts), or null. */
  ceremony: Opening | null = null;
  #zoom = 0; // 0 the whole tree, 1 that room close
  #closing: number | null = null; // the room that is closing, while it closes
  #hour: Hour = 'day';
  #time = 0;
  #size = { width: 1, height: 1 };

  constructor(phone: boolean) {
    this.inside = new Inside3D(null, { phone, game: true });
  }

  /** What the world says now. */
  set(tree: TreeNow | undefined): void {
    this.#tree = tree ?? { rooms: [] };
    if (this.focus !== null && this.focus >= this.#tree.rooms.length) this.close();
  }
  get rooms(): readonly RoomNow[] {
    return this.#tree.rooms;
  }
  get open(): boolean {
    return doorOpen(this.#tree);
  }
  roomOf(who: string): number | null {
    const k = this.#tree.rooms.findIndex((r) => r.who === who && r.built);
    return k < 0 ? null : k;
  }

  /** For the game's scenery: the tree is an area like the cave, with its own light and no ground of the glade under it. */
  built(): Built {
    this.inside.relight();
    return {
      still: [], loose: [this.inside.root], cards: [], front: [], lanterns: [], lamps: [],
      air: { group: new THREE.Group(), update: () => {} },
      look: (hour) => INSIDE_LOOK[hourOf(hour)] as HourLook,
      ownGround: true,
    };
  }

  // ---- opening a room, and the view ----

  openRoom(k: number): void {
    if (this.focus === k) return;
    if (this.focus !== null) this.#zoom = 0;
    this.focus = k;
    this.#closing = null;
  }
  close(): void {
    if (this.focus === null) return;
    this.#closing = this.focus;
    this.focus = null;
  }
  get zoom(): number {
    return this.#zoom;
  }
  /** The room that is opened, or still closing, and how far (0 to 1, eased as the picture is): null when none is. */
  get opened(): { k: number; part: number } | null {
    const k = this.focus ?? this.#closing;
    return k === null || this.#zoom === 0 ? null : { k, part: ease(this.#zoom) };
  }
  /** Coming in through the door: the whole tree, at once. */
  whole(): void {
    this.focus = this.#closing = null;
    this.#zoom = 0;
    this.inside.whole();
  }

  // ---- every frame ----

  #model(now: number, names: (who: string) => Dweller | null, gifts: Gifts): RoomIn[] {
    const n = this.#tree.rooms.length, seconds = 1 / 60;
    return this.#tree.rooms.map((r, k): RoomIn => {
      const grow = Math.min(1, (this.#grow.get(r.who) ?? 0) + seconds * 1.2);
      this.#grow.set(r.who, grow);
      const want = slotAngle(k, n), was = this.#angle.get(r.who) ?? want, angle = was + (want - was) * 0.06;
      this.#angle.set(r.who, angle);
      const dweller = names(r.who), since = r.lit !== undefined ? now - r.lit : Infinity;
      const lit = r.built ? Math.min(1, Math.max(0, since / 1800)) : 0;
      const look = { wall: 0, pattern: r.pattern, lamp: 0, rug: 0, pillow: 0 };
      const opening = this.ceremony?.who === r.who ? this.ceremony : null;
      if (opening) {
        // What is seen is the ceremony's: the world's news that it is built comes at about the same moment as the pop, never just then.
        // While it chooses, only the wall shows the colour it tries; rug and pattern come with the one it takes.
        const { time, tries } = opening, up = time >= STEPS.pop, painted = time >= STEPS.colours && r.built, now = trying(time, tries.length);
        return {
          k, leaving: null, name: '', seed: k + 1, gold: false, pics: null as never, raising: time,
          state: up ? 'awake' : 'building', angle, radius: 0, grow: 1, lamp: [255, 200, 120], was: null, mixing: 1, look, lit: up ? 1 : 0,
          wall: now ? hex(tries[now.k]) : painted ? hex(r.wall) : BARE.wall, rug: painted ? hex(r.rug) : BARE.rug, pillow: painted ? hex(r.cushion) : BARE.cushion,
          pattern: painted && PATTERNS.includes(r.pattern) ? r.pattern : 'plain',
          gifts: up && r.built ? gifts(r.who) : [],
          ...(painted && dweller?.record && drawsYou(dweller.hearts ?? 0) && { you: { id: r.who, record: dweller.record } }),
        };
      }
      return {
        k, leaving: null, name: dweller?.name ?? '', seed: k + 1, gold: false, pics: null as never,
        state: !r.built ? 'building' : r.home || this.#welcome === k ? (dweller?.asleep ? 'asleep' : 'awake') : 'out',
        angle, radius: 0, grow, wall: hex(r.wall), lamp: [255, 200, 120], rug: hex(r.rug), pillow: hex(r.cushion),
        pattern: PATTERNS.includes(r.pattern) ? r.pattern : 'plain', was: null, mixing: 1, look, lit,
        gifts: r.built ? gifts(r.who) : [],
        ...(r.built && dweller?.record && drawsYou(dweller.hearts ?? 0) && { you: { id: r.who, record: dweller.record } }),
      };
    });
  }

  /**
   * Draws nothing itself: it shapes the tree for this frame and aims the game's camera. `top` and `bottom`: how much of
   * the screen the page's own buttons take above and below.
   */
  frame(o: { now: number; seconds: number; hour: number; width: number; height: number; top: number; bottom: number; names: (who: string) => Dweller | null; gifts: Gifts; pixels?: number }): Frame {
    this.#hour = hourOf(o.hour);
    this.#time += o.seconds;
    this.#size = { width: o.width, height: o.height };
    const target = this.focus !== null ? 1 : 0;
    this.#zoom += (target - this.#zoom) * (1 - Math.exp(-o.seconds * OPENS * 2));
    if (Math.abs(target - this.#zoom) < 0.002) this.#zoom = target;
    if (this.focus === null && this.#zoom === 0) this.#closing = null;
    this.#rooms = this.#model(o.now, o.names, o.gifts);
    const frame: Frame = {
      rooms: this.#rooms, ringR: 0, count: Math.max(1, this.#rooms.length), hour: this.#hour, time: this.#time, fireLevel: 1, fire: 0, fireStyle: 'picture', pillow: 'round',
      focus: this.focus ?? this.#closing ?? -1, zoom: ease(this.#zoom), width: o.width, height: o.height, usable: o.height - o.bottom, top: o.top, // the door stays clear of the buttons below
      pixels: o.pixels, ...(this.ceremony && { gather: this.ceremony.gather }),
    };
    this.inside.draw(frame);
    this.#frame = frame;
    return frame;
  }
  #frame: Frame | null = null;
  aim(camera: THREE.PerspectiveCamera): void {
    this.inside.aimFor(camera);
    camera.updateProjectionMatrix();
    this.inside.shiftAs(camera);
  }
  lens(look: Lens['look']): void {
    this.inside.lensFor(look, this.#hour, ease(this.#zoom));
  }
  /** The fire's light on the creatures, for the stage. */
  lamps(): { at: THREE.Vector3; color: string; strength: number }[] {
    const f = this.inside.fireLight, lamps = f ? [f] : [];
    // An opened room has a soft light of its own over the front of its floor, so that whoever lives there is clearly seen
    // in it, asleep or at night too (B28); the fire alone hardly reaches a room on the far side. By day it is hardly needed.
    const open = this.opened, room = open && this.#tree.rooms[open.k];
    if (open && room?.built) {
      const at = this.inside.root.localToWorld(this.inside.middle({ angle: slotAngle(open.k, this.#tree.rooms.length) }).add(new THREE.Vector3(0, 0.85, 0.55)));
      lamps.push({ at, color: '#ffe6c4', strength: open.part * { day: 0.3, dusk: 0.75, night: 1 }[this.#hour] });
    }
    // The light of a room that pops into place falls on everybody who watches.
    const k = this.ceremony ? this.#tree.rooms.findIndex((r) => r.who === this.ceremony!.who) : -1, raising = k < 0 ? null : this.inside.raising(k);
    if (raising) lamps.push({ at: this.inside.inRoom(k, { x: 0, y: 0.8, z: 0.3 })!, color: '#ffc97a', strength: 0.25 + 1.3 * raising.shine(this.ceremony!.time) });
    return lamps;
  }

  // ---- what a finger touched (points on the screen, from its top left) ----

  /** The room drawn under the finger, if any: only what is really drawn counts. */
  roomAt(x: number, y: number, camera: THREE.Camera): number | null {
    return this.#frame ? this.inside.roomAt(x, y, this.#frame, camera) : null;
  }
  onOpened(x: number, y: number): boolean {
    return !!this.#frame && this.inside.onOpenRoom(x, y, this.#frame);
  }
  /** Where each thing on the opened room's shelf is on the screen (for the scenes that play a finger). */
  giftsOnScreen(camera: THREE.Camera): { id: string; x: number; y: number }[] {
    return this.#frame ? this.inside.giftsOnScreen(this.#frame, camera) : [];
  }
  /** The thing on the shelf of the opened room under the finger (its id), if any. */
  giftAt(x: number, y: number, camera: THREE.Camera): string | null {
    return this.#frame ? this.inside.giftAt(x, y, this.#frame, camera) : null;
  }
  /** In the opened room: how many more of its things are in its chest than on its shelf, and where to say so. Null: none, or no room open. */
  chest(camera: THREE.Camera): { more: number; x: number; y: number } | null {
    const room = this.#frame && this.#rooms.find((r) => r.k === this.focus), more = (room?.gifts?.length ?? 0) - ROOM_SHELF;
    const at = room && more > 0 ? this.inside.chestAt(this.#frame!, camera) : null;
    return at && { more, ...at };
  }
  onDoor(x: number, y: number): boolean {
    return !!this.#frame && this.focus === null && this.inside.onDoor(x, y, this.#frame);
  }
  /** Whoever is asleep at home, and where over its head on the screen its Zs rise: in the whole tree, or its room opened. */
  sleepers(): { k: number; x: number; y: number }[] {
    const z = ease(this.#zoom);
    return this.#rooms.filter((r) => r.state === 'asleep' && r.grow > 0.9 && (this.focus === null ? z < 0.3 : this.focus === r.k && z > 0.7)).map((r) => ({ k: r.k, ...this.inside.overSleeper(r, this.#size.width, this.#size.height) }));
  }
  /** Where to write a room's name on the screen. */
  nameAt(k: number): { x: number; y: number; above: boolean } | null {
    const room = this.#rooms.find((r) => r.k === k);
    return room ? this.inside.nameAt(room, this.#size.width, this.#size.height, ease(this.#zoom)) : null;
  }

  // ---- the hand moves the view inside, as in the glade ----
  pan(dx: number, dy: number, atOnce = false): void {
    if (this.focus === null) this.inside.pan(dx, dy, atOnce);
  }
  zoomBy(by: number, at = { x: 0, y: 0 }): void {
    if (this.focus === null) this.inside.zoom(by, at);
  }
  fling(x: number, y: number, atOnce = false): void {
    if (this.focus === null) this.inside.fling(x, y, atOnce);
  }
  stop(): void {
    this.inside.stop();
  }
  past(left: number, right: number): void {
    this.inside.past(left, right);
  }
  /** Up to somebody who is to be looked at now. True once it stands in the middle (also if its room is open round it). */
  bringTo(middle: THREE.Vector3): boolean {
    if (this.focus !== null) {
      const room = roomAt(this.focus, this.#tree.rooms.length);
      if (Math.hypot(middle.x - room.x, middle.z - room.z) < TREE.room * 1.05) return this.#zoom > 0.95;
      this.close();
    }
    return this.inside.bringTo(middle, NEAR_TALL) && this.#zoom < 0.05;
  }
  /** As `pan`, on nobody's behalf, and whether a room is open or not. */
  nudge(dx: number, dy = 0): void {
    this.inside.pan(dx, dy);
  }
}

/** Where the door is in the world, for the glade's side: the hollow of the old tree. */
export const DOOR = { x: -2.8, y: 0.55, z: -2.05 } as const;
export { TREE };
