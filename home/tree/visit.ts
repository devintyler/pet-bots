// Going into the old tree and out again, on the game's page: what page.ts asks of the tree. The door in the glade is held
// briefly and swings open (also from "Its room" on a creature's card); inside, a tap on a room opens it, a tap anywhere on
// an opened room keeps it, a tap outside it closes it, and a tap on the door goes out. A tap on the fire names it.
// A creature carried to the door in the glade and held there takes you in with it, still in your hand, to see all the rooms
// (B22, I30): let go anywhere and it is in the tree there; held over its own room until the room glows (WELCOME), letting go
// puts it on its cushion. Held over the door at the bottom inside, a glow on the door grows (I29) and out it goes with you,
// as through the portal.
// The creatures inside are the game's own, on the game's stage: they walk in and out through the door as the world says.
// Whoever is seen in the flames (put down there, or walking) is scorched: the drawing shows it, the world has it jump out.
import * as THREE from 'three';
import type { Stage, Touch } from '../../shared/drawing.ts';
import type { Place, Spot } from '../../shared/place.ts';
import { CUSHION, TREE, cushionAt, doorInside, fireAt, flamesFor, inTree, roomAt } from '../../shared/tree.ts';
import type { RoomNow, TreeNow } from '../../shared/tree.ts';
import { TreeDoor } from './door.ts';
import { NameTags } from './names.ts';
import { TreeHome, hourOf } from './game.ts';
import type { Dweller, Gifts } from './game.ts';
import { TreeSound } from './sound.ts';

/** How long the door is held before it opens (the look page's, which the owner settled: round 4). */
const HOLD = 0.45;
/** How long it swings before the view goes in. */
const SWING = 0.3;
/** Where the names and lights over the rooms stand in the page: under everybody's bubbles (index.html). */
const signs = () => document.getElementById('tree-signs')!;

/**
 * The stage, with a cushion in each room: the stage takes a creature's height from the patch it stands on, so the place it
 * is given has a patch for each cushion, and whoever stands on a cushion in the tree is told to the stage as standing on
 * that patch. The world knows only the tree's floor (a cushion moves when the ring grows; the place never changes).
 */
export function onCushions(stage: Stage, rooms: () => readonly RoomNow[]): Stage & { cushionsMoved(): void } {
  let place: Place | null = null;
  const lift = (s: Spot): Spot => {
    if (s.patch !== TREE.area) return s;
    const n = rooms().length;
    for (let k = 0; k < n; k++) {
      const c = cushionAt(k, n);
      if (Math.hypot(s.x - c.x, s.z - c.z) < CUSHION.r * TREE.room) return { ...s, patch: `cushion-${k}` };
    }
    return s;
  };
  const withCushions = (p: Place): Place => {
    const n = rooms().length, floor = p.patches.find((q) => q.id === TREE.area);
    if (!floor || !n) return p;
    const ring = (x: number, z: number, r: number) => Array.from({ length: 12 }, (_, i) => ({ x: x + Math.cos((i / 12) * Math.PI * 2) * r, z: z + Math.sin((i / 12) * Math.PI * 2) * r }));
    const cushions = rooms().map((_, k) => {
      const c = cushionAt(k, n);
      return { id: `cushion-${k}`, height: floor.height + CUSHION.high, corners: ring(c.x, c.z, CUSHION.r * TREE.room) };
    });
    return { ...p, patches: [...p.patches, ...cushions] };
  };
  const extra = {
    place(p: Place) {
      place = p;
      stage.place(withCushions(p));
    },
    creature(now: Parameters<Stage['creature']>[0]) {
      stage.creature({ ...now, at: lift(now.at) });
    },
    act(act: Parameters<Stage['act']>[0]) {
      stage.act({ ...act, path: act.path.map(lift) });
    },
    // Let go of by your hand over its lit room, it comes down where the page says, at once (I30): on the cushion, so the
    // cushion's height too. Without this it landed on the floor at the cushion's place, which looks like just in front of it.
    release(id: string, speed: Parameters<Stage['release']>[1], at: Spot) {
      stage.release(id, speed, lift(at));
    },
    carry(id: string, point: Parameters<Stage['carry']>[1], over: Spot | null = null) {
      stage.carry(id, point, over && lift(over));
    },
    cushionsMoved() {
      if (place) stage.place(withCushions(place));
    },
  };
  return new Proxy(stage, {
    get(target, key) {
      if (key in extra) return extra[key as keyof typeof extra];
      const v = Reflect.get(target, key);
      return typeof v === 'function' ? v.bind(target) : v;
    },
    set(target, key, value) {
      return Reflect.set(target, key, value);
    },
  }) as Stage & { cushionsMoved(): void };
}

