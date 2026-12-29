// The place, ready to be shown: builds what belongs to it, lets the lanterns swing, and follows the hour of the day.
// Rich scenery is slow scenery, so: what is far away is drawn once on cards, the ground is painted once, shadows are drawn
// again only when the sun has moved, and strips outside the picture are skipped.
// A `lean` one, on a phone, holds only the area that is shown: the others are thrown away, and built anew on going there.
import * as THREE from 'three';
import { LIGHT, SceneryShadow, bakeLamps, colourOf, hourLook, inkMaterial, smooth, useLook } from '../../draw/ink/index.ts';
import { areasOf, onlyArea } from '../../shared/place.ts';
import type { Area, Place } from '../../shared/place.ts';
import { buildCave } from './cave.ts';
import type { Look } from '../lens.ts';
import { buildGlade } from './glade.ts';
import type { Built } from './glade.ts';
import { Ground } from './grounds.ts';
import * as big from './landmarks.ts';
import { buildMeadow } from './meadow.ts';
import { WARM_INK } from './plants.ts';
import { letGo } from './thrift.ts';
import { paintFor } from './season.ts';
import { Weathers } from './weather.ts';
import type { SkyNow } from '../../shared/sky.ts';
import type { Season } from '../../shared/season.ts';

type Builder = (place: Place) => Built | Generator<void, Built>;
const BUILDERS: Record<string, Builder> = { glade: buildGlade, 'glade-deep': buildGlade };
/** Areas with scenery of their own, by their id. */
const AREAS: Record<string, Builder> = { cave: buildCave };
/**
 * An area whose scenery is made elsewhere: the inside of the old tree (home/tree/). It is small, so a lean page keeps the
 * glade while it is shown, and keeps it too: going in and out never waits for building.
 */
export function addArea(id: string, builder: Builder, small = true): void {
  AREAS[id] = builder;
  if (small) SMALL.add(id);
}
const SMALL = new Set<string>();

type Lantern = { hook: THREE.Group; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; lit: THREE.BufferGeometry; dark?: THREE.BufferGeometry };
const UNLIT = '#6f6a7c'; // the paper of a lantern that has been put out
/** One area, ready to be shown. */
type View = { built: Built; group: THREE.Group; front: THREE.Group; hanging: Lantern[]; middle: number; roof: boolean; inked?: THREE.Mesh[] };

export class Scenery {
  readonly group = new THREE.Group();
  #gl: THREE.WebGLRenderer;
  #ground = new Ground();
  #shadow: SceneryShadow;
  #place: Place | null = null;
  #views = new Map<string, View>();
  #begun = new Map<string, Generator<void, Built>>(); // built in steps, ahead of time
  #now: View | null = null; // the one that is shown
  #id = '';
  #season: Season = 'summer';
  #lastHour = -9;
  #weathers = new Weathers();
  #snowman = 0;
  #out: { x: number; y: number; z: number }[] = []; // lamps that your finger has put out
  readonly lean: boolean;

