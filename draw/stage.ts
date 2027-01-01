// The stage: everybody and everything, following the news. It is what `home/` and the studio use (shared/drawing.ts).
//
// Time goes in small equal ticks, whatever the speed of the screen. That makes the same news give the same pictures, on a
// slow phone as well as in a studio that draws a minute in a second.
import { SNOWMAN } from '../shared/sky.ts';
import { Group, Vector3 } from 'three';
import type { WebGLRenderer } from 'three';
import type { Heard, Stage, Touch } from '../shared/drawing.ts';
import type { Act, CreatureNow, EggNow, ThingNow } from '../shared/messages.ts';
import type { Place, Spot } from '../shared/place.ts';
import { areaAt, areasOf, canStand, isLeap, isWater as water, stepLength } from '../shared/place.ts';
import { seasonNow } from '../shared/season.ts';
import { FeelSettings } from '../shared/settings.ts';
import { SHOP, onCounter } from '../shared/shop.ts';
import { BASKET_SHOWN, FITS, SHELF, inBasket, onShelf } from '../shared/furniture.ts';
import { OWNER } from '../shared/together.ts';
import type { SparkNow } from '../shared/shop.ts';
import { visitorKind } from '../shared/visitor.ts';
import type { VisitorNow } from '../shared/visitor.ts';
import { must } from '../shared/check.ts';
import { blown } from './acts/blown.ts';
import { GOES_ON, announce, perform, touched } from './acts/index.ts';
import { MARK_OF, TEARY, moping } from './acts/upset.ts';
import type { Moping } from './acts/upset.ts';
import type { Cast } from './acts/play.ts';
import { gaitOf } from './acts/ways.ts';
import { build } from './body/build.ts';
import type { Built } from './body/build.ts';
import { standing } from './body/bones.ts';
import type { Bones } from './body/bones.ts';
import { LAYER, colourOf } from './ink/index.ts';
import { LIGHT, lightHour, lightLamps } from './ink/light.ts';
import type { Lamp } from './ink/light.ts';
import { clamp, lerp } from './ink/maths.ts';
import { Course } from './motion/course.ts';
import type { Corner } from './motion/course.ts';
import { idle } from './motion/idle.ts';
import { Mover } from './motion/mover.ts';
import type { Stance } from './motion/mover.ts';
import { hoverHeight } from './motion/rest.ts';
import { looksUp, slumber } from './motion/moves.ts';
import type { Vec } from './motion/pose.ts';
import { COLOURS, Signs } from './motion/signs.ts';
import { LASTS, gustOf, reached, wayOf } from './motion/wind.ts';
import type { Gust } from './motion/wind.ts';
import { inWind } from '../shared/wind.ts';
import type { Line } from '../shared/wind.ts';
import type { Shown } from './motion/signs.ts';
import { CreatureDrawing } from './paint/creature.ts';
import { drawPortrait } from './paint/portrait.ts';
import { Shadows } from './paint/shadows.ts';
import type { Shadow } from './paint/shadows.ts';
import { LandingMark } from './paint/landing.ts';
import type { Landing } from './paint/landing.ts';
import { Ripples } from './paint/ripples.ts';
import type { Ring } from './paint/ripples.ts';
import { SignsDrawing } from './paint/signs.ts';
import { EGG, Egg, eggAlong, eggSize, eggState } from './things/egg.ts';
import { finishHatching, hatching } from './things/hatching.ts';
import { ItemDrawing } from './things/item.ts';
import { Spark } from './things/spark.ts';
import { Thing } from './things/thing.ts';
import { Visitor, visitorPicture } from './things/visitor.ts';
import { Whirl } from './things/whirl.ts';

const LATE = 3000; // ms: so long after its own hand let go, a page does not believe that somebody is being carried

type Actor = {
  id: string;
  now: CreatureNow;
  built: Built;
  mover: Mover;
  view: CreatureDrawing;
  act: Act | null; // the one it is busy with, or the last one
  over: boolean; // that one has ended
  next: Act[]; // known already, but they begin later
  egg: Egg | null; // it is hatching out of this one
  since: number; // when it was first shown
  handed?: number; // when this page's own hand let go of it, on the server's clock; Infinity: it holds it now
  below: Under | null; // where it would land, while you hold it
  mopes: { as: Moping } | null; // upset, and not busy with something that hides it
  wet: { is: boolean; ring: number; sinks: number; last: number }; // in the water; when the next ring goes out from it
};
/** Somebody who has gone: it walks on for a moment and fades, or shrinks away `into` its second egg. The news know nothing of it any more. */
type Leaving = { actor: Actor; since: number; into?: Egg };
type Prop = { id: string; now: ThingNow; thing: Thing; view: ItemDrawing; over: Under | null; fresh: boolean };
/** How far somebody had got on its way at this moment. On a jump from one patch to another it is on the one that is nearer, as in the world. */
/** So far from where the page has it, in the middle of an act, the world must have moved it (B27). Walks agree to far less. */
const MOVED = 1.2;
function stoppedAt({ path, starts, arrives }: Act, when: number): Spot {
  const long = path.slice(1).reduce((sum, b, i) => sum + stepLength(path[i], b), 0);
  let left = clamp((when - starts) / Math.max(1, arrives - starts), 0, 1) * long;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], d = stepLength(a, b);
    if (left > d) {
      left -= d;
      continue;
    }
    const k = d ? left / d : 1;
    return a.patch !== b.patch ? (k < 0.5 ? a : b) : { patch: a.patch, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
  }
  return path.at(-1)!;
}
/** Where on the ground something would land that is held in the air. */
type Under = { x: number; z: number; ground: number };

const isWater = (place: Place | null, patch: string) => !!place && water(place, patch);

/** So high up a present appears before it comes down. */
const PRESENT_FALLS = 2.3;
/** Acts that the moves of being upset lie over: standing about. */
const MOPES_OVER: readonly Act['do'][] = ['look', 'wait', 'sit', 'sulk', 'think', 'nod', 'say', 'attend'];
/** After a longer pause than this (a hidden page), it does not play back what was missed. Milliseconds. */
const PAUSE = 1500;
/** Who comes late to an act sees it from the middle. No more than this much is made up for. */
const CATCH_UP = 5000;
/** Seconds in which whoever leaves fades away, and how far it still walks. */
const FADES = 3.2,
  WALKS_ON = 1.9;
/** Seconds in which somebody wraps itself up, and when the egg begins to grow in its place. */
const WRAPS = 2.6,
  EGG_GROWS = 1.3;
/** How deep somebody sinks into the water, as a part of its height: the head and the arms stay above. */
const SINKS = 0.34;
const TICKS = 120; // for every second at speed 1

/**
 * `renderer` is only needed for portraits. Without it, `portrait` always answers null.
 * The stage sets the light of the whole page (`light`) and `LIGHT.uTime`.
 */
export function createStage({ renderer }: { renderer?: WebGLRenderer } = {}): LivingStage {
  return new LivingStage(renderer);
}

export class LivingStage implements Stage {
  readonly group = new Group();
  onSound: ((sound: Heard) => void) | null = null;
  /**
   * Where a thing that a creature puts away belongs, in the world (I42): its shelf in the tree. The page knows the tree; null
   * (or no answer): the same throw, and it vanishes in a burst of sparkles at the top of it.
   */
  awayTo: ((now: ThingNow, from: Vec) => Vec | null) | null = null;
  readonly #renderer: WebGLRenderer | undefined;
  readonly #actors = new Map<string, Actor>();
  readonly #dims = new Map<string, number>(); // how much of each is seen, if not all (`dim`)
  readonly #props = new Map<string, Prop>();
  /** Put away in a basket: not to be seen, but there is a picture of it. */
  readonly #stowed = new Map<string, ThingNow>();
  /** What is in your basket, the newest last: only the last few of them can be seen in the one that stands in the home. */
  #yours: string[] = [];
  #leaving: Leaving[] = [];
  readonly #ripples = new Ripples();
  readonly #landing = new LandingMark();
  readonly #eggs = new Map<string, Egg>();
  #warmEgg: Egg | null = null; // out of sight for good: see warmUp
  readonly #visitors = new Map<string, Visitor>();
  readonly #sparks = new Map<string, Spark>();
  readonly #signs = new Signs();
  readonly #signsView = new SignsDrawing();
  readonly #shadows = new Shadows();
  readonly #portraits = new Map<string, string>();
  /** The gust that is passing, how old it is in seconds, and whom it has caught. */
  #gust: (Gust & { age: number; hit: Set<string>; line: Partial<Line> }) | null = null;
  #whirl: Whirl | null = null; // one at a time is quite enough
  #settings: FeelSettings = must(FeelSettings, {}, 'the starting settings');
  #place: Place | null = null;
  #time = 0; // the server's clock, as far as it has been played
  #muted = false; // while making up for lost time
  #lamps: Lamp[] = [];
  #lampsWanted = 0.5; // how bright lights burn at this hour
  /** What is worth looking at right now. */
  #interest: { who: string; at: () => Vec | null; until: number } | null = null;