type Page = {
  canvas: HTMLCanvasElement;
  camera: THREE.PerspectiveCamera;
  /** Into the tree (`TREE.area`) or out to the glade, under the page's veil. */
  travel(area: string, to: { x: number; y?: number; far?: number }, then?: () => void): void;
  area(): string;
  names(who: string): Dweller | null;
  /** What the owner gave each one, kept in its room, and its card when one of them is tapped on a shelf (to take it back). */
  gifts: Gifts;
  showThing(id: string): void;
  game(): { audio: AudioContext; out: AudioNode } | null;
  /** The owner holds a creature: who, and where the finger is. */
  carrying(): { who: string; x: number; y: number } | null;
  goHome(who: string): void;
  /** What the hand holds has been carried out through the door: it goes on in the glade, at this depth. */
  through(z: number): void;
  /** Every creature on the stage, where it is, and a touch of the drawing's own. */
  creatures(): Iterable<string>;
  where(id: string): { middle: THREE.Vector3 } | null;
  touch(id: string, how: Touch, point: THREE.Vector3): void;
  /** Is a creature under this point of the screen? */
  onCreature(x: number, y: number): boolean;
  /** The owner tapped a room that waits to be opened (`ready`). */
  openRoom(who: string): void;
  /** The owner tapped the fire: its card, where it can be named. */
  nameFire(): void;
};

/** How long a creature is held over its own room before the room lights up for it (I31: 0.6 s still felt slow, with the
 * glow's fade on top; now 0.3 s and a 0.15 s fade in page.css), and over the door, in or out, before it goes through. */
const WELCOME = 0.3;
const OUT = 0.7;

export class TreeVisit {
  readonly home: TreeHome;
  readonly door = new TreeDoor();
  readonly sound: TreeSound;
  #p: Page;
  #held: { since: number; x: number; y: number } | null = null; // a finger on the door, outside
  #opening = -1; // seconds since the door began to swing
  #carried = 0; // seconds a creature has been held over the door
  #then: (() => void) | null = null;
  #armed = true; // carried in through the door, the door does not take it out again until the finger has left the door once
  #was = false;
  readonly #far: number; // how far the camera sees outside
  #over = { k: null as number | null, held: 0 }; // a creature held over its own room inside, and for how long
  #overSince = 0;
  #scorched = new Set<string>(); // in the flames just now: scorched once, until it is out of them

