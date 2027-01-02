// The inside of the old tree, built the way the glade is built: one three.js scene, lit by the game's own light
// (draw/ink/light.ts), seen through the game's own lens (home/lens.ts: depth, glow, the colours of the hour), with the
// creatures alive on the game's own stage. The large surfaces are worked out on the graphics card (surfaces.ts), the small
// things are drawings in the game's ink (pieces.ts).
//
// The world here: a room's radius is ROOM (in the game's units, where a middling creature is about one tall). The rooms
// stand round the fire against the trunk's wall, spread out, with the door in the gap towards the camera (+z); the trunk
// grows with the number of rooms. Everything lies a little back (Z0), so that the light worked out for the lamps
// (`bakeLamps`, which covers a fixed box) reaches all of it. The camera never turns sideways, only up and down, like the
// glade's; it can be moved and brought nearer with the glade's own gestures (tree.ts).
import * as THREE from 'three';
import { LIGHT, bakeLamps, colourOf, useLook } from '../../../draw/ink/index.ts';
import type { Drawing, HourLook } from '../../../draw/ink/index.ts';
import type { Heard } from '../../../shared/drawing.ts';
import type { CreatureRecord } from '../../../shared/creature.ts';
import { must } from '../../../shared/check.ts';
import { CreatureNow } from '../../../shared/messages.ts';
import type { Place } from '../../../shared/place.ts';
import { FeelSettings } from '../../../shared/settings.ts';
import { createStage } from '../../../draw/stage.ts';
import type { LivingStage } from '../../../draw/stage.ts';
import { Lens } from '../../lens.ts';
import * as big from '../../scenery/landmarks.ts';
import type { FireKind } from '../fires.ts';
import { PATTERNS } from '../look.ts';
import type { Rgb } from '../look.ts';
import type { Hour, Room } from '../paint.ts';
import { farSide, rimHeight, slotAngle } from '../ring.ts';
import * as piece from './pieces.ts';
import { PAPER, pictureOfYou } from './drawing-of-you.ts';
import { Outside } from './outside.ts';
import { STEPS } from '../../../shared/ceremony.ts';
import { ROOM_SHELF, TREE } from '../../../shared/tree.ts';
import type { ItemRecord } from '../../../shared/item.ts';
import { ItemDrawing } from '../../../draw/things/item.ts';
import { Raising } from './raising.ts';
import { PAINTED, FADE, FLAMES, TREE_AT, cutEdge, flames, glow, ringFloor, roomCap, roomFloor, roomPaint, roomWall, sparks, trunkWall, withTop, AROUND, woodAround } from './surfaces.ts';
import type { RoomPaint } from './surfaces.ts';

/** A room's radius in the game's units. */
export const ROOM = 0.95;
/** The creatures stand smaller than in the glade, so that a room has space round whoever lives in it. */
const FOLK = 0.58;
/** How high the top of a room's cushion is: whoever lives there sits and sleeps on it. */
const PILLOW = 0.3;
/** Where the cushion lies in its room, from the room's middle towards the front, in room radii; its creature stands on it. */
const CUSHION = { x: 0.04, z: 0.1 };
/** In the game, the shelf of two boards: how high its lower board is, in room radii, and how large it is drawn. */
const SHELF_LOW = 0.57;
const SHELF_SCALE = 0.85;
/** Where the shelf is from a room's middle, as an angle (its place in `#furnish`). */
const SHELF_ANGLE = Math.atan2(-0.7, 0.3);
/** Its drawing of you: how far round from the high side (an angle), how far out (room radii), how high its foot and how large it is. */
const YOU_LEFT = 0.68, YOU_OUT = 0.84, YOU_LOW = 0.92, YOU_SCALE = 0.95;
/** The half-height a thing on the shelf is drawn at, in the world's measure (a middling creature is about 1 tall): smaller ones keep their size. */
const GIFT_SIZE = 0.16;
/** Everything lies this far back, so that the light worked out for still lamps (a fixed box in light.ts) covers it. */
const Z0 = -1;
/** How far the camera looks down: the glade looks almost level; this is "a little higher", more on an upright phone. */
const SLANT = { wide: 27, upright: 35 };
const FOV = 26;
const SEGMENTS = 56; // round a room's wall
const EASE = 5; // how quickly the camera gets where it wants to be, as in the glade (home/eye.ts)
const SLOWS = 3; // a swipe loses its speed this quickly

/**
 * How far from the fire the rooms stand, in room radii, for so many rooms: against the trunk's wall, spread round with the
 * door in the gap. Few rooms stand nearer the fire, so that one room is not lost in a huge trunk; many stand as far apart
 * as they need, with a little space between each two.
 */
export const spreadFor = (rooms: number): number => Math.max(1.9 + 0.2 * rooms, ((rooms + 1) * 2.3) / (Math.PI * 2));
/** The trunk's inside, in room radii: the rooms stand against it. */
export const trunkFor = (rooms: number): number => spreadFor(rooms) + 1.12;

/**
 * `gifts`: in the game, what the owner gave its creature, in the order of the things (shared/tree.ts ROOM_SHELF): the first
 * ones stand on its shelf as the drawings they are in the glade, the rest are in the chest. Left out (the look page): the
 * shelf has its made-up little things.
 */
export type RoomIn = Room & {
  k: number; leaving: number | null; gifts?: readonly { id: string; record: ItemRecord }[];
  /** From eight hearts with you: its drawing of you, pinned to its wall (drawing-of-you.ts). Its id and record are the dice. */
  you?: { id: string; record: CreatureRecord };
  /** In the game, while it is opened (raising.ts): the time in the ceremony, in seconds as STEPS counts them. */
  raising?: number;
};
/** The kinds of flame to choose from on the page (round 5): each really different, see FLAMES in surfaces.ts. */
export const FIRE_STYLES = ['picture', 'round', 'tall', 'licking'] as const;
export type FireStyle = (typeof FIRE_STYLES)[number];
export type Frame = {
  rooms: RoomIn[]; ringR: number; count: number; hour: Hour; time: number; fireLevel: number; fire: FireKind; fireStyle?: FireStyle; pillow?: piece.PillowKind;
  focus: number; zoom: number; width: number; height: number; usable: number; top: number;
  /** In the game, while a room is opened: the view comes to these points (the world's), as far as `part` says (0 to 1), nearer by `near`, and then towards `middle`. */
  gather?: { points: THREE.Vector3[]; middle: THREE.Vector3; part: number; near: number };
  /** The picture's height in real pixels, for the small lights (raising.ts). */
  pixels?: number;
};

/** A colour of look.ts as the shaders here take it: as on a screen, 0 to 1 (surfaces.ts makes it linear). */
const rgb = (c: Rgb) => new THREE.Color(c[0] / 255, c[1] / 255, c[2] / 255);
const ease = (v: number) => (v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2);
const hexOf = (c: Rgb) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const clamp = (v: number, least: number, most: number) => Math.min(Math.max(v, least), most);
/** A wobble that never repeats: three slow waves that do not meet. 0 to 1. */
const wobble = (t: number, seed: number) => 0.5 + 0.22 * Math.sin(t * 1.7 + seed * 3.1) + 0.16 * Math.sin(t * 4.3 + seed * 1.3) + 0.12 * Math.sin(t * 9.7 + seed * 5.7);

/** The light inside, by the hour: no sun, a little daylight through the knothole by day, and the fire. */
const INSIDE: Record<Hour, HourLook> = {
  day: {
    sun: [0.35, 0.9, 0.25], sunColor: [0.62, 0.6, 0.52], sky: [0.36, 0.29, 0.24], ground: [0.2, 0.13, 0.08], fill: 0.2, rim: 0.9, mist: [0.1, 0.06, 0.04],
    skyTop: [0, 0, 0], skyLow: [0, 0, 0], skyGlow: [0, 0, 0], stars: 0, lamps: 1, warmth: 0.06, exposure: 1.05,
  },
  dusk: {
    sun: [0.35, 0.9, 0.25], sunColor: [0.55, 0.36, 0.3], sky: [0.28, 0.2, 0.18], ground: [0.16, 0.1, 0.07], fill: 0.15, rim: 1, mist: [0.08, 0.05, 0.04],
    skyTop: [0, 0, 0], skyLow: [0, 0, 0], skyGlow: [0, 0, 0], stars: 0, lamps: 1.1, warmth: 0.12, exposure: 1.08,
  },
  night: {
    sun: [0.35, 0.9, 0.25], sunColor: [0.1, 0.13, 0.24], sky: [0.1, 0.08, 0.1], ground: [0.05, 0.04, 0.04], fill: 0.07, rim: 1.1, mist: [0.04, 0.03, 0.03],
    skyTop: [0, 0, 0], skyLow: [0, 0, 0], skyGlow: [0, 0, 0], stars: 0, lamps: 1.2, warmth: 0.1, exposure: 1.05,
  },
};
/** The same light, for the game's scenery (home/tree/game.ts). */
export const INSIDE_LOOK: Readonly<Record<Hour, HourLook>> = INSIDE;
/** What a room's window shows: the glade's sky at that hour, small and far. */
const WINDOW_SKY: Record<Hour, THREE.Color> = { day: new THREE.Color(0.62, 0.82, 0.9), dusk: new THREE.Color(0.95, 0.55, 0.38), night: new THREE.Color(0.12, 0.17, 0.36) };

type Card = { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; drawing: Drawing };
type Room3 = {
  k: number;
  group: THREE.Group;
  floor: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  wall: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  cap: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  paint: RoomPaint;
  cards: Partial<Record<'pillow' | 'shelf' | 'chest' | 'tools' | 'hammer' | 'stand' | 'you' | `gift${number}`, Card>>;
  gifts: ({ id: string; size: number } | null)[]; // which thing stands in each place on the shelf now, for a finger
  keys: Record<string, string>; // what each card was drawn for, so that it is drawn again only when that changes
  shown: string; // the creature as it was last told to the stage
  /** On its way out through the door, or in from it and home; `fade` 0 to 1 as at the portal. */
  going: { way: 'out' | 'in'; since: number; fade: number } | null;
  heights: Float32Array; // of the wall, now
  raising: Raising | null; // while it is being opened
};
/** A view of one's own: moved and brought nearer by hand, on top of the view that shows the whole tree. */
type Own = { x: number; y: number; far: number };

