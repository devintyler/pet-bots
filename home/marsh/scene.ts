// The picture of the sample: the inside of the old tree as the game draws it (TreeHome in its game mode, the game's renderer,
// lens and stage), seen close by the fire, with two real creatures sitting at two of the fire's seats (shared/tree.ts). Only
// for the marshmallow samples: nothing of the game uses it.
import * as THREE from 'three';
import { must } from '../../shared/check.ts';
import { CreatureFile } from '../../shared/creature.ts';
import type { CreatureRecord } from '../../shared/creature.ts';
import { CreatureNow, ThingNow } from '../../shared/messages.ts';
import type { Act } from '../../shared/messages.ts';
import type { Place } from '../../shared/place.ts';
import { FeelSettings } from '../../shared/settings.ts';
import { TreeNow, fireAt, fireSeat, flamesFor, seatFor } from '../../shared/tree.ts';
import { pairSeats } from '../../shared/toasting.ts';
import type { Heard } from '../../shared/drawing.ts';
import type { ItemRecord } from '../../shared/item.ts';
import { createStage } from '../../draw/stage.ts';
import type { LivingStage } from '../../draw/stage.ts';
import type { Mover } from '../../draw/motion/mover.ts';
import { Lens } from '../lens.ts';
import { TreeHome } from '../tree/game.ts';
import type { Hour } from '../tree/paint.ts';

/** The three rooms of the example tree: two built, one being built. The fire is the size it has for three. */
const ROOMS = 3;
/** Which of the five seats round the fire the toaster has (shared/tree.ts): the front one on the left. With a friend the two sit across the fire, a little in front (`pairSeats`), as in the game. */
export const SEAT = 0;
/** Who toasts: one with hands in front, or a four-legged one, which holds the stick in its mouth. */
export const TOASTERS = ['steepwell', 'beware'] as const;
export const TOASTER = 'toaster', FRIEND = 'friend';
const FOV = 30;

export type Who = typeof TOASTER | typeof FRIEND;

export class Scene {
  readonly gl: THREE.WebGLRenderer;
  readonly lens: Lens;
  readonly stage: LivingStage;
  readonly home: TreeHome;
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  readonly scene = new THREE.Scene();
  /** Everything of the marshmallow's own (its stick, flames, smoke): in the world's measure. */
  readonly extra = new THREE.Group();
  readonly phone: boolean;
  records: Record<Who, CreatureRecord> | null = null;
  toasters: Record<(typeof TOASTERS)[number], CreatureRecord> | null = null;
  #place: Place | null = null;
  #now = 0; // the stage's clock, in ms: it runs at the page's pace and can be started afresh
  #hour: Hour = 'day';
  #friend = true;
  #size = { w: 1, h: 1 };
  /** The fire, in the world. */
  readonly fire = fireAt(ROOMS);
  readonly flames = flamesFor(ROOMS);

