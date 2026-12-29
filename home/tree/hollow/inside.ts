// The inside of the old tree, built the way the glade is built: one three.js scene, lit by the game's own light
// (draw/ink/light.ts), seen through the game's own lens (home/lens.ts: depth, glow, the colours of the hour), with the
// creatures alive on the game's own stage. The large surfaces are worked out on the graphics card (surfaces.ts), the small
// things are drawings in the game's ink (pieces.ts).
//
// The world here: a room's radius is ROOM (in the game's units, where a middling creature is about one tall); the fire is
// at the middle, the door towards the camera (+z). The camera never turns sideways, only up and down, like the glade's.
import * as THREE from 'three';
import { LIGHT, bakeLamps, colourOf, useLook } from '../../../draw/ink/index.ts';
import type { Drawing, HourLook } from '../../../draw/ink/index.ts';
import type { CreatureRecord } from '../../../shared/creature.ts';
import { must } from '../../../shared/check.ts';
import { CreatureNow } from '../../../shared/messages.ts';
import type { Place } from '../../../shared/place.ts';
import { FeelSettings } from '../../../shared/settings.ts';
import { createStage } from '../../../draw/stage.ts';
import type { LivingStage } from '../../../draw/stage.ts';
import { Lens } from '../../lens.ts';
import * as big from '../../scenery/landmarks.ts';
import * as rock from '../../scenery/rocks.ts';
import type { FireKind } from '../fires.ts';
import { PATTERNS } from '../look.ts';
import type { Rgb } from '../look.ts';
import type { Hour, Room } from '../paint.ts';
import { ringRadius, slotAngle, wallHeight } from '../ring.ts';
import * as piece from './pieces.ts';
import { cutEdge, flames, glow, ringFloor, roomCap, roomFloor, roomPaint, roomWall, sparks, trunkWall, withTop } from './surfaces.ts';
import type { RoomPaint } from './surfaces.ts';

/** A room's radius in the game's units. */
export const ROOM = 0.85;
/** The creatures stand a little smaller than in the glade, so that a room holds one with space round it. */
const FOLK = 0.86;
/** How far the camera looks down: the glade looks almost level; this is "a little higher", more on an upright phone. */
const SLANT = { wide: 27, upright: 33 };
const FOV = 26;
const SEGMENTS = 56; // round a room's wall

export type RoomIn = Room & { k: number; leaving: number | null };
export type Frame = {
  rooms: RoomIn[]; ringR: number; count: number; hour: Hour; time: number; fireLevel: number; fire: FireKind;
  focus: number; zoom: number; width: number; height: number; usable: number; top: number;
};

/** A colour of look.ts as the shaders here take it: as on a screen, 0 to 1 (surfaces.ts makes it linear). */
const rgb = (c: Rgb) => new THREE.Color(c[0] / 255, c[1] / 255, c[2] / 255);
const smooth = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };
const ease = (v: number) => (v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2);
const hexOf = (c: Rgb) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** The light inside, by the hour: no sun, a little daylight through the knothole by day, the fire and the lamps always. */
const INSIDE: Record<Hour, HourLook> = {
  day: {
    sun: [0.35, 0.9, 0.25], sunColor: [0.62, 0.6, 0.52], sky: [0.3, 0.24, 0.2], ground: [0.2, 0.13, 0.08], fill: 0.16, rim: 0.9, mist: [0.1, 0.06, 0.04],
    skyTop: [0, 0, 0], skyLow: [0, 0, 0], skyGlow: [0, 0, 0], stars: 0, lamps: 1, warmth: 0.08, exposure: 1.05,
  },
  dusk: {
    sun: [0.35, 0.9, 0.25], sunColor: [0.55, 0.36, 0.3], sky: [0.24, 0.17, 0.16], ground: [0.16, 0.1, 0.07], fill: 0.12, rim: 1, mist: [0.08, 0.05, 0.04],
    skyTop: [0, 0, 0], skyLow: [0, 0, 0], skyGlow: [0, 0, 0], stars: 0, lamps: 1.25, warmth: 0.16, exposure: 1.08,
  },
  night: {
    sun: [0.35, 0.9, 0.25], sunColor: [0.16, 0.2, 0.34], sky: [0.12, 0.1, 0.13], ground: [0.08, 0.06, 0.06], fill: 0.07, rim: 1.1, mist: [0.04, 0.03, 0.03],
    skyTop: [0, 0, 0], skyLow: [0, 0, 0], skyGlow: [0, 0, 0], stars: 0, lamps: 1.5, warmth: 0.12, exposure: 1.14,
  },
};
/** What a room's window shows: the glade's sky at that hour, small and far. */
const WINDOW_SKY: Record<Hour, THREE.Color> = { day: new THREE.Color(0.62, 0.82, 0.9), dusk: new THREE.Color(0.95, 0.55, 0.38), night: new THREE.Color(0.12, 0.17, 0.36) };

type Card = { mesh: THREE.Mesh; drawing: Drawing };
type Room3 = {
  k: number;
  group: THREE.Group;
  floor: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  wall: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  cap: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  paint: RoomPaint;
  cards: Partial<Record<'bed' | 'shelf' | 'chest' | 'lamp' | 'tools' | 'hammer' | 'stand', Card>>;
  keys: Record<string, string>; // what each card was drawn for, so that it is drawn again only when that changes
  shown: string; // the creature as it was last told to the stage
  heights: Float32Array; // of the wall, now
};