  constructor(gl: THREE.WebGLRenderer, { shadowPixels = 4096, lean = false } = {}) {
    this.#gl = gl;
    this.lean = lean;
    this.#shadow = new SceneryShadow({ middle: new THREE.Vector3(0, 0.9, -0.8), half: { x: 15.5, y: 4 }, pixels: Math.min(shadowPixels, gl.capabilities.maxTextureSize) });
  }
  /** A new place, or the same one again: then nothing is built anew. Call `show` afterwards. */
  place(place: Place): void {
    const id = JSON.stringify(place);
    if (id === this.#id) return;
    this.#id = id;
    this.#clear();
    this.#place = place;
  }
  /** What grows outside changes with the season. True if something has to be built anew: then call `show` again. */
  season(season: Season): boolean {
    if (season === this.#season) return false;
    this.#season = season;
    for (const zone of this.#place ? areasOf(this.#place) : []) {
      if (zone.roof) continue; // under the ground it is always the same
      this.#begun.delete(zone.id);
      const v = this.#views.get(zone.id);
      if (!v) continue;
      if (v === this.#now) this.#now = null;
      this.#throwAway(v);
      this.#views.delete(zone.id);
    }
    return !this.#now;
  }
  /** The weather, and how far the snowman has come. */
  sky({ weather, snowman }: SkyNow): void {
    this.#weathers.set(weather);
    this.#snowman = snowman;
    for (const v of this.#views.values()) {
      v.built.snowman?.(snowman);
      v.inked = undefined; // there may be a new piece
    }
  }
  /** The scenery that is shown and drawn in ink: what can be made see-through (through.ts). */
  inked(): THREE.Mesh[] {
    const v = this.#now;
    if (!v) return [];
    if (!v.inked) {
      const found: THREE.Mesh[] = (v.inked = []);
      v.group.traverse((o) => o instanceof THREE.Mesh && ((o.userData.solid ?? o.material) as THREE.Material).userData.ink && found.push(o));
    }
    return v.inked;
  }
  /** Shows this area, and builds it if that has not been done yet, which takes a moment. */
  show(area: string): void {
    const place = this.#place, zone = place && areasOf(place).find((a) => a.id === area);
    if (!zone) return;
    this.#paint(zone); // also for the ground, which is painted later
    this.#keepOnly(area); // first, so that there is room for the new one
    if (!this.#views.has(area)) {
      const steps = this.#start(place, zone);
      let done = steps.next();
      while (!done.done) done = steps.next();
      this.#views.set(area, this.#finish(done.value, zone));
    }
    this.#shown = zone;
    const v = this.#views.get(area)!;
    if (v === this.#now) return;
    this.#now = v;
    if (this.lean && v.built.ownGround) this.#ground.release(); // the meadow is not seen from here
    this.group.clear().add(v.group, this.#weathers.group);
    v.built.snowman?.(this.#snowman);
    if (!v.built.ownGround) this.group.add(this.#ground.mesh);
    this.#bake(v);
    this.#shadow.aim(new THREE.Vector3(v.middle, 0.9, -0.8));
    this.#lastHour = -9;
  }
  /** Lanterns only swing a little, so their light is worked out once for the whole area (and once more for each that is out). */
  #bake(v: View): void {
    const lamp = (x: number, y: number, z: number, color: string, strength: number) => ({ x, y, z, reach: 1.4 + 3.6 * Math.sqrt(strength), color: colourOf(color).map((c) => c * 1.5 * strength) });
    bakeLamps([...v.built.lanterns.filter((l) => !this.#isOut(l)).map(({ x, y, z, size, paper }) => lamp(x, y - 0.6 * size, z + 0.35, paper ?? '#ffb869', 0.95)), ...v.built.lamps.map((l) => lamp(l.x, l.y, l.z, l.color, l.strength))], v.middle);
  }
  #isOut(l: { x: number; y: number }): boolean {
    return this.#out.some((d) => Math.hypot(d.x - l.x, d.y - l.y) < 0.7); // the lantern is seen below its hook
  }
  /** Which lanterns are dark, by where they hang. */
  putOut(at: { x: number; y: number; z: number }[]): void {
    if (JSON.stringify(at) === JSON.stringify(this.#out)) return;
    this.#out = at;
    if (this.#now) this.#bake(this.#now);
  }
  has(area: string): boolean {
    return this.#views.has(area);
  }
  /** What a lean one does not hold: everything but this area. */
  #keepOnly(area: string): void {
    if (!this.lean || SMALL.has(area)) return;
    for (const id of this.#begun.keys()) if (id !== area) this.#begun.delete(id); // nothing of it was sent to the graphics
    for (const [id, v] of this.#views) {
      if (id === area || SMALL.has(id)) continue;
      if (v === this.#now) (this.#now = null, this.group.clear());
      this.#throwAway(v);
      this.#views.delete(id);
    }
  }
  /**
   * Gives back the pictures that are only worked out from the shapes: cards, ground and shadow. They come back by
   * themselves with the next picture. For a page that is out of sight.
   */
  release(): void {
    for (const v of this.#views.values()) for (const c of v.built.cards) c.release();
    this.#ground.release();
    this.#shadow.release();
  }
  /** The graphics has lost its memory: a lean one has no copy of the shapes, so everything has to be built anew. */
  lost(): void {
    this.release();
    this.#clear();
  }
  /**
   * One step of building an area that is not there yet, `first` before the others. So going there does not have to wait, or
   * the loading screen can move between the steps. A step takes a tenth of a second or so on a PC, seconds on a phone.
   * True if there was something to do.
   */
  prepare(first?: string): boolean {
    const place = this.#place, missing = place ? areasOf(place).filter((a) => !this.#views.has(a.id)) : [];
    // A lean one builds what is asked for and nothing else.
    const zone = missing.find((a) => a.id === first) ?? (this.lean ? undefined : missing[0]);
    if (!place || !zone) return false;
    this.#keepOnly(zone.id);
    this.#paint(zone);
    const step = this.#start(place, zone).next();
    if (step.done) this.#views.set(zone.id, this.#finish(step.value, zone));
    if (this.#shown) this.#paint(this.#shown);
    return true;
  }
  #shown: Area | null = null;
  #paint(zone: Area): void {
    paintFor(zone.roof ? 'summer' : this.#season);
  }
  #start(place: Place, zone: Area): Generator<void, Built> {
    const begun = this.#begun.get(zone.id);
    if (begun) return begun;
    const built = (AREAS[zone.id] ?? BUILDERS[place.id] ?? buildMeadow)(onlyArea(place, zone));
    const steps = 'next' in built ? built : (function* (): Generator<void, Built> { return built; })();
    this.#begun.set(zone.id, steps);
    return steps;
  }
  #finish(built: Built, zone: Area): View {
    this.#begun.delete(zone.id);
    const group = new THREE.Group(), front = new THREE.Group();
    built.still.forEach(letGo);
    for (const bunch of built.front) front.add(letGo(bunch));
    group.add(...built.still, ...built.loose, ...built.cards.map((c) => c.card), front, built.air.group);
    built.cards.forEach((c, i) => (c.card.renderOrder = i)); // the farthest first, so that they lie over each other
    const hanging = built.lanterns.map(({ x, y, z, size, paper }): Lantern => {
      const { geometry } = big.lantern(paper).mesh;
      const mesh = new THREE.Mesh(geometry, inkMaterial({ uniforms: { uInk: { value: new THREE.Vector3(...WARM_INK) }, uOwnGlow: { value: 0.5 } } }));
      mesh.position.y = -0.82 * size;
      mesh.scale.setScalar(size);
      const hook = new THREE.Group().add(mesh);
      hook.position.set(x, y, z);
      group.add(hook);
      return { hook, mesh, lit: geometry };
    });
    built.snowman?.(this.#snowman);
    return { built, group, front, hanging, middle: AREAS[zone.id] ? (zone.left + zone.right) / 2 : 0, roof: !!zone.roof };
  }
  /** The hour as far as lamps, eggs and glowing hearts are concerned: under the ground it is always evening. */
  lampHour(hour: number): number {
    return this.#now?.built.ownGround ? 21 : hour;
  }
  /** Every frame, after the stage has set the light and the time and before the scene is drawn. */
  update(hour: number, look: Look, eye: { x: number; far: number }): void {
    const v = this.#now;
    if (!v) return;
    const b = v.built;
    const time = LIGHT.uTime.value; // the stage sets it, so that wind and water keep the pace of the creatures
    const h = b.look ? useLook(b.look(hour)) : hourLook(hour);
    LIGHT.uWind.value = (0.75 + 0.35 * Math.sin(time * 0.21) + 0.2 * Math.sin(time * 0.57)) * (b.ownGround ? 0.35 : 1); // it freshens and drops, and in a cave there is hardly any
    this.#weathers.update(!v.roof, eye.x, this.#season === 'winter');
    if (!v.roof) LIGHT.uWind.value *= this.#weathers.wind;
    [look.warmth, look.exposure] = [h.warmth, h.exposure * (v.roof ? 1 : this.#weathers.overcast)];
    b.air.update(h, eye.x);
    for (const move of b.moves ?? []) move(time);

    const flicker = 1 + 0.018 * Math.sin(time * 2.3) + 0.012 * Math.sin(time * 5.1); // a flame that hardly stirs
    LIGHT.uGlow.value = h.lamps * flicker;
    // The mist begins behind the creatures, wherever the camera is: otherwise zooming out would put everything in fog.
    const mist = Math.max(0, eye.far - 8.2);
    LIGHT.uMist.value.set(9.5 + mist, 27 + mist);
    v.hanging.forEach((lantern, i) => {
      const { hook, mesh } = lantern, out = this.#isOut(v.built.lanterns[i]);
      mesh.geometry = out ? (lantern.dark ??= big.lantern(UNLIT, false).mesh.geometry) : lantern.lit;
      hook.rotation.z = Math.sin(time * 1.1 + i * 1.7) * 0.045 * LIGHT.uWind.value + Math.sin(time * 2.3 + i * 2) * 0.012 + gusted(v.built.lanterns[i]);
      mesh.material.uniforms.uOwnGlow.value = out ? 0 : 0.15 + 0.9 * Math.min(h.lamps, 1.4) * flicker;
    });
    // Whatever stands right in front of the lens sinks away when the camera comes nearer, or it would fill the picture.
    v.front.position.y = -1.6 * (1 - smooth(6.2, 8, eye.far));
    v.front.visible = eye.far > 6.2;

    if (!b.ownGround) this.#ground.paint(this.#gl);
    this.#shadow.update(this.#gl, b.still);
    if (Math.abs(hour - this.#lastHour) > 0.03) {
      this.#lastHour = hour;
      for (const c of b.cards) c.changed();
    }
    for (const c of b.cards) c.update(this.#gl);
  }
  /** The shapes of each area that is built, in bytes by part: what is kept in the page's own memory (memory-panel.ts). */
  shapeBytes(): Record<string, Record<string, number>> {
    const all: Record<string, Record<string, number>> = {};
    for (const [area, { built, hanging }] of this.#views) {
      const size = (things: THREE.Object3D[]) => {
        let bytes = 0;
        for (const thing of things) thing.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          for (const a of [...Object.values((o.geometry as THREE.BufferGeometry).attributes), o.geometry.index]) bytes += (a as THREE.BufferAttribute | null)?.array?.byteLength ?? 0;
        });
        return bytes;
      };
      all[area] = { 'near scenery': size(built.still), 'water and floors': size(built.loose), 'in front': size(built.front), 'what flies': size([built.air.group]), lanterns: size(hanging.map((l) => l.hook)) };
    }
    return all;
  }
  #throwAway({ built, group, hanging }: View): void {
    group.removeFromParent();
    for (const l of hanging) (l.lit.dispose(), l.dark?.dispose()); // the one not worn is not in the group
    for (const c of built.cards) c.dispose();
    group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      ((o.userData.solid ?? o.material) as THREE.Material).dispose(); // a see-through twin goes with it
    });
  }
  #clear(): void {
    for (const v of this.#views.values()) this.#throwAway(v);
    this.#views.clear();
    this.#begun.clear();
    this.#shadow.changed();
    this.#now = this.#shown = null;
    this.group.clear();
  }
}

/** How far a gust swings a lantern that hangs there: the same wave as bends the grass (draw/ink/material.ts). */
function gusted({ x, y, z }: { x: number; y: number; z: number }): number {
  const { x: front, y: way, z: strength, w: wide } = LIGHT.uGust.value, line = LIGHT.uGustLine.value;
  if (!strength || Math.abs(y - line.x - line.y * z) > line.z * 2) return 0;
  const past = (way * (front - x)) / wide;
  return way * strength * 0.5 * (past < 0 ? Math.exp(-past * past * 2) : Math.exp(-past * 0.45) * Math.cos(past * 3.4));
}
