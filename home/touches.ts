// Scenery that answers a finger: where on the screen each thing is, and what it does when touched or when a gust goes by.
// The page does it at once; what the creatures make of it comes from the server.
import { Group } from 'three';
import { LIGHT } from '../draw/ink/index.ts';
import { frontAt, gustOf, strengthAt, wayOf } from '../draw/motion/wind.ts';
import type { Gust } from '../draw/motion/wind.ts';
import { BAND } from '../shared/wind.ts';
import type { Line } from '../shared/wind.ts';
import { Ripples } from '../draw/paint/ripples.ts';
import type { Place, Touch } from '../shared/place.ts';
import type { Season } from '../shared/season.ts';
import { SNOWMAN } from '../shared/sky.ts';
import { Flecks } from './scenery/flecks.ts';
import type { Fleck, Shape } from './scenery/flecks.ts';

/** Where something of the scenery is seen: its middle, and how far round it a finger may hit it. */
export type Spot3 = { x: number; y: number; z: number; r: number };
type Point = Place['points'][number];

/**
 * The drawn things, where they differ from the spot on the ground where one stands (which is all a place file says). If a
 * point moves in glade-deep.json or a drawing moves in glade.ts or cave.ts, it has to move here too. The first of each is
 * where the effect happens; the others only catch a finger.
 */
const DRAWN: Record<string, Spot3[]> = {
  willow: [{ x: -12.4, y: 2.45, z: -1.2, r: 1.15 }, { x: -12.4, y: 1.3, z: -1.2, r: 0.8 }],
  shore: [{ x: -8.95, y: 0.4, z: -0.9, r: 0.55 }],
  'jetty-end': [{ x: -7.35, y: 0.02, z: -1.6, r: 0.6 }],
  island: [{ x: -8.05, y: 0.16, z: -2.45, r: 0.75 }],
  puddle: [{ x: -11, y: 0.02, z: 0.95, r: 0.8 }],
  'low-branch': [{ x: -4.9, y: 2.5, z: -1.75, r: 0.65 }],
  hollow: [{ x: -2.8, y: 0.55, z: -2.0, r: 0.6 }],
  loft: [{ x: -0.85, y: 1.6, z: -1.0, r: 0.8 }],
  bush: [{ x: 0.95, y: 0.35, z: -0.5, r: 0.55 }],
  // the blossom tree over the moss: its crown and its trunk
  'moss-bed': [{ x: 4.55, y: 2.85, z: -1.6, r: 1.15 }, { x: 4.75, y: 1.4, z: -1.75, r: 0.45 }],
  'lamp-post': [{ x: 8.38, y: 1.18, z: -0.3, r: 0.45 }, { x: 8.0, y: 0.9, z: -0.32, r: 0.4 }], // a lantern hangs below its hook
  'leaf-pile': [{ x: 10.4, y: 0.25, z: 0.1, r: 0.95 }],
  'burrow-left': [{ x: 93.1, y: 1.38, z: -1.95, r: 0.45 }],
  'singing-crystals': [{ x: 106.3, y: 0.85, z: -0.9, r: 0.8 }],
};

export function spotsOf(place: Place, point: Point): Spot3[] {
  const drawn = DRAWN[point.id];
  if (drawn) return drawn;
  const floor = place.patches.find((p) => p.id === point.at.patch)?.height ?? 0;
  if (point.id === SNOWMAN) return [{ x: point.at.x, y: floor + 0.45, z: point.at.z, r: 0.5 }];
  return [{ x: point.at.x, y: floor + 0.3, z: point.at.z, r: 0.4 }];
}

/** Which of these a finger at this place on the screen means: in reach, and nearest for its size. Nothing is `null`. */
export function nearest<T>(all: { x: number; y: number; r: number; it: T }[], x: number, y: number): T | null {
  let best: T | null = null, close = 1;
  for (const a of all) {
    const far = Math.hypot(a.x - x, a.y - y) / Math.max(a.r, 26); // a fingertip is not smaller than this, in pixels
    if (far <= close) [best, close] = [a.it, far];
  }
  return best;
}

// Lighter than the leaves that hang there, or what comes down would not be seen against them.
const LEAVES: Record<Season, string[]> = { spring: ['#d9f59a', '#c4ec7e'], summer: ['#d3e870', '#eef08a', '#b9dc66'], autumn: ['#f0a23c', '#e06a40', '#f6c94a'], winter: ['#ffffff', '#e6f1ff'] };
const BLOSSOM: Record<Season, string[]> = { ...LEAVES, spring: ['#f7cbd8', '#f09bb5'] };
const GLINTS = ['#9fe8ff', '#d9b8ff', '#ffe6a8'];