  constructor(p: Page, phone: boolean) {
    this.#p = p;
    this.#far = p.camera.far;
    this.home = new TreeHome(phone);
    this.sound = new TreeSound(p.game);
    const down = (e: PointerEvent) => {
      // A touch on a creature that sits in front of the door is the creature's (I27); the door around it still opens.
      if (!this.home.open || this.inside || p.carrying() || p.onCreature(e.clientX, e.clientY)) return;
      if (this.#onDoor(e.clientX, e.clientY)) this.#held = { since: performance.now(), x: e.clientX, y: e.clientY };
    };
    const up = () => (this.#held = null);
    p.canvas.addEventListener('pointerdown', down);
    p.canvas.addEventListener('pointermove', (e) => this.#held && Math.hypot(e.clientX - this.#held.x, e.clientY - this.#held.y) > 14 && up());
    for (const kind of ['pointerup', 'pointercancel', 'pointerleave'] as const) p.canvas.addEventListener(kind, up);
  }
  get inside(): boolean {
    return this.#p.area() === TREE.area;
  }
  /**
   * How much of a creature is seen: all, unless a room is opened (the rest of the tree goes black), when only whoever is in
   * that room stays; the others fade with their rooms, their bubbles too (page.ts).
   */
  seen(id: string): number {
    const open = this.inside ? this.home.opened : null, at = open && this.#p.where(id)?.middle;
    if (!open || !at) return 1;
    // Whose room it is is always seen (B28), wherever it is inside the tree: on its way to the room or out of it, by the
    // fire, at the door, in the dark round the room. Only once it is out in the glade is it not. The others only in the room.
    const room = this.home.rooms[open.k], m = roomAt(open.k, this.home.rooms.length);
    if (room?.who === id && inTree(at.x)) return 1;
    return Math.hypot(at.x - m.x, at.z - m.z) < TREE.room * 1.05 ? 1 : 1 - open.part;
  }
  /** The world's news. */
  news(tree: TreeNow | undefined): void {
    this.home.set(tree);
    this.door.rooms(this.home.rooms);
  }

  /** Is this point (from the page's top left) on the door in the glade? */
  #onDoor(x: number, y: number): boolean {
    const { camera, canvas } = this.#p, r = canvas.getBoundingClientRect();
    const m = TreeDoor.middle.clone().project(camera), top = TreeDoor.middle.clone().setY(TreeDoor.middle.y + TreeDoor.size.tall / 2).project(camera);
    const cx = r.left + ((m.x + 1) / 2) * r.width, cy = r.top + ((1 - m.y) / 2) * r.height, half = Math.abs(((m.y - top.y) / 2) * r.height);
    return Math.abs(x - cx) < Math.max(26, half * 0.85) && Math.abs(y - cy) < Math.max(30, half * 1.1);
  }

  /** Where the fire is on the screen (from the page's top left). */
  fireOnScreen(): { x: number; y: number } {
    const f = fireAt(this.home.rooms.length), { camera, canvas } = this.#p, r = canvas.getBoundingClientRect(), m = new THREE.Vector3(f.x, 0.35, f.z).project(camera);
    return { x: r.left + ((m.x + 1) / 2) * r.width, y: r.top + ((1 - m.y) / 2) * r.height };
  }
  /** Is this point (from the page's top left) on the fire, inside? */
  #onFire(x: number, y: number): boolean {
    const n = this.home.rooms.length, f = fireAt(n), { camera, canvas } = this.#p, r = canvas.getBoundingClientRect();
    const m = new THREE.Vector3(f.x, 0.35, f.z).project(camera), edge = new THREE.Vector3(f.x + flamesFor(n), 0.35, f.z).project(camera);
    const cx = r.left + ((m.x + 1) / 2) * r.width, cy = r.top + ((1 - m.y) / 2) * r.height, reach = Math.abs(((edge.x - m.x) / 2) * r.width);
    return Math.hypot(x - cx, y - cy) < Math.max(28, reach * 1.1);
  }
  /** Where a creature that is let go of now comes down instead of where it is seen: on its cushion, if its room is lit for it. */
  landing(who: string): Spot | null {
    const { k, held } = this.#over, n = this.home.rooms.length;
    if (!this.inside || k === null || held < WELCOME || this.home.roomOf(who) !== k) return null;
    const c = cushionAt(k, n);
    return { patch: TREE.area, x: Math.round(c.x * 1000) / 1000, z: Math.round(c.z * 1000) / 1000 };
  }

  /** Where things are on the screen (from the page's top left), for scripts that try the door and the rooms by hand. */
  onScreen(what: 'door' | number): { x: number; y: number } {
    const { camera, canvas } = this.#p, r = canvas.getBoundingClientRect(), n = this.home.rooms.length;
    const at = what === 'door' ? (this.inside ? new THREE.Vector3(TREE.x, 0.3, TREE.door - 0.3) : TreeDoor.middle.clone()) : (({ x, z }) => new THREE.Vector3(x, 0.3, z))(roomAt(what, n));
    const p = at.project(camera);
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  }
  /**
   * In: the door swings, the view goes in. `room`: and straight on to that room (from a creature's card). `holding`: a
   * creature is in your hand, and goes in with you, to the whole tree, still held.
   */
  goIn(room: number | null = null, holding = false): void {
    if (this.inside) {
      if (room !== null) this.home.openRoom(room);
      return;
    }
    if (this.#opening >= 0) return;
    this.#opening = 0;
    void this.sound.wake();
    this.sound.creak(SWING + 0.2);
    this.#then = () => {
      this.home.whole();
      if (room !== null) this.home.openRoom(room);
      if (!holding) return;
      this.#armed = false;
      this.#p.through(doorInside.z);
    };
  }
  /** Out to the glade, in front of the door; it shuts behind. `then`: once out (to go on somewhere else). */
  goOut(then?: () => void): void {
    if (!this.inside) return;
    this.home.close();
    this.#p.travel('glade', { x: TreeDoor.middle.x, y: 0.9, far: 8 }, () => {
      this.door.open = 1;
      this.sound.thud();
      then?.();
    });
  }

  /** Something here is meant for a finger that rests on it, or answers it: the door from outside; inside the door, the fire, a room. */
  takesHold(x: number, y: number): boolean {
    if (!this.inside) return !!this.#held || this.#opening >= 0 || this.#onDoor(x, y);
    const r = this.#p.canvas.getBoundingClientRect(), px = x - r.left, py = y - r.top;
    return this.home.focus !== null || this.home.onDoor(px, py) || this.#onFire(x, y) || this.home.roomAt(px, py, this.#p.camera) !== null;
  }
  /** A tap that nothing else took (hand.ts's scenery). True if it was the tree's. */
  tap(x: number, y: number): boolean {
    if (!this.inside) {
      if (this.#onDoor(x, y)) this.door.knock(); // a short tap only knocks, as on the hollow before (the world hears it); holding opens
      return false;
    }
    const r = this.#p.canvas.getBoundingClientRect(), px = x - r.left, py = y - r.top;
    if (this.home.focus !== null) {
      const gift = this.home.giftAt(px, py, this.#p.camera);
      if (gift) return this.#p.showThing(gift), true; // its card: what it is, from whom, and "Take back"
      if (!this.home.onOpened(px, py)) (this.home.close(), this.sound.turn(false));
      return true;
    }
    if (this.home.onDoor(px, py)) return this.goOut(), true;
    if (this.home.ceremony) return true; // a room is being opened: the view is its own, and only the door leads away
    if (this.#onFire(x, y)) return this.#p.nameFire(), true;
    const k = this.home.roomAt(px, py, this.#p.camera), waits = k !== null && this.home.rooms[k];
    if (waits && waits.ready !== undefined) return this.#p.openRoom(waits.who), true;
    if (k !== null) (this.home.openRoom(k), this.sound.turn(true));
    return true;
  }

  /** Every frame, before the picture is drawn. `hour` 0 to 24. */
  frame(seconds: number, now: number, hour: number, top: number, bottom = 0): void {
    const time = performance.now() / 1000;
    if (this.#held && performance.now() - this.#held.since > HOLD * 1000) {
      this.#held = null;
      this.goIn();
    } else if (this.#held) this.door.knock();
    if (this.#opening >= 0) {
      this.#opening += seconds;
      this.door.open = Math.min(1, this.#opening / SWING);
      if (this.#opening >= SWING) {
        this.#opening = -1;
        const then = this.#then;
        this.#then = null;
        this.#p.travel(TREE.area, { x: TREE.x, y: 1, far: 30 }, () => then?.());
      }
    } else if (!this.inside && this.door.open > 0) this.door.open = Math.max(0, this.door.open - seconds * 1.6); // it swings shut
    this.door.update(seconds, time);
    if (!this.inside) this.#carry(seconds);
    // in or out, by whatever way (the door, a tab at the edge, a creature carried in): the light, the fire's sound
    if (this.inside !== this.#was) {
      if (this.inside) this.home.inside.relight(); // showing an area puts out the light worked out for lamps
      else (this.home.close(), (this.#p.camera.far = this.#far), this.#p.camera.updateProjectionMatrix());
      void this.sound.wake();
      this.sound.place(this.inside ? 'inside' : 'outside', hourOf(hour));
      this.sound.fire(0, 1);
    }
    this.#was = this.inside;
    if (!this.inside) return void (this.#names.hide(), this.#chest.hide(), this.#zz.hide(), document.body.classList.contains('room-open') && document.body.classList.remove('room-open')); // the names are the tree's: out of it, by whatever way, they go
    this.#flames();
    void this.sound.wake(); // the game's sound may only now have had its first touch
    const { canvas } = this.#p;
    this.home.frame({ now, seconds, hour, width: canvas.clientWidth, height: canvas.clientHeight, top, bottom, names: this.#p.names, gifts: this.#p.gifts, pixels: canvas.height });
    this.home.aim(this.#p.camera);
    this.#carry(seconds); // inside, after the camera is aimed at the tree: what is under the finger is found with it
    this.#label();
  }
  /** The names of those who live here, on their rooms (as on the look page). */
  #names = new NameTags(signs);
  /** In an opened room whose shelf is full: how many more are in the chest, on a small tag over it. */
  #chest = new NameTags(signs, () => Object.assign(document.createElement('span'), { className: 'tree-name tree-chest' }));
  /** Zs rising over whoever sleeps at home, so that a sleeper reads from the whole tree on a phone too (page.css `.tree-zz`). */
  #zz = new NameTags(signs, () => Object.assign(document.createElement('span'), { className: 'tree-zz' }));
  #label(): void {
    const close = this.home.focus !== null && this.home.zoom > 0.5, zz = this.home.sleepers();
    if (document.body.classList.contains('room-open') !== close) document.body.classList.toggle('room-open', close);
    this.#zz.show(this.home.rooms.map((_, k) => {
      const z = zz.find((s) => s.k === k);
      return { text: z ? 'z' : '', at: z ? { x: z.x, y: z.y, above: true } : null };
    }));
    const chest = this.home.chest(this.#p.camera); // in the canvas's own pixels, as the names are
    this.#chest.show([{ text: chest ? `+${chest.more}` : '', at: chest && { x: chest.x, y: chest.y - 4, above: true } }]);
    const { rooms } = this.home;
    this.#names.show(
      rooms.map((r, k) => {
        const text = r.built ? (this.#p.names(r.who)?.name ?? '') : '';
        const shown = !!text && !this.home.ceremony && (this.home.focus === null ? this.home.zoom < 0.3 : this.home.focus === k && this.home.zoom > 0.7);
        return { text, at: shown ? this.home.nameAt(k) : null };
      }),
    );
  }
  /** Whoever is seen in the flames is scorched, once, until it is out of them again (with a little room, so it does not flicker). */
  #flames(): void {
    const n = this.home.rooms.length, f = fireAt(n), r = flamesFor(n), held = this.#p.carrying()?.who;
    if (!n) return;
    for (const id of this.#p.creatures()) {
      const w = id === held ? null : this.#p.where(id);
      const far = w ? Math.hypot(w.middle.x - f.x, w.middle.z - f.z) : Infinity;
      if (w && far < r && !this.#scorched.has(id)) {
        this.#scorched.add(id);
        this.#p.touch(id, 'scorch', w.middle);
      } else if (far > r + 0.35) this.#scorched.delete(id);
    }
  }
  /**
   * Inside, with a creature in the hand. Over its own room (built) for WELCOME, the room lights up for it, and letting go puts
   * it on its cushion (`landing`); other rooms do not. At the bottom over the door for OUT, out it goes with you, as at the
   * portal, and you go on carrying it in the glade.
   */
  #carryInside(c: { who: string; x: number; y: number }, seconds: number): void {
    const r = this.#p.canvas.getBoundingClientRect(), px = c.x - r.left, py = c.y - r.top;
    const k = this.home.roomOf(c.who), mine = k !== null && !!this.home.rooms[k]?.built && this.home.roomAt(px, py, this.#p.camera) === k;
    const was = this.#over.held >= WELCOME;
    // Counted in real time, not in frames: a slow phone draws fewer of them, and the hand is held as long all the same.
    const now = performance.now(), since = mine && this.#over.k === k ? this.#overSince : now;
    this.#overSince = since;
    this.#over = mine ? { k, held: (now - since) / 1000 } : { k: null, held: 0 };
    const lit = this.#over.held >= WELCOME;
    this.home.welcome(lit ? k : null);
    if (lit && !was) this.sound.turn(true); // a soft sound as it lights up
    this.#glow(lit ? k : null);
    const onDoor = this.home.onDoor(px, py);
    if (!onDoor) this.#armed = true;
    if (!onDoor || !this.#armed) return void ((this.#carried = 0), this.#doorGlow(0));
    this.#carried += seconds;
    this.#doorGlow(this.#carried / OUT);
    if (this.#carried < OUT) return;
    this.#carried = 0;
    this.#doorGlow(0);
    this.sound.creak(0.5);
    this.home.close();
    this.#p.travel('glade', { x: TreeDoor.middle.x, y: 0.9, far: 8 }, () => {
      this.door.open = 1;
      this.#p.through(TreeDoor.middle.z + 0.8);
    });
  }
  /**
   * A warm glow over a room that is lit for its creature (null: none). The room itself hardly changes by day when its lamp
   * comes on, so the light is shown over it on the screen, soft, and breathing a little.
   */
  #glowing: HTMLDivElement | null = null;
  #glow(k: number | null): void {
    if (k === null) return void this.#glowing?.classList.remove('on');
    const g = (this.#glowing ??= Object.assign(document.createElement('div'), { className: 'room-glow' }));
    if (!g.isConnected) signs().prepend(g); // under the names
    const { camera, canvas } = this.#p, r = canvas.getBoundingClientRect(), n = this.home.rooms.length, m = roomAt(k, n);
    const a = new THREE.Vector3(m.x, 0.6, m.z).project(camera), b = new THREE.Vector3(m.x + TREE.room, 0.6, m.z).project(camera);
    const size = Math.abs((b.x - a.x) / 2) * r.width * 2.6;
    Object.assign(g.style, { left: `${r.left + ((a.x + 1) / 2) * r.width - size / 2}px`, top: `${r.top + ((1 - a.y) / 2) * r.height - size / 2}px`, width: `${size}px`, height: `${size}px` });
    g.classList.add('on');
  }
  /**
   * A warm glow on the door inside while a creature is held over it, growing until it goes out (`part` 0 to 1; 0: none).
   * Drawn like the room's glow, over the picture.
   */
  #doorGlowing: HTMLDivElement | null = null;
  #doorGlow(part: number): void {
    if (part <= 0) return void this.#doorGlowing?.style.setProperty('opacity', '0');
    const g = (this.#doorGlowing ??= Object.assign(document.createElement('div'), { className: 'door-glow' }));
    if (!g.isConnected) signs().prepend(g); // under the names
    const { camera, canvas } = this.#p, r = canvas.getBoundingClientRect();
    const a = new THREE.Vector3(TREE.x, 0.85, TREE.door - 0.35).project(camera), b = new THREE.Vector3(TREE.x + 0.6, 0.85, TREE.door - 0.35).project(camera);
    const grown = Math.min(1, part), size = Math.abs((b.x - a.x) / 2) * r.width * (2 + grown * 4.5);
    Object.assign(g.style, { left: `${r.left + ((a.x + 1) / 2) * r.width - size / 2}px`, top: `${r.top + ((1 - a.y) / 2) * r.height - size / 2}px`, width: `${size}px`, height: `${size}px`, opacity: String(0.35 + grown * 0.65) });
  }
  /**
   * Held over the door in the glade for a moment, a creature takes you in with it, still in your hand (if its room is built;
   * otherwise it is set down at the foot of the tree and looks up at the door, as before).
   */
  #carry(seconds: number): void {
    const c = this.#p.carrying();
    if (c && this.inside) return this.#carryInside(c, seconds);
    if (this.#over.k !== null) (this.#over = { k: null, held: 0 }, this.home.welcome(null), this.#glow(null));
    this.#doorGlow(0);
    if (!c || this.inside || this.#opening >= 0 || !this.#onDoor(c.x, c.y)) return void (this.#carried = 0);
    this.#carried += seconds;
    this.door.knock();
    if (this.#carried < OUT) return;
    this.#carried = 0;
    const k = this.home.roomOf(c.who);
    if (k !== null && this.home.rooms[k]?.built) this.goIn(null, true);
    else this.#p.goHome(c.who);
  }
}