export class Inside3D {
  readonly canvas: HTMLCanvasElement;
  readonly gl: THREE.WebGLRenderer;
  readonly lens: Lens;
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 120);
  readonly scene = new THREE.Scene();
  #stage: LivingStage;
  #records: CreatureRecord[] = [];
  #rooms = new Map<number, Room3>();
  #trunk: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  #floor: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;
  #cut: THREE.Group;
  #fire = new THREE.Group();
  #fireKind = -1;
  #flames: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  #fireGlow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  #sparks: THREE.Points;
  #door = new THREE.Group();
  #shaft: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  #dressing = new THREE.Group(); // what hangs on the trunk's wall
  #posts = new THREE.Group(); // where two rooms meet at the back
  #hanging: { x: number; y: number; z: number; paper: string }[] = []; // the lanterns on chains, for their light
  #postShapes = new Map<number, Drawing>(); // by height, in tenths
  #baked = '';
  #bakedAt = 0;
  #pixels = 1;
  #aim = { target: new THREE.Vector3(0, 0.4, 0), far: 20, ready: false };
  readonly phone: boolean;
  #trunkR = 3;

  constructor(canvas: HTMLCanvasElement, { phone }: { phone: boolean }) {
    this.canvas = canvas;
    this.phone = phone;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; // the lens does the last step to the screen's colours itself
    this.lens = new Lens(this.gl, phone ? { points: 38 } : {});
    this.lens.fine = !phone;
    this.#stage = createStage({ renderer: this.gl });
    this.#stage.feel(must(FeelSettings, { turn: 'card' }, 'feel'));
    this.#stage.group.scale.setScalar(FOLK); // their places are divided by the same, so they stand where they should
    this.scene.add(this.#stage.group);

    // the trunk's own wall, the floor and the cut edge: made for a radius of 1 and stretched to the trunk's size every frame
    this.#trunk = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 10, 72, 1, true), trunkWall(1, 10));
    this.#trunk.position.y = 5;
    this.#floor = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), ringFloor(1));
    this.#cut = new THREE.Group();
    this.scene.add(this.#trunk, this.#floor, this.#cut, this.#fire, this.#door, this.#dressing, this.#posts);

    this.#fireGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow(new THREE.Color(1, 0.45, 0.15)));
    this.#sparks = sparks(phone ? 26 : 40);
    this.#shaft = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow(new THREE.Color(0.75, 0.82, 0.8), 'beam'));
    this.scene.add(this.#shaft);
  }

  /** The made-up creatures, as records; they are drawn by the stage. */
  creatures(records: CreatureRecord[]): void {
    this.#records = records;
    const corners = Array.from({ length: 24 }, (_, i) => ({ x: Math.cos((i / 24) * Math.PI * 2) * 9, z: Math.sin((i / 24) * Math.PI * 2) * 9 }));
    const place = { id: 'tree', name: 'The old tree', patches: [{ id: 'floor', height: 0.035 / FOLK, corners }], joins: [], blocks: [], points: [{ id: 'middle', kind: 'open', at: { patch: 'floor', x: 0, z: 0 }, text: 'by the fire' }] } as unknown as Place;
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
    const T = this.#trunkR, out = T + 0.42, steps = 40, top: number[] = [], side: number[] = [], index: number[] = [], sideIndex: number[] = [];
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
    this.#cut.add(new THREE.Mesh(make(top, index), m), new THREE.Mesh(make(side, sideIndex), m));
  }

  /** The fire of this kind (fires.ts): stones and logs, a hearth, a bowl or a knot; flames, glow and sparks for all. */
  #buildFire(kind: FireKind): void {
    this.#fire.traverse((o) => o instanceof THREE.Mesh && o.geometry !== this.#fireGlow.geometry && o.geometry.dispose());
    this.#fire.clear();
    this.#fireKind = kind;
    const add = (d: Drawing, x: number, z: number, y = 0, size = 1) => {
      const c = this.#card(d, this.#fire);
      c.mesh.position.set(x, y, z);
      c.mesh.scale.setScalar(size);
    };
    if (kind === 0) {
      // a ring of stones, the far ones first so that the near ones lie over them
      const stones = Array.from({ length: 11 }, (_, i) => (i / 11) * Math.PI * 2).sort((a, b) => Math.sin(a) - Math.sin(b));
      stones.forEach((a, i) => add(piece.stone(i + 3, 0.16 + (i % 3) * 0.02), Math.cos(a) * 0.48, Math.sin(a) * 0.36, 0, 1));
      add(piece.logs(), 0, 0.02, 0, 0.9);
    } else if (kind === 1) {
      add(piece.hearth(), 0, 0.05, 0, 0.95);
      add(piece.logs(), 0, 0.0, 0.12, 0.75);
      add(piece.hood(), 0, -0.1, 4.6, 1.3); // high, above the names of the rooms at the back
    } else if (kind === 2) {
      add(piece.bowl(), 0, 0.02, 0, 1);
    } else {
      add(piece.knot(), 0, 0.02, 0, 1.1);
    }
    const base = kind === 2 ? 0.42 : kind === 1 ? 0.2 : 0.05;
    this.#flames = [[-0.14, 1.0, 0.62, 1], [0.15, 0.85, 0.52, 2], [0, 1.4, 0.8, 3]].map(([x, h, w, seed]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), flames());
      m.material.uniforms.uSeed.value = seed;
      m.material.uniforms.uKind.value = kind;
      m.position.set(x, base, 0.06 + seed * 0.01);
      m.scale.setScalar(kind === 3 ? 0.75 : 1);
      this.#fire.add(m);
      return m;
    });
    this.#fireGlow.position.set(0, base + 0.35, 0.3);
    this.#fireGlow.scale.set(3.2, 2.6, 1);
    this.#sparks.position.set(0, base + 0.2, 0);
    this.#fire.add(this.#fireGlow, this.#sparks);
  }

  /** The door in the gap, and the things on the trunk's wall that say "this is inside a tree". */
  #buildDressing(): void {
    this.#door.add(this.#card(piece.doorway(), this.#door).mesh);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glow(new THREE.Color(1, 0.86, 0.6)));
    pool.position.set(0, 0.02, -0.55);
    pool.scale.set(1.6, 1, 1.6);
    pool.name = 'pool';
    this.#door.add(pool);
  }
  /** What hangs on the trunk's wall: glowing mushrooms, roots, fungus steps going up to the knothole. Placed by the trunk's size. */
  #dress(): void {
    this.#dressing.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    this.#dressing.clear();
    this.#hanging = [];
    const T = this.#trunkR - 0.05;
    const onWall = (d: Drawing, angle: number, y: number, size = 1) => {
      const c = this.#card(d, this.#dressing);
      c.mesh.position.set(Math.cos(angle) * T, y, Math.sin(angle) * T + 0.05);
      c.mesh.scale.setScalar(size);
    };
    const back = -Math.PI / 2;
    // the fungus steps spiral up the wall on the left to the knothole, where the daylight comes in
    // shelf fungus going up the wall on the left, like steps for small feet, towards the knothole
    for (let i = 0; i < 5; i++) onWall(big.bracket(0.55 + (i % 2) * 0.12), back - 1.0 + i * 0.2, 2.0 + i * 0.62, 0.9);
    // lanterns that hang on long chains from the dark above, at the back
    for (const [a, y, paper] of [[back - 0.42, 3.4, '#ffc766'], [back + 0.5, 3.9, '#ffb36a'], [back + 0.05, 4.6, '#ffd98a']] as const) {
      const c = this.#card(big.lantern(paper), this.#dressing);
      c.mesh.position.set(Math.cos(a) * (T - 0.7), y - 0.82 * 1.6, Math.sin(a) * (T - 0.7));
      c.mesh.scale.setScalar(1.6);
      const chain = this.#card(piece.chain(4), this.#dressing);
      chain.mesh.position.set(Math.cos(a) * (T - 0.7), y, Math.sin(a) * (T - 0.7));
      this.#hanging.push({ x: Math.cos(a) * (T - 0.7), y: y - 0.62, z: Math.sin(a) * (T - 0.7), paper });
    }
    onWall(piece.knothole(), back + 0.02, 5.1, 1.1);
    for (const [a, y, colour, size] of [[back - 0.55, 2.2, '#8fd0ea', 0.95], [back + 0.62, 2.7, '#f2b173', 1.05], [back + 0.95, 1.6, '#c79af0', 0.85], [back - 0.95, 3.3, '#f2b173', 0.8], [back + 0.3, 3.9, '#8fd0ea', 0.7]] as const)
      onWall(rock.wallCaps(colour, Math.round(a * 10)), a, y, size);
    for (const [a, y, long] of [[back - 0.3, 7.2, 2.4], [back + 0.45, 7.5, 3.1], [back - 0.8, 7.4, 2.0], [back + 1.15, 7.1, 2.6]] as const) {
      const c = this.#card(big.vine(long, Math.round(y * 7)), this.#dressing);
      c.mesh.position.set(Math.cos(a) * (T - 0.15), y, Math.sin(a) * (T - 0.15) + 0.05);
      c.mesh.scale.set(1.25, -1.25, 1.25); // a vine hangs: drawn upright, turned over
    }
    this.#shaft.position.set(0.25, 2.6, Math.sin(back) * T * 0.6);
    this.#shaft.scale.set(2.2, 5.2, 1);
    this.#shaft.rotation.z = -0.22;
  }

  #room(k: number): Room3 {
    let r = this.#rooms.get(k);
    if (r) return r;
    const paint = roomPaint(k + 1);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(ROOM * 0.97, ROOM * 0.99, 0.07, SEGMENTS), roomFloor(paint));
    floor.position.y = 0.0;
    const g = new THREE.BufferGeometry();
    const count = (SEGMENTS + 1) * 2;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    g.setAttribute('aTop', new THREE.BufferAttribute(new Float32Array(count), 1));
    const index: number[] = [];
    for (let i = 0; i < SEGMENTS; i++) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    g.setIndex(index);
    const wall = new THREE.Mesh(g, withTop(roomWall(paint)));
    wall.frustumCulled = false;
    const capShape = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['aTop', 1]] as const) capShape.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size), size));
    capShape.setIndex(index);
    const cap = new THREE.Mesh(capShape, withTop(roomCap(paint)));
    cap.frustumCulled = false;
    const group = new THREE.Group().add(floor, wall, cap);
    this.scene.add(group);
    r = { k, group, floor, wall, cap, paint, cards: {}, keys: {}, shown: '', heights: new Float32Array(SEGMENTS + 1) };
    this.#rooms.set(k, r);
    return r;
  }
  #dropRoom(r: Room3): void {
    for (const c of Object.values(r.cards)) this.#drop(c);
    r.group.removeFromParent();
    r.floor.geometry.dispose();
    r.floor.material.dispose();
    r.wall.geometry.dispose();
    r.wall.material.dispose();
    r.cap.geometry.dispose();
    r.cap.material.dispose();
    this.#stage.gone(`c${r.k}`);
    this.#rooms.delete(r.k);
  }

  // ------------------------------------------------------------------------------------------------------------ each frame

  /** Where the middle of a room is on the floor, in the game's units. */
  static middle(room: { angle: number; radius: number }, fireZ = 0): THREE.Vector3 {
    return new THREE.Vector3(Math.cos(room.angle) * room.radius * ROOM, 0, Math.sin(room.angle) * room.radius * ROOM + 0 * fireZ);
  }

  /**
   * The wall of a room: a ring round its floor, as high as each point needs. In the ring, it stands on the outer side only,
   * high at the back of the ring and low at the front (one curve for the whole ring, ring.ts), so that nobody hides
   * anybody. Close, it stands at the far side from the camera, so that the room has its far wall whatever its place.
   */
  #shapeWall(r: Room3, room: RoomIn, zoom: number): void {
    const g = r.wall.geometry, pos = g.attributes.position.array as Float32Array, nor = g.attributes.normal.array as Float32Array, uv = g.attributes.uv.array as Float32Array, top = g.attributes.aTop.array as Float32Array;
    const C = Inside3D.middle(room);
    // the far side: outwards in the ring, away from the camera when close; the window is in its middle
    const outward = room.angle, away = -Math.PI / 2;
    let turn = ((away - outward + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const far = outward + turn * zoom;
    const radius = ROOM * 0.985;
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS, a = far - Math.PI + t * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const wx = C.x + c * radius, wz = C.z + s * radius;
      // in the ring: only on its outer side, fading out at the ends
      const out = c * Math.cos(outward) + s * Math.sin(outward);
      const arch = 0.82 + 0.18 * Math.max(0, out); // the top is rounded, highest over the window, like an alcove
      const ringH = smooth((out + 0.12) / 0.3) * (0.32 + 1.6 * arch * smooth((wallHeight(Math.atan2(wz, wx)) - 0.2) / 0.95));
      const closeH = 0.3 + 1.6 * (0.82 + 0.18 * Math.max(0, -s)) * smooth((-s + 0.15) / 0.9);
      const h = (ringH + (closeH - ringH) * zoom) * room.grow;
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
    r.paint.uWall.value; // (the paint is set in #paintRoom)
    (r.wall.material.uniforms.uWindow.value as number) = Math.PI * 0.985;
    turn = 0;
  }

  /** The height of the wall in the direction (dx, dz) from the room's middle, in room radii. */
  #heightToward(r: Room3, room: RoomIn, dx: number, dz: number, zoom: number): number {
    const outward = room.angle, away = -Math.PI / 2;
    const turn = ((away - outward + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const far = outward + turn * zoom;
    let t = (Math.atan2(dz, dx) - (far - Math.PI)) / (Math.PI * 2);
    t -= Math.floor(t);
    return r.heights[Math.round(t * SEGMENTS)] / Math.max(room.grow, 0.01);
  }

  #paintRoom(r: Room3, room: RoomIn, hour: Hour, fade: number): void {
    const p = r.paint;
    p.uWall.value.copy(rgb(room.wall));
    p.uRoomLamp.value.copy(rgb(room.lamp));
    p.uRug.value.copy(rgb(room.rug));
    p.uPattern.value = PATTERNS.indexOf(room.pattern);
    p.uWas.value = room.was ? PATTERNS.indexOf(room.was) : p.uPattern.value;
    p.uMix.value = room.mixing;
    const building = room.state === 'building' || room.lit < 1;
    p.uBuilt.value = room.state === 'building' ? 0 : 1;
    p.uLit.value = room.state === 'building' ? 0.15 : 0.3 + 0.7 * room.lit * (room.state === 'out' ? 0.75 : 1);
    p.uGold.value = room.gold ? 1 : 0;
    p.uWinSky.value.copy(WINDOW_SKY[hour]);
    p.uFade.value = fade;
    void building;
    const f = r.floor.material.uniforms, C = Inside3D.middle(room);
    f.uMiddle.value.set(C.x, C.z);
    f.uSize.value = ROOM * Math.max(0.01, room.grow);
    f.uTurn.value = Math.atan2(-C.z, -C.x); // the boards run towards the fire
    f.uTop.value = 0.035;
  }

  /** The small things of a room, drawn again only when what they show changes. */
  #furnish(r: Room3, room: RoomIn, zoom: number): void {
    const building = room.state === 'building';
    const want = (name: keyof Room3['cards'], key: string | null, make: () => Drawing) => {
      if (r.keys[name] === (key ?? '')) return r.cards[name];
      this.#drop(r.cards[name]);
      delete r.cards[name];
      r.keys[name] = key ?? '';
      if (key === null) return undefined;
      return (r.cards[name] = this.#card(make(), r.group));
    };
    const lampLit = !building && room.state !== 'out';
    const lamp = want('lamp', building ? null : `${hexOf(room.lamp.map((v) => Math.round(v / 16) * 16) as Rgb)} ${lampLit}`, () => piece.lampPost(colourOf(hexOf(room.lamp)), lampLit));
    const bed = want('bed', building ? null : hexOf(room.rug.map((v) => Math.round(v / 16) * 16) as Rgb), () => piece.bed(colourOf(hexOf(room.rug))));
    // a shelf on the wall where it is high enough behind; a chest on the floor where it is not
    const shelfAt = { x: 0.5, z: -0.74 };
    const high = this.#heightToward(r, room, shelfAt.x, shelfAt.z, zoom) > 1.05;
    const shelf = want('shelf', building || !high ? null : 'shelf', () => piece.shelf(r.k + 7));
    const chest = want('chest', building || high ? null : 'chest', () => piece.chest());
    const tools = want('tools', building ? 'tools' : null, () => piece.tools());
    const hammer = want('hammer', building ? 'hammer' : null, () => piece.hammer());
    const stand = want('stand', room.gold && !building ? 'stand' : null, () => piece.stand());
    const s = ROOM;
    lamp?.mesh.position.set(0.6 * s, 0.035, -0.42 * s) && lamp.mesh.scale.setScalar(s * 1.35);
    bed?.mesh.position.set(-0.45 * s, 0.035, -0.4 * s) && bed.mesh.scale.setScalar(s * 0.95);
    shelf?.mesh.position.set(shelfAt.x * s * 0.9, 0.9 * s, shelfAt.z * s * 0.9) && shelf.mesh.scale.setScalar(s * 1.05);
    chest?.mesh.position.set(0.38 * s, 0.035, -0.62 * s) && chest.mesh.scale.setScalar(s * 0.9);
    tools?.mesh.position.set(-0.1 * s, 0.035, 0.05 * s) && tools.mesh.scale.setScalar(s * 1.2);
    stand?.mesh.position.set(-0.68 * s, 0.035, 0.1 * s) && stand.mesh.scale.setScalar(s * 1.1);
    if (hammer) {
      // it taps: up slowly, down quickly, now and then
      const t = (performance.now() / 1000 + r.k * 0.7) % 2.6, swing = t < 0.9 ? Math.sin(Math.min(1, t / 0.3) * Math.PI) ** 2 * 0 + (t < 0.6 ? t / 0.6 : Math.max(0, 1 - (t - 0.6) / 0.12)) : 0;
      hammer.mesh.position.set(0.38 * s, 0.05, 0.12 * s);
      hammer.mesh.scale.setScalar(s * 1.2);
      hammer.mesh.rotation.z = 1.25 - swing * 0.9;
    }
  }

  /**
   * A carved post where two neighbours meet, at the back half of the ring only: there the walls are high and stand behind
   * whoever is in the room, so a post covers nobody. It makes the ring one built thing, not cups on a floor.
   */
  #joinRooms(frame: Frame, zoomed: number): void {
    this.#posts.clear();
    if (zoomed > 0.4) return;
    const order = frame.rooms.filter((r) => r.grow > 0.3).sort((a, b) => a.k - b.k);
    for (let i = 0; i + 1 < order.length; i++) {
      const a = order[i], b = order[i + 1], mid = Math.atan2(Math.sin(a.angle) + Math.sin(b.angle), Math.cos(a.angle) + Math.cos(b.angle));
      if (Math.sin(mid) > -0.12) continue;
      const high = Math.min(1.75, 0.35 + 1.5 * smooth((wallHeight(mid) - 0.2) / 0.95)) * Math.min(a.grow, b.grow);
      if (high < 0.5) continue;
      const tenths = Math.round(high * 10);
      let shape = this.#postShapes.get(tenths);
      if (!shape) this.#postShapes.set(tenths, (shape = piece.post(tenths / 10)));
      const m = new THREE.Mesh(shape.mesh.geometry, shape.mesh.material);
      const radius = frame.ringR * ROOM * Math.cos(Math.PI / (frame.count + 1)) + 0.12 * ROOM;
      m.position.set(Math.cos(mid) * radius, 0, Math.sin(mid) * radius);
      m.scale.setScalar(ROOM);
      this.#posts.add(m);
    }
  }

  /** Tells the stage who stands in which room, how, and facing the fire. Only when that changes. */
  #people(r: Room3, room: RoomIn, final: THREE.Vector3, hidden = false): void {
    const record = this.#records[room.k];
    const here = !hidden && room.leaving === null && room.grow > 0.6 && record && (room.state === 'awake' || room.state === 'asleep');
    const at = { x: (final.x + 0.04 * ROOM) / FOLK, z: (final.z + 0.1 * ROOM) / FOLK };
    const key = here ? `${room.state} ${at.x.toFixed(2)} ${at.z.toFixed(2)}` : '';
    if (key === r.shown) return;
    const was = r.shown;
    r.shown = key;
    if (!here) return void (was && this.#stage.gone(`c${room.k}`));
    const now = must(CreatureNow, { id: `c${room.k}`, record, at: { patch: 'floor', ...at }, facing: at.x > 0.05 ? 'left' : 'right', feel: 'calm', stance: room.state === 'asleep' ? 'sleep' : 'stand' }, 'creature');
    this.#stage.creature(now);
  }

  /** Lamps that stand still are worked out once (light.ts); again only when one changes, and not more than four times a second. */
  #bake(frame: Frame): void {
    const lamps = frame.rooms.filter((r) => r.leaving === null && r.state !== 'building' && r.grow > 0.5).map((room) => {
      const C = Inside3D.middle(room), strength = room.lit * (room.state === 'asleep' ? 0.3 : room.state === 'out' ? 0.18 : 0.8) * (room.gold ? 1.25 : 1);
      const colour = room.lamp.map((v) => (v / 255) * 1.5 * strength);
      return { x: C.x + 0.78 * ROOM, y: 0.42 * ROOM, z: C.z - 0.45 * ROOM, reach: 1.25 + 0.9 * Math.sqrt(strength), color: colour };
    });
    for (const l of this.#hanging) lamps.push({ x: l.x, y: l.y, z: l.z + 0.3, reach: 2.4, color: colourOf(l.paper).map((c) => c * 0.9) });
    const door = { day: [1.1, 1.0, 0.85], dusk: [1.0, 0.6, 0.4], night: [0.25, 0.3, 0.55] }[frame.hour];
    lamps.push({ x: 0, y: 0.5, z: this.#trunkR - 0.3, reach: 2.2, color: door.map((v) => v * 0.8) });
    const key = JSON.stringify(lamps.map((l) => [l.x.toFixed(1), l.z.toFixed(1), l.reach.toFixed(1), ...Array.from(l.color, (c) => c.toFixed(2))]));
    if (key === this.#baked || performance.now() - this.#bakedAt < 250) return;
    this.#baked = key;
    this.#bakedAt = performance.now();
    bakeLamps(lamps, 0);
  }

  /** The camera that shows the whole ring, with the room at its full size at most; and the one close to a room. */
  #fit(frame: Frame): { target: THREE.Vector3; far: number } {
    const { width, height, usable, top } = frame, R = ROOM, ring = frame.ringR;
    const slant = this.#slantFor(frame);
    const reach = (ring + 1.08) * R;
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(a) * reach, 0, Math.sin(a) * reach));
    }
    for (const a of [-Math.PI / 2, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6]) points.push(new THREE.Vector3(Math.cos(a) * ring * R, 2.45 * R, Math.sin(a) * ring * R - 0.9 * R)); // the back walls, and the names over them
    points.push(new THREE.Vector3(0, -0.35, this.#trunkR + 0.42), new THREE.Vector3(0, 1.4, 0)); // the cut edge below the door, the flames
    const cam = this.camera, look = new THREE.Vector3(0, -Math.sin(slant), -Math.cos(slant));
    let target = new THREE.Vector3(0, 0.3, 0), far = 22;
    // the part of the screen it may use, from the hint at the top to the buttons
    const want = { left: -0.93, right: 0.93, low: -1 + (2 * (height - usable + 6)) / height, high: 1 - (2 * top) / height };
    const tanY = Math.tan((FOV * Math.PI) / 360), aspect = width / height;
    for (let step = 0; step < 6; step++) {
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
      const byWidth = (r - l) / (want.right - want.left), byHeight = (t - b) / (want.high - want.low), grow = Math.max(byWidth, byHeight);
      // when the width decides (an upright phone), the ring sits low, its front edge just above the buttons, with the
      // trunk rising above it: you are inside. Otherwise it sits in the middle.
      const low = byWidth > byHeight ? b - want.low : (b + t) / 2 - (want.low + want.high) / 2;
      const dx = ((l + r) / 2 - (want.left + want.right) / 2) * far * tanY * aspect, dy = low * far * tanY;
      const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      target.addScaledVector(right, dx).addScaledVector(up, dy);
      far *= grow;
    }
    // a room has one full size: the view comes no nearer than that (60 points to a room's radius on a phone, 78 on a PC)
    const full = this.phone ? 60 : 78, least = (R * height) / (2 * full * tanY);
    if (far < least) {
      const along = least - far;
      far = least;
      target.addScaledVector(look, 0); // (stays where it is: the ring is a little smaller than the space for it)
      void along;
    }
    return { target, far };
  }

  /**
   * How far the camera looks down. A little higher than the glade; on an upright phone, where the width decides how large the
   * ring can be, a big ring is looked at from higher still, so that it uses the height instead of leaving it to bare wood.
   */
  #slantFor(frame: Frame): number {
    const upright = frame.width < frame.height * 0.8;
    const degrees = upright ? SLANT.upright + 9 * smooth((frame.ringR - 2) / 2.2) : SLANT.wide;
    return (degrees * Math.PI) / 180;
  }

  /** Close to one room: it fills the width, at the same slant, with its far wall standing. */
  #close(frame: Frame, room: RoomIn): { target: THREE.Vector3; far: number } {
    const C = Inside3D.middle(room), R = ROOM;
    const tanY = Math.tan((FOV * Math.PI) / 360), aspect = frame.width / frame.height;
    const wide = (2.5 * R) / (2 * tanY * aspect * 0.92), tall = (2.7 * R) / (2 * tanY * (frame.usable / frame.height) * 0.86);
    const target = new THREE.Vector3(C.x, 0.62 * R, C.z - 0.1 * R);
    // the target is moved down by the space the buttons take, so that the room sits in the middle of what is left
    const far = Math.max(wide, tall);
    target.y -= ((frame.height - frame.usable - frame.top) / frame.height) * far * tanY * 0.95;
    return { target, far };
  }

  /** Every frame. */
  draw(frame: Frame): void {
    const { width, height } = frame;
    // pixels: a phone gets at most two to a point, and fewer when it is slow (as home/pace.ts does for the game)
    const pixels = Math.min(devicePixelRatio || 1, this.phone ? 2 : 2);
    if (pixels !== this.#pixels || this.canvas.width !== Math.round(width * pixels) || this.canvas.height !== Math.round(height * pixels)) {
      this.#pixels = pixels;
      this.gl.setPixelRatio(pixels);
      this.gl.setSize(width, height, false);
      this.lens.size(this.canvas.width, this.canvas.height);
    }
    const R = ROOM;
    // the trunk is a little wider than the ring, and grows with it
    const T = Math.max(3.3, frame.ringR + 1.95) * R;
    if (Math.abs(T - this.#trunkR) > 0.004 || !this.#cut.children.length) {
      this.#trunkR = T;
      this.#trunk.scale.set(T, 1, T);
      this.#trunk.material.uniforms.uRound.value = Math.PI * 2 * T;
      this.#floor.scale.set(T, 1, T);
      this.#floor.material.uniforms.uEdge.value = T;
      this.#buildCut();
      if (!this.#door.children.length) this.#buildDressing();
      this.#dress();
    }
    this.#door.position.set(0, 0, T - 0.06);
    this.#door.scale.setScalar(R * 1.05);
    if (frame.fire !== this.#fireKind) this.#buildFire(frame.fire);
    // a small ring has its fire nearer the door, so that the room behind it has space
    const fireZ = Math.max(0, (1.75 - frame.ringR) * R);
    const fireSize = Math.min(1.25, 0.82 + 0.06 * frame.ringR) * R;
    this.#fire.position.set(0, 0, fireZ);
    this.#fire.scale.setScalar(fireSize);

    // the rooms
    const n = frame.count;
    const live = new Set<number>();
    const focused = frame.rooms.find((r) => r.k === frame.focus);
    const zoomed = ease(frame.zoom);
    for (const room of frame.rooms) {
      live.add(room.k);
      const r = this.#room(room.k), C = Inside3D.middle(room);
      const isFocus = focused === room;
      // close to one room, the others in front of it fade away and the rest go dim
      const inFront = focused && !isFocus && C.z > Inside3D.middle(focused).z + 0.3 * R;
      const fade = focused && !isFocus ? 1 - zoomed * (inFront ? 1 : 0.55) : 1;
      r.group.visible = fade > 0.02 && room.grow > 0.01;
      r.group.position.copy(C);
      r.group.scale.setScalar(Math.max(0.001, room.grow));
      this.#shapeWall(r, room, isFocus ? zoomed : 0);
      this.#paintRoom(r, room, frame.hour, fade);
      this.#furnish(r, room, isFocus ? zoomed : 0);
      const index = frame.rooms.filter((q) => q.leaving === null).indexOf(room);
      const final = room.leaving === null ? Inside3D.middle({ angle: slotAngle(index, n), radius: ringRadius(n) }) : C;
      this.#people(r, room, final, !!inFront && zoomed > 0.5);
      for (const card of Object.values(r.cards)) (card!.mesh.material as THREE.ShaderMaterial).opacity = fade;
    }
    for (const [k, r] of this.#rooms) if (!live.has(k)) this.#dropRoom(r);
    // close to a room behind the fire, the flames would stand in front of it: they sink away (their light stays)
    const behind = focused && Inside3D.middle(focused).z < fireZ;
    this.#fire.visible = !(behind && zoomed > 0.35);
    this.#joinRooms(frame, zoomed);

    // the light
    const level = frame.fireLevel, t = frame.time;
    const flicker = 1 + 0.12 * Math.sin(t * 7.3) + 0.08 * Math.sin(t * 12.9 + 1) + 0.05 * Math.sin(t * 23.1);
    this.#stage.light(14, [{ at: new THREE.Vector3(0, 0.7 * fireSize, fireZ + 0.25), color: frame.fire === 3 ? '#ffb070' : '#ff9a52', strength: 2.1 * level * flicker }]);
    useLook(INSIDE[frame.hour]);
    LIGHT.uGlow.value = INSIDE[frame.hour].lamps * (1 + 0.02 * Math.sin(t * 2.1));
    LIGHT.uMist.value.set(80, 200);
    this.#bake(frame);
    for (const f of this.#flames) f.material.uniforms.uLevel.value = Math.min(1.5, 0.55 + 0.5 * level) * (0.94 + 0.06 * flicker);
    this.#fireGlow.material.uniforms.uStrength.value = 0.35 * level * flicker;
    (this.#sparks.material as THREE.ShaderMaterial).uniforms.uLevel.value = 0.7 + 0.3 * level;
    (this.#sparks.material as THREE.ShaderMaterial).uniforms.uPixels.value = this.#pixels * (height / 800) * 6;
    this.#shaft.material.uniforms.uStrength.value = { day: 0.22, dusk: 0.12, night: 0.05 }[frame.hour];
    (this.#shaft.material.uniforms.uColour.value as THREE.Color).copy({ day: new THREE.Color(0.8, 0.85, 0.75), dusk: new THREE.Color(1, 0.6, 0.4), night: new THREE.Color(0.45, 0.55, 0.9) }[frame.hour]);
    const pool = this.#door.getObjectByName('pool') as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
    pool.material.uniforms.uStrength.value = { day: 0.5, dusk: 0.35, night: 0.12 }[frame.hour];

    // the camera
    const ring = this.#fit(frame);
    const aim = focused ? this.#close(frame, focused) : ring;
    const goal = { target: ring.target.clone().lerp(aim.target, zoomed), far: ring.far + (aim.far - ring.far) * zoomed };
    if (!this.#aim.ready) (this.#aim.target.copy(goal.target), (this.#aim.far = goal.far), (this.#aim.ready = true));
    this.#aim.target.lerp(goal.target, 0.18);
    this.#aim.far += (goal.far - this.#aim.far) * 0.18;
    const slant = this.#slantFor(frame);
    const cam = this.camera;
    cam.aspect = width / height;
    cam.fov = FOV;
    cam.updateProjectionMatrix();
    cam.position.copy(this.#aim.target).add(new THREE.Vector3(0, Math.sin(slant), Math.cos(slant)).multiplyScalar(this.#aim.far));
    cam.lookAt(this.#aim.target);
    cam.updateMatrixWorld();

    // the lens: everything in the ring sharp, the far wall high up a little soft, the glow of fire and lamps
    const depth = this.#aim.far;
    this.lens.look.focus = depth;
    this.lens.look.range = (frame.ringR + 1.2) * R * (1 - 0.6 * zoomed);
    this.lens.look.blur = 0.55;
    this.lens.look.glow = 0.62;
    this.lens.look.vignette = 0.42;
    this.lens.look.warmth = INSIDE[frame.hour].warmth;
    this.lens.look.exposure = INSIDE[frame.hour].exposure;
    this.lens.look.saturation = 1.05;
    this.#stage.update(Date.now());
    LIGHT.uTime.value = performance.now() / 1000;
    this.lens.draw(this.scene, cam);
  }

  /** Where a point of the world is on the screen, in CSS pixels. */
  screen(p: THREE.Vector3, width: number, height: number): { x: number; y: number } {
    const q = p.clone().project(this.camera);
    return { x: ((q.x + 1) / 2) * width, y: ((1 - q.y) / 2) * height };
  }
  /**
   * Where to write a room's name: on a room at the back, over its wall, where nothing covers it (as a name plate); on the
   * others, just in front of its floor. Close to a room, under its floor.
   */
  nameAt(room: RoomIn, width: number, height: number, zoom = 0): { x: number; y: number; above: boolean } {
    const C = Inside3D.middle(room), r = this.#rooms.get(room.k);
    const tallest = r ? Math.max(...r.heights) : 0;
    if (zoom < 0.5 && tallest > 1.35 && Math.sin(room.angle) < -0.35) {
      const p = this.screen(C.clone().add(new THREE.Vector3(Math.cos(room.angle) * 0.75 * ROOM, tallest * ROOM * room.grow + 0.05, Math.sin(room.angle) * 0.75 * ROOM)), width, height);
      return { ...p, above: true };
    }
    return { ...this.screen(C.clone().add(new THREE.Vector3(0, 0, 1.0 * ROOM)), width, height), above: false };
  }
  /** Which room is under this point: its floor or the creature standing on it, the nearest first. */
  roomAt(x: number, y: number, frame: Frame): number | null {
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2((x / frame.width) * 2 - 1, 1 - (y / frame.height) * 2);
    ray.setFromCamera(ndc, this.camera);
    const order = [...frame.rooms].filter((r) => r.leaving === null && r.grow > 0.5).sort((a, b) => Math.sin(b.angle) * b.radius - Math.sin(a.angle) * a.radius);
    for (const room of order) {
      const C = Inside3D.middle(room);
      // the floor, and a box over it as tall as a creature
      for (const h of [0, 0.35, 0.7, 1.0]) {
        const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(C.z + 0.1 * ROOM));
        const hit = h === 0 ? ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3()) : ray.ray.intersectPlane(plane, new THREE.Vector3());
        if (!hit) continue;
        if (h === 0 && Math.hypot(hit.x - C.x, hit.z - C.z) < ROOM * 1.0) return room.k;
        if (h > 0 && Math.abs(hit.x - C.x) < ROOM * 0.6 && hit.y > 0 && hit.y < ROOM * 1.25) return room.k;
      }
    }
    return null;
  }
  /** Is this point on the door, in the gap at the front? */
  onDoor(x: number, y: number, frame: Frame): boolean {
    const d = this.screen(new THREE.Vector3(0, 0.25, this.#trunkR), frame.width, frame.height);
    const s = this.screen(new THREE.Vector3(0.75 * ROOM, 0.25, this.#trunkR), frame.width, frame.height);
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
      { what: 'the light of the lamps and the fire, worked out once (two of 136 x 36 x 40)', bytes: 136 * 36 * 40 * 8 * 2 },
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