type Parts = {
  season(): Season;
  sounds: { leaves(x: number): void; splash(x: number): void; knock(x: number): void; chime(x: number, which: number): void; click(x: number, dark: boolean): void; whoosh(x: number): void };
  /** A frog that sits near may hop. */
  startle(x: number, z: number): void;
};

export class Touches {
  readonly group = new Group();
  #p: Parts;
  #flecks = new Flecks();
  #ripples = new Ripples();
  #jolt = 0; // how hard the shaken spot still swings
  #gust: (Gust & { age: number }) | null = null;
  #note = 0;
  constructor(parts: Parts) {
    this.#p = parts;
    this.group.add(this.#flecks.mesh, this.#ripples.mesh);
    this.#flecks.mesh.visible = this.#ripples.mesh.visible = false;
  }
  /** For the loading screen: something of each to draw, so that their shaders are ready before the first touch. */
  warm(on: boolean): void {
    if (on) {
      this.#flecks.add({ x: 0, y: -5, z: 0, size: 0.01, colour: '#ffffff', shape: 'leaf', life: 60 });
      this.#flecks.update(0.001);
      this.#ripples.add(0, -5, 0, 0.01);
      this.#ripples.show();
    } else {
      this.#flecks.clear();
      this.#ripples.clear();
      this.update(0.001);
    }
  }

  /** What the touched thing does. `dark` is for a lamp: whether it goes out now. */
  touched(place: Place, point: Point, how: Touch, dark = false): void {
    const [at] = spotsOf(place, point), cave = at.x > 50, season = cave ? 'summer' : this.#p.season();
    const snow = season === 'winter';
    if (how === 'shake') {
      const colours = point.id === 'moss-bed' ? BLOSSOM[season] : LEAVES[season], shape: Shape = snow ? 'disc' : point.id === 'moss-bed' && season === 'spring' ? 'petal' : 'leaf';
      this.#shake(at, 0.05);
      for (let i = 0; i < (snow ? 70 : 42); i++)
        this.#flecks.add({ x: at.x + rand(-at.r, at.r) * 0.9, y: at.y + rand(-0.4, 0.5), z: at.z + rand(0.15, 1.1), vx: rand(-0.25, 0.35), vy: rand(-0.3, 0.3), fall: snow ? 1.5 : 1.1, drag: snow ? 1.9 : 1.4, size: snow ? rand(0.025, 0.055) : rand(0.06, 0.1), colour: pick(colours), shape, life: rand(3.2, 4.8), floor: 0.03, wait: rand(0, 0.5) });
      this.#p.sounds.leaves(at.x);
    } else if (how === 'rustle') {
      this.#shake(at, 0.045);
      const colours = point.id === 'leaf-pile' && season !== 'winter' ? ['#dd8a35', '#c9553a', '#e9b23c', ...(season === 'spring' ? BLOSSOM.spring : [])] : LEAVES[season];
      for (let i = 0; i < 26; i++)
        this.#flecks.add({ x: at.x + rand(-at.r, at.r) * 0.6, y: at.y + rand(-0.15, 0.15), z: at.z + rand(0.2, 0.55), vx: rand(-0.9, 0.9), vy: rand(0.7, 1.9), fall: 2.6, drag: 1.5, size: snow ? rand(0.025, 0.05) : rand(0.055, 0.09), colour: pick(colours), shape: snow ? 'disc' : 'leaf', life: rand(1.6, 2.6), floor: 0.03 });
      this.#p.sounds.leaves(at.x);
    } else if (how === 'ripple') {
      for (const [wait, size] of [[0, 0.34], [0.18, 0.55], [0.4, 0.8]]) setTimeout(() => this.#ripples.add(at.x, at.y, at.z, size, 1.8), wait * 1000);
      for (let i = 0; i < 12; i++)
        this.#flecks.add({ x: at.x + rand(-0.1, 0.1), y: at.y + 0.02, z: at.z + 0.05, vx: rand(-0.6, 0.6), vy: rand(0.8, 1.7), fall: 6, size: rand(0.012, 0.028), colour: '#cfeeff', shape: 'disc', life: 0.8, floor: at.y });
      this.#p.startle(at.x, at.z);
      this.#p.sounds.splash(at.x);
    } else if (how === 'knock') {
      // two knocks: the door jumps, and short strokes of ink fly out of it, as a comic draws it
      for (const wait of [0, 0.24]) {
        setTimeout(() => this.#shake(at, 0.035, 0.42), wait * 1000);
        for (let i = 0; i < 7; i++) {
          const a = -0.3 + (i / 6) * (Math.PI + 0.6), far = 0.25;
          this.#flecks.add({ x: at.x + Math.cos(a) * far, y: at.y + Math.sin(a) * far, z: at.z + 0.9, vx: Math.cos(a) * 0.9, vy: Math.sin(a) * 0.9, drag: 5, size: 0.14, colour: '#24332f', shape: 'stroke', life: 0.55, wait }, a - Math.PI / 2);
        }
      }
      this.#p.sounds.knock(at.x);
    } else if (how === 'ring') {
      this.#shake(at, 0.015, 0.8);
      for (let i = 0; i < 24; i++)
        this.#flecks.add({ x: at.x + rand(-at.r, at.r), y: at.y + rand(-0.35, 0.45), z: at.z + rand(0.3, 0.9), vy: rand(0.15, 0.55), size: rand(0.035, 0.085), colour: pick(GLINTS), shape: 'glint', life: rand(0.7, 1.7), wait: rand(0, 0.45) });
      this.#p.sounds.chime(at.x, this.#note++ % 5);
    } else {
      this.#shake(at, 0.02, 0.45);
      const colour = dark ? '#8fa0b8' : '#ffd98a';
      for (let i = 0; i < 9; i++)
        this.#flecks.add({ x: at.x + rand(-0.15, 0.15), y: at.y + rand(-0.15, 0.2), z: at.z + 0.5, vx: rand(-0.2, 0.2), vy: rand(0.1, 0.5), drag: 1.5, size: rand(0.025, 0.055), colour, shape: dark ? 'disc' : 'glint', life: rand(0.5, 1) });
      this.#p.sounds.click(at.x, dark);
    }
  }
  #shake(at: Spot3, much: number, wide = at.r * 1.3): void {
    LIGHT.uJolt.value.set(at.x, at.y, at.z, much);
    LIGHT.uJoltWide.value = wide;
    this.#jolt = much;
  }

  /** A gust from one x to another: the grass leans as it passes, and light things fly along. */
  gust(from: number, to: number, line: Partial<Line> = {}): void {
    // The leaves and streaks fly along the line that was swiped; the weather's own wind stays near the ground.
    const along = (z: number, under: number, over: number) => Math.max(0.03, line.up === undefined ? rand(under, over) : line.up + (line.slope ?? 0) * z + rand(-0.35, 0.35));
    LIGHT.uGustLine.value.set(line.up ?? 0, line.slope ?? 0, line.up === undefined ? 1000 : BAND);
    const way = Math.sign(to - from) || 1, cave = (from + to) / 2 > 50, season = cave ? 'summer' : this.#p.season();
    this.#gust = { ...gustOf(from, to), age: 0 };
    const snow = season === 'winter';
    for (let i = 0; i < 90; i++) {
      const u = Math.random();
      const z = rand(-0.6, 1.5);
      const f: Fleck = { x: from + (to - from) * u - way * rand(0, 0.4), y: along(z, 0.03, 0.7), z, vx: way * rand(1.8, 3.4), vy: rand(0.1, 1.5), fall: 1.1, drag: 1.1, floor: 0.03, size: snow ? rand(0.018, 0.038) : rand(0.035, 0.065), colour: pick(cave ? GLINTS : LEAVES[season]), shape: cave ? 'glint' : snow ? 'disc' : 'leaf', life: rand(1.4, 2.6), wait: u * 0.5 };
      this.#flecks.add(f);
    }
    for (let i = 0; i < 18; i++) {
      const u = i / 18, z = rand(0.2, 1);
      this.#flecks.add({ x: from + (to - from) * u, y: along(z, 0.35, 1.3), z, vx: way * 4.5, drag: 2.5, size: rand(0.18, 0.3), colour: '#ffffff', shape: 'streak', life: 0.45, wait: u * 0.55 }, Math.PI / 2 + rand(-0.06, 0.06));
    }
    this.#p.sounds.whoosh((from + to) / 2);
  }

  /** Every frame. */
  update(seconds: number): void {
    this.#flecks.update(seconds);
    this.#ripples.step(seconds);
    this.#ripples.show();
    this.#jolt *= Math.exp(-seconds * 5.5);
    LIGHT.uJolt.value.w = this.#jolt > 0.002 ? this.#jolt : 0;
    const g = this.#gust;
    if (!g) return;
    g.age += seconds;
    const strength = strengthAt(g.age);
    LIGHT.uGust.value.set(frontAt(g, g.age), wayOf(g), strength, 0.8);
    if (!strength) this.#gust = null;
  }
}
const rand = (from: number, to: number) => from + Math.random() * (to - from);
const pick = <T>(all: T[]): T => all[Math.floor(Math.random() * all.length)];