/**
 * The same inside, in the game (home/tree/game.ts): the game has the renderer, the lens, the stage with the real creatures
 * and the camera. Everything here then hangs in `root`, made larger by 1 / FOLK so that the creatures keep their size, and
 * placed where the tree is in the world (shared/tree.ts) with its door always at the same spot. The light of the rooms is
 * worked out in the world's measure; the shaders draw their patterns in this file's (`TREE_AT` in surfaces.ts).
 */
export const GAME_SCALE = 1 / FOLK;
/**
 * Where place `i` on a game room's shelf is (its middle; the chest from ROOM_SHELF on), from the middle of the room's floor,
 * in the world's measure: what a creature puts away in its room flies there (I42). The same sums as `#furnish` below.
 */
export function shelfSpot(i: number): { x: number; y: number; z: number } {
  const s = ROOM, shelfAt = { x: 0.3, z: -0.7 }, w = 1 / FOLK;
  if (i >= ROOM_SHELF) return { x: -0.5 * s * w, y: 0.3 * s * w, z: -0.5 * s * w };
  const row = Math.floor(i / 4), col = i % 4, span = piece.SHELF_WIDE / 4;
  return {
    x: (shelfAt.x * s * 0.9 + (-piece.SHELF_WIDE / 2 + span * (col + 0.5)) * s * SHELF_SCALE) * w,
    y: (SHELF_LOW * s + piece.SHELF_ROWS[row] * s * SHELF_SCALE) * w + GIFT_SIZE,
    z: (shelfAt.z * s * 0.9 + 0.04 * s) * w,
  };
}