  constructor(renderer?: WebGLRenderer) {
    this.#renderer = renderer;
    this.group.add(this.#landing.mesh, this.#ripples.mesh, this.#shadows.mesh, this.#signsView.mesh, this.#signsView.sharp);
  }

  // ---- told by the news ------------------------------------------------------------------------------------------------

  place(place: Place): void {
    this.#place = place;
  }
  creature(now: CreatureNow): void {
    const actor = this.#actors.get(now.id);
    if (!actor) return void this.#enter(now);
    if (JSON.stringify(actor.now.record) !== JSON.stringify(now.record)) return this.#change(actor, now);
    const m = actor.mover,
      was = actor.now;
    actor.now = now;
    if ((was.dirt ?? 0) > 0.04 && !now.dirt) this.#shines(actor);
    if (now.feel !== m.feel) {
      m.feel = now.feel;
      announce(m, now.feel);
    }
    const busy = !!actor.next.length || (actor.act && this.#time < actor.act.ends);
    // The server says late what this page's hand has done already. A quick drag is over before "it is picked up" comes
    // back, and obeying that would take it up again where it was.
    const late = now.carried && actor.handed !== undefined && this.#time - actor.handed < LATE;
    if (now.carried !== was.carried && !late) this.#lift(actor, now.carried ? this.#overSpot(now) : null);
    if (actor.egg) return;
    const at = this.#ground(now.at, m);
    if (busy) {
      // Then the act says where it is. Unless the world has broken that act off and set it down elsewhere (a scene in a test
      // home sets its stage so): then the act would take it where it no longer is, and whoever comes to it later would hug
      // the air there until a reload (B27). Far from where the act has it now: it is where the world says, act over.
      const path = actor.act?.path ?? [], portal = path.some((p, i) => i > 0 && isLeap(path[i - 1], p)); // the two sides of it may disagree for a moment
      if (now.carried || actor.next.length || portal || Math.hypot(at.x - m.root.x, at.z - m.root.z) < MOVED) return;
      m.layers.act.start(null);
      actor.act = null;
      m.course = m.trip = null;
      m.standAt(at, true); // at once: sliding that far would look like a walk without feet
    } else if (Math.hypot(at.x - m.spot.x, at.z - m.spot.z) > 0.01 && !now.carried) m.waitsForGround ? m.landAt(at) : m.standAt(at);
    if (now.facing !== was.facing) m.turn.to(now.facing === 'left' ? -1 : 1);
    if (now.stance !== was.stance) this.#settle(actor);
  }
  thing(now: ThingNow): void {
    const yours = this.#yours.includes(now.id);
    if (now.in !== OWNER) this.#yours = this.#yours.filter((id) => id !== now.id);
    else if (!yours) this.#yours.push(now.id);
    this.#thing(now);
    if (yours !== (now.in === OWNER)) this.#heap();
  }
  /** One has gone into your basket or out of it: which of them peek out, and where, is worked out anew. */
  #heap(): void {
    for (const id of this.#yours) {
      const now = this.#props.get(id)?.now ?? this.#stowed.get(id);
      if (now) this.#thing(now);
    }
  }
  #thing(now: ThingNow): void {
    const shown = this.#shownAt(now), spot = shown?.spot, record = shown ? shown.record : now.record;
    if (now.in && !shown) return this.#stow(now);
    const fresh = this.#stowed.delete(now.id) && !!now.at; // out of a basket
    const known = this.#props.get(now.id),
      holder = now.heldBy ? (this.#actors.get(now.heldBy)?.mover ?? null) : null;
    if (known && JSON.stringify(known.thing.record) === JSON.stringify(record)) {
      const to = spot ?? (now.at ? this.#ground(now.at) : null);
      const same = known.now.heldBy === now.heldBy && JSON.stringify(known.now.at) === JSON.stringify(now.at) && known.now.in === now.in && known.now.slot === now.slot && known.thing.holder === holder && (!spot || JSON.stringify(known.thing.spot) === JSON.stringify(spot));
      known.now = now;
      if (!same) known.thing.give(holder, to);
      return;
    }
    if (known) {
      this.#twinkle(known.thing.at); // it has been unwrapped
      this.#removeProp(known);
    }
    const view = new ItemDrawing(record),
      thing = new Thing(record, spot ?? (now.at ? this.#ground(now.at) : { x: 0, z: 0, ground: 0 }), view.low);
    thing.sound = (what, strength) => this.#sound({ what, id: now.id, strength });
    if (holder) thing.give(holder, null, true);
    if (fresh && now.wrapped) thing.fallsFrom(PRESENT_FALLS); // a wish that has come true
    this.#props.set(now.id, { id: now.id, now, thing, view, over: null, fresh });
    this.group.add(view.drawing.mesh);
  }
  /**
   * Where a thing that is in something can be seen: on the counter, on the shelf, or peeking out of your basket in the home. There it
   * may be drawn a little smaller, so that it fits. Null: it is put away, or the place has no such thing.
   */
  #shownAt(now: ThingNow): { spot: { x: number; z: number; ground: number }; record: ThingNow['record'] } | null {
    const place = this.#place;
    if (!place || !now.in) return null;
    let at: { x: number; y: number; z: number } | null = null, fits = Infinity;
    if (now.in === SHOP) {
      const on = onCounter(place, now.slot ?? 0);
      at = on && { ...on, z: on.z + 0.04 };
    } else if (now.in === SHELF) [at, fits] = [onShelf(place, now.slot ?? 0), FITS.shelf];
    else if (now.in === OWNER) {
      const k = this.#yours.length - 1 - this.#yours.indexOf(now.id);
      if (k < BASKET_SHOWN) [at, fits] = [inBasket(place, k), FITS.basket];
    }
    if (!at) return null;
    return { spot: { x: at.x, z: at.z, ground: at.y }, record: now.record.size > fits ? { ...now.record, size: fits } : now.record };
  }
  /** Into a basket with it. */
  #stow(now: ThingNow): void {
    const prop = this.#props.get(now.id), keeper = prop?.thing.holder;
    if (prop && keeper && !this.#muted && !prop.thing.away) {
      // Put away by a creature: it throws it up and it flies to where it belongs, or vanishes at the top (the frame takes it away).
      prop.now = now;
      prop.thing.putAway(this.awayTo?.(now, { ...prop.thing.at }) ?? null);
      this.#stowed.set(now.id, now);
      return;
    }
    if (prop) {
      this.#twinkle(prop.thing.at);
      this.#removeProp(prop);
    }
    this.#stowed.set(now.id, now);
  }
  #twinkle({ x, y, z }: Vec): void {
    if (!this.#muted) for (let i = 0; i < 6; i++) this.#signs.add('star', { x, y, z: z + 0.05 }, { vx: Math.cos(i * 1.05) * 0.5, vy: 0.35 + Math.sin(i * 1.05) * 0.4, size: 0.05, life: 0.8 });
  }
  /** A small burst of sparkles, all round: a thing put away out of doors vanishes so (I42). */
  #burst({ x, y, z }: Vec): void {
    if (this.#muted) return;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3, speed = i % 2 ? 0.55 : 0.85;
      this.#signs.add('star', { x, y, z: z + 0.05 }, { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed + 0.15, size: i % 2 ? 0.035 : 0.05, life: 0.7 });
    }
    this.#signs.add('star', { x, y, z: z + 0.06 }, { size: 0.08, life: 0.35 }); // a flash where it was
  }
  egg(now: EggNow): void {
    let egg = this.#eggs.get(now.id);
    if (egg && (egg.now.main !== now.main || egg.now.accent !== now.accent)) {
      egg.dispose();
      egg = undefined;
    }
    if (!egg) {
      this.#eggs.set(now.id, (egg = new Egg(now)));
      egg.grown = eggSize(now, this.#time || now.since || now.of?.since || 0); // no growing into its size when the page is opened
      this.group.add(egg.group);
    }
    egg.now = now;
    egg.spot = this.#ground(now.at);
  }
  /**
   * B24: the first egg to appear (at a transformation above all) stopped the picture for a moment while the graphics made its
   * shaders, twice: for its portrait (thrown away with it) and for the home. So one egg is drawn once, whole, under the loading
   * screen (`warmUp` before that picture, `warmed` after it), and then kept out of sight, so that its shaders stay made.
   */
  warmUp(): void {
    if (this.#warmEgg) return;
    const egg = (this.#warmEgg = new Egg({ id: 'warm-egg', at: { patch: 'warm', x: 0, z: 0 }, main: '#c9b48a', accent: '#e8d9b0', ready: false }));
    egg.group.traverse((o) => Object.assign(o, { visible: true, frustumCulled: false })); // drawn wherever it is, all of it
    this.group.add(egg.group);
  }
  warmed(): void {
    if (this.#warmEgg) this.#warmEgg.group.visible = false;
  }
  visitor(now: VisitorNow): void {
    let v = this.#visitors.get(now.id);
    if (v) v.now = now;
    else {
      this.#visitors.set(now.id, (v = new Visitor(now, Math.max(this.#time, now.starts), seasonNow(this.#settings.season, Math.max(this.#time, now.starts)) === 'winter') /* at the first news the stage has no time yet */));
      v.sound = (strength) => this.#sound({ what: 'croak', id: now.id, strength });
      this.group.add(v.view.group);
    }
    // whoever has nothing better to look at follows it with the eyes for a moment
    if (!this.#interest || this.#time > this.#interest.until) this.#look(now.id, v.point, 1600);
  }
  /** Not part of the Stage: the water near this spot has been touched, and a frog that sits there jumps. */
  startle(x: number, z: number): void {
    for (const v of this.#visitors.values()) if (Math.hypot(v.at.x - x, v.at.z - z) < 2.5) v.startle();
  }
  spark(now: SparkNow): void {
    if (this.#sparks.has(now.id)) return;
    const spark = new Spark(now, this.#ground(now.at), !this.#time);
    this.#sparks.set(now.id, spark);
    this.group.add(spark.view.drawing.mesh);
  }
  hatch(id: string, creature: CreatureNow, when: number): void {
    const egg = this.#eggs.get(id);
    if (!egg || this.#actors.has(creature.id) || this.#time > when + 15_000) {
      // it is long over
      if (egg) this.gone(id);
      return this.creature(creature);
    }
    const actor = this.#enter(creature);
    actor.egg = egg;
    actor.view.group.visible = false;
    const stage = this;
    const around = {
      now: () => this.#time,
      sound: (what: 'egg-moves' | 'egg-cracks' | 'egg-opens' | 'newcomer', strength: number) => this.#sound({ what, id, strength }),
      reveal: (from: number | null) => {
        actor.view.group.visible = true;
        actor.view.look.uClip.value = from ?? -99;
      },
    };
    actor.mover.layers.idle.start(null);
    actor.mover.layers.act.start(
      (function* () {
        while (stage.#time < when) yield;
        yield* hatching(egg, actor.mover, actor.mover.layers.act, around);
        stage.#endHatching(actor);
      })(),
    );
    this.#look(creature.id, () => ({ x: egg.spot.x, y: egg.spot.ground + EGG.tall * 0.6, z: egg.spot.z }), 9000);
  }
  wrap(id: string, now: EggNow, when: number): void {
    const actor = this.#actors.get(id);
    this.egg(now);
    if (!actor) return;
    this.#takeOut(actor);
    this.#forgetPortraits(id);
    if (this.#muted || this.#time > when + 4000 || !actor.view.group.visible) return actor.view.dispose();
    const { mover: m } = actor,
      egg = this.#eggs.get(now.id)!;
    egg.size = 0;
    m.layers.act.start(null);
    m.layers.act.looks({ squeeze: 1 });
    this.#leaving.push({ actor, since: this.#time, into: egg });
    // Leaves in its own colours, round and round, closer and closer.
    const colours = [now.main, now.accent, '#fbf0cf'].map(colourOf);
    for (let i = 0; i < 46; i++) {
      const a = i * 0.72,
        far = m.bones.half * (1.9 - i / 46);
      this.#signs.add('leaf', { x: m.root.x + Math.cos(a) * far, y: m.root.y + m.tall * (0.05 + 0.95 * ((i * 0.37) % 1)), z: m.root.z + 0.1 + Math.sin(a) * 0.12 }, { vx: -Math.sin(a) * 0.9, vy: 0.25, fall: 0.3, size: 0.045 + 0.02 * (i % 3), life: 1.1, delay: i * 0.034, color: colours[i % 3] });
    }
    this.#sound({ what: 'leaves', id, strength: 0.7 });
    this.#look(id, () => ({ x: egg.spot.x, y: egg.spot.ground + EGG.tall * 0.5, z: egg.spot.z }), 5000);
  }
  whirl(who: readonly [string, string], times: { starts: number; swaps: number; ends: number }): void {
    if (this.#time > times.ends || (this.#whirl?.is(who, times) ?? false)) return;
    this.#endWhirl();
    this.#whirl = new Whirl(who, times);
    this.group.add(this.#whirl.light);
  }
  #endWhirl(): void {
    this.#whirl?.end((id) => this.#actors.get(id)?.mover);
    this.#whirl = null;
  }
  /** It moves the two before they take their own step, whoever is drawing them now: in the middle they are drawn anew. */
  #blow(time: number, dt: number): void {
    const w = this.#whirl;
    if (!w) return;
    if (!w.blow(time, dt, (id) => this.#actors.get(id)?.mover, this.#signs, this.#muted)) return this.#endWhirl();
    if (w.centre) this.#look('', () => w.centre, 1500);
  }
  gone(id: string): void {
    const actor = this.#actors.get(id),
      prop = this.#props.get(id),
      egg = this.#eggs.get(id);
    if (actor) {
      this.#takeOut(actor);
      this.#forgetPortraits(id);
      if (actor.view.group.visible && !actor.mover.carried) this.#walkOff(actor);
      else actor.view.dispose();
    }
    if (prop) {
      if (!prop.thing.holder) this.#twinkle(prop.thing.at);
      this.#removeProp(prop);
    }
    const spark = this.#sparks.get(id);
    if (spark) {
      this.#sparks.delete(id);
      spark.view.drawing.dispose();
      if (!this.#muted) {
        this.#twinkle(spark.at);
        this.#signs.add('star', spark.at, { vy: 2.2, size: 0.1, life: 0.7 }); // up and away, to yours
        this.#sound({ what: 'spark', id, strength: 0.8 });
      }
    }
    if (this.#stowed.delete(id)) this.#forgetPortraits(id);
    if (this.#yours.includes(id)) {
      this.#yours = this.#yours.filter((o) => o !== id);
      this.#heap(); // the next one comes up
    }
    if (egg) this.#removeEgg(egg);
    const visitor = this.#visitors.get(id);
    if (visitor?.view.kind === 'bubble' && !this.#muted) {
      this.#twinkle(visitor.at); // pop
      this.#sound({ what: 'hop', id, strength: 0.6 });
    }
    visitor?.view.dispose();
    this.#visitors.delete(id);
  }
  afresh(): void {
    this.#yours = []; // all of it goes: nothing comes up
    this.#endWhirl();
    for (const actor of [...this.#actors.values()]) {
      this.#takeOut(actor);
      actor.view.dispose();
    }
    for (const { actor, into } of this.#leaving) {
      actor.view.dispose();
      if (into) into.size = 1;
    }
    this.#leaving = [];
    for (const s of this.#sparks.values()) s.view.drawing.dispose();
    this.#sparks.clear();
    for (const id of [...this.#props.keys(), ...this.#stowed.keys(), ...this.#eggs.keys(), ...this.#visitors.keys()]) this.gone(id);
    this.#signs.list = [];
    this.#ripples.clear();
    this.#interest = null;
    this.#gust = null;
    this.#time = 0; // whatever comes next may be of an earlier time, such as a moment that is watched again
  }
  /** It is no longer one of them. What it held falls down. */
  #takeOut(actor: Actor): void {
    for (const p of this.#props.values()) if (p.thing.holder === actor.mover) p.thing.give(null, { ...actor.mover.spot });
    this.#releaseMeshes(actor);
    if (actor.egg) this.#removeEgg(actor.egg);
    this.#actors.delete(actor.id);
  }
  /** Through the gate and on, out at the nearer end of the place, fainter and fainter, like somebody far down the path. */
  #walkOff(actor: Actor): void {
    const { mover: m } = actor,
      { spot } = m;
    for (const layer of [m.layers.act, m.layers.reflex]) layer.start(null);
    m.stance = 'stand';
    m.sees = null;
    const area = this.#place && (areaAt(this.#place, spot.x) ?? areasOf(this.#place)[0]),
      way = area && spot.x > (area.left + area.right) / 2 ? 1 : -1,
      far = way * WALKS_ON * m.record.body.size;
    m.turn.to(way);
    m.follow(new Course([{ ...spot }, { ...spot, x: spot.x + far }], this.#time, this.#time + (FADES / this.#settings.speed) * 1000, { kind: 'walk' }));
    this.#leaving.push({ actor, since: this.#time });
  }
  act(act: Act): void {
    const actor = this.#actors.get(act.who);
    // after a new connection the same act may be told again
    if (!actor || actor.act?.act === act.act || actor.next.some((a) => a.act === act.act)) return;
    // Told late: it was to begin before this page's hand let go, so it was meant for where it stood before.
    if (actor.handed !== undefined && act.do !== 'land' && act.starts < actor.handed) return;
    actor.next.push(act);
    actor.next.sort((a, b) => a.starts - b.starts);
  }
  get #winter(): boolean {
    return seasonNow(this.#settings.season, this.#time) === 'winter';
  }
  feel(settings: FeelSettings): void {
    this.#settings = settings;
    for (const { mover } of this.#actors.values()) mover.around.settings = settings;
  }

  // ---- time --------------------------------------------------------------------------------------------------------------

  update(now: number): void {
    const { speed } = this.#settings,
      tick = 1000 / TICKS / speed;
    if (now - this.#time > PAUSE) this.#skipTo(Math.floor((now - 300) / tick) * tick, tick);
    // play a little further than `now`, and draw in between the last two ticks: that is smoother than waiting for one
    while (this.#time < now) this.#tick((this.#time += tick), 1 / TICKS);
    this.#draw(clamp(1 - (this.#time - now) / tick, 0, 1));
    LIGHT.uTime.value = ((now % 3_600_000) / 1000) * speed;
  }
  #skipTo(time: number, tick: number): void {
    this.#time = time;
    this.#signs.list = [];
    for (const actor of this.#actors.values()) {
      actor.since = time; // nobody has seen it in between, so it may be anywhere now
      const missed = actor.next.filter((a) => a.starts <= time);
      if (missed.length > 1) actor.next = actor.next.slice(missed.length - 1); // only the last of them still matters
      const at = missed.length ? missed.at(-1)!.path[0] : null;
      if (at) actor.mover.standAt(this.#ground(at, actor.mover), true);
    }
    // everybody has had time to come to rest
    this.#quietly(() => {
      for (let i = 0; i < 60; i++) for (const a of this.#actors.values()) if (!a.egg) a.mover.tick(1 / TICKS, time - (60 - i) * tick);
    });
  }
  #tick(time: number, dt: number): void {
    this.#blow(time, dt);
    this.#wind(dt / this.#settings.speed);
    for (const actor of this.#actors.values()) {
      while (actor.next.length && actor.next[0].starts <= time) this.#begin(actor, actor.next.shift()!);
      const { act, mover } = actor;
      if (act && !actor.over && !actor.egg && time >= act.ends) {
        actor.over = true;
        mover.lungeTo = 0;
        const { act: layer } = mover.layers;
        if (!GOES_ON.includes(act.do)) layer.start(mover.stance === 'nap' ? slumber(mover, layer) : null);
      }
      this.#swim(actor, dt);
      this.#mope(actor);
      mover.tick(dt, time);
      this.#dirt(actor, dt);
      // in the portal: fainter and fainter among small lights, and on the other side the same backwards
      if (!actor.egg) actor.view.look.uFade.value = clamp(1.25 * (1 - mover.gone), 0, 1) * (this.#dims.get(actor.id) ?? 1);
      if (mover.gone > 0.1 && mover.random() < dt * 14) this.#signs.add('star', mover.toWorld((mover.random() - 0.5) * 0.9, mover.tall * mover.random()), { vx: (mover.random() - 0.5) * 0.5, vy: 0.3, size: 0.05, life: 0.9 });
    }
    for (const { actor, since, into } of this.#leaving) {
      actor.mover.tick(dt, time);
      if (into) {
        this.#wrapUp(actor, into, ((time - since) / 1000) * this.#settings.speed, dt);
        continue;
      }
      const u = (((time - since) / 1000) * this.#settings.speed) / FADES;
      actor.view.look.uFade.value = clamp(1.35 * (1 - u), 0, 1);
      if (u >= 1) actor.view.dispose();
      else if (u > 0.2 && actor.mover.random() < dt * 4) actor.mover.sign('star', 1, { spread: 0.7, size: 0.045, life: 1.3 });
    }
    this.#leaving = this.#leaving.filter((l) => ((time - l.since) / 1000) * this.#settings.speed < (l.into ? WRAPS : FADES));
    this.#ripples.step(dt);
    for (const p of this.#props.values()) {
      // whoever holds it may have come later than the thing
      if (p.now.heldBy && !p.thing.holder) {
        const holder = this.#actors.get(p.now.heldBy);
        if (holder) p.thing.give(holder.mover, null, true);
      }
      if (p.fresh && !p.thing.carried) {
        p.fresh = false;
        this.#twinkle(p.thing.at); // where it is let go of, or appears
      }
      p.thing.tick(dt, time);
      if (p.thing.gone) {
        if (p.thing.vanishes) this.#burst(p.thing.at); // at the top of its throw, into thin air
        else this.#twinkle(p.thing.at); // it has got to where it belongs
        this.#removeProp(p);
      }
    }
    for (const s of this.#sparks.values()) s.tick(dt);
    for (const egg of this.#eggs.values()) this.#keepEgg(egg, dt);
    for (const v of this.#visitors.values()) {
      const head = v.now.on ? (this.#actors.get(v.now.on)?.mover.topPoint() ?? null) : null;
      v.sits = !!head && time >= v.now.arrives;
      v.tick(dt, time, head);
    }
    this.#signs.step(dt);
  }
  /**
   * Upset (acts/upset.ts). The face and the sign stay for as long as it is; the moves lie over an act only while that is a
   * quiet one, so that a walk, a trick or a present it brings are still seen.
   */
  #mope(actor: Actor): void {
    const { mover: m, now, act } = actor,
      upset = now.upset,
      asleep = m.stance === 'nap';
    m.moodFace = upset && !asleep ? { ...TEARY, aside: 0 } : {};
    // A secret look is not a try to be seen: one that is jealous shyly (world/upset.ts) peeks from where it is.
    const peeks = act?.do === 'look' && act.how === 'secretly' && !actor.over,
      quiet = !actor.egg && !m.course && !m.trip && !m.carried && !asleep && !peeks && (!act || actor.over || MOPES_OVER.includes(act.do)),
      // Shy of you (`shy`): it never tries to be seen, it only sulks (peeking over its shoulder) and peeks.
      as: Moping | null = upset && quiet ? (act?.do === 'sulk' || upset.shy ? 'sulk' : 'seek') : null;
    if (as !== (actor.mopes?.as ?? null)) {
      actor.mopes = as ? { as } : null;
      const rival = () => this.#actors.get(upset?.of ?? '')?.mover.root ?? null;
      m.layers.mood.start(as ? moping(as, m, { rival, you: () => ({ x: m.root.x, y: m.root.y + m.tall * 0.9, z: m.root.z + 4 }) }) : null);
      // over: up again, unless an act or the news have it seated
      if (!as && (!act || actor.over) && !(act && GOES_ON.includes(act.do))) m.stance = now.stance === 'sit' ? 'sit' : now.stance === 'stand' ? 'stand' : 'nap';
    }
  }
  /** The signs over upset heads: large, and pulsing, so that they are seen from across the screen. */
  get #marks(): Shown[] {
    return [...this.#actors.values()].flatMap(({ mover: m, now, egg, view }) => {
      const name = now.upset && MARK_OF[now.upset.why];
      if (!name || egg || m.stance === 'nap' || !view.group.visible || m.gone > 0.5) return [];
      const top = m.topPoint(),
        beat = 1 + 0.16 * Math.max(0, Math.sin(m.time * 5));
      return [{ name, x: top.x + 0.2 * m.facing, y: top.y + 0.24 + 0.025 * Math.sin(m.time * 2.6), z: top.z + 0.1, size: 0.15 * beat, opacity: 1, turned: 0.09 * Math.sin(m.time * 3.3), color: COLOURS[name] }];
    });
  }
  /** Not part of the Stage: a gust from one x to another. It catches what is at its height as its front gets there (shared/wind.ts). */
  gust(from: number, to: number, line: Partial<Line> = {}): void {
    this.#gust = { ...gustOf(from, to), age: 0, hit: new Set(), line };
  }
  #wind(seconds: number): void {
    const g = this.#gust;
    if (!g) return;
    g.age += seconds;
    if (g.age > LASTS) return void (this.#gust = null);
    const way = wayOf(g),
      catches = (id: string, at: { x: number; y: number; z: number }, tall: number) => !g.hit.has(id) && reached(g, g.age, at.x) && inWind(g.line, at.y, tall, at.z) && !!g.hit.add(id);
    for (const { id, mover: m, egg } of this.#actors.values()) if (!egg && !m.carried && !m.swept && catches(id, m.root, m.tall)) m.layers.reflex.start(blown(m, m.layers.reflex, way));
    for (const { id, thing } of this.#props.values()) if (catches(id, thing.at, 0.3)) thing.blown(way);
    for (const egg of this.#eggs.values()) if (!egg.open && catches(egg.now.id, { ...egg.spot, y: egg.spot.ground }, 0.4)) egg.nudge(way * 2.6);
    for (const [id, v] of this.#visitors) if (catches(id, v.at, 0.2)) v.startle();
  }
  /** Not part of the Stage: your line has reached it (`heard`). It looks up, whatever else it is busy with. */
  hears(id: string): void {
    const actor = this.#actors.get(id);
    if (!actor || actor.egg || actor.mover.stance === 'nap' || actor.mover.carried) return;
    actor.mover.layers.reflex.start(looksUp(actor.mover, actor.mover.layers.reflex));
  }
  /** For tests: what being upset has it do just now, how it sits and stands, and the sign over it. */
  moodOf(id: string): { as: Moping; stance: Stance; facing: number; mark: string | null } | null {
    const actor = this.#actors.get(id), upset = actor?.now.upset;
    return actor?.mopes && upset ? { as: actor.mopes.as, stance: actor.mover.stance, facing: actor.mover.turn.towards, mark: MARK_OF[upset.why] } : null;
  }
  stanceOf(id: string): Stance | null {
    return this.#actors.get(id)?.mover.stance ?? null;
  }
  /** The last speck is off: a light runs over it, stars and bubbles fly from it on all sides, and it rings. */
  #shines({ id, mover: m }: Actor): void {
    m.gleam = 0;
    m.dirt = 0; // it is said to be clean from this moment: the light covers the change, and not one speck is left to fade
    m.jolt(-0.8);
    this.#sound({ what: 'clean', id, strength: 0.9 });
    if (this.#muted) return;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, out = m.bones.half * 1.15, at = m.toWorld(Math.cos(a) * out, m.tall * (0.5 + 0.5 * Math.sin(a)));
      this.#signs.add(i % 2 ? 'bubble' : 'star', at, { vx: Math.cos(a) * 0.75, vy: 0.25 + Math.sin(a) * 0.6, size: i % 2 ? 0.04 + (i % 3) * 0.015 : 0.075 + (i % 4) * 0.015, life: 1.1 + (i % 5) * 0.16, delay: (i % 4) * 0.09 });
    }
  }
  /** Dirt comes and goes softly (but see `#shines`). Whoever is full of it leaves a little dust behind; in the bath there are bubbles. */
  #dirt({ mover: m, now }: Actor, dt: number): void {
    const to = now.dirt ?? 0;
    m.dirt += (to - m.dirt) * Math.min(1, dt * 1.6);
    if (!to && m.dirt < 0.05) m.dirt = 0; // the last specks of a small amount do not linger either
    // The light of the moment it became clean runs over it once (#shines); after that it looks like anybody.
    if (m.gleam >= 0) m.gleam = m.gleam > 1 ? -1 : m.gleam + dt * 0.9;
    const moves = Math.hypot(m.root.x - m.before.x, m.root.z - m.before.z) > 0.001;
    if (m.dirt > 0.5 && moves && !m.carried && m.spot.ground >= 0 && m.random() < dt * 5 * m.dirt) this.#signs.add('puff', m.toWorld(-0.15, 0.05), { vx: -0.25 * m.facing, vy: 0.2, size: 0.05, color: [0.7, 0.57, 0.42] });
    const tub = this.#place?.points.find((p) => p.gives === 'foam')?.at;
    if (tub && !m.carried && Math.hypot(tub.x - m.root.x, tub.z - m.root.z) < 0.3 && m.random() < dt * 3.5) this.#signs.add('bubble', m.toWorld((m.random() - 0.5) * 0.9, 0.38 + m.random() * 0.1), { vx: (m.random() - 0.5) * 0.2, vy: 0.3 + m.random() * 0.3, size: 0.03 + m.random() * 0.045, life: 2 + m.random() * 1.4 });
  }
  /** Smaller and smaller, while the egg grows a little too large and then settles. */
  #wrapUp({ mover: m, view }: Actor, egg: Egg, seconds: number, dt: number): void {
    const u = clamp(seconds / (EGG_GROWS + 0.35), 0, 1),
      g = clamp((seconds - EGG_GROWS) / 0.9, 0, 1);
    m.growth = 1 - 0.75 * u * u;
    view.look.uFade.value = clamp(4 * (1 - u), 0, 1);
    const before = egg.size;
    egg.size = g >= 1 ? 1 : 1 - Math.exp(-5.5 * g) * Math.cos(g * 9);
    if (!before && egg.size > 0) {
      egg.nudge(1.5);
      this.#sound({ what: 'egg-moves', id: egg.now.id, strength: 0.6 });
    }
    if (seconds > 0.4 && m.random() < dt * 9) this.#signs.add('star', m.toWorld((m.random() - 0.5) * 0.7, m.tall * m.random() * 0.8), { vx: (m.random() - 0.5) * 0.4, vy: 0.35, size: 0.045, life: 1 });
    if (seconds >= WRAPS) {
      egg.size = 1;
      view.dispose();
    }
  }
  /** Into the water with a splash, rings round whoever is in it, bobbing up and down, and drops when it climbs out. */
  #swim(actor: Actor, dt: number): void {
    const { mover: m, wet } = actor,
      over = m.spot.ground < -0.03; // over the water, or in it
    if (over) m.dusty = false;
    const is = over && !m.carried && m.root.y < m.tall * 0.02 + 0.02;
    if (is && !wet.is) {
      // The first jump goes right under. Whoever hops about in the water only splashes a little.
      const again = this.#time - wet.last < 1500;
      this.#splash(m, again ? 0.45 : 1);
      if (!again) wet.sinks = m.tall * 3.1;
      wet.last = this.#time;
    }
    // Down it goes, and the water pushes it up again: a little too far, and then it floats.
    wet.sinks += (-m.dip * 26 - wet.sinks * 4.2) * dt;
    m.dip = is || Math.abs(m.dip) > 0.002 ? Math.min(m.tall * 0.6, m.dip + wet.sinks * dt) : 0;
    if (!over) m.dip = wet.sinks = 0;
    if (!is && wet.is) for (let i = 0; i < 9; i++) this.#signs.add('drop', m.toWorld((m.random() - 0.5) * m.bones.half * 2, m.tall * 0.4 * m.random()), { vx: (m.random() - 0.5) * 0.8, vy: 0.3, fall: 5, size: 0.025, life: 0.8, delay: i * 0.07 });
    wet.is = is;
    if (!m.floats) {
      const bob = is ? Math.sin(m.time * 2.1) * 0.035 + m.tall * 0.22 * Math.max(m.sitting, m.asleep) : 0; // whoever sits is shorter, and should not go under
      m.hover += (bob - m.hover) * Math.min(1, dt * 6);
    }
    if (!is) return;
    wet.ring -= dt * (Math.hypot(m.root.x - m.before.x, m.root.z - m.before.z) > 0.0015 ? 3.2 : 1);
    if (wet.ring > 0) return;
    wet.ring = 1.3;
    if (!this.#muted) this.#ripples.add(m.root.x, 0.014, m.root.z, m.bones.half * 2.1);
  }
  #splash(m: Mover, much: number): void {
    this.#sound({ what: 'splash', id: [...this.#actors.values()].find((a) => a.mover === m)!.id, strength: much });
    if (this.#muted) return;
    for (let i = 0; i < 3; i++) this.#ripples.add(m.root.x, 0.014, m.root.z, m.bones.half * (2 + i * 0.9), 1.4 + i * 0.5);
    for (let k = 0, n = Math.round(26 * much); k < n; k++) {
      const side = (k / (n - 1)) * 2 - 1;
      this.#signs.add('drop', { x: m.root.x + side * m.bones.half * 1.1, y: 0.03, z: m.root.z + 0.05 }, { vx: side * (0.6 + m.random() * 0.9), vy: (1.6 + (1 - side * side) * 1.6 * m.random() + m.random() * 0.7) * (0.4 + 0.6 * much), fall: 6.5, size: 0.035 + m.random() * 0.035, life: 1.4, floor: 0 });
    }
  }
  /**
   * An egg shows how it is by how it moves (`eggState`): one that waits for room is small and asleep, one with somebody
   * changing inside grows and thumps and kicks, one that is ready pulses, hops and throws sparks, and one that was tapped
   * cannot keep still until everybody is there. While it opens, none of this.
   */
  #keepEgg(egg: Egg, dt: number): void {
    if (!egg.open && !egg.crack) {
      const { id } = egg.now,
        state = (egg.state = eggState(egg.now, this.#time)),
        [every, push, shine] = { called: [620, 1.5, 1], ready: [1100, 1.9, 1], growing: [2600, 1.3, 0.22], resting: [9000, 0.35, 0] }[state];
      egg.along = eggAlong(egg.now, this.#time);
      egg.grown += (eggSize(egg.now, this.#time) - egg.grown) * Math.min(1, dt * 1.5);
      const beat = this.#time / every + egg.spot.x * 3.7,
        step = (dt * 1000) / this.#settings.speed,
        passed = (n: number, of: number) => Math.floor(this.#time / of + n) !== Math.floor((this.#time - step) / of + n);
      if (Math.floor(beat) !== Math.floor(beat - step / every)) {
        egg.nudge((Math.sin(Math.floor(beat) * 12.9) > 0 ? 1 : -1) * push);
        if (state === 'ready' || state === 'called') this.#sound({ what: 'egg-moves', id, strength: state === 'called' ? 0.12 : 0.2 });
      }
      egg.shine = lerp(egg.shine, shine, 0.02);
      const at = (x: number, y: number) => ({ x: egg.spot.x + x * egg.grown, y: egg.spot.ground + y * egg.grown, z: egg.spot.z });
      if (!this.#muted) {
        if (state === 'resting' && passed(egg.spot.x, 1900)) this.#signs.add('z', at(0.22, EGG.tall * 0.95), { vx: 0.12, vy: 0.24, size: 0.085, life: 2.4 });
        if ((state === 'ready' || state === 'called') && passed(egg.spot.x, 260)) {
          const n = Math.floor(this.#time / 260);
          this.#signs.add('star', at(Math.sin(n * 2.4) * EGG.half * 1.5, 0.15 + ((n * 0.37) % 1) * EGG.tall), { vx: Math.sin(n * 1.7) * 0.15, vy: 0.55, size: 0.055, life: 1.2 });
        }
      }
    } else {
      egg.state = null;
      egg.grown += (1 - egg.grown) * Math.min(1, dt * 6);
      egg.shine = lerp(egg.shine, 0, 0.05); // now the cracks shine
    }
    egg.tick(dt);
  }

  #begin(actor: Actor, act: Act): void {
    if (actor.egg) {
      finishHatching(actor.egg, actor.mover, { reveal: (from) => (actor.view.look.uClip.value = from ?? -99) });
      actor.mover.standAt(this.#ground(actor.now.at, actor.mover), true);
      this.#endHatching(actor);
    }
    const before = actor.act;
    actor.act = act;
    actor.over = false;
    const m = actor.mover,
      layer = m.layers.act,
      late = this.#time - act.starts,
      seen = { ...m.root };
    if (m.carried && act.do === 'land') this.#lift(actor, null);
    m.trip = null;
    m.lungeTo = 0;
    m.dusty = true;
    layer.start(null);
    m.layers.idle.start(idle(m, m.layers.idle)); // whatever it was doing by itself is over
    // What it is busy with from now on, and stays with when the act is done. Most acts that name nobody leave that as it was.
    const cast = this.#cast();
    if (act.do === 'nap' || act.do === 'wake' || act.do === 'sulk' || act.do === 'flee' || act.do === 'run-away') m.about = null;
    else if (act.to && act.to !== actor.id) m.about = () => cast.point(act.to);
    if (act.feel && act.feel !== m.feel) {
      m.feel = act.feel;
      if (late < 1000) announce(m, act.feel);
    }
    if (act.path.length) {
      const corners = act.path.map((spot, i): Corner => ({ ...this.#ground(spot, m), wet: isWater(this.#place, spot.patch), hop: i > 0 && this.#mustHop(act.path[i - 1], spot) }));
      if (act.do === 'land') m.landAt(corners.at(-1)!, ((act.arrives - this.#time) / 1000) * this.#settings.speed);
      else {
        const length = new Course(corners, 0, 0, { kind: 'walk' }).length;
        m.follow(new Course(corners, act.starts, act.arrives, gaitOf(m, act, length, this.#settings.speed)));
      }
    } else if (act.do === 'land') m.landAt(m.spot);
    // It was on its way, and is stopped: there it stands now. Without this it would walk on to its old goal.
    else if (m.course && before?.path.length) m.standAt(this.#ground(stoppedAt(before, act.starts), m));
    layer.start(
      perform({
        m, layer, act, cast,
        left: () => Math.max(0, ((act.ends - this.#time) / 1000) * this.#settings.speed),
        to: () => cast.point(act.to),
      }),
    );
    this.#look(actor.id, () => m.headPoint(), 2600);
    if (late <= 50) return;
    this.#catchUp(actor, act);
    // The news came late, or our clock is ahead: whoever is already in the picture runs after it instead of being there at once.
    if (act.starts > actor.since && act.do !== 'land' && Math.hypot(seen.x - m.root.x, seen.z - m.root.z) > 0.02) m.seenAt(seen);
  }
  /** Somebody opened the page in the middle of an act: play it quietly up to now. */
  #catchUp(actor: Actor, act: Act): void {
    const m = actor.mover,
      now = this.#time,
      tick = 1000 / TICKS / this.#settings.speed;
    if (now - act.arrives > CATCH_UP && GOES_ON.includes(act.do)) {
      m.stance = act.do === 'nap' ? 'nap' : act.do === 'sit' || act.do === 'sulk' ? 'sit' : 'stand';
      m.sitting = m.stance === 'sit' ? 1 : 0;
      m.asleep = m.stance === 'nap' ? 1 : 0;
    }
    this.#quietly(() => {
      for (let t = Math.max(act.starts, now - CATCH_UP); t < now; t += tick) {
        this.#time = t;
        m.tick(1 / TICKS, t);
      }
    });
    this.#time = now;
  }
  #quietly(what: () => void): void {
    const kept = this.#signs.list.slice();
    this.#muted = true;
    what();
    this.#muted = false;
    this.#signs.list = kept;
  }

  // ---- who is here -------------------------------------------------------------------------------------------------------

  #enter(now: CreatureNow): Actor {
    for (const l of this.#leaving) {
      if (l.actor.id !== now.id) continue;
      l.actor.view.dispose(); // back already
      if (l.into) l.into.size = 1;
    }
    this.#leaving = this.#leaving.filter((l) => l.actor.id !== now.id);
    const built = build(now.record),
      facing = now.facing === 'left' ? -1 : 1;
    // What it makes rise round it (Zs, hearts, puffs) is not shown while it is dimmed away (`dim`).
    const all = this.#signs, dims = this.#dims, signs = { get list() { return all.list; }, add: (...a: Parameters<Signs['add']>) => void ((dims.get(now.id) ?? 1) >= 0.5 && all.add(...a)) } as Signs;
    const mover = new Mover(
      built.bones,
      { signs, settings: this.#settings, sound: (what, strength) => this.#sound({ what, id: now.id, strength }) },
      this.#ground(now.at, built),
      facing,
    );
    const actor: Actor = { id: now.id, now, built, mover, view: new CreatureDrawing(built), act: null, over: true, next: [], egg: null, wet: { is: isWater(this.#place, now.at.patch), ring: 0, sinks: 0, last: 0 }, since: this.#time, below: null, mopes: null };
    mover.feel = now.feel;
    mover.dirt = now.dirt ?? 0;
    mover.sees = () => {
      const i = this.#interest;
      if (!i || i.who === now.id || this.#time > i.until) return null;
      const p = i.at();
      return p && Math.hypot(p.x - mover.root.x, p.z - mover.root.z) < 3.5 ? p : null;
    };
    mover.layers.idle.start(idle(mover, mover.layers.idle));
    this.#actors.set(now.id, actor);
    this.group.add(actor.view.group);
    this.#settle(actor);
    mover.sitting = mover.stance === 'sit' ? 1 : 0;
    mover.asleep = mover.stance === 'nap' ? 1 : 0;
    if (now.carried) this.#lift(actor, this.#overSpot(now));
    this.#quietly(() => {
      for (let i = 0; i < 70; i++) mover.tick(1 / TICKS, this.#time);
    });
    return actor;
  }
  /** Sits, sleeps or stands, as the news has it and without an act. */
  #settle({ now, mover }: Actor): void {
    const asleep = now.stance === 'nap' || now.stance === 'sleep';
    mover.stance = asleep ? 'nap' : now.stance === 'sit' ? 'sit' : 'stand';
    mover.layers.act.start(asleep ? slumber(mover, mover.layers.act) : null);
  }
  /** It has grown or is somebody new: drawn anew, on the same spot, doing the same. */
  #change(actor: Actor, now: CreatureNow): void {
    const { act, next } = actor,
      held = [...this.#props.values()].filter((p) => p.thing.holder === actor.mover);
    const seen = actor.mover.spot,
      facing = actor.mover.turn.towards;
    this.#releaseMeshes(actor);
    actor.view.dispose();
    if (actor.egg) this.#removeEgg(actor.egg);
    this.#actors.delete(now.id);
    this.#forgetPortraits(now.id);
    const fresh = this.#enter({ ...now, facing: facing < 0 ? 'left' : 'right' });
    fresh.next = next;
    if (act && (this.#time < act.ends || GOES_ON.includes(act.do))) {
      fresh.mover.standAt(seen, true);
      this.#begin(fresh, act);
    }
    for (const p of held) p.thing.give(fresh.mover, null, true);
    fresh.mover.sign('star', 6, { spread: 1 });
  }
  #endHatching(actor: Actor): void {
    if (actor.egg) this.#removeEgg(actor.egg);
    actor.egg = null;
    actor.view.group.visible = true;
    actor.mover.layers.idle.start(idle(actor.mover, actor.mover.layers.idle));
  }
  #removeEgg(egg: Egg): void {
    this.#eggs.delete(egg.now.id);
    this.#forgetPortraits(egg.now.id);
    egg.dispose();
  }
  #removeProp(p: Prop): void {
    if (p.thing.holder) p.thing.holder.held = null;
    p.view.drawing.dispose();
    this.#props.delete(p.id);
    this.#forgetPortraits(p.id);
  }
  /** What it holds is drawn inside its own group, and must not go away with it. */
  #releaseMeshes(actor: Actor): void {
    for (const p of this.#props.values()) if (p.view.drawing.mesh.parent === actor.view.group) this.group.add(p.view.drawing.mesh);
  }

  // ---- the place ---------------------------------------------------------------------------------------------------------

  /** `who` sinks a little into water; anything else floats on it. */
  #ground({ patch, x, z }: Spot, who?: { bones: Bones }): { x: number; z: number; ground: number } {
    const p = this.#place?.patches.find((q) => q.id === patch),
      deep = p?.water && who ? standing(who.bones) * SINKS + (who.bones.record.body.plan === 'float' ? hoverHeight(0, 0) : 0) : 0;
    return { x, z, ground: (p?.height ?? 0) - deep };
  }
  #mustHop(from: Spot, to: Spot): boolean {
    if (from.patch === to.patch) return false;
    const near = (a: Spot, b: Spot) => a.patch === b.patch && Math.hypot(a.x - b.x, a.z - b.z) < 0.3;
    return !!this.#place?.joins.some((j) => j.by === 'hop' && ((near(j.from, from) && near(j.to, to)) || (near(j.from, to) && near(j.to, from))));
  }
  #cast(): Cast {
    const creature = (id: string | undefined) => (id ? (this.#actors.get(id)?.mover ?? null) : null),
      thing = (id: string | undefined) => (id ? (this.#props.get(id)?.thing ?? null) : null);
    return {
      mover: creature,
      thing,
      point: (id) => {
        if (!id) return null;
        const mark = this.marks.get(id);
        if (mark) return mark;
        const egg = this.#eggs.get(id),
          spot = this.#place?.points.find((p) => p.id === id)?.at ?? (id === SNOWMAN && this.#place?.snowman ? { patch: 'glade', ...this.#place.snowman } : undefined);
        return (
          creature(id)?.headPoint() ??
          thing(id)?.point() ??
          this.#visitors.get(id)?.at ??
          (egg ? { x: egg.spot.x, y: egg.spot.ground + EGG.tall * 0.5, z: egg.spot.z } : spot ? { x: spot.x, y: this.#ground(spot).ground + 0.4, z: spot.z } : null)
        );
      },
      nearest: (m) => {
        const others = [...this.#actors.values()].map((a) => a.mover).filter((o) => o !== m);
        const far = (o: Mover) => Math.hypot(o.root.x - m.root.x, o.root.z - m.root.z);
        return others.sort((a, b) => far(a) - far(b))[0] ?? null;
      },
      heldBy: (m) => [...this.#props.values()].find((p) => p.thing.holder === m)?.thing ?? null,
      gives: (m) => this.#place?.points.find((p) => p.gives && this.#ground(p.at).ground === m.spot.ground && Math.hypot(p.at.x - m.spot.x, p.at.z - m.spot.z) < 0.5)?.gives ?? null,
      season: () => seasonNow(this.#settings.season, this.#time),
      roofed: (m) => !!(this.#place && areaAt(this.#place, m.root.x)?.roof),
      free: (m, x, z) => {
        if (!this.#place) return true;
        const patch = this.#place.patches.find((p) => (p.height === m.spot.ground || (p.water && m.spot.ground < 0)) && canStand(this.#place!, { patch: p.id, x: m.spot.x, z: m.spot.z }))?.id;
        return !!patch && canStand(this.#place, { patch, x, z });
      },
      watcher: (m) => ({ x: m.root.x, y: m.root.y + m.tall * 0.9, z: m.root.z + 4 }),
      now: () => this.#time,
    };
  }

  /** Points the page names itself, for acts of its own (`to`): what everybody looks at while a room is opened (home/ceremony/play.ts). */
  readonly marks = new Map<string, { x: number; y: number; z: number }>();
  /** Little signs that belong to nobody, such as the dust where a board is nailed on. */
  get loose(): Pick<Signs, 'add'> {
    return this.#signs;
  }

  // ---- for the camera, bubbles and touch ---------------------------------------------------------------------------------

  dim(id: string, seen: number): void {
    if (seen >= 1) this.#dims.delete(id);
    else this.#dims.set(id, Math.max(0, seen));
  }
  /** Is this thing on its way to where it is put away (and not to be drawn there yet)? */
  flying(id: string): boolean {
    return !!this.#props.get(id)?.thing.away;
  }
  where(id: string): { middle: Vector3; height: number; half?: number } | null {
    const actor = this.#actors.get(id),
      prop = this.#props.get(id),
      egg = this.#eggs.get(id);
    if (actor && !(actor.egg && !actor.view.group.visible)) {
      const { root, hover, tall } = actor.mover;
      return { middle: new Vector3(root.x, root.y + hover + tall / 2, root.z), height: tall, half: actor.mover.bones.half };
    }
    if (prop) return { middle: new Vector3(prop.thing.at.x, prop.thing.at.y, prop.thing.at.z), height: prop.thing.record.size * 2 };
    const visitor = this.#visitors.get(id);
    if (visitor) return { middle: new Vector3(visitor.at.x, visitor.at.y, visitor.at.z), height: 0.2 };
    const spark = this.#sparks.get(id)?.at;
    if (spark) return { middle: new Vector3(spark.x, spark.y, spark.z), height: 0.2 };
    const shell = egg ?? actor?.egg;
    return shell ? { middle: new Vector3(shell.spot.x, shell.spot.ground + (EGG.tall * shell.grown) / 2, shell.spot.z), height: EGG.tall * shell.grown } : null;
  }
  under({ ray }: Parameters<Stage['under']>[0]): string | null {
    const best = { id: null as string | null, far: Infinity };
    // everything is a card that faces the watcher, so look where the ray goes through that card
    const through = (z: number) => {
      const far = (z - ray.origin.z) / ray.direction.z;
      return Number.isFinite(far) && far > 0 ? { far, x: ray.origin.x + ray.direction.x * far, y: ray.origin.y + ray.direction.y * far } : null;
    };
    const hit = (id: string, z: number, blobs: { x: number; y: number; rx: number; ry: number }[]) => {
      const p = through(z);
      if (p && p.far < best.far && blobs.some((b) => ((p.x - b.x) / b.rx) ** 2 + ((p.y - b.y) / b.ry) ** 2 <= 1)) Object.assign(best, { id, far: p.far });
    };
    const FINGER = 0.05; // fingers are not that exact
    for (const { id, mover: m, egg } of this.#actors.values()) {
      if (egg || m.swept) continue; // nobody can take hold of it now
      const { bones } = m,
        mid = bones.torso.at(0, bones.height / 2),
        at = m.toWorld(mid.x, mid.y);
      const blobs = [{ x: at.x, y: at.y - bones.legs * 0.3, rx: bones.half * bones.torso.wide[6] + FINGER, ry: bones.height / 2 + bones.legs * 0.5 + FINGER }];
      if (bones.head) {
        const h = bones.head.ribbon.at(0, bones.head.height / 2),
          w = m.toWorld(h.x, h.y);
        blobs.push({ x: w.x, y: w.y, rx: bones.head.half + FINGER, ry: bones.head.height / 2 + FINGER });
      }
      hit(id, m.root.z, blobs);
    }
    for (const { id, thing } of this.#props.values()) {
      const r = thing.record.size + FINGER * (thing.holder ? 0.5 : 1);
      hit(id, thing.at.z + 0.02, [{ x: thing.at.x, y: thing.at.y, rx: r, ry: r }]);
    }
    for (const [id, { at }] of this.#sparks) hit(id, at.z + 0.03, [{ x: at.x, y: at.y - 0.04, rx: 0.19, ry: 0.22 }]);
    for (const [id, { spot, grown }] of this.#eggs) hit(id, spot.z, [{ x: spot.x, y: spot.ground + (EGG.tall * grown) / 2, rx: EGG.half * grown + FINGER, ry: (EGG.tall * grown) / 2 + FINGER }]);
    return best.id;
  }
  carry(id: string, point: Vector3 | null, over: Spot | null = null): void {
    const actor = this.#actors.get(id),
      prop = this.#props.get(id);
    const at = point && { x: point.x, y: point.y, z: point.z };
    const under = over && this.#ground(over);
    if (prop) prop.over = under;
    if (actor && !actor.egg) {
      actor.below = under;
      actor.handed = at ? Infinity : this.#time;
      this.#lift(actor, at);
      if (at) this.#look(id, () => actor.mover.headPoint(), 1500);
    }
    if (prop) {
      if (at) prop.thing.carried = at;
      else if (prop.thing.carried) {
        prop.thing.drop();
        // until the server says where it lies, it lies right below
        if (!prop.thing.holder) prop.thing.spot = { ...prop.thing.spot, x: prop.thing.at.x, z: prop.thing.at.z };
      }
      this.#look(id, prop.thing.point, 1500);
    }
  }
  release(id: string, speed: Vector3, at: Spot): void {
    const actor = this.#actors.get(id);
    if (actor && !actor.egg) {
      // The page knows where it will come down, so it need not fall straight and slide there once the server has answered.
      actor.below = null;
      actor.handed = this.#time;
      this.#lift(actor, null, true);
      actor.mover.landAt(this.#ground(at, actor.mover), 1);
    }
    const prop = this.#props.get(id);
    if (!prop) return;
    prop.over = null;
    // The news that will say so is the same as what we do already; if it is refused, the old news puts it back.
    const { heldBy, in: basket, ...now } = prop.now;
    void heldBy, basket;
    prop.now = { ...now, at };
    const k = 1 / this.#settings.speed; // a second of the watcher is less than one of its own
    prop.thing.release(speed.x * k, speed.y * k, this.#ground(at));
    this.#look(id, prop.thing.point, 1500);
  }
  #lift(actor: Actor, at: Vec | null, onward = false): void {
    const m = actor.mover;
    if (!at) return m.drop(onward);
    if (!m.carried) {
      m.layers.act.start(null);
      m.layers.idle.ask = {};
      // What it was about to do is off: the server has given it up too, and playing it later would take it back.
      actor.next = [];
      actor.act = null;
      m.stance = 'stand';
      m.course = m.trip = null;
      m.jolt(-0.6);
    }
    m.carried = at;
  }
  /** Another page has picked it up: we only know that, and not where the finger is. */
  #overSpot(now: CreatureNow): Vec {
    const { x, z, ground } = this.#ground(now.at);
    return { x, y: ground + 1.3, z };
  }
  touch(id: string, how: Touch, point: Vector3): void {
    const at = { x: point.x, y: point.y, z: point.z };
    const actor = this.#actors.get(id);
    if (actor && !actor.egg) {
      const layer = actor.mover.layers.reflex;
      if (!layer.busy || how === 'poke' || how === 'struggle' || how === 'hold') layer.start(touched(actor.mover, layer, how, () => at));
    }
    const prop = this.#props.get(id);
    if (prop) prop.thing.jolt(how === 'poke' ? -6 : how === 'hold' ? -4.5 : -3);
    if (prop && how === 'hold') prop.thing.sound('thing-taken', 0.25);
    const egg = this.#eggs.get(id);
    if (egg && !egg.open) {
      egg.nudge(how === 'poke' ? 2.4 : 1.2);
      // a sleeping one stirs, and says so
      if (egg.state === 'resting') for (let i = 0; i < 3; i++) this.#signs.add('z', { x: egg.spot.x + 0.1 + i * 0.07, y: egg.spot.ground + EGG.tall * egg.grown + i * 0.08, z: egg.spot.z }, { vx: 0.14, vy: 0.3, size: 0.09 + i * 0.02, life: 2, delay: i * 0.22 });
      this.#sound({ what: 'egg-moves', id, strength: how === 'poke' ? 0.6 : 0.3 });
    }
    this.#look(id, () => at, 1500);
  }

  light(hour: number, lamps: { at: Vector3; color: string; strength: number }[]): void {
    this.#lampsWanted = lightHour(hour).lamps;
    this.#lamps = [...lamps]
      .sort((a, b) => b.strength - a.strength)
      .map(({ at, color, strength }) => ({ x: at.x, y: at.y, z: at.z, reach: 1.2 + 3 * Math.sqrt(strength), color: colourOf(color).map((c) => c * 1.5 * strength) }));
  }
  /** Eggs, things and hearts that shine take up to three of the places; the lanterns of the page get the rest. */
  #shine(): void {
    const own: Lamp[] = [],
      k = clamp(this.#lampsWanted, 0.15, 1.6);
    for (const { spot, glow, breath, flash, light, faded } of this.#eggs.values()) {
      const much = Math.max(glow * 2 * (1 - faded), breath * 0.5 * k, flash * 3.2);
      if (much > 0.02) own.push({ x: spot.x, y: spot.ground + EGG.tall * 0.6, z: spot.z + 0.3, reach: 2.4 + 2.2 * flash, color: light.map((c) => c * much) });
    }
    const wind = this.#whirl;
    if (wind?.centre && wind.shines > 0.02) own.push({ x: wind.centre.x, y: wind.centre.y, z: wind.centre.z + 0.4, reach: 2.6 + 2 * wind.shines, color: [2.6, 2.1, 1.2].map((c) => c * wind.shines) });
    for (const { thing, now } of this.#props.values())
      if (now.record.light && !now.in) own.push({ x: thing.at.x, y: thing.at.y, z: thing.at.z + 0.3, reach: 1.6, color: colourOf(now.record.light).map((c) => c * 0.45 * k) });
    for (const { mover, view, now } of this.#actors.values()) {
      if (!now.record.heart || !view.group.visible) continue;
      const p = mover.toWorld(0.1, mover.bones.legs + mover.bones.height * 0.45);
      own.push({ x: p.x, y: p.y, z: p.z + 0.3, reach: 1.7, color: view.palette.heart.map((c) => c * 0.42 * k) });
    }
    lightLamps([...own.slice(0, 3), ...this.#lamps, ...own.slice(3)]);
  }

  /** The head of a creature, a whole thing, a whole egg. Points of the place have no picture here: they are scenery. */
  portrait(id: string, pixels: number): string | null {
    const small = visitorKind(id), // one picture for all of a kind, also when it has flown away meanwhile
      key = `${small ?? id}/${pixels}`,
      ready = this.#portraits.get(key);
    if (ready || !this.#renderer) return ready ?? null;
    const actor = this.#actors.get(id),
      item = this.#props.get(id)?.now.record ?? this.#stowed.get(id)?.record,
      egg = this.#eggs.get(id);
    let picture: string | null = null;
    if (actor && !actor.egg) {
      picture = this.#head(actor, pixels);
    } else if (item) {
      const view = new ItemDrawing(item);
      picture = drawPortrait(this.#renderer, view.drawing.mesh, view.frame, pixels);
      view.drawing.dispose();
    } else if (small) {
      const { view, frame } = visitorPicture(id, this.#winter);
      picture = drawPortrait(this.#renderer, view.group, frame, pixels);
      view.dispose();
    } else if (egg) {
      const view = new Egg(egg.now);
      view.show();
      picture = drawPortrait(this.#renderer, view.group, { x: 0, y: EGG.tall / 2, half: EGG.tall * 0.56 }, pixels);
      view.dispose();
    }
    if (picture) this.#portraits.set(key, picture);
    return picture;
  }
  /** The head of somebody who is here, with the face of this feeling: for what a sleeper dreams of. */
  face(id: string, feel: CreatureNow['feel'], pixels: number): string | null {
    const actor = this.#actors.get(id), key = `${id}/${pixels}/${feel}`, ready = this.#portraits.get(key);
    if (ready || !this.#renderer || !actor || actor.egg) return ready ?? null;
    const picture = this.#head(actor, pixels, feel);
    this.#portraits.set(key, picture);
    return picture;
  }
  /** A second copy that stands still, or it would be caught in the middle of a blink. */
  #head(actor: Actor, pixels: number, feel?: CreatureNow['feel']): string {
    const { built, view, m } = this.#alone(actor.now.record, feel),
      { bones } = built;
    const f = bones.face,
      at = m.toWorld(0, 0),
      mid = (bones.head?.ribbon ?? bones.torso).at(0, f.y + f.ry * 0.15);
    const picture = drawPortrait(this.#renderer!, view.group, { x: at.x + mid.x, y: at.y + mid.y, half: Math.max(f.rx, f.ry) * 1.6 }, pixels);
    view.dispose();
    return picture;
  }
  /** Everything that sticks out is in the picture: for choosing between forms, a head says too little. */
  figure(record: CreatureNow['record'], pixels: number): string | null {
    if (!this.#renderer) return null;
    const key = `figure ${JSON.stringify(record)}/${pixels}`,
      ready = this.#portraits.get(key);
    if (ready) return ready;
    const { view, m } = this.#alone(record),
      { positions } = view.drawing,
      at = m.toWorld(0, 0);
    let [left, right, low, high] = [0, 0, 0, 0.5];
    for (let i = 0; i < positions.length; i += 3) {
      left = Math.min(left, positions[i]);
      right = Math.max(right, positions[i]);
      low = Math.min(low, positions[i + 1]);
      high = Math.max(high, positions[i + 1]);
    }
    const picture = drawPortrait(this.#renderer, view.group, { x: at.x + (left + right) / 2, y: at.y + (low + high) / 2, half: Math.max(right - left, high - low) * 0.53 }, pixels);
    view.dispose();
    this.#portraits.set(key, picture);
    return picture;
  }
  /** A copy that stands still, apart from everybody. */
  #alone(record: CreatureNow['record'], feel?: CreatureNow['feel']): { built: Built; view: CreatureDrawing; m: Mover } {
    const built = build(record),
      view = new CreatureDrawing(built),
      settings = { ...this.#settings, turn: 'card' as const };
    const m = new Mover(built.bones, { signs: new Signs(), settings, sound: () => {} }, { x: 0, z: 0, ground: 0 }, 1);
    if (feel) m.feel = feel;
    for (let i = 0; i < (feel ? 90 : 40); i++) m.tick(1 / TICKS, 0); // a feeling takes a moment to reach the face
    view.show(m);
    return { built, view, m };
  }
  #forgetPortraits(id: string): void {
    for (const key of this.#portraits.keys()) if (key.startsWith(`${id}/`)) this.#portraits.delete(key);
  }

  // ---- drawing -----------------------------------------------------------------------------------------------------------

  #draw(part: number): void {
    const shadows: Shadow[] = [];
    const lines: Ring[] = [];
    for (const { mover: m, wet } of this.#actors.values())
      if (wet.is && m.dip < m.tall * 0.45) lines.push({ x: m.root.x, y: 0.016, z: m.root.z + 0.02, size: m.bones.half * (1.28 + 0.05 * Math.sin(m.time * 2.6)), pale: 0.6 }); // where the water touches it
    this.#ripples.show(lines);
    // Where something would land that is held in the air. There is one hand, so there is one mark.
    const mark = (at: Under, half: number, from: Vec): Landing => ({ x: at.x, y: at.ground, z: at.z, half, from });
    const [held] = [...this.#actors.values()].flatMap(({ mover: m, below }) => (m.carried && below ? [mark(below, Math.max(0.24, m.bones.half), m.root)] : []));
    const [thing] = [...this.#props.values()].flatMap(({ thing: t, over }) => (t.carried && over ? [mark(over, Math.max(0.26, t.record.size * 1.3), { ...t.at, y: t.at.y - t.record.size })] : []));
    this.#landing.show(held ?? thing ?? null);
    for (const { actor } of this.#leaving) {
      const { mover: m, view } = actor,
        { x, y, z } = view.group.position,
        left = view.look.uFade.value;
      view.show(m, part);
      if (left > 0.05) shadows.push({ x, z, ground: m.spot.ground, half: m.bones.half * 1.15 * left, tall: m.tall * left, up: y - m.spot.ground });
    }
    for (const actor of this.#actors.values()) {
      const { mover: m, view, egg } = actor;
      if (!view.group.visible) continue;
      view.show(m, part);
      if (egg && m.raised !== null) continue; // still in its shell
      if (m.carried && actor.below) {
        shadows.push({ ...actor.below, half: m.bones.half, tall: m.tall * 0.5, up: 0.25 });
        continue;
      }
      if (m.spot.ground < 0) continue; // over the water: rings instead of a shadow
      const { half, head } = m.bones,
        p = view.group.position,
        seen = this.#dims.get(actor.id) ?? 1;
      if (seen < 0.05) continue;
      shadows.push({ x: p.x, z: p.z, ground: m.spot.ground, half: Math.max(half, (head?.half ?? 0) * 0.8) * m.growth * (1 - m.gone) * (1.15 + m.asleep * 0.25) * seen, tall: m.tall * (1 - m.gone) * seen, up: p.y - m.spot.ground });
    }
    for (const { thing, view, over } of this.#props.values()) {
      this.#drawProp(thing, view, part);
      if (thing.inHand) continue;
      if (thing.carried && over) {
        shadows.push({ ...over, half: thing.record.size * 0.9, tall: thing.record.size, up: 0.1 });
        continue;
      }
      const { x, y, z } = thing.at,
        ground = thing.holder?.spot.ground ?? thing.spot.ground;
      shadows.push({ x, z, ground, half: thing.record.size * 0.95, tall: thing.record.size * 1.6, up: y - thing.low - ground });
    }
    for (const s of this.#sparks.values()) {
      s.show();
      shadows.push({ x: s.spot.x, z: s.spot.z, ground: s.spot.ground, half: 0.07, tall: 0.1, up: 0.15 });
    }
    for (const egg of this.#eggs.values()) {
      egg.show();
      shadows.push({ x: egg.spot.x, z: egg.spot.z, ground: egg.spot.ground, half: EGG.half * egg.size * (1 - egg.faded), tall: egg.open ? EGG.tall * 0.5 : EGG.tall, up: 0 });
    }
    for (const v of this.#visitors.values()) {
      v.show();
      if (v.now.on) continue;
      const { x, y, z } = v.at;
      const ground = Math.max(0, ...(this.#place?.patches ?? []).filter((p) => p.height <= y && canStand(this.#place!, { patch: p.id, x, z })).map((p) => p.height));
      shadows.push({ x, z, ground, half: v.view.kind === 'frog' ? 0.1 : 0.045, tall: 0.08, up: Math.max(0, y - ground) });
    }
    this.#shadows.show(shadows);
    this.#signsView.show(this.#signs, this.#marks);
    this.#shine();
  }
  #drawProp(thing: Thing, view: ItemDrawing, part: number): void {
    const { mesh } = view.drawing,
      hand = thing.inHand,
      actor = hand && [...this.#actors.values()].find((a) => a.mover === thing.holder);
    if (hand && actor) {
      // it belongs to the drawing of whoever holds it, so it turns round with them
      const { mover: m } = actor,
        onBack = m.plan === 'quad' && (m.ask.offer ?? 0) < 0.2,
        fan = CreatureDrawing.fan(m);
      if (mesh.parent !== actor.view.group) actor.view.group.add(mesh);
      mesh.position.set(hand.x, hand.y, (onBack ? 3 : 9.3) * LAYER * fan);
    } else {
      if (mesh.parent !== this.group) this.group.add(mesh);
      const { before: a, at: b } = thing;
      mesh.position.set(lerp(a.x, b.x, part), lerp(a.y, b.y, part), lerp(a.z, b.z, part) + 0.02);
    }
    mesh.visible = !(thing.holder && thing.holder.gone > 0.45);
    mesh.rotation.z = thing.turned;
    mesh.scale.setScalar((1 - thing.bitten) * thing.scale);
    view.show(thing.stretch);
  }

  #look(who: string, at: () => Vec | null, ms: number): void {
    this.#interest = { who, at, until: this.#time + ms };
  }
  #sound(sound: Heard): void {
    if (!this.#muted) this.onSound?.(sound);
  }
  /** For the tests: the moving parts, to look for impossible numbers. */
  parts() {
    return { actors: [...this.#actors.values()].map(({ id, mover, view, egg }) => ({ id, mover, view, egg })), props: [...this.#props.values()], eggs: [...this.#eggs.values()], signs: this.#signsView.numbers, signsShown: this.#signsView.mesh.geometry.instanceCount, landing: { visible: this.#landing.mesh.visible, at: this.#landing.at } };
  }
  dispose(): void {
    for (const id of [...this.#actors.keys(), ...this.#props.keys(), ...this.#eggs.keys(), ...this.#visitors.keys()]) this.gone(id);
    this.afresh();
    this.#ripples.dispose();
    this.#landing.dispose();
    this.#signsView.dispose();
    this.#shadows.dispose();
    this.group.removeFromParent();
  }
}
