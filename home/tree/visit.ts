// Going into the old tree and out again, on the game's page: what page.ts asks of the tree. The door in the glade is held
// briefly and swings open (also from "Its room" on a creature's card, and by holding a creature over it); inside, a tap on
// a room opens it, a tap anywhere on an opened room keeps it, a tap outside it closes it, and a tap on the door goes out.
// The creatures inside are the game's own, on the game's stage: they walk in and out through the door as the world says.
import * as THREE from 'three';
import type { Stage } from '../../shared/drawing.ts';
import type { Place, Spot } from '../../shared/place.ts';
import { CUSHION, TREE, cushionAt, roomAt } from '../../shared/tree.ts';
import type { RoomNow, TreeNow } from '../../shared/tree.ts';
import { TreeDoor } from './door.ts';
import { TreeHome, hourOf } from './game.ts';
import type { Dweller } from './game.ts';
import { TreeSound } from './sound.ts';

/** How long the door is held before it opens (the look page's, which the owner settled: round 4). */
const HOLD = 0.45;
/** How long it swings before the view goes in. */
const SWING = 0.3;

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
  game(): { audio: AudioContext; out: AudioNode } | null;
  /** The owner holds a creature: who, and where the finger is. */
  carrying(): { who: string; x: number; y: number } | null;
  goHome(who: string): void;
};

export class TreeVisit {
  readonly home: TreeHome;
  readonly door = new TreeDoor();
  readonly sound: TreeSound;
  #p: Page;
  #held: { since: number; x: number; y: number } | null = null; // a finger on the door, outside
  #opening = -1; // seconds since the door began to swing
  #carried = 0; // seconds a creature has been held over the door
  #then: (() => void) | null = null;
  #was = false;

  constructor(p: Page, phone: boolean) {
    this.#p = p;
    this.home = new TreeHome(phone);
    this.sound = new TreeSound(p.game);
    const down = (e: PointerEvent) => {
      if (!this.home.open || this.inside || p.carrying()) return;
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

  /** Where things are on the screen (from the page's top left), for scripts that try the door and the rooms by hand. */
  onScreen(what: 'door' | number): { x: number; y: number } {
    const { camera, canvas } = this.#p, r = canvas.getBoundingClientRect(), n = this.home.rooms.length;
    const at = what === 'door' ? (this.inside ? new THREE.Vector3(TREE.x, 0.3, TREE.door - 0.3) : TreeDoor.middle.clone()) : (({ x, z }) => new THREE.Vector3(x, 0.3, z))(roomAt(what, n));
    const p = at.project(camera);
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  }
  /** In: the door swings, the view goes in. `room`: and straight on to that room (from a creature's card). */
  goIn(room: number | null = null): void {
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
    };
  }
  /** Out to the glade, in front of the door; it shuts behind. */
  goOut(): void {
    if (!this.inside) return;
    this.home.close();
    this.#p.travel('glade', { x: TreeDoor.middle.x, y: 0.9, far: 8 }, () => {
      this.door.open = 1;
      this.sound.thud();
    });
  }

  /** A tap that nothing else took (hand.ts's scenery). True if it was the tree's. */
  tap(x: number, y: number): boolean {
    if (!this.inside) {
      if (this.#onDoor(x, y)) this.door.knock(); // a short tap only knocks, as on the hollow before (the world hears it); holding opens
      return false;
    }
    const r = this.#p.canvas.getBoundingClientRect(), px = x - r.left, py = y - r.top;
    if (this.home.focus !== null) {
      if (!this.home.onOpened(px, py)) (this.home.close(), this.sound.turn(false));
      return true;
    }
    if (this.home.onDoor(px, py)) return this.goOut(), true;
    const k = this.home.roomAt(px, py, this.#p.camera);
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
    this.#carry(seconds);
    // in or out, by whatever way (the door, a tab at the edge, a creature carried in): the light, the fire's sound
    if (this.inside !== this.#was) {
      if (this.inside) this.home.inside.relight(); // showing an area puts out the light worked out for lamps
      else this.home.close();
      void this.sound.wake();
      this.sound.place(this.inside ? 'inside' : 'outside', hourOf(hour));
      this.sound.fire(0, 1);
    }
    this.#was = this.inside;
    if (!this.inside) return;
    void this.sound.wake(); // the game's sound may only now have had its first touch
    const { canvas } = this.#p;
    this.home.frame({ now, seconds, hour, width: canvas.clientWidth, height: canvas.clientHeight, top, bottom, names: this.#p.names });
    this.home.aim(this.#p.camera);
    this.#label();
  }
  /**
   * The names of those who live here, on their rooms (as on the look page): plain labels over the picture, moved only when
   * they have moved, and written only when they change.
   */
  #names: HTMLElement[] = [];
  #label(): void {
    const rooms = this.inside ? this.home.rooms : [];
    while (this.#names.length < rooms.length) {
      const tag = document.createElement('span');
      tag.className = 'tree-name';
      this.#p.canvas.parentElement!.append(tag);
      this.#names.push(tag);
    }
    this.#names.forEach((tag, k) => {
      const r = rooms[k], text = r?.built ? (this.#p.names(r.who)?.name ?? '') : '';
      const shown = !!text && (this.home.focus === null ? this.home.zoom < 0.3 : this.home.focus === k && this.home.zoom > 0.7);
      const at = shown ? this.home.nameAt(k) : null;
      if (tag.hidden !== !at) tag.hidden = !at;
      if (!at) return;
      if (tag.textContent !== text) tag.textContent = text;
      const place = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, ${at.above ? '-100%' : '0'})`;
      if (tag.style.transform !== place) tag.style.transform = place;
    });
  }
  /** Held over the door for a moment, a creature goes in, and the view follows if its room is built. */
  #carry(seconds: number): void {
    const c = this.#p.carrying();
    if (!c || this.inside || !this.#onDoor(c.x, c.y)) return void (this.#carried = 0);
    this.#carried += seconds;
    this.door.knock();
    if (this.#carried < 0.7) return;
    this.#carried = 0;
    const k = this.home.roomOf(c.who);
    this.#p.goHome(c.who);
    if (k !== null) this.goIn(k);
  }
}