export class Inside3D {
  readonly canvas: HTMLCanvasElement;
  readonly gl!: THREE.WebGLRenderer;
  readonly lens!: Lens;
  /** In the game: everything of the tree, to be put into the game's scene. */
  readonly root = new THREE.Group();
  readonly game: boolean;
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 120);
  readonly scene = new THREE.Scene();
  #stage!: LivingStage;
  #bodies = new Map<string, THREE.Object3D>(); // each creature's drawing on the stage, to fade it
  #signs: THREE.Object3D[] = []; // the stage's signs over heads (a sleeper's z), which would float in the dark round a room seen close
  #records: CreatureRecord[] = [];
  #rooms = new Map<number, Room3>();
  #lows = new Map<string, number>(); // how far below its middle each thing on a shelf reaches (ItemDrawing.low)
  #hollow = new THREE.Group(); // the trunk and everything of it, a little back (Z0)
  #trunk: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  #floor: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;
  #cut = new THREE.Group();
  #fire = new THREE.Group();
  #flames: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  #fireCards: Card[] = [];
  #fireGlow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  #sparks: THREE.Points;
  #door = new THREE.Group();
  #doorCard: Card | null = null;
  #pool: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  #shaft: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  #around = new THREE.Mesh(new THREE.PlaneGeometry(90, 50), woodAround(1)); // the tree beyond its hollow, for whoever looks past the edge
  #dressing = new THREE.Group(); // what is on the trunk's wall
  #dressCards: Card[] = [];
  #baked = '';
  #bakedAt = 0;
  #pixels = 1;
  #aim = { target: new THREE.Vector3(0, 0.4, 0), far: 20, ready: false };
  #treeTarget = new THREE.Vector3(0, 0.4, 0); // what the whole tree is looked at by, before the hand has moved anything
  #own: { is: Own; wants: Own; coast: { x: number; y: number; atOnce: boolean } | null; focus: number } = { is: { x: 0, y: 0, far: 1 }, wants: { x: 0, y: 0, far: 1 }, coast: null, focus: -1 };
  #last = 0;
  #ready = false; // after the first moments: from then on, somebody who comes is seen to come
  #born = performance.now();
  #spread = 0; // how far the rooms stand from the fire now, in room radii (it follows spreadFor)
  #trunkR = 0; // the trunk's inside, in the game's units, as it was last built
  #wide = 1; // the screen's width over its height
  #treeFar = 20; // how far the camera is when it shows the whole tree
  readonly phone: boolean;
  #outside: Outside | null = null;

  constructor(canvas: HTMLCanvasElement | null, { phone, game = false }: { phone: boolean; game?: boolean }) {
    this.canvas = canvas!;
    this.phone = phone;
    this.game = game;
    this.#hollow.position.z = Z0;
    this.root.add(this.#hollow);
    this.#trunk = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 10, 72, 1, true), trunkWall(1, 10));
    this.#floor = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), ringFloor(1));
    this.#fireGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow(new THREE.Color(1, 0.45, 0.15)));
    this.#sparks = sparks(phone ? 10 : 14);
    this.#shaft = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow(new THREE.Color(0.75, 0.82, 0.8), 'beam'));
    this.#pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glow(new THREE.Color(1, 0.86, 0.6)));
    this.#shapes();
    this.#around.visible = false;
    if (game) {
      this.root.scale.setScalar(GAME_SCALE);
      return;
    }
    this.scene.add(this.root);
    this.gl = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; // the lens does the last step to the screen's colours itself
    this.lens = new Lens(this.gl, phone ? { points: 38 } : {});
    this.lens.fine = !phone;
    this.#stage = createStage({ renderer: this.gl });
    this.#stage.feel(must(FeelSettings, { turn: 'card' }, 'feel'));
    this.#stage.onSound = (heard) => {
      const at = this.#stage.where(heard.id)?.middle;
      if (!at || !this.onSound) return;
      const p = new THREE.Vector3(at.x * FOLK, at.y * FOLK, at.z * FOLK + Z0).project(this.camera);
      this.onSound(heard, { side: Math.max(-1, Math.min(1, p.x)), near: Math.max(0.3, Math.min(1, 1 - (p.z - 0.9) * 4)) });
    };
    this.#stage.group.scale.setScalar(FOLK); // their places are divided by the same, so they stand where they should
    this.#stage.group.position.z = Z0;
    this.#signs = this.#stage.group.children.slice(3, 5); // landing, ripples, shadows, then the signs (draw/stage.ts)
    this.scene.add(this.#stage.group);
  }
  /** The trunk's own wall, the floor and the cut edge: made for a radius of 1 and stretched to the trunk's size every frame. */
  #shapes(): void {
    this.#trunk.position.y = 5;
    this.#floor.material.uniforms.uZ.value = Z0;
    this.#hollow.add(this.#trunk, this.#floor, this.#cut, this.#fire, this.#door, this.#dressing, this.#shaft, this.#around);
  }

  /** The made-up creatures, as records; they are drawn by the stage. */
  creatures(records: CreatureRecord[]): void {
    this.#records = records;
  }
  /**
   * The ground for the stage: the floor, and on it a pillow in each room, a little higher, for whoever sleeps there. Laid
   * anew when the number of rooms changes, since the rooms then stand elsewhere.
   */
  #placedFor = -1;
  #placeFloor(rooms: number): void {
    this.#placedFor = rooms;
    const ring = (r: number, x = 0, z = 0, n = 24) => Array.from({ length: n }, (_, i) => ({ x: x + Math.cos((i / n) * Math.PI * 2) * r, z: z + Math.sin((i / n) * Math.PI * 2) * r }));
    const pillows = Array.from({ length: rooms }, (_, k) => {
      const m = this.middle({ angle: slotAngle(k, rooms) }, spreadFor(rooms));
      return { id: `pillow${k}`, height: PILLOW / FOLK, corners: ring((0.36 * ROOM) / FOLK, (m.x + CUSHION.x * ROOM) / FOLK, (m.z - Z0 + (CUSHION.z + 0.04) * ROOM) / FOLK, 10) };
    });
    const place = { id: 'tree', name: 'The old tree', patches: [{ id: 'floor', height: 0.035 / FOLK, corners: ring(14) }, ...pillows], joins: [], blocks: [], points: [{ id: 'middle', kind: 'open', at: { patch: 'floor', x: 0, z: 0 }, text: 'by the fire' }] } as unknown as Place;
    this.#stage.place(place);
  }

  // ------------------------------------------------------------------------------------------------------------ building

  #card(drawing: Drawing, parent: THREE.Object3D): Card {
    const mesh = new THREE.Mesh(drawing.mesh.geometry, drawing.mesh.material);
    parent.add(mesh);
    return { mesh, drawing };
  }
  #drop(card: Card | undefined): void {
    if (!card) return;
    card.mesh.removeFromParent();
    card.drawing.mesh.geometry.dispose();
    card.drawing.mesh.material.dispose();
  }

  /** The cut where the trunk was taken away towards you: its top, pale with rings, and its bark below. */
  #buildCut(): void {
    for (const o of [...this.#cut.children]) (o as THREE.Mesh).geometry.dispose();
    this.#cut.clear();
    const T = this.#trunkR, out = T + 0.42, steps = 48, top: number[] = [], side: number[] = [], index: number[] = [], sideIndex: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI, c = Math.cos(a), s = Math.sin(a);
      top.push(c * T, 0.005, s * T, c * out, 0.005, s * out);
      side.push(c * out, 0.005, s * out, c * out, -0.9, s * out);
      if (i < steps) {
        const j = i * 2;
        index.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
        sideIndex.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
      }
    }
    const make = (points: number[], idx: number[]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((points.length / 3) * 2).fill(0), 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    const m = cutEdge(T, out);
    m.uniforms.uZ.value = Z0;
    this.#cut.add(new THREE.Mesh(make(top, index), m), new THREE.Mesh(make(side, sideIndex), m));
  }

  /**
   * A small fire in a ring of stones: logs, low tongues of flame, a little glow, a few sparks. It grows a little with the
   * tree, mostly in width: a wider ring of more stones, and more tongues side by side.
   */
  #fireRooms = -1;
  #pillowKind: piece.PillowKind = 'round';
  #lastSlant = 0.5; // how far the camera looks down, for the flames' height
  #buildFire(rooms = 1): void {
    for (const c of this.#fireCards) this.#drop(c);
    this.#fireCards = [];
    for (const f of this.#flames) (f.removeFromParent(), f.geometry.dispose(), f.material.dispose());
    this.#fireRooms = rooms;
    const wide = Math.min(2, 1 + 0.09 * Math.max(0, rooms - 1));
    // taller with more rooms: in a small trunk the view is near and the room stands just behind the fire, which must not hide it
    const tall = 0.62 + 0.4 * Math.min(1, Math.max(0, rooms - 1) / 6);
    const add = (d: Drawing, x: number, z: number, y = 0, size = 1) => {
      const c = this.#card(d, this.#fire);
      c.mesh.position.set(x, y, z);
      c.mesh.scale.setScalar(size);
      this.#fireCards.push(c);
    };
    // the far stones first, so that the near ones lie over them
    const count = Math.round(11 * Math.sqrt(wide));
    const stones = Array.from({ length: count }, (_, i) => (i / count) * Math.PI * 2).sort((a, b) => Math.sin(a) - Math.sin(b));
    stones.forEach((a, i) => add(piece.stone(i + 3, 0.16 + (i % 3) * 0.02), Math.cos(a) * 0.48 * wide, Math.sin(a) * 0.36 * Math.sqrt(wide), 0, 1));
    // logs behind the flames and logs in front of their foot; a wider fire has more of them
    add(piece.logs(false), 0, -0.2, 0, 0.75 * Math.sqrt(wide)); // well behind the side flames: at the same depth the two fought (black speckles)
    add(piece.logs(true), 0, 0.2, -0.03, 0.72 * Math.sqrt(wide));
    if (wide > 1.3) add(piece.logs(true), 0.22 * (wide - 1), 0.12, 0, 0.7);
    // one big flame in the middle and a smaller one at each side, a little behind it and lower, so they never take the front
    // (round 4). The middle one fills most of the ring; they grow wider with the tree.
    const across = 0.48 * wide * 2; // the ring of stones, inside
    this.#flames = [
      // tucked behind the big one: nearer the middle, further back and lower than in round 4 (round 5)
      { x: -0.2 * wide, z: -0.1, y: 0, w: 0.46 * across, h: 0.66, seed: 2 },
      { x: 0.22 * wide, z: -0.09, y: 0, w: 0.44 * across, h: 0.6, seed: 3 },
      // the big one a little forward, sitting up on the logs so that its round foot shows
      { x: 0, z: 0.1, y: 0.17, w: 0.8 * across, h: 1.3, seed: 1 },
    ].map((f) => {
      const h = f.h * tall * 1.05, w = Math.min(f.w, h * 1.1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), flames());
      m.material.uniforms.uSeed.value = f.seed;
      m.material.uniforms.uAspect.value = w / h;
      m.position.set(f.x, f.y, f.z);
      m.renderOrder = f.z; // drawn back to front: the middle one last
      m.userData.x = m.position.x;
      this.#fire.add(m);
      return m;
    });
    this.#fireGlow.position.set(0, 0.3, -0.15); // behind the flames, so it does not wash their ink
    this.#fireGlow.scale.set(1.9 * wide, 1.4, 1);
    this.#sparks.position.set(0, 0.25, 0);
    this.#fire.add(this.#fireGlow, this.#sparks);
  }

  /** The door in the gap, and what is on the trunk's wall: a knothole high up with daylight, and roots hanging from the dark. */
  #dress(): void {
    for (const c of this.#dressCards) this.#drop(c);
    this.#dressCards = [];
    if (!this.#doorCard) {
      this.#doorCard = this.#card(piece.doorway(), this.#door);
      this.#pool.position.set(0, 0.02, -0.55);
      this.#pool.scale.set(1.6, 1, 1.6);
      this.#door.add(this.#pool);
    }
    const T = this.#trunkR - 0.05, back = -Math.PI / 2;
    const k = this.#card(piece.knothole(), this.#dressing);
    k.mesh.position.set(Math.cos(back + 0.02) * T, 2.4 + T * 0.55, Math.sin(back + 0.02) * T + 0.05);
    k.mesh.scale.setScalar(1.1);
    this.#dressCards.push(k);
    for (const [a, y, long] of [[back - 0.3, 7.2, 2.4], [back + 0.45, 7.5, 3.1], [back - 0.8, 7.4, 2.0], [back + 1.15, 7.1, 2.6]] as const) {
      const c = this.#card(big.vine(long, Math.round(y * 7)), this.#dressing);
      c.mesh.position.set(Math.cos(a) * (T - 0.15), y, Math.sin(a) * (T - 0.15) + 0.05);
      c.mesh.scale.set(1.25, -1.25, 1.25); // a vine hangs: drawn upright, turned over
      this.#dressCards.push(c);
    }
    this.#shaft.position.set(0.25, 1.6 + T * 0.25, Math.sin(back) * T * 0.6);
    this.#shaft.scale.set(2.2, 3 + T * 0.55, 1);
    this.#shaft.rotation.z = -0.22;
  }

  #room(k: number): Room3 {
    let r = this.#rooms.get(k);
    if (r) return r;
    const paint = roomPaint(k + 1);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(ROOM * 0.97, ROOM * 0.99, 0.07, SEGMENTS), roomFloor(paint));
    const count = (SEGMENTS + 1) * 2, index: number[] = [];
    for (let i = 0; i < SEGMENTS; i++) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    const strip = () => {
      const g = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['aTop', 1]] as const) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size), size));
      g.setIndex(index);
      return g;
    };
    const wall = new THREE.Mesh(strip(), withTop(roomWall(paint)));
    const cap = new THREE.Mesh(strip(), withTop(roomCap(paint)));
    wall.frustumCulled = cap.frustumCulled = false;
    const group = new THREE.Group().add(floor, wall, cap);
    this.root.add(group);
    r = { k, group, floor, wall, cap, paint, cards: {}, keys: {}, gifts: [], shown: '', going: null, heights: new Float32Array(SEGMENTS + 1), raising: null };
    this.#rooms.set(k, r);
    return r;
  }
  #dropRoom(r: Room3): void {
    for (const c of Object.values(r.cards)) this.#drop(c);
    r.raising?.dispose();
    r.group.removeFromParent();
    for (const m of [r.floor, r.wall, r.cap]) (m.geometry.dispose(), m.material.dispose());
    if (!this.game) this.#stage.gone(`c${r.k}`);
    this.#bodies.delete(`c${r.k}`);
    this.#rooms.delete(r.k);
  }

  // ------------------------------------------------------------------------------------------------------------ each frame

  /** Where the middle of a room is on the floor, in the game's units; `spread` in room radii (now, or where it is going). */
  middle(room: { angle: number }, spread = this.#spread): THREE.Vector3 {
    return new THREE.Vector3(Math.cos(room.angle) * spread * ROOM, 0, Math.sin(room.angle) * spread * ROOM + Z0);
  }

  /**
   * The wall of a room: a ring round its floor, as high as each point needs (ring.ts). In the ring it stands on the room's
   * outer side, against the trunk: high at the back, low at the front, so that nobody hides anybody. Close, it stands at
   * the far side from the camera, so that the room has its far wall whatever its place.
   */
  #shapeWall(r: Room3, room: RoomIn, zoom: number): void {
    const g = r.wall.geometry, pos = g.attributes.position.array as Float32Array, nor = g.attributes.normal.array as Float32Array, uv = g.attributes.uv.array as Float32Array, top = g.attributes.aTop.array as Float32Array;
    const far = farSide(room.angle, zoom), radius = ROOM * 0.985;
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS, a = far - Math.PI + t * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const h = rimHeight(a, room.angle, this.#spread, zoom) * room.grow;
      r.heights[i] = h;
      for (const [j, y] of [[0, 0.03], [1, h * ROOM]] as const) {
        const v = (i * 2 + j) * 3;
        pos[v] = c * radius; pos[v + 1] = y; pos[v + 2] = s * radius;
        nor[v] = -c; nor[v + 1] = 0; nor[v + 2] = -s; // facing the middle of the room
        uv[(i * 2 + j) * 2] = t * Math.PI * 2 * 0.985;
        uv[(i * 2 + j) * 2 + 1] = j ? h : 0.03 / ROOM;
        top[i * 2 + j] = h;
      }
    }
    for (const name of ['position', 'normal', 'uv', 'aTop']) g.attributes[name].needsUpdate = true;
    // the cap: a flat band along the top, as thick as the wall
    const k = r.cap.geometry.attributes, cp = k.position.array as Float32Array, cn = k.normal.array as Float32Array, cu = k.uv.array as Float32Array, ct = k.aTop.array as Float32Array;
    for (let i = 0; i <= SEGMENTS; i++) {
      const a = far - Math.PI + (i / SEGMENTS) * Math.PI * 2, h = r.heights[i];
      for (const [j, rad] of [[0, radius], [1, ROOM * 1.075]] as const) {
        const v = (i * 2 + j) * 3;
        cp[v] = Math.cos(a) * rad; cp[v + 1] = h * ROOM + 0.002; cp[v + 2] = Math.sin(a) * rad;
        cn[v] = 0; cn[v + 1] = 1; cn[v + 2] = 0;
        cu[(i * 2 + j) * 2] = (i / SEGMENTS) * Math.PI * 2; cu[(i * 2 + j) * 2 + 1] = j;
        ct[i * 2 + j] = h;
      }
    }
    for (const name of ['position', 'normal', 'uv', 'aTop']) k[name].needsUpdate = true;
    r.wall.material.uniforms.uWindow.value = Math.PI * 0.985;
  }

  /** The height of the wall in the direction (dx, dz) from the room's middle, in room radii. */
  #heightToward(r: Room3, room: RoomIn, dx: number, dz: number, zoom: number): number {
    const far = farSide(room.angle, zoom);
    let t = (Math.atan2(dz, dx) - (far - Math.PI)) / (Math.PI * 2);
    t -= Math.floor(t);
    return r.heights[Math.round(t * SEGMENTS)] / Math.max(room.grow, 0.01);
  }

  #paintRoom(r: Room3, room: RoomIn, hour: Hour, fade: number): void {
    const p = r.paint;
    p.uWall.value.copy(rgb(room.wall));
    p.uRug.value.copy(rgb(room.rug));
    p.uPattern.value = PATTERNS.indexOf(room.pattern);
    p.uWas.value = room.was ? PATTERNS.indexOf(room.was) : p.uPattern.value;
    p.uMix.value = room.mixing;
    p.uBuilt.value = room.state === 'building' ? 0 : 1;
    p.uLit.value = room.state === 'building' ? 0.35 : 0.55 + 0.45 * room.lit * (room.state === 'out' ? 0.8 : room.state === 'asleep' ? 0.62 : 1); // dimmer while it sleeps
    p.uGold.value = room.gold ? 1 : 0;
    p.uWinSky.value.copy(WINDOW_SKY[hour]);
    p.uFade.value = fade;
    p.uBloom.value = room.raising === undefined ? PAINTED : (r.raising?.bloom(room.raising) ?? PAINTED);
    p.uFloor.value = room.raising !== undefined && room.raising < STEPS.colours ? -1 : p.uBloom.value;
    p.uOpen.value = room.raising === undefined ? 0 : (r.raising?.open(room.raising) ?? 0);
    const f = r.floor.material.uniforms, C = this.middle(room);
    f.uMiddle.value.set(C.x, C.z);
    f.uSize.value = ROOM * Math.max(0.01, room.grow);
    f.uTurn.value = Math.atan2(-(C.z - Z0), -C.x); // the boards run towards the fire
    f.uTop.value = 0.035;
  }

  /** The small things of a room, drawn again only when what they show changes. A room being built has its tools lying on the floor. */
  #furnish(r: Room3, room: RoomIn, zoom: number, fade: number): void {
    const building = room.state === 'building';
    // While it is opened its things are made early, one after the other and not to be seen yet: making one takes a moment, and the
    // pop must not wait for three.
    const early = (from: number) => room.raising !== undefined && room.raising > from;
    const want = (name: keyof Room3['cards'], key: string | null, make: () => Drawing) => {
      if (r.keys[name] === (key ?? '')) return r.cards[name];
      this.#drop(r.cards[name]);
      delete r.cards[name];
      r.keys[name] = key ?? '';
      if (key === null) return undefined;
      return (r.cards[name] = this.#card(make(), r.group));
    };
    const kind = this.#pillowKind, pillow = want('pillow', (building && !early(-1)) || !room.pillow ? null : `${kind} ${hexOf(room.pillow.map((v) => Math.round(v / 12) * 12) as Rgb)}`, () => piece.pillow(colourOf(hexOf(room.pillow!)), kind));
    // a shelf on the wall where it is high enough behind; a chest in the left corner for what the shelf cannot hold
    const real = !!room.gifts; // real: in the game, with a wider shelf of two boards nearer the middle, so it is all inside the wall
    const shelfAt = real ? { x: 0.3, z: -0.7 } : { x: 0.5, z: -0.74 };
    const high = early(-9) || this.#heightToward(r, room, shelfAt.x, shelfAt.z, zoom) > 1.05;
    const shelf = want('shelf', (building && !early(-1.6)) || !high ? null : real ? 'shelves' : 'shelf', () => (real ? piece.shelves() : piece.shelf(r.k + 7)));
    const chest = want('chest', building && !early(-2.2) ? null : 'chest', () => piece.chest());
    const tools = want('tools', building ? 'tools' : null, () => piece.tools());
    const hammer = want('hammer', building ? 'hammer' : null, () => piece.hammer());
    const stand = want('stand', room.gold && !building ? 'stand' : null, () => piece.stand());
    const s = ROOM;
    // the cushion stands just behind its creature's feet, its top where they rest: about the creature's size
    pillow?.mesh.position.set(CUSHION.x * s, 0.0, CUSHION.z * s) && pillow.mesh.scale.set(s * 0.95, PILLOW / piece.PILLOW_TOP, s * 0.95);
    if (real) shelf?.mesh.position.set(shelfAt.x * s * 0.9, SHELF_LOW * s, shelfAt.z * s * 0.9) && shelf.mesh.scale.setScalar(s * SHELF_SCALE);
    else shelf?.mesh.position.set(shelfAt.x * s * 0.9, 0.88 * s, shelfAt.z * s * 0.9) && shelf.mesh.scale.setScalar(s * 0.85);
    // what the owner gave, on the shelf: bottom board first, left to right, each the drawing it is in the glade, made to fit
    r.gifts = [];
    for (let i = 0; i < ROOM_SHELF; i++) {
      const g = shelf && real ? room.gifts![i] : undefined;
      const card = want(`gift${i}`, g ? g.id : null, () => {
        const view = new ItemDrawing(g!.record);
        this.#lows.set(g!.id, view.low); // the drawing's middle is its origin: it stands that much higher
        return view.drawing;
      });
      r.gifts.push(card && g ? { id: g.id, size: g.record.size } : null);
      if (!card || !g) continue;
      const row = Math.floor(i / 4), col = i % 4, span = piece.SHELF_WIDE / 4;
      const fit = Math.min(1.3, GIFT_SIZE / Math.max(0.05, g.record.size));
      card.mesh.position.set(
        shelfAt.x * s * 0.9 + (-piece.SHELF_WIDE / 2 + span * (col + 0.5)) * s * SHELF_SCALE,
        SHELF_LOW * s + piece.SHELF_ROWS[row] * s * SHELF_SCALE + (this.#lows.get(g.id) ?? g.record.size) * FOLK * fit,
        shelfAt.z * s * 0.9 + 0.04 * s, // just in front of the boards
      );
      card.mesh.scale.setScalar(FOLK * fit); // a thing's record is in the world's measure; this is the tree's (1 / FOLK larger)
    }
    this.#hangYou(r, room, zoom, want);
    chest?.mesh.position.set(-0.5 * s, 0.035, -0.5 * s) && chest.mesh.scale.setScalar(s * 0.85);
    tools?.mesh.position.set(-0.15 * s, 0.035, 0.05 * s) && tools.mesh.scale.setScalar(s * 1.05);
    stand?.mesh.position.set(0.66 * s, 0.035, 0.05 * s) && stand.mesh.scale.setScalar(s * 0.95);
    if (hammer) {
      // it lies on the floor beside the planks
      hammer.mesh.position.set(0.42 * s, 0.05, 0.18 * s);
      hammer.mesh.scale.setScalar(s * 1.05);
      hammer.mesh.rotation.z = -1.45;
    }
    for (const c of Object.values(r.cards)) c!.mesh.material.uniforms.uFade.value = fade;
    if (r.raising && room.raising !== undefined) {
      // while it is opened: its tools are awake and somewhere else, and its things pop up one by one
      const awake = room.raising >= STEPS.wakes;
      for (const c of [tools, hammer]) if (c) c.mesh.visible = !awake;
      for (const [name, c] of Object.entries(r.cards)) {
        if (c === tools || c === hammer) continue;
        const { wide, high } = r.raising.thing(name, room.raising);
        c!.mesh.scale.multiply(new THREE.Vector3(wide || 0.001, high || 0.001, wide || 0.001));
      }
    }
  }
  /** The opening of a room, made when it begins and let go of when it is over. */
  #raise(r: Room3, room: RoomIn, C: THREE.Vector3, fade: number, pixels: number): void {
    if (room.raising === undefined) {
      if (r.raising) (r.raising.dispose(), (r.raising = null));
      return;
    }
    if (!r.raising) {
      r.raising = new Raising({ angle: room.angle, spread: this.#spread, size: ROOM, fire: { x: -C.x, y: 0.5 * ROOM, z: Z0 - C.z } });
      this.root.add(r.raising.group, r.raising.air);
    }
    for (const g of [r.raising.group, r.raising.air]) g.position.copy(C);
    r.raising.update(room.raising, (pixels / 2) * (this.game ? GAME_SCALE : 1), fade);
    const { wide, high } = r.raising.squash(room.raising);
    r.group.scale.set(room.grow * wide, room.grow * high, room.grow * Math.min(1, wide));
  }
  /** The opening of room `k`, while it goes on: what happens when, and where things are (home/ceremony/play.ts). */
  raising(k: number): Raising | null {
    return this.#rooms.get(k)?.raising ?? null;
  }
  /** A point of room `k`, in the room's own measure (raising.ts), in the world. */
  inRoom(k: number, { x, y, z }: { x: number; y: number; z: number }): THREE.Vector3 | null {
    const r = this.#rooms.get(k);
    return r ? this.root.localToWorld(r.group.position.clone().add(new THREE.Vector3(x, y, z))) : null;
  }

  /**
   * Its drawing of you (eight hearts), pinned to its wall: on the high side, a little to the left of the middle, so that it
   * hangs clear of the shelf (to the right) and above the chest (on the floor, left). In the whole tree the high side is
   * the room's outer one, so the paper is seen there too, light against the wall; opened, it is the back wall. Only where the
   * wall is high enough to hold all of it.
   */
  #hangYou(r: Room3, room: RoomIn, zoom: number, want: (name: 'you', key: string | null, make: () => Drawing) => Card | undefined): void {
    // beside the highest point, on whichever side is farther from the shelf (opened: to the left); in the whole tree
    // nearer that point, where the wall is high all along the paper
    const s = ROOM, you = room.you, far = farSide(room.angle, zoom), off = YOU_LEFT * (0.4 + 0.6 * zoom);
    const fromShelf = (b: number) => Math.abs(Math.atan2(Math.sin(b - SHELF_ANGLE), Math.cos(b - SHELF_ANGLE)));
    const a = fromShelf(far - off) >= fromShelf(far + off) ? far - off : far + off;
    const dx = Math.cos(a) * YOU_OUT, dz = Math.sin(a) * YOU_OUT, half = (PAPER.wide / 2) * YOU_SCALE / YOU_OUT; // the paper's half-width, as an angle
    // the wall behind its middle holds all of it; behind its edges most of it (a curved wall drops a little to the sides)
    const wall = (b: number) => this.#heightToward(r, room, Math.cos(b), Math.sin(b), zoom), tall = PAPER.high * YOU_SCALE;
    const shows = !!you && room.state !== 'building' && wall(a) > YOU_LOW + tall + 0.08 && Math.min(wall(a - half), wall(a + half)) > YOU_LOW + tall * 0.75;
    const card = want('you', shows ? `${you!.id} ${you!.record.colors.main} ${you!.record.colors.accent} ${you!.record.colors.second}` : null, () => pictureOfYou(you!.id, you!.record));
    // a little in front of the wall, as paper is: the wall is drawn at 0.985 of the radius
    card?.mesh.position.set(dx * s, YOU_LOW * s, dz * s + 0.02 * s) && card.mesh.scale.setScalar(s * YOU_SCALE);
  }

  /** Somebody comes home: called when it has walked from the door to its room. The page has it say something. */
  onHome: ((k: number, id: string) => void) | null = null;
  /** What the stage hears somebody do, with where it is on the screen: for the page's sound. */
  onSound: ((heard: Heard, from: { side: number; near: number }) => void) | null = null;

  /** Where the door is, as the stage counts (its units are divided by FOLK, and it lies back by Z0 as the rest). */
  #doorSpot(): { x: number; z: number } {
    return { x: 0, z: (this.#trunkR - 0.45) / FOLK };
  }
  #tell(id: string, record: CreatureRecord, at: { x: number; z: number }, stance: 'stand' | 'sleep', patch = 'floor'): void {
    const now = must(CreatureNow, { id, record, at: { patch, ...at }, facing: at.x > 0.05 ? 'left' : 'right', feel: 'calm', stance }, 'creature');
    const before = new Set(this.#stage.group.children);
    this.#stage.creature(now);
    for (const c of this.#stage.group.children) if (!before.has(c) && c instanceof THREE.Group) this.#bodies.set(id, c);
  }
  /**
   * Who stands in which room, how, and facing the fire; told to the stage only when that changes. Somebody who goes out
   * walks to the door and fades there, as at the portal; somebody who comes back appears in the door and walks home.
   */
  #people(r: Room3, room: RoomIn, final: THREE.Vector3, slot: number): void {
    const record = this.#records[room.k], id = `c${room.k}`;
    const here = room.leaving === null && room.grow > 0.6 && !!record && (room.state === 'awake' || room.state === 'asleep');
    const home = { x: (final.x + CUSHION.x * ROOM) / FOLK, z: (final.z - Z0 + (CUSHION.z + 0.04) * ROOM) / FOLK }; // on its cushion, awake or asleep
    const key = here ? `${room.state} ${home.x.toFixed(2)} ${home.z.toFixed(2)}` : '';
    const now = performance.now() / 1000, door = this.#doorSpot();
    const g = r.going;
    // on the way: out to the door and fading there, or in from it
    if (g?.way === 'out') {
      const at = this.#stage.where(id)?.middle, there = !at || Math.hypot(at.x - door.x, at.z - door.z) < 0.6 / FOLK || now - g.since > 9;
      if (there) g.fade = Math.max(0, g.fade - 0.04);
      if (g.fade <= 0) {
        // hidden first: the stage lets a creature that is still shown walk off by itself, at full strength, which was the
        // second going the owner saw (round 5); one that is hidden it simply takes away
        const body = this.#bodies.get(id);
        if (body) body.visible = false;
        this.#stage.gone(id);
        this.#bodies.delete(id);
        r.going = null;
      }
      if (key === '') return;
    }
    if (g?.way === 'in') {
      g.fade = Math.min(1, g.fade + 0.04);
      const at = this.#stage.where(id)?.middle;
      if (now - g.since > 0.5 && r.shown !== key) {
        r.shown = key;
        this.#tell(id, record, home, 'stand', `pillow${slot}`); // and now home, onto its cushion
      }
      if (now - g.since > 1 && at && Math.hypot(at.x - home.x, at.z - home.z) < 0.35 / FOLK) {
        r.going = null;
        this.onHome?.(room.k, id);
      }
      return;
    }
    if (key === r.shown) return;
    const was = r.shown;
    r.shown = key;
    if (!here) {
      // gone out: it walks to the door
      if (was && room.state === 'out' && room.leaving === null) {
        this.#tell(id, record, door, 'stand');
        r.going = { way: 'out', since: now, fade: 1 };
      } else if (was) {
        this.#stage.gone(id);
        this.#bodies.delete(id);
      }
      return;
    }
    if (!was && this.#ready && room.state === 'awake') {
      // come back: it appears in the door, faint at first, and walks home
      this.#tell(id, record, door, 'stand');
      r.going = { way: 'in', since: now, fade: 0 };
      r.shown = '';
      return;
    }
    this.#tell(id, record, home, room.state === 'asleep' ? 'sleep' : 'stand', `pillow${slot}`);
  }
  /** For the scripts that watch comings and goings: every creature's body on the stage, where it is and how faded. */
  probe(): { x: number; z: number; visible: boolean; fade: number; known: string }[] {
    return this.#stage.group.children.filter((c): c is THREE.Group => c instanceof THREE.Group).map((g) => {
      let fade = -1;
      g.traverse((o) => {
        const u = ((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms?.uFade;
        if (u && fade < 0) fade = u.value;
      });
      const known = [...this.#bodies].find(([, b]) => b === g)?.[0] ?? '';
      return { x: g.position.x, z: g.position.z, visible: g.visible, fade, known };
    });
  }
  /** Fades a creature as the game fades one (its pixels thin out), on top of what the stage itself does with it. */
  #fadeBody(id: string, fade: number): void {
    const body = this.#bodies.get(id);
    if (!body) return;
    body.visible = fade > 0.03; // gone altogether at the end: a glowing heart does not fade with the rest
    if (fade >= 1) return;
    const seen = new Set<unknown>();
    body.traverse((o) => {
      const u = ((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms?.uFade;
      if (u && !seen.has(u)) (seen.add(u), (u.value *= fade));
    });
  }

  /** The light of the lamps is worked out again at the next frame (the game's scenery puts it out on showing an area). */
  relight(): void {
    this.#baked = '';
  }
  /**
   * Lamps that stand still are worked out once (light.ts); again only when one changes, and not more than four times a
   * second. There is no lamp to be seen in a room: each lived-in room has a soft warm light of its own, so that it is
   * not lost in the dark at night; and daylight falls in at the door.
   */
  #bake(frame: Frame): void {
    const lamps = frame.rooms.filter((r) => r.leaving === null && r.grow > 0.5).map((room) => {
      const C = this.middle(room), much = room.state === 'building' ? 0.06 : (room.state === 'out' ? 0.14 : room.state === 'asleep' ? 0.2 : 0.32) * (this.game ? Math.round(room.lit) : room.lit); // in the game the light is worked out once as it lights up, not at every step (a phone would stutter)
      return { x: C.x, y: 1.25 * ROOM, z: C.z + 0.2 * ROOM, reach: 2.3 * ROOM, color: [1.0, 0.82, 0.6].map((c) => c * much * (room.gold ? 1.3 : 1)) };
    });
    const door = { day: [1.1, 1.0, 0.85], dusk: [1.0, 0.6, 0.4], night: [0.25, 0.3, 0.55] }[frame.hour];
    lamps.push({ x: 0, y: 0.5, z: this.#trunkR + Z0 - 0.3, reach: 2.2, color: door.map((v) => v * 0.8) });
    const key = JSON.stringify(lamps.map((l) => [l.x.toFixed(1), l.z.toFixed(1), l.reach.toFixed(1), ...Array.from(l.color, (c) => c.toFixed(2))]));
    if (key === this.#baked || performance.now() - this.#bakedAt < 250) return;
    this.#baked = key;
    this.#bakedAt = performance.now();
    if (!this.game) return bakeLamps(lamps, 0);
    const S = GAME_SCALE, z0 = this.root.position.z;
    bakeLamps(lamps.map((l) => ({ ...l, x: TREE.x + l.x * S, y: l.y * S, z: z0 + l.z * S, reach: l.reach * S })), TREE.x, { z: TREE.door - 21, deep: 23 });
  }

  /**
   * The camera that shows these points as large as the space between the hint and the buttons allows. When the width
   * decides (an upright phone), they sit low, with the trunk rising above; otherwise in the middle.
   */
  #fitTo(points: THREE.Vector3[], frame: Frame, slant: number, margin = 0.95): { target: THREE.Vector3; far: number } {
    const { width, height, usable, top } = frame;
    const cam = this.camera, look = new THREE.Vector3(0, -Math.sin(slant), -Math.cos(slant));
    const target = points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).multiplyScalar(1 / points.length);
    let far = 22;
    const want = { left: -margin, right: margin, low: -1 + (2 * (height - usable + 6)) / height, high: 1 - (2 * top) / height };
    const tanY = Math.tan((FOV * Math.PI) / 360), aspect = width / height;
    for (let step = 0; step < 7; step++) {
      cam.position.copy(target).addScaledVector(look, -far);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      cam.projectionMatrix.makePerspective(-tanY * aspect * cam.near, tanY * aspect * cam.near, tanY * cam.near, -tanY * cam.near, cam.near, cam.far);
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      let [l, r, b, t] = [9, -9, 9, -9];
      for (const p of points) {
        const q = p.clone().project(cam);
        [l, r, b, t] = [Math.min(l, q.x), Math.max(r, q.x), Math.min(b, q.y), Math.max(t, q.y)];
      }
      const byWidth = (r - l) / (want.right - want.left), byHeight = (t - b) / (want.high - want.low);
      const low = byWidth > byHeight ? b - want.low : (b + t) / 2 - (want.low + want.high) / 2;
      const dx = ((l + r) / 2 - (want.left + want.right) / 2) * far * tanY * aspect, dy = low * far * tanY;
      const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      target.addScaledVector(right, dx).addScaledVector(up, dy);
      far *= Math.max(byWidth, byHeight);
    }
    return { target, far };
  }
  /** The whole tree: its floor from wall to wall, the cut edge in front, the rooms at the back with their names over them. */
  #fitTree(frame: Frame, slant: number): { target: THREE.Vector3; far: number } {
    const T = this.#trunkR, points: THREE.Vector3[] = [];
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(a) * T, 0, Math.sin(a) * T + Z0));
    }
    const S = this.#spread * ROOM;
    for (const a of [-Math.PI / 2, -Math.PI / 2 - 0.7, -Math.PI / 2 + 0.7]) points.push(new THREE.Vector3(Math.cos(a) * S, 2.5 * ROOM, Math.sin(a) * S + Z0));
    points.push(new THREE.Vector3(0, -0.3, T + 0.42 + Z0));
    return this.#fitTo(points, frame, slant, 0.99);
  }
  /** One room close: all of it in the picture, floor, walls and what is on them, as large as it can be. */
  #fitRoom(frame: Frame, room: RoomIn, slant: number): { target: THREE.Vector3; far: number } {
    return this.#fitTo(this.#outline(room), frame, slant, 0.92);
  }
  /** A room's outline: the edge of its floor, the top of its wall all round, and its name over the far side. */
  #outline(room: RoomIn): THREE.Vector3[] {
    const C = this.middle(room), points: THREE.Vector3[] = [];
    for (let i = 0; i <= SEGMENTS; i += 2) {
      const a = farSide(room.angle, 1) - Math.PI + (i / SEGMENTS) * Math.PI * 2, h = rimHeight(a, room.angle, this.#spread, 1);
      const p = new THREE.Vector3(C.x + Math.cos(a) * ROOM * 1.08, 0, C.z + Math.sin(a) * ROOM * 1.08);
      points.push(p, p.clone().setY(h * ROOM + 0.05));
    }
    const far = farSide(room.angle, 1); // and room for its name over it
    points.push(new THREE.Vector3(C.x + Math.cos(far) * 0.9 * ROOM, (rimHeight(far, room.angle, this.#spread, 1) + 0.45) * ROOM, C.z + Math.sin(far) * 0.9 * ROOM));
    return points;
  }
  /**
   * Is this point on the opened room, anywhere it is drawn: inside the outline it is fitted to on the screen, a little
   * larger. Used only while a room is open, where every tap on it keeps it open and only a tap on the black leaves; asking
   * the room's shapes (`roomAt`) left the air above its low walls, near the top, as "outside".
   */
  onOpenRoom(x: number, y: number, frame: Frame): boolean {
    const room = frame.rooms.find((r) => r.k === frame.focus);
    if (!room) return false;
    const hull = convexHull(this.#outline(room).map((p) => this.screen(p, frame.width, frame.height)));
    const mid = hull.reduce((m, p) => ({ x: m.x + p.x / hull.length, y: m.y + p.y / hull.length }), { x: 0, y: 0 });
    const MARGIN = 16; // points: a finger that lands just on the edge is still on the room
    const grown = hull.map((p) => {
      const d = Math.hypot(p.x - mid.x, p.y - mid.y) || 1;
      return { x: p.x + ((p.x - mid.x) / d) * MARGIN, y: p.y + ((p.y - mid.y) / d) * MARGIN };
    });
    return grown.every((a, i) => {
      const b = grown[(i + 1) % grown.length];
      return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) >= 0;
    });
  }

  /**
   * How far the camera looks down. A little higher than the glade; on an upright phone, where the width decides how large the
   * tree can be, a big one is looked at from higher still, so that it uses the height instead of leaving it to bare wood.
   */
  #slantFor(frame: Frame): number {
    const upright = frame.width < frame.height * 0.8;
    const degrees = upright ? SLANT.upright + 6 * Math.min(1, Math.max(0, (frame.count - 3) / 8)) : SLANT.wide;
    return (degrees * Math.PI) / 180;
  }

  // ------------------------------------------------------------------------------------------------------------ by hand

  /**
   * The hand has moved the picture by a part of the screen's height, as in the glade (home/eye.ts). `atOnce` for a finger,
   * which expects the floor to stay under it; the mouse glides.
   */
  pan(dx: number, dy: number, atOnce = false): void {
    const o = this.#own, tall = 2 * this.#treeFar * o.wants.far * Math.tan((FOV * Math.PI) / 360);
    o.wants.x -= dx * tall;
    o.wants.y += dy * tall;
    this.#keepOwn();
    if (atOnce) [o.is.x, o.is.y] = [o.wants.x, o.wants.y];
  }
  #past = { left: 0, right: 0 };
  /** One may look so much farther than the tree goes, as parts of the screen: a panel covers that much (home/beside.ts). */
  past(left: number, right: number): void {
    if (Math.abs(left - this.#past.left) + Math.abs(right - this.#past.right) < 1e-3) return;
    this.#past = { left, right };
    this.#keepOwn();
  }
  /** The whole tree again, at once: for coming in through the door. */
  whole(): void {
    this.#own.is = { x: 0, y: 0, far: 1 };
    this.#own.wants = { x: 0, y: 0, far: 1 };
    this.#own.coast = null;
    this.#aim.ready = false;
  }
  /**
   * Let go in motion: the view glides on. It moves as the drag did: a finger's drag put the view under the finger at once,
   * and so does its glide; the mouse's drag eased behind, and its glide eases too. Snapping it to where it wants to be at
   * the first step of the glide was the jump the owner saw on letting go of a mouse drag (round 4).
   */
  fling(x: number, y: number, atOnce = false): void {
    this.#own.coast = { x, y, atOnce };
  }
  stop(): void {
    this.#own.coast = null;
  }
  /** Comes nearer (`by` below 1) or goes back; what is under the fingers stays there: `at` from -0.5 to 0.5, up positive. */
  zoom(by: number, at = { x: 0, y: 0 }): void {
    const o = this.#own, tanY = Math.tan((FOV * Math.PI) / 360), whole = this.#treeFar;
    const before = 2 * whole * o.wants.far * tanY;
    o.wants.far = clamp(o.wants.far * by, 0.28, 1);
    const less = before - 2 * whole * o.wants.far * tanY;
    o.wants.x += at.x * this.#wide * less;
    o.wants.y += at.y * less;
    this.#keepOwn();
  }
  /**
   * Brings a point of the world into the middle, with `tall` of the world's height round it, or what is seen now if that is less. True
   * once it is there. To be called again and again on the way: whoever stands there may walk.
   */
  bringTo(point: THREE.Vector3, tall: number): boolean {
    const o = this.#own, slant = this.#lastSlant, from = this.root.worldToLocal(point.clone()).sub(this.#treeTarget);
    const far = tall / GAME_SCALE / (2 * this.#treeFar * Math.tan((FOV * Math.PI) / 360));
    o.coast = null;
    o.wants = { x: from.x, y: from.y * Math.cos(slant) - from.z * Math.sin(slant), far: clamp(Math.min(far, o.wants.far), 0.28, 1) }; // along the picture's own right and up (draw)
    this.#keepOwn();
    return Math.hypot(o.is.x - o.wants.x, o.is.y - o.wants.y) * GAME_SCALE < 0.3 && Math.abs(o.is.far / o.wants.far - 1) < 0.08;
  }
  /**
   * Moved only as far as the tree goes, as home/eye.ts keeps the glade's view inside the place: a little of what lies beyond
   * may be seen (SPARE), and when the whole width fits it stays in the middle. Only `wants` is kept in; the view eases there.
   */
  #keepOwn(): void {
    const o = this.#own.wants, tanY = Math.tan((FOV * Math.PI) / 360), whole = 2 * this.#treeFar * tanY, tall = whole * o.far;
    const halfW = (tall * this.#wide) / 2, halfH = tall / 2, SPARE = 0.4;
    const roomX = Math.max(0, this.#trunkR + SPARE - halfW), roomY = Math.max(0, whole / 2 + SPARE - halfH);
    o.x = clamp(o.x, -roomX - this.#past.left * 2 * halfW, roomX + this.#past.right * 2 * halfW);
    o.y = clamp(o.y, -roomY, roomY);
  }
  #moveOwn(seconds: number): void {
    const o = this.#own, t = Math.min(seconds, 0.1);
    if (o.coast) {
      this.pan(o.coast.x * t, o.coast.y * t, o.coast.atOnce);
      o.coast.x *= Math.exp(-SLOWS * t);
      o.coast.y *= Math.exp(-SLOWS * t);
      if (Math.hypot(o.coast.x, o.coast.y) < 0.02) o.coast = null;
    }
    const part = 1 - Math.exp(-t * EASE);
    for (const k of ['x', 'y', 'far'] as const) o.is[k] += (o.wants[k] - o.is[k]) * part;
  }

  // ------------------------------------------------------------------------------------------------------------ outside

  /** The glade's side of the tree, with the door: made when first shown. */
  drawOutside(o: Omit<Parameters<Outside['draw']>[2], 'rooms'> & { rooms: RoomIn[] }): void {
    this.#size(o.width, o.height);
    this.#outside ??= new Outside();
    this.#baked = ''; // the inside's lamps have to be worked out again when it is shown
    this.#outside.draw(this.gl, this.lens, o);
  }
  /** While another look is shown inside: the lens's pictures are let go (they are made again when it draws). */
  rest(): void {
    this.lens.release();
  }
  doorRect(width: number, height: number): { x: number; y: number; w: number; h: number } | null {
    return this.#outside?.doorRect(width, height) ?? null;
  }
  #size(width: number, height: number): void {
    const pixels = Math.min(devicePixelRatio || 1, 2); // a phone gets at most two pixels to a point
    if (pixels !== this.#pixels || this.canvas.width !== Math.round(width * pixels) || this.canvas.height !== Math.round(height * pixels)) {
      this.#pixels = pixels;
      this.gl.setPixelRatio(pixels);
      this.gl.setSize(width, height, false);
      this.lens.size(this.canvas.width, this.canvas.height);
    }
  }

  // ------------------------------------------------------------------------------------------------------------ the picture

  /** Every frame. `toDoor` 0 to 1: the view goes towards the door, for going out (the way in, backwards). */
  draw(frame: Frame, toDoor = 0): void {
    const { width, height } = frame, R = ROOM, now = performance.now();
    const seconds = this.#last ? (now - this.#last) / 1000 : 0;
    this.#ready = now - this.#born > 2500;
    this.#last = now;
    if (!this.game) this.#size(width, height);
    this.#wide = width / height;
    // the rooms move out as the ring grows, and the trunk widens with them
    const spread = spreadFor(frame.count);
    this.#spread = this.#spread ? this.#spread + (spread - this.#spread) * (1 - Math.exp(-Math.min(seconds, 0.1) * 3.2)) : spread;
    const T = (this.#spread + 1.12) * R;
    if (Math.abs(T - this.#trunkR) > 0.01 || !this.#cut.children.length) {
      this.#trunkR = T;
      this.#trunk.scale.set(T, 1, T);
      this.#trunk.material.uniforms.uRound.value = Math.PI * 2 * T;
      this.#floor.scale.set(T, 1, T);
      this.#floor.material.uniforms.uEdge.value = T;
      this.#around.position.z = -T - 0.3;
      this.#around.material.uniforms.uHalf.value = T;
      this.#buildCut();
      this.#dress();
    }
    // in the game: the door stays where the world has it, and the trunk grows backwards from it (shared/tree.ts)
    if (this.game) this.root.position.set(TREE.x, 0, TREE.door - GAME_SCALE * (T + Z0));
    TREE_AT.value.set(this.game ? TREE.x : 0, this.game ? this.root.position.z : 0, this.game ? GAME_SCALE : 1, 0);
    this.#door.position.set(0, 0, T - 0.06);
    this.#door.scale.setScalar(R * 1.05);
    this.#fire.scale.setScalar(R * 0.8);
    if (!this.game && frame.count !== this.#placedFor) this.#placeFloor(frame.count);

    const wide = this.#past.left + this.#past.right > 0 || this.#shifted || frame.gather ? 1 : 0; // it comes and goes softly; also while a room at the side is opened, which the view goes up close to
    AROUND.value += (wide - AROUND.value) * (1 - Math.exp(-Math.min(seconds, 0.1) * 5));
    this.#around.visible = AROUND.value > 0.005;
    // close to one room, everything else goes black
    const focused = frame.rooms.find((r) => r.k === frame.focus);
    this.#pillowKind = frame.pillow ?? 'round';
    const zoomed = focused ? ease(frame.zoom) : 0, rest = 1 - zoomed;
    const opening = frame.rooms.find((q) => q.raising !== undefined), raising = opening && this.#rooms.get(opening.k)?.raising, hushed = raising ? raising.dusk(opening.raising!) : 0;
    FADE.value = rest * (1 - 0.55 * hushed); // everything holds its breath while a room is opened: the tree sinks into the dark
    const n = frame.count, live = new Set<number>();
    const placed = frame.rooms.filter((q) => q.leaving === null);
    for (const room of frame.rooms) {
      live.add(room.k);
      const r = this.#room(room.k), C = this.middle(room), isFocus = focused === room, fade = isFocus ? 1 : rest;
      r.group.visible = fade > 0.02 && room.grow > 0.01;
      r.group.position.copy(C);
      r.group.scale.setScalar(Math.max(0.001, room.grow));
      this.#raise(r, room, C, fade, frame.pixels ?? height);
      // opened, or being built: its wall stands at the far side, high, whatever its place in the ring
      const close = Math.max(isFocus ? zoomed : 0, room.raising === undefined ? 0 : (frame.gather?.part ?? 0));
      this.#shapeWall(r, room, close);
      this.#paintRoom(r, room, frame.hour, fade);
      this.#furnish(r, room, close, fade);
      const final = room.leaving === null ? this.middle({ angle: slotAngle(placed.indexOf(room), n) }, spread) : C;
      if (!this.game) this.#people(r, room, final, placed.indexOf(room));
    }
    for (const [k, r] of this.#rooms) if (!live.has(k)) this.#dropRoom(r);
    for (const c of [...this.#fireCards, ...this.#dressCards, ...(this.#doorCard ? [this.#doorCard] : [])]) c.mesh.material.uniforms.uFade.value = rest * (c.mesh.parent === this.#dressing ? 1 - 0.5 * hushed : 1);
    this.#hollow.visible = rest > 0.01;

    // the fire: small, each tongue rising and sinking on its own; its light flickers with them
    const level = Math.min(1.3, frame.fireLevel) * (1 - 0.35 * hushed), t = frame.time;
    if (frame.count !== this.#fireRooms) this.#buildFire(frame.count);
    const style = frame.fireStyle ?? 'picture';
    const breath = (wobble(t, 1) + wobble(t * 1.3, 2) + wobble(t * 0.8, 3)) / 3;
    this.#flames.forEach((f, i) => {
      // each tongue keeps its place and grows and shrinks in the shader; here only how fast and how much, by the style
      const look = FLAMES[style], u = f.material.uniforms;
      // upright, so that the logs behind stay behind; stretched for the camera looking down, so they are seen at full height
      f.scale.set(1, ((0.85 + 0.15 * level) * (0.94 + 0.12 * wobble(t * 0.5, i + 4))) / Math.cos(this.#lastSlant), 1);
      [u.uTongues.value, u.uSpan.value, u.uWidth.value, u.uDrop.value, u.uCurl.value, u.uLick.value] = [look.tongues, look.span, look.width, look.drop, look.curl, look.lick];
      [u.uMid.value, u.uHeart.value, u.uHeartInk.value, u.uFoot.value] = [look.mid, look.heart, look.heartInk, look.foot];
      f.position.x = f.userData.x;
      f.material.uniforms.uLevel.value = 0.95 * rest;
      f.material.uniforms.uSpeed.value = look.speed;
      f.material.uniforms.uVary.value = look.vary;
      f.material.uniforms.uInk.value = Math.max(2, 3.2 * this.#pixels);
    });
    const fire = { at: new THREE.Vector3(0, 0.45 * R, Z0 + 0.25), color: '#ff9a52', strength: (0.55 + 0.45 * breath) * 0.95 * level };
    if (this.game) this.#fireLight = { ...fire, at: this.root.localToWorld(fire.at.clone()) };
    else this.#stage.light(14, [fire]);
    useLook(INSIDE[frame.hour]);
    LIGHT.uGlow.value = INSIDE[frame.hour].lamps;
    LIGHT.uMist.value.set(80, 200);
    this.#bake(frame);
    this.#fireGlow.material.uniforms.uStrength.value = 0.14 * (0.6 + 0.6 * breath) * level * rest;
    (this.#sparks.material as THREE.ShaderMaterial).uniforms.uLevel.value = 0.45 * rest;
    (this.#sparks.material as THREE.ShaderMaterial).uniforms.uPixels.value = this.#pixels * (height / 800) * 4;
    this.#shaft.material.uniforms.uStrength.value = { day: 0.2, dusk: 0.11, night: 0.05 }[frame.hour] * rest;
    (this.#shaft.material.uniforms.uColour.value as THREE.Color).copy({ day: new THREE.Color(0.8, 0.85, 0.75), dusk: new THREE.Color(1, 0.6, 0.4), night: new THREE.Color(0.45, 0.55, 0.9) }[frame.hour]);
    this.#pool.material.uniforms.uStrength.value = { day: 0.5, dusk: 0.35, night: 0.12 }[frame.hour] * rest;

    // the camera: the whole tree, moved and brought nearer by hand; or one room close; or on the way to the door
    const slant = this.#slantFor(frame);
    this.#lastSlant = slant;
    this.#moveOwn(seconds);
    const tree = this.#fitTree(frame, slant);
    this.#treeFar = tree.far;
    this.#treeTarget.copy(tree.target);
    const camRight = new THREE.Vector3(1, 0, 0), camUp = new THREE.Vector3(0, Math.cos(slant), -Math.sin(slant));
    const ownTarget = tree.target.clone().addScaledVector(camRight, this.#own.is.x).addScaledVector(camUp, this.#own.is.y);
    let goal = { target: ownTarget, far: tree.far * this.#own.is.far };
    if (frame.gather && frame.gather.part > 0) {
      const { points, part } = frame.gather, upright = width < height * 0.8, near = upright ? 1 - (1 - frame.gather.near) * 0.4 : frame.gather.near, to = this.#fitTo(points.map((v) => this.root.worldToLocal(v.clone())), frame, slant, 0.94);
      to.target.addScaledVector(camRight, this.#own.is.x).addScaledVector(camUp, this.#own.is.y); // the hand still moves it
      // Nearer means nearer to the room, which may stand at the side of the picture with everybody on its other side: it is brought in a little as well.
      const own = this.root.worldToLocal(frame.gather.middle.clone()).sub(to.target), side = own.dot(camRight), rise = own.dot(camUp);
      to.target.addScaledVector(camRight, side * (1 - near ** 2.5)).addScaledVector(camUp, rise * (1 - near));
      if (upright) to.target.addScaledVector(camUp, -0.22 * to.far * Math.tan((FOV * Math.PI) / 360)); // an upright phone has height to spare: clear of the buttons below
      goal = { target: goal.target.clone().lerp(to.target, part), far: goal.far + (Math.min(to.far * near, tree.far * 1.1) * this.#own.is.far - goal.far) * part };
    }
    if (focused) {
      const close = this.#fitRoom(frame, focused, slant);
      goal = { target: goal.target.clone().lerp(close.target, zoomed), far: goal.far + (close.far - goal.far) * zoomed };
    }
    if (toDoor > 0) {
      // going out: the view goes to the door and through it, as it came in
      const e = ease(toDoor), doorAt = new THREE.Vector3(0, 0.45 * R, T + Z0);
      goal = { target: goal.target.clone().lerp(doorAt, e), far: goal.far + (1.4 - goal.far) * e };
    }
    // the camera is where the view is, as in the glade: the hand's moves ease in #moveOwn (as eye.ts does), going close to a
    // room eases in the page (focusAmount); nothing is smoothed twice, which would make a drag lag and then snap
    this.#aim.target.copy(goal.target);
    this.#aim.far = goal.far;
    this.#aim.ready = true;
    const cam = this.camera;
    cam.aspect = width / height;
    cam.fov = FOV;
    cam.updateProjectionMatrix();
    cam.position.copy(this.#aim.target).add(new THREE.Vector3(0, Math.sin(slant), Math.cos(slant)).multiplyScalar(this.#aim.far));
    cam.lookAt(this.#aim.target);
    cam.updateMatrixWorld();
    if (this.game) return; // the game draws, with its own lens and stage

    // the lens: the rooms sharp, the far wall high up a little soft, the glow of the fire
    this.lens.look.focus = this.#aim.far;
    this.lens.look.range = T * (1 - 0.6 * zoomed);
    this.lens.look.blur = 0.5;
    this.lens.look.glow = 0.5;
    this.lens.look.vignette = 0.4;
    this.lens.look.warmth = INSIDE[frame.hour].warmth;
    this.lens.look.exposure = INSIDE[frame.hour].exposure;
    this.lens.look.saturation = 1.05;
    this.#stage.update(Date.now());
    // creatures of other rooms fade with their rooms, and do not walk off
    for (const room of frame.rooms) this.#fadeBody(`c${room.k}`, (room !== focused ? rest : 1) * (this.#rooms.get(room.k)?.going?.fade ?? 1));
    for (const sign of this.#signs) sign.visible = rest > 0.6;
    LIGHT.uTime.value = now / 1000;
    this.lens.draw(this.scene, cam);
  }

  #fireLight: { at: THREE.Vector3; color: string; strength: number } | null = null;
  /** In the game: the fire's light on the creatures, in the world, for the stage. */
  get fireLight(): { at: THREE.Vector3; color: string; strength: number } | null {
    return this.#fireLight;
  }
  /** In the game: where the camera is and what it looks at, in the world, for the game's own camera (FOV, the same picture). */
  aimFor(camera: THREE.PerspectiveCamera): void {
    this.root.updateMatrixWorld();
    camera.fov = FOV;
    // On an upright phone a full tree is looked at from farther off than the glade ever is: past the glade's own limit its back was cut away, black.
    camera.far = Math.max(80, (this.#aim.far + this.#trunkR * 2 + 12) * GAME_SCALE);
    camera.position.copy(this.root.localToWorld(this.camera.position.clone()));
    camera.lookAt(this.root.localToWorld(this.#aim.target.clone()));
    camera.updateMatrixWorld();
  }
  /** In the game: the picture is shifted while a panel lies beside it (home/beside.ts): then what is asked of this camera is as well. */
  #shifted = false;
  shiftAs({ view }: THREE.PerspectiveCamera): void {
    this.#shifted = !!view?.enabled && Math.abs(view.offsetX) > 1;
    if (view?.enabled) this.camera.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height);
    else if (this.camera.view?.enabled) this.camera.clearViewOffset();
  }
  /** In the game: the lens as this tree wants it (after the game has set its own). */
  lensFor(look: Lens['look'], hour: Hour, zoom: number): void {
    look.focus = this.#aim.far * GAME_SCALE;
    look.range = this.#trunkR * GAME_SCALE * (1 - 0.6 * zoom);
    [look.blur, look.glow, look.vignette, look.warmth, look.exposure, look.saturation] = [0.5, 0.5, 0.4, INSIDE[hour].warmth, INSIDE[hour].exposure, 1.05];
  }
  /** Where the fire is on the screen (for the scripts that look at it). */
  fireAt(width: number, height: number): { x: number; y: number } {
    return this.screen(new THREE.Vector3(0, 0.25, Z0), width, height);
  }
  /** Where a point of the world is on the screen, in CSS pixels. */
  screen(p: THREE.Vector3, width: number, height: number): { x: number; y: number } {
    const q = p.clone().project(this.camera);
    return { x: ((q.x + 1) / 2) * width, y: ((1 - q.y) / 2) * height };
  }
  /**
   * Where to write a room's name: under the room, just below the front edge of its floor as it is seen, so it covers
   * neither the cushion nor whoever sits on it (I35: the owner wanted it at the bottom of the room, whole tree and close
   * alike). The edge is found on the screen, not assumed: seen from the side, the lowest point of a floor is not straight
   * in front of its middle.
   */
  nameAt(room: RoomIn, width: number, height: number, _zoom = 0): { x: number; y: number; above: boolean } {
    const C = this.middle(room), edge = ROOM * Math.max(0.3, room.grow) * 1.04; // the floor's rim, with its dark edge
    let low = { x: 0, y: -Infinity };
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, p = this.screen(C.clone().add(new THREE.Vector3(Math.cos(a) * edge, 0, Math.sin(a) * edge)), width, height);
      if (p.y > low.y) low = p;
    }
    return { x: low.x, y: low.y + 3, above: false };
  }
  /** Just over the head of whoever sleeps on this room's cushion, on the screen in CSS pixels: where its Zs rise (tree/visit.ts). */
  overSleeper(room: RoomIn, width: number, height: number): { x: number; y: number } {
    const C = this.middle(room);
    return this.screen(C.add(new THREE.Vector3(CUSHION.x * ROOM + 0.16, PILLOW + 0.26, (CUSHION.z + 0.04) * ROOM)), width, height); // a sleeper lies low, its head near the cushion
  }
  /**
   * Which room is under this point: only what is really drawn there counts, the nearest of it. The ray from the eye is
   * tried against the shapes themselves (floors, walls, what stands in the rooms) and against the creatures, and the
   * first one it meets decides. So a room is tapped wherever it is seen, and never where another stands in front of it.
   */
  roomAt(x: number, y: number, frame: Frame, camera: THREE.Camera = this.camera): number | null {
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2((x / frame.width) * 2 - 1, 1 - (y / frame.height) * 2);
    ray.setFromCamera(ndc, camera); // in the game, the game's camera: the rooms hang in the world there
    let best: { k: number; far: number } | null = null;
    const take = (k: number, far: number) => (!best || far < best.far) && (best = { k, far });
    for (const room of frame.rooms) {
      const r = this.#rooms.get(room.k);
      if (!r || room.leaving !== null || room.grow < 0.5 || !r.group.visible) continue;
      // the wall has no height where it is not drawn (ring.ts), so a ray passes over it there
      for (const hit of ray.intersectObject(r.group, true)) {
        if (hit.object === r.wall || hit.object === r.cap) {
          const h = ((hit.object as THREE.Mesh).geometry.attributes.aTop as THREE.BufferAttribute).getX(hit.face!.a);
          if (h < 0.04) continue;
        }
        take(room.k, hit.distance);
        break;
      }
      const body = this.#bodies.get(`c${room.k}`);
      if (body?.visible) for (const hit of ray.intersectObject(body, true)) (take(room.k, hit.distance), 0);
    }
    return (best as { k: number } | null)?.k ?? null;
  }
  /**
   * In an opened room, the thing on its shelf under this point (its id), if any: within a fingertip of where it is drawn, the
   * nearest. Points on the screen from its top left, as for `roomAt`.
   */
  giftAt(x: number, y: number, frame: Frame, camera: THREE.Camera = this.camera): string | null {
    let best: { id: string; far: number } | null = null;
    for (const g of this.giftsOnScreen(frame, camera)) {
      const far = Math.hypot(x - g.x, y - g.y);
      if (far < g.reach && (!best || far < best.far)) best = { id: g.id, far };
    }
    return (best as { id: string } | null)?.id ?? null;
  }
  /** In an opened room, where each thing on its shelf is on the screen (its middle), and how near a finger must come. */
  giftsOnScreen(frame: Frame, camera: THREE.Camera = this.camera): { id: string; x: number; y: number; reach: number }[] {
    const room = frame.rooms.find((q) => q.k === frame.focus), r = room && this.#rooms.get(room.k);
    if (!r || frame.zoom < 0.7) return [];
    const on = (v: THREE.Vector3) => (v.project(camera), { x: ((v.x + 1) / 2) * frame.width, y: ((1 - v.y) / 2) * frame.height });
    return r.gifts.flatMap((g, i) => {
      const card = r.cards[`gift${i}`];
      if (!g || !card) return [];
      card.mesh.updateWorldMatrix(true, false);
      const mid = on(card.mesh.localToWorld(new THREE.Vector3(0, 0, 0))), top = on(card.mesh.localToWorld(new THREE.Vector3(0, g.size, 0)));
      return [{ id: g.id, ...mid, reach: Math.max(20, Math.abs(mid.y - top.y) * 1.4) }];
    });
  }
  /** In an opened room, where the top of its chest is on the screen (for how many things are in it), or null. */
  chestAt(frame: Frame, camera: THREE.Camera = this.camera): { x: number; y: number } | null {
    const room = frame.rooms.find((q) => q.k === frame.focus), chest = room && this.#rooms.get(room.k)?.cards.chest;
    if (!chest || frame.zoom < 0.7) return null;
    chest.mesh.updateWorldMatrix(true, false);
    const v = chest.mesh.localToWorld(new THREE.Vector3(0, 0.3, 0)).project(camera);
    return { x: ((v.x + 1) / 2) * frame.width, y: ((1 - v.y) / 2) * frame.height };
  }
  /** Is this point on the door, in the gap at the front? */
  onDoor(x: number, y: number, frame: Frame): boolean {
    const z = this.#trunkR + Z0, d = this.screen(new THREE.Vector3(0, 0.25, z), frame.width, frame.height);
    const s = this.screen(new THREE.Vector3(0.75 * ROOM, 0.25, z), frame.width, frame.height);
    const w = Math.max(30, Math.abs(s.x - d.x) * 1.2);
    return Math.abs(x - d.x) < w && Math.abs(y - d.y) < Math.max(30, w * 0.7);
  }
  /** What it holds that is easy to count: the pictures of the lens, the light worked out for the lamps, the shapes. */
  bytes(): { what: string; bytes: number }[] {
    const w = this.canvas.width, h = this.canvas.height, soft = Math.ceil(h / Math.max(2, h / 420)) * Math.ceil(w / Math.max(2, h / 420));
    let shapes = 0;
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh) && !(o instanceof THREE.Points)) return;
      const g = o.geometry as THREE.BufferGeometry;
      for (const a of [...Object.values(g.attributes), g.index]) shapes += (a as THREE.BufferAttribute | null)?.array?.byteLength ?? 0;
    });
    return [
      { what: `the lens: the picture with its depth (${w} x ${h}), ${this.lens.fine ? 'smoothed four times, ' : ''}and its soft and glowing copies`, bytes: w * h * (8 + 4) * (this.lens.fine ? 4 : 1) + soft * 8 * 4 + w * h * 4 },
      { what: 'the light of the fire, the rooms and the door, worked out once (two of 136 x 36 x 40)', bytes: 136 * 36 * 40 * 8 * 2 },
      { what: 'shapes: trunk, floor, rooms, things, creatures (counted from the scene)', bytes: shapes },
    ];
  }
  dispose(): void {
    for (const r of [...this.#rooms.values()]) this.#dropRoom(r);
    this.#stage.dispose();
    this.lens.release();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}

/** The smallest convex shape round some points on the screen, turning one way (Andrew's monotone chain). */
function convexHull(points: { x: number; y: number }[]): { x: number; y: number }[] {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: (typeof p)[0], a: (typeof p)[0], b: (typeof p)[0]) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: typeof p) => {
    const out: typeof p = [];
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return [...half(p), ...half([...p].reverse())];
}
