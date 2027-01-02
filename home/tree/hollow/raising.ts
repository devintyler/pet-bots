// A room that is built before everybody's eyes (docs/notes/room-ceremony.md): small lights come over from the fire and wake the
// hammer and the saw, boards fly up from the heap and are nailed on, one slips and is put back, the saw runs along the crooked
// tops; then it all holds its breath, draws itself together, and pops into the finished room.
//
// Everything here is worked out from the time alone (`STEPS` in shared/ceremony.ts): nothing is counted from frame to frame, so a
// slow phone shows the same story as a PC, and whoever looks away for a moment comes back in the right place. What is heard
// and what flies off it (dust, sawdust) is the page's (home/ceremony/play.ts), from the list `beats`.
//
// The measure is a room's own: its middle on the floor is 0, x to the right, z to the front, in the tree's units (ROOM).
import * as THREE from 'three';
import type { Drawing } from '../../../draw/ink/index.ts';
import { MOST_TRIES, STEPS, TRIES, boardTimes, trying } from '../../../shared/ceremony.ts';
import { farSide, rimHeight } from '../ring.ts';
import * as piece from './pieces.ts';
import { Lights, rawBoard } from './surfaces.ts';

const clamp = (v: number, least = 0, most = 1) => Math.min(Math.max(v, least), most);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { const v = clamp(t); return v * v * (3 - 2 * v); };
/** A number from 0 to 1 that is always the same for the same two. */
const dice = (i: number, n: number) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
/** A small bounce that dies away: 1 at the start, then over and back. */
const ring = (t: number, quick: number, dies: number) => (t < 0 ? 0 : Math.exp(-dies * t) * Math.cos(quick * t));
type V = { x: number; y: number; z: number };

const BOARDS = 13;
/** How far round the wall the boards go to each side of its high middle, and how far out they stand (room radii): behind the frame. */
const AROUND = 1.6, OUT = 1.09;
/** A board is in the air for so long. */
const FLIES = 0.62;
/** The one that slips: a tall one, a little to the right of the middle, so that everybody sees it. */
const SLIPS = 9;
/** In which order they are nailed on: three in the middle, one by one, where everybody sees them; then a run from left to right. */
const ORDER = [6, 4, 8, 0, 1, 2, 3, 5, 7, 9, 10, 11, 12];
const SLIP = { creaks: STEPS.slips, falls: STEPS.slips + 1.05, lands: STEPS.slips + 1.32, up: STEPS.slips + 1.62, back: STEPS.slips + 2.02, hits: [STEPS.slips + 2.16, STEPS.slips + 2.4] };
const TRIMS = { from: STEPS.trims, to: STEPS.trims + 2.1 };

type Board = { angle: number; high: number; crook: number; tilt: number; lands: number; hits: number[]; from: V; mesh: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial> };
/** Something that is heard, and seen to do something: when, what, where, how strongly (0 to 1). */
export type Beat = { at: number; what: 'light' | 'wake' | 'lift' | 'land' | 'nail' | 'creak' | 'fall' | 'clatter' | 'saw' | 'lie' | 'rattle' | 'crouch' | 'pop' | 'thing' | 'try' | 'bloom'; where: V; strong: number };

/** The hammer as it lies in a room that is being built (`#furnish` in inside.ts), and how large it is once it is awake. */
const LIES = { hammer: { x: 0.42, y: 0.05, z: 0.18, turn: -1.45 }, saw: { x: -0.15, y: 0.035, z: 0.05 }, size: 1.05 }, AWAKE = 1.75;
const HAMMER_LONG = 0.3;

export class Raising {
  /** In the tree's `root`, at the room's middle: what stands where and squashes with it. */
  readonly group = new THREE.Group();
  /** The lights, in the same place, but never squashed. */
  readonly air = new THREE.Group();
  readonly beats: Beat[] = [];
  #boards: Board[] = [];
  #visits: { at: number; where: V; side: number; strong: number }[] = []; // the hammer's, in their order
  #hammer: THREE.Object3D;
  #saw: THREE.Object3D;
  #heap: THREE.Object3D;
  #drawings: Drawing[] = [];
  #lights = new Lights(90);
  #s: number;
  #fire: V;
  #far: number;
  #rim: (a: number) => number;