  readonly canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement, phone: boolean) {
    this.canvas = canvas;
    this.phone = phone;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; // the lens does the last step itself
    this.lens = new Lens(this.gl, phone ? { points: 38 } : {});
    this.lens.fine = !phone;
    this.stage = createStage({ renderer: this.gl });
    this.stage.feel(must(FeelSettings, { turn: 'card' }, 'feel'));
    this.home = new TreeHome(phone);
    this.scene.add(this.home.built().loose[0], this.stage.group, this.extra);
  }

  async load(): Promise<void> {
    const get = async (url: string) => (await fetch(url)).json();
    const [place, tree, steepwell, beware, selvedge] = await Promise.all([
      get('/home/places/glade-deep.json'), get('/shared/examples/tree/three-rooms.json'),
      get('/shared/examples/creatures/steepwell.json'), get('/shared/examples/creatures/beware.json'), get('/shared/examples/creatures/selvedge.json'),
    ]);
    this.toasters = { steepwell: must(CreatureFile, steepwell, 'steepwell').record, beware: must(CreatureFile, beware, 'beware').record };
    this.#place = place as Place;
    this.stage.place(this.#place);
    this.home.set(must(TreeNow, tree, 'tree'));
    this.records = { toaster: must(CreatureFile, steepwell, 'steepwell').record, friend: must(CreatureFile, selvedge, 'selvedge').record };
  }

  get now(): number {
    return this.#now;
  }
  get hour(): Hour {
    return this.#hour;
  }
  seat(who: Who): { x: number; z: number } {
    const pair = pairSeats(this.fire, seatFor(ROOMS), true);
    return who === TOASTER ? (this.#friend ? pair.toaster : fireSeat(SEAT, ROOMS)) : pair.friend;
  }
  /** Which way it faces to look at the fire. */
  facing(who: Who): 'left' | 'right' {
    return this.seat(who).x < this.fire.x ? 'right' : 'left';
  }

  /** Everybody afresh, sitting by the fire: the start of every play. */
  begin(o: { hour: Hour; friend: boolean; toaster: (typeof TOASTERS)[number] }): void {
    this.records!.toaster = this.toasters![o.toaster];
    this.#hour = o.hour;
    this.#friend = o.friend;
    this.stage.afresh();
    this.#now = 1_000_000;
    for (const who of o.friend ? [TOASTER, FRIEND] as const : [TOASTER] as const) this.creature(who, { feel: 'calm' });
  }
  creature(who: Who, o: { feel?: CreatureNow['feel'] } = {}): void {
    const s = this.seat(who);
    this.stage.creature(must(CreatureNow, { id: who, record: this.records![who], at: { patch: 'tree', x: s.x, z: s.z }, facing: this.facing(who), feel: o.feel ?? 'calm', stance: 'sit' }, who));
  }
  thing(id: string, record: ItemRecord, heldBy: string | null): void {
    this.stage.thing(must(ThingNow, heldBy ? { id, record, heldBy } : { id, record, at: { patch: 'tree', x: this.fire.x, z: this.fire.z } }, id));
  }
  gone(id: string): void {
    this.stage.gone(id);
  }
  /** An act, on the stage's clock: `at` and `long` in seconds from now. */
  act(who: Who, act: Omit<Act, 'act' | 'who' | 'starts' | 'arrives' | 'ends' | 'path' | 'works'> & { long: number; at?: number }): void {
    const starts = this.#now + (act.at ?? 0) * 1000, { long, at, ...rest } = act;
    void at;
    this.stage.act({ act: ++this.#acts, who, path: [], works: true, starts, arrives: starts, ends: starts + long * 1000, ...rest } as Act);
  }
  #acts = 0;
  /** The creature's moving parts, for the sample's own little scripts. */
  mover(who: Who): Mover | null {
    return this.stage.parts().actors.find((a) => a.id === who)?.mover ?? null;
  }
  /** The stage's drawing of a thing (its mesh), to turn and stretch it after the stage has placed it. */
  propMesh(id: string): THREE.Mesh | null {
    return this.stage.parts().props.find((p) => p.id === id)?.view.drawing.mesh ?? null;
  }

  set onSound(hear: ((heard: Heard, from: { side: number; near: number }) => void) | null) {
    this.stage.onSound = hear && ((heard) => hear(heard, this.from(heard.id)));
  }
  /** Where a sound comes from: its side of the screen. */
  from(id: string): { side: number; near: number } {
    const at = this.stage.where(id)?.middle;
    if (!at) return { side: 0, near: 1 };
    const p = at.clone().project(this.camera);
    return { side: Math.max(-1, Math.min(1, p.x)), near: 1 };
  }

  // ---- every frame ----

  resize(w: number, h: number, pixels: number): void {
    this.#size = { w, h };
    this.gl.setPixelRatio(pixels);
    this.gl.setSize(w, h, false);
    this.lens.size(this.canvas.width, this.canvas.height);
  }
  /** Seen close: the toaster and its marshmallow fill the picture. */
  close = false;
  /**
   * The view: from a little above, as the game looks into the tree, close on the fire: the toaster, the friend beside it and
   * the fire. `close`: the toaster and the marshmallow, large.
   */
  #aim(): void {
    const { w, h } = this.#size, aspect = w / Math.max(1, h), upright = aspect < 1;
    // with a friend the two sit across the fire, a little in front: both whole; alone, the toaster and the fire
    const xs = [this.seat(TOASTER).x, ...(this.#friend ? [this.seat(FRIEND).x] : [this.fire.x + 0.5])];
    const left = Math.min(...xs), right = Math.max(...xs);
    let [from, to] = upright ? [left - 0.5, right + 0.5] : [left - 0.9, right + 0.9];
    if (this.close) [from, to] = upright ? [this.seat(TOASTER).x - 0.4, this.fire.x + 0.1] : [this.seat(TOASTER).x - 0.6, this.fire.x + 0.6];
    const halfWide = (to - from) / 2, tall = this.close ? 1.4 : 2.3;
    const slant = THREE.MathUtils.degToRad(upright ? 16 : 12);
    const vHalf = THREE.MathUtils.degToRad(FOV / 2), hHalf = Math.atan(Math.tan(vHalf) * aspect);
    const far = Math.max(halfWide / Math.tan(hHalf), (tall / 2) / Math.tan(vHalf) * 1.1);
    // a little low on the screen, so that the buttons below cover floor and not the fire
    const target = new THREE.Vector3((from + to) / 2, (this.close ? 0.55 : upright ? 0.78 : 0.62) - (upright ? 0.12 * far / 6 : 0), this.fire.z + 0.55);
    this.camera.fov = FOV;
    this.camera.aspect = aspect;
    this.camera.position.set(target.x, target.y + Math.sin(slant) * far, target.z + Math.cos(slant) * far);
    this.camera.lookAt(target);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.#far = far;
  }
  #far = 10;
  /** Moves everything on by `seconds` (the page's pace) and draws. `before` runs after the stage has moved, before drawing. */
  draw(seconds: number, before: () => void): void {
    this.#now += seconds * 1000;
    const { w, h } = this.#size;
    this.stage.light(21, this.home.lamps()); // under a roof it is always lamp-time, as in the game; the fire's light is the last frame's
    this.home.frame({ now: Date.now(), seconds, hour: this.#hour === 'day' ? 15.5 : 23, width: w, height: h, top: 0, bottom: 0, names: () => ({ name: '', asleep: false }), gifts: () => [] }); // then the tree's own light
    this.stage.update(this.#now);
    this.#aim();
    before();
    this.home.lens(this.lens.look);
    this.lens.look.focus = this.#far;
    this.lens.look.range = 2.2;
    this.lens.draw(this.scene, this.camera);
  }
  /** Where a point of the world is on the screen, in CSS pixels. */
  screen(p: THREE.Vector3): { x: number; y: number } {
    const q = p.clone().project(this.camera);
    return { x: ((q.x + 1) / 2) * this.#size.w, y: ((1 - q.y) / 2) * this.#size.h };
  }
}