  /** `angle`, `spread`: where the room is in the ring (ring.ts); `size` a room's radius; `fire`: the fire, from the room's middle. */
  constructor(o: { angle: number; spread: number; size: number; fire: V }) {
    const s = (this.#s = o.size);
    this.#fire = o.fire;
    this.#far = farSide(o.angle, 1);
    this.#rim = (a) => rimHeight(a, o.angle, o.spread, 1);
    const pitch = (2 * AROUND) / BOARDS, wide = pitch * OUT * 1.0, lands = boardTimes(BOARDS);
    // from the left of the screen to the right. The view has come close by then, so the wall stands at the far side (inside.ts)
    const far = this.#far, way = Math.cos(far - AROUND) <= Math.cos(far + AROUND) ? 1 : -1;
    for (const [turn, i] of ORDER.entries()) {
      const angle = far + way * (-AROUND + pitch * (i + 0.5)), high = Math.max(0.14, this.#rim(angle)), material = rawBoard(dice(i, 1));
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(wide * s, s, 0.035 * s).translate(0, s / 2, 0), material);
      mesh.rotation.order = 'YXZ';
      this.group.add(mesh);
      const at = STEPS.boards + lands[turn], hits = i === SLIPS ? [at + 0.17] : turn < 3 ? [at + 0.2, at + 0.5] : [at + 0.14];
      this.#boards[i] = { angle, high, crook: (0.05 + 0.24 * dice(i, 2)) * Math.min(1, high * 1.3), tilt: (dice(i, 3) - 0.5) * 0.14, lands: at, hits, mesh, from: { x: (-0.2 + 0.1 * dice(i, 4)) * s, y: 0.12 * s, z: 0.1 * s } };
      material.uniforms.uSize.value.set(wide, high);
    }
    const add = (d: Drawing) => {
      const mesh = new THREE.Mesh(d.mesh.geometry, d.mesh.material);
      this.#drawings.push(d);
      this.group.add(mesh);
      return mesh;
    };
    [this.#heap, this.#saw, this.#hammer] = [add(piece.planks()), add(piece.saw()), add(piece.hammer())];
    this.air.add(this.#lights.points);
    this.#plan();
  }

  // ---- what happens when ----
  #plan(): void {
    const s = this.#s, say = (at: number, what: Beat['what'], where: V, strong = 1) => this.beats.push({ at, what, where, strong });
    const mid: V = { x: 0, y: 0.5 * s, z: 0 };
    for (let i = 0; i < LIGHTS; i++) say(STEPS.lights + i * 0.13, 'light', this.#fire, 0.4);
    say(STEPS.wakes, 'wake', { x: LIES.hammer.x * s, y: 0.1, z: LIES.hammer.z * s }, 1);
    say(STEPS.wakes + 0.45, 'wake', { x: 0, y: 0.15, z: 0.05 }, 0.7);
    for (const [i, b] of this.#boards.entries()) {
      const foot = this.#foot(b), strong = b.hits.length > 1 ? 1 : 0.62 + 0.2 * dice(i, 5);
      say(b.lands - FLIES, 'lift', b.from, strong);
      say(b.lands, 'land', foot, strong);
      for (const [n, at] of b.hits.entries()) this.#nail(at, b, strong * (n ? 0.85 : 1));
    }
    const loose = this.#boards[SLIPS];
    say(SLIP.creaks, 'creak', this.#nailOf(loose), 0.9);
    say(SLIP.falls, 'fall', this.#foot(loose), 0.8);
    say(SLIP.lands, 'clatter', { x: this.#foot(loose).x * 0.72, y: 0.04, z: this.#foot(loose).z * 0.72 }, 1);
    say(SLIP.up, 'lift', this.#foot(loose), 0.8);
    say(SLIP.back, 'land', this.#foot(loose), 0.9);
    for (const at of SLIP.hits) this.#nail(at, loose, 1);
    for (let t = TRIMS.from + 0.15; t < TRIMS.to; t += 0.15) say(t, 'saw', this.#sawAt(t), 0.7 + 0.3 * dice(Math.round(t * 20), 1));
    say(STEPS.hush + 0.35, 'lie', { x: 0.42 * s, y: 0.05, z: 0.3 * s }, 0.7);
    say(STEPS.hush + 0.6, 'lie', { x: -0.3 * s, y: 0.05, z: 0.3 * s }, 0.5);
    for (let t = STEPS.hush + 1, i = 0; t < STEPS.crouch; t += 0.13 - i * 0.004, i++) say(t, 'rattle', this.#nailOf(this.#boards[(i * 5) % BOARDS]), 0.15 + i * 0.06);
    say(STEPS.crouch, 'crouch', mid, 1);
    say(STEPS.pop, 'pop', mid, 1);
    for (const [i, name] of (['chest', 'shelf', 'pillow'] as const).entries()) say(STEPS.things + i * 0.38, 'thing', { chest: { x: -0.5 * s, y: 0.1, z: -0.5 * s }, shelf: { x: 0.27 * s, y: 0.7 * s, z: -0.6 * s }, pillow: { x: 0.04 * s, y: 0.1, z: 0.14 * s } }[name], 0.8);
    for (let i = 0; i < MOST_TRIES; i++) say(STEPS.chooses + TRIES.first + i * TRIES.each, 'try', { x: 0.04 * s, y: 0.1, z: 0.1 * s }, 0.5 + 0.2 * i);
    say(STEPS.colours, 'bloom', { x: 0.04 * s, y: 0.1, z: 0.1 * s }, 1);
    this.beats.sort((a, b) => a.at - b.at);
    this.#visits.sort((a, b) => a.at - b.at);
  }
  #foot = (b: Board): V => ({ x: Math.cos(b.angle) * OUT * this.#s, y: 0, z: Math.sin(b.angle) * OUT * this.#s });
  #nailOf = (b: Board): V => ({ x: Math.cos(b.angle) * (OUT - 0.1) * this.#s, y: b.high * 0.52 * this.#s, z: Math.sin(b.angle) * (OUT - 0.1) * this.#s });
  #nail(at: number, b: Board, strong: number): void {
    const where = this.#nailOf(b);
    this.beats.push({ at, what: 'nail', where, strong });
    this.#visits.push({ at, where, side: where.x < -0.05 ? -1 : 1, strong });
  }

  // ---- how it looks at a moment ----
  /** How much the whole room is squashed or stretched: trembling, drawing itself together, and the pop. */
  squash(t: number): { wide: number; high: number } {
    let high = 1;
    if (t >= STEPS.pop) {
      const u = t - STEPS.pop;
      high = 1 + Math.exp(-4.3 * u) * (-0.3 * Math.cos(12.5 * u) + 0.36 * Math.sin(12.5 * u));
    } else if (t > STEPS.crouch) high = 1 - 0.3 * smooth((t - STEPS.crouch) / (STEPS.pop - STEPS.crouch - 0.06));
    else if (t > STEPS.hush + 0.9) {
      const grows = (t - STEPS.hush - 0.9) / (STEPS.crouch - STEPS.hush - 0.9);
      high = 1 + 0.016 * grows * Math.sin(t * 47) + 0.05 * grows * grows; // it breathes in, and trembles
    }
    return { high, wide: 1 - (high - 1) * 0.34 };
  }
  /** How large each of its things is, as they pop up one after the other: 0 not there yet, 1 as it stays. */
  thing(name: string, t: number): { wide: number; high: number } {
    const gift = /^gift(\d)$/.exec(name), order = { chest: 0, shelf: 0.38, pillow: 0.76 }[name];
    const from = gift ? STEPS.things + 1.1 + Number(gift[1]) * 0.12 : name === 'you' ? STEPS.colours + 1.1 : STEPS.things + (order ?? 0);
    const u = t - from;
    if (u <= 0) return { wide: 0, high: 0 };
    const high = Math.min(1, u / 0.08) * (1 + Math.exp(-6.5 * u) * 0.55 * Math.sin(17 * u));
    // the cushion gets its colour as the spreading begins, with a little jump of its own
    const again = name === 'pillow' && t > STEPS.colours ? 0.16 * ring(t - STEPS.colours - 0.05, 16, 6) : 0;
    return { high: high + again, wide: Math.min(1, u / 0.08) * (1 - (high - 1) * 0.5 - again * 0.5) };
  }
  /** The frame opens as the tools wake: its rough old boards draw in to posts (`uOpen` in surfaces.ts), one shake after another. */
  open(t: number): number {
    const u = (t - STEPS.wakes - 0.35) / 0.75;
    return smooth(u) + 0.12 * Math.max(0, ring(u - 1, 9, 4)) * (u > 1 ? 1 : 0);
  }
  /** How many colours it tries (`tries` of the ceremony). */
  tries = MOST_TRIES;
  /** How far its colours have come, in room radii (`uBloom` in surfaces.ts). */
  bloom(t: number): number {
    if (t >= STEPS.colours) return -0.2 + 3 * smooth((t - STEPS.colours) / 2.1) ** 1.15;
    const tries = trying(t, this.tries); // in the choosing each colour comes some way up the wall, and goes again
    return tries ? 0.85 + 0.95 * tries.part : -1;
  }
  /** Light from inside: it grows in the quiet, is brightest at the pop, and sinks to a soft shine. 0 to about 1.5. */
  shine(t: number): number {
    if (t < STEPS.hush + 0.8) return 0;
    if (t < STEPS.pop) return 0.75 * smooth((t - STEPS.hush - 0.8) / (STEPS.pop - STEPS.hush - 0.8)) ** 1.6;
    return 1.5 * Math.exp(-2.6 * (t - STEPS.pop)) + 0.16 * Math.exp(-0.5 * (t - STEPS.pop)) + 0.3 * Math.exp(-(((t - STEPS.colours - 0.7) / 0.7) ** 2));
  }
  /** How quiet and dark it is round the room, 0 to 1. */
  dusk(t: number): number {
    return 0.9 * smooth((t - STEPS.hush) / 1.4) * (1 - smooth((t - STEPS.pop) / 0.35)) + 0.22 * smooth((t - 0.1) / 1.5) * (1 - smooth((t - STEPS.wakes - 0.6) / 1));
  }
  /** What everybody looks at: the lights, then the board in the air and the hammer, the loose board, the saw, the room. */
  looksAt(t: number): V {
    const s = this.#s, mid = { x: 0, y: 0.45 * s, z: 0 };
    if (t < STEPS.wakes) return this.#lightAt(1, t);
    if (t < SLIP.creaks) return t < STEPS.boards ? { x: 0.1 * s, y: 0.3 * s, z: 0.1 * s } : this.#hammerAt(t).head;
    if (t < SLIP.back) return t < SLIP.falls ? this.#nailOf(this.#boards[SLIPS]) : { x: 0.4 * this.#foot(this.#boards[SLIPS]).x, y: 0.1, z: 0.3 * s };
    if (t > TRIMS.from && t < TRIMS.to) return this.#sawAt(t);
    return mid;
  }

  /** `tall`: what the lights need to know of the picture (Lights.begin). `dim`: how much of the room is seen. */
  update(t: number, tall: number, dim: number): void {
    const s = this.#s, popped = t >= STEPS.pop, shine = this.shine(t), { wide, high } = popped ? { wide: 1, high: 1 } : this.squash(t);
    this.group.scale.set(wide, high, Math.min(1, wide)); // never back into the trunk's wall
    const cut = this.#cutUpTo(t);
    for (const [i, b] of this.#boards.entries()) this.#placeBoard(i, b, t, cut, shine, dim);
    // the heap sinks as it is used up
    const left = this.#boards.filter((b) => b.lands - FLIES > t).length / BOARDS;
    this.#heap.visible = !popped && left > 0;
    this.#heap.position.set(LIES.saw.x * s, LIES.saw.y, LIES.saw.z * s);
    this.#heap.scale.set(s * LIES.size, s * LIES.size * Math.max(0.3, left), s * LIES.size);
    const gone = clamp((t - STEPS.pop) / 0.14), hammer = this.#hammerAt(t);
    this.#hammer.visible = this.#saw.visible = gone < 1;
    this.#hammer.position.set(hammer.at.x, hammer.at.y, hammer.at.z);
    this.#hammer.rotation.z = hammer.turn;
    this.#hammer.scale.set(hammer.size * s * (1 - gone), hammer.size * s * hammer.long * (1 - gone), hammer.size * s);
    this.#placeSaw(t, gone);
    this.#shineOn(t, tall, dim, hammer.head);
  }

  #placeBoard(i: number, b: Board, t: number, cut: number, shine: number, dim: number): void {
    const { mesh } = b, s = this.#s, u = mesh.material.uniforms, foot = this.#foot(b), faces = Math.atan2(-Math.cos(b.angle), -Math.sin(b.angle));
    u.uFade.value = dim;
    u.uSeam.value = shine * (t < STEPS.pop ? 1.5 : 0.7);
    u.uWork.value = smooth((t - STEPS.wakes) / 0.6);
    u.uNails.value = b.hits.filter((h) => t >= h).length + (i === SLIPS && t >= SLIP.hits[0] ? 1 : 0);
    const since = t - (b.lands - FLIES), trimmed = (b.angle - this.#far) * this.#way >= cut, tall = b.high + (trimmed ? 0 : b.crook);
    mesh.visible = since > 0 && t < STEPS.pop + 1.1;
    if (!mesh.visible) {
      // One of them is drawn from the start, too small to see: the graphics card then has its shader ready, and does not stop for it.
      if (i === 0 && since <= 0) (mesh.visible = true, mesh.position.set(0, 0.1, 0), mesh.scale.setScalar(1e-4));
      return;
    }
    mesh.rotation.set(0, faces, 0);
    u.uSize.value.y = tall;
    if (t >= STEPS.pop) return this.#flyOff(i, b, t - STEPS.pop, foot, faces, tall);
    const slips = i === SLIPS && t >= SLIP.creaks && t < SLIP.back;
    if (slips) return this.#slip(b, t, foot, faces, tall);
    const again = i === SLIPS && t >= SLIP.back, lands = again ? SLIP.back : b.lands, air = clamp(again ? 1 : since / FLIES);
    if (air < 1) return this.#fly(b, air, foot, faces, tall);
    // it lands hard, is a little shorter for a moment, and shakes at every blow
    const hits = again ? SLIP.hits : b.hits, blow = hits.reduce((sum, h) => sum + ring(t - h, 42, 13), 0), land = ring(t - lands, 26, 9);
    const nailed = hits.filter((h) => t >= h).length / hits.length;
    mesh.position.set(foot.x, 0, foot.z);
    mesh.rotation.z = b.tilt * (trimmed ? 0.45 : 1) * (1 + 0.8 * (1 - nailed)) + 0.05 * blow + 0.09 * land * (i % 2 ? 1 : -1);
    mesh.scale.set(1 + 0.12 * land + 0.05 * blow, tall * (1 - 0.13 * land - 0.06 * blow), 1);
    void s;
  }
  /** From the heap to its place: up in a bow, turning over once, and down. */
  #fly(b: Board, air: number, foot: V, faces: number, tall: number): void {
    const go = air < 0.16 ? 0 : smooth((air - 0.16) / 0.84) ** 1.1, lift = Math.sin(Math.PI * clamp((air - 0.05) / 0.95) ** 0.85), s = this.#s, turn = 1 - go;
    const { mesh } = b, lay = Math.PI / 2, tip = lay * turn + Math.PI * 2 * turn * (b.angle % 2 > 1 ? -1 : 1) * smooth(air * 1.6);
    const mid = tall * s * 0.5; // it turns round its middle, not its foot
    const x = mix(b.from.x, foot.x, go), y = mix(b.from.y, mid, go) + lift * 0.75 * s, z = mix(b.from.z, foot.z, go);
    mesh.rotation.y = faces * go;
    mesh.rotation.z = tip;
    const ty = mesh.rotation.y, side = Math.sin(tip) * mid, up = Math.cos(tip) * mid;
    mesh.position.set(x + side * Math.cos(ty), y - up, z - side * Math.sin(ty));
    mesh.scale.set(1, tall * mix(0.75, 1.06, go), 1);
  }
  /** Held by one nail near its top: it swings down and back, lets go, falls flat on the floor with a bounce, and comes up again. */
  #slip(b: Board, t: number, foot: V, faces: number, tall: number): void {
    const { mesh } = b, s = this.#s, hang = tall * 0.92 * s, way = foot.x > 0 ? -1 : 1; // into the room, not out over those who watch
    const swing = (at: number) => { const u = at - SLIP.creaks; return b.tilt + way * (0.75 * (1 - Math.exp(-3.2 * u) * Math.cos(8.5 * u)) + 0.12 * u); };
    // turned by `a` round the nail
    const about = (a: number, drop: number, inward: number) => {
      const side = Math.sin(a) * hang;
      mesh.rotation.set(0, faces, a);
      const k = 1 - inward;
      mesh.position.set(foot.x * k + side * Math.cos(faces), hang - Math.cos(a) * hang - drop, foot.z * k - side * Math.sin(faces));
    };
    mesh.scale.set(1, tall, 1);
    if (t < SLIP.falls) return about(swing(t), 0, 0);
    const flat = (way * Math.PI) / 2;
    if (t < SLIP.up) {
      const u = clamp((t - SLIP.falls) / (SLIP.lands - SLIP.falls)), fell = u * u, hop = t > SLIP.lands ? 0.12 * s * Math.abs(Math.sin((t - SLIP.lands) * 14)) * Math.exp(-9 * (t - SLIP.lands)) : 0;
      about(mix(swing(SLIP.falls), flat, fell), fell * hang - hop - 0.05 * s * fell, 0.28 * fell);
      return;
    }
    const u = smooth((t - SLIP.up) / (SLIP.back - SLIP.up));
    about(mix(flat, b.tilt - way * Math.PI * 2, u), mix(hang - 0.05 * s, 0, u) - 0.5 * s * Math.sin(Math.PI * u), 0.28 * (1 - u));
  }
  /** The pop: every board leaves its place at once, outwards and up, turning, smaller and smaller. */
  #flyOff(i: number, b: Board, u: number, foot: V, faces: number, tall: number): void {
    const { mesh } = b, s = this.#s, out = (1.3 + 0.7 * dice(i, 6)) * s, up = (2.1 + 1.3 * dice(i, 7)) * s, c = Math.cos(b.angle), d = Math.sin(b.angle);
    // those that would fly into the trunk's wall behind go more to the sides and up
    mesh.position.set(foot.x + c * out * u * 1.3, 0.2 * s + up * u - 2.6 * s * u * u, foot.z + Math.max(-0.1, d) * out * u + 0.3 * u * s);
    mesh.rotation.set(u * (3 + 4 * dice(i, 8)), faces + u * 3, u * (8 * dice(i, 9) - 4));
    const size = (1 - smooth(u / 0.95)) * 0.8;
    mesh.scale.set(size, tall * size * 0.85, size);
  }

  // ---- the hammer and the saw ----
  /** Where the hammer's handle ends, how it is turned, and where its head is. */
  #hammerAt(t: number): { at: V; turn: number; size: number; long: number; head: V } {
    const s = this.#s, lies = { x: LIES.hammer.x * s, y: LIES.hammer.y, z: LIES.hammer.z * s }, rest = { x: 0.3 * s, y: 0.55 * s, z: 0.45 * s };
    const visits = this.#visits, bob = { x: 0.03 * s * Math.sin(t * 2.3), y: 0.045 * s * Math.sin(t * 3.9), z: 0 };
    const STRIKE = 1.5, BACK = 0.75, long = HAMMER_LONG * AWAKE * s;
    const headOf = (at: V, turn: number, size: number): V => ({ x: at.x - Math.sin(turn) * HAMMER_LONG * size * s, y: at.y + Math.cos(turn) * HAMMER_LONG * size * s, z: at.z });
    const hold = (v: (typeof visits)[number]): V => ({ x: v.where.x - v.side * long * 0.95, y: v.where.y + 0.02, z: v.where.z + 0.1 * s });
    const done = (at: V, turn: number, size = AWAKE, stretch = 1) => ({ at, turn, size, long: stretch, head: headOf(at, turn, size) });
    const wake = STEPS.wakes;
    if (t < wake) return done(lies, LIES.hammer.turn, LIES.size);
    if (t < visits[0].at - 0.9) {
      // it twitches, hops up, and has a good shake
      const u = t - wake, up = smooth((u - 0.25) / 0.45), jump = Math.sin(Math.PI * clamp((u - 0.25) / 0.6)) * 0.35 * s;
      const shake = u < 0.25 ? 0.16 * Math.sin(u * 60) : 0.34 * ring(u - 0.85, 21, 3.4);
      return done({ x: mix(lies.x, rest.x, up) + bob.x * up, y: mix(lies.y, rest.y, up) + jump + bob.y * up, z: mix(lies.z, rest.z, up) }, mix(LIES.hammer.turn, 0, up) + shake, mix(LIES.size, AWAKE, up), 1 + 0.22 * ring(u - 0.5, 18, 5));
    }
    if (t > STEPS.hush) {
      // it is done: a small bow, and down on the floor
      const u = t - STEPS.hush, down = smooth((u - 0.05) / 0.32) ** 1.6, flat = { x: 0.08 * s, y: 0.05, z: 0.5 * s };
      const tremble = t > STEPS.hush + 1 ? 0.012 * s * Math.abs(Math.sin(t * 41)) * (t - STEPS.hush) : 0;
      return done({ x: mix(rest.x, flat.x, down), y: mix(rest.y, flat.y, down) + 0.07 * s * Math.abs(Math.sin((u - 0.37) * 15)) * Math.exp(-8 * Math.max(0, u - 0.37)) * (u > 0.37 ? 1 : 0) + tremble, z: mix(rest.z, flat.z, down) }, mix(0, -1.5, down), AWAKE);
    }
    const next = visits.findIndex((v) => v.at >= t), to = next < 0 ? null : visits[next], from = next === 0 ? null : visits[next < 0 ? visits.length - 1 : next - 1];
    const a = from ? hold(from) : rest, since = from ? t - from.at : 9, struck = from ? -from.side * STRIKE : 0;
    const left = to ? to.at - t : 9, gap = to && from ? to.at - from.at : 9;
    if (left > 0.75 && since > 0) {
      // nothing to do for a while: back to the middle, looking on; proud of its work, it spins round once
      const u = smooth((since - 0.1) / 0.5), proud = from && gap > 1.5 && gap < 9 ? smooth((since - 0.55) / 0.6) : 0, shocked = t > SLIP.creaks && t < SLIP.back ? 1 : 0;
      const jump = shocked ? 0.3 * s * Math.exp(-5 * Math.max(0, t - SLIP.lands)) * Math.abs(Math.sin(Math.max(0, t - SLIP.lands) * 9)) : 0;
      return done({ x: mix(a.x, rest.x, u) + bob.x, y: mix(a.y, rest.y, u) + bob.y + jump, z: mix(a.z, rest.z, u) }, mix(struck, 0, smooth(since / 0.35)) - proud * Math.PI * 2 + 0.3 * shocked * smooth((t - SLIP.creaks) / 0.3) * (this.#nailOf(this.#boards[SLIPS]).x > rest.x ? 1 : -1), AWAKE, 1 + 0.12 * ring(since - 1.15, 20, 6));
    }
    // on its way to the next nail: it draws back, and strikes
    const b = hold(to!), whole = Math.min(0.75, gap), u = smooth(1 - (left - 0.1) / Math.max(0.05, whole - 0.14)), wind = to!.side * BACK * (gap < 0.5 ? 0.75 : 1);
    const begin = gap > 0.75 ? { at: { x: rest.x + bob.x, y: rest.y + bob.y, z: rest.z }, turn: 0 } : { at: a, turn: struck };
    const hit = clamp(1 - left / 0.1) ** 2, turn = mix(mix(begin.turn, wind, smooth(u * 1.3)), -to!.side * STRIKE, hit);
    return done({ x: mix(begin.at.x, b.x, u), y: mix(begin.at.y, b.y, u) + 0.16 * s * Math.sin(Math.PI * u) * Math.min(1, gap * 1.6), z: mix(begin.at.z, b.z, u) }, turn, AWAKE, 1 + 0.1 * (1 - hit) * u);
  }
  get #way(): number {
    return (this.#boards[1].angle - this.#boards[0].angle) > 0 ? 1 : -1;
  }
  /** How far the saw has come: everything beyond this (an angle from the wall's middle, left to right) is trimmed. It goes from right to left. */
  #cutUpTo(t: number): number {
    return mix(AROUND + 0.1, -AROUND - 0.1, smooth((t - TRIMS.from) / (TRIMS.to - TRIMS.from)));
  }
  #sawAt(t: number): V {
    const a = clamp(this.#cutUpTo(t), -AROUND, AROUND) * this.#way + this.#far, s = this.#s;
    return { x: Math.cos(a) * OUT * s, y: Math.max(0.14, this.#rim(a)) * s + 0.03 * s, z: Math.sin(a) * OUT * s + 0.05 * s };
  }
  #placeSaw(t: number, gone: number): void {
    const s = this.#s, m = piece.SAW_MIDDLE, rest = { x: -0.66 * s, y: 0.3 * s, z: 0.72 * s };
    const lies = { x: (LIES.saw.x + m.x * LIES.size) * s, y: LIES.saw.y + m.y * LIES.size * s, z: LIES.saw.z * s + 0.01 };
    const up = smooth((t - STEPS.wakes - 0.65) / 0.5), works = smooth((t - TRIMS.from + 0.45) / 0.4) * (1 - smooth((t - TRIMS.to) / 0.35)), down = smooth((t - STEPS.hush - 0.25) / 0.32) ** 1.6;
    const bob = 0.05 * s * Math.sin(t * 3.1 + 2) * up * (1 - works) * (1 - down), edge = this.#sawAt(t), back = Math.sin(t * 21) * 0.11 * s * works;
    const jump = Math.sin(Math.PI * clamp((t - STEPS.wakes - 0.6) / 0.6)) * 0.25 * s;
    const ahead = this.#sawAt(t + 0.08), slope = Math.atan2(edge.y - ahead.y, Math.max(0.02, edge.x - ahead.x)) * 0.55;
    const at = { x: mix(mix(lies.x, rest.x, up), edge.x + back, works), y: mix(mix(lies.y, rest.y, up) + jump + bob, edge.y + 0.05 * s, works), z: mix(mix(lies.z, rest.z, up), edge.z, works) };
    const size = mix(LIES.size, AWAKE, up) * s, turn = mix(0, Math.PI * 2, up) + Math.PI * works * (1 - down) + slope * works + 0.12 * Math.sin(t * 2.6) * up * (1 - works) * (1 - down);
    const flat = { x: -0.42 * s, y: 0.05 + m.y * size * 0.5, z: 0.5 * s };
    const mid = { x: mix(at.x, flat.x, down), y: mix(at.y, flat.y, down), z: mix(at.z, flat.z, down) };
    // turned round its middle
    const c = Math.cos(turn), d = Math.sin(turn), k = size * (1 - gone);
    this.#saw.position.set(mid.x - (m.x * c - m.y * d) * k, mid.y - (m.x * d + m.y * c) * k, mid.z);
    this.#saw.rotation.z = turn;
    this.#saw.scale.setScalar(Math.max(0.001, k));
  }

  // ---- the lights ----
  /** Light `i` on its way from the fire: up out of the flames, over in a bow, and down to what it wakes. */
  #lightAt(i: number, t: number): V {
    const s = this.#s, u = clamp((t - STEPS.lights - i * 0.13) / (STEPS.wakes - STEPS.lights - (LIGHTS - 1) * 0.13)), go = smooth(u), f = this.#fire;
    const to = i % 2 ? { x: 0.1 * s, y: 0.17 * s, z: 0.05 * s } : { x: (LIES.hammer.x - 0.12) * s, y: 0.1 * s, z: 0.2 * s }, swirl = (1 - go) * 0.28 * s;
    return { x: mix(f.x, to.x, go) + Math.sin(u * 8 + i * 1.9) * swirl, y: mix(f.y, to.y, go) + Math.sin(Math.PI * u ** 0.8) * (1.15 + 0.35 * dice(i, 11)) * s, z: mix(f.z, to.z, go) + Math.cos(u * 8 + i * 1.9) * swirl * 0.6 };
  }
  #shineOn(t: number, tall: number, dim: number, head: V): void {
    const L = this.#lights, s = this.#s;
    L.begin(tall);
    // over from the fire, each with a tail
    if (t > STEPS.lights && t < STEPS.wakes + 0.5)
      for (let i = 0; i < LIGHTS; i++)
        for (let k = 0; k < 6; k++) {
          const at = t - k * 0.045;
          if (at < STEPS.lights + i * 0.13) continue;
          const p = this.#lightAt(i, at), ends = 1 - clamp((t - STEPS.wakes) / 0.5);
          L.put(p.x, p.y, p.z, (0.34 - k * 0.045) * s, (1 - k / 6) ** 1.5 * ends * dim);
        }
    // what they woke shines a little while it works; in the quiet the light goes into the room
    const works = smooth((t - STEPS.wakes) / 0.5) * (1 - smooth((t - STEPS.hush - 0.2) / 0.5)), flicker = 0.85 + 0.15 * Math.sin(t * 9);
    L.put(head.x, head.y, head.z - 0.02, 0.62 * s, 0.3 * works * flicker * dim);
    const saw = this.#saw.position;
    L.put(saw.x, saw.y + 0.08 * s, saw.z - 0.02, 0.5 * s, 0.2 * works * flicker * dim);
    if (t > STEPS.hush + 0.3 && t < STEPS.pop)
      for (let i = 0; i < LIGHTS; i++) {
        const u = clamp((t - STEPS.hush - 0.4 - i * 0.07) / 1.5), turn = i * 1.05 + u * 5 + t * 1.2, r = mix(0.75, 0.16, smooth(u)) * s;
        const from = i % 2 ? -0.3 * s : 0.34 * s;
        L.put(mix(from, Math.cos(turn) * r, smooth(u * 2.5)), mix(0.08, 0.62, smooth(u)) * s + 0.05 * s * Math.sin(turn * 2), mix(0.55 * s, Math.sin(turn) * r, smooth(u * 2.5)), 0.32 * s, smooth(u * 5) * dim);
      }
    // after the pop: gold dust that sinks slowly through the new room, and rises again with its colours
    if (t > STEPS.pop && t < STEPS.ends)
      for (let i = 0; i < 46; i++) {
        const u = t - STEPS.pop - dice(i, 21) * 0.1, life = 2.6 + 2.8 * dice(i, 22), a = dice(i, 23) * Math.PI * 2, v = (0.9 + 1.5 * dice(i, 24)) * s;
        const slow = (1 - Math.exp(-2.4 * u)) / 2.4, age = u / life;
        if (u > 0 && age < 1) L.put(Math.cos(a) * v * slow * 1.5, 0.5 * s + (1.1 + dice(i, 25)) * v * slow - 0.11 * s * u * u * (0.5 + dice(i, 26)), Math.sin(a) * v * slow + 0.2 * s, (0.1 + 0.1 * dice(i, 27)) * s, (1 - age) * (0.55 + 0.45 * Math.sin(t * (5 + 6 * dice(i, 28)) + i)) * dim);
        const w = t - STEPS.colours - dice(i, 31) * 1.9, r = (0.25 + 0.75 * dice(i, 32)) * s;
        if (i < 26 && w > 0 && w < 1.5) L.put(Math.cos(a) * r, (0.08 + w * (0.35 + 0.4 * dice(i, 33))) * s, Math.sin(a) * r, (0.1 + 0.08 * dice(i, 34)) * s, Math.sin((Math.PI * w) / 1.5) * 0.8 * dim);
      }
    L.end();
  }

  dispose(): void {
    for (const b of this.#boards) (b.mesh.geometry.dispose(), b.mesh.material.dispose());
    for (const d of this.#drawings) (d.mesh.geometry.dispose(), d.mesh.material.dispose());
    this.#lights.dispose();
    this.group.removeFromParent();
    this.air.removeFromParent();
  }
}
/** How many lights come over from the fire. */
const LIGHTS = 6;
