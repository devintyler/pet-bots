// One creature in motion. Everything comes together here, 120 times a second: scripts say what it wants, the course says
// where it is, and the soft body makes that into motion. Nothing here draws.
import type { Heard } from '../../shared/drawing.ts';
import type { FeelSettings } from '../../shared/settings.ts';
import type { Feel } from '../../shared/verbs.ts';
import { isLeap } from '../../shared/place.ts';
import { faceRibbon, standing } from '../body/bones.ts';
import type { Bones } from '../body/bones.ts';
import { clamp, closing, lerp, randomFrom, smooth } from '../ink/maths.ts';
import type { Random } from '../ink/maths.ts';
import type { Course } from './course.ts';
import { FaceMotion } from './face.ts';
import { CALM_BODY, FEELINGS } from './feelings.ts';
import type { BodyFeel, Hands } from './feelings.ts';
import { Gaze } from './gaze.ts';
import { holdPoint, moveHands, onFace } from './hands.ts';
import { REST, restingPose, within } from './pose.ts';
import type { Ask, FaceAsk, Pose, Target, Vec } from './pose.ts';
import { ASLEEP_TAIL, hoverHeight, restFoot, sitDown, sleep } from './rest.ts';
import { Layer } from './script.ts';
import type { Script } from './script.ts';
import type { How, SignName, Signs } from './signs.ts';
import { SoftBody } from './soft-body.ts';
import { Turn, turnSeconds } from './turn.ts';
import type { Side } from './turn.ts';
import { Walk } from './walk.ts';

export type Stance = 'stand' | 'sit' | 'nap';
/** What a creature needs from around it. */
export type Around = {
  signs: Signs;
  settings: FeelSettings;
  sound(what: Heard['what'], strength: number): void;
};
type Ground = { x: number; z: number; ground: number };

const PATH_ENDS = 0.05; // so close is there
/** If it is seen elsewhere than it should be, it runs there, no faster than this. Lengths per second at speed 1. */
const CATCHES_UP = 1.3;
/** How much leaning and squashing, summed over the last second or so, counts as rolling about. */
const STIRS = 0.12;
/** Seconds between two of its body's bubbles, at least and at most. */
const JIGGLE = [30, 75];

/** The signs over a head that are heard, once however many of them there are. */
const SIGN_SOUNDS: Partial<Record<SignName, Heard['what']>> = { heart: 'heart', star: 'sparkle', ask: 'ask', bang: 'bang' };

export class Mover {
  readonly bones: Bones;
  readonly soft: SoftBody;
  readonly around: Around;
  readonly random: Random;
  readonly gaze: Gaze;
  readonly face: FaceMotion;
  readonly walk: Walk;
  readonly turn: Turn;
  readonly pose: Pose = restingPose();
  readonly layers = { idle: new Layer(), act: new Layer(), mood: new Layer(), reflex: new Layer() };
  /** A face it keeps while something is the matter, under whatever an act or your finger ask of it. */
  moodFace: FaceAsk = {};

  // ---- what the stage and the scripts set ----
  feel: Feel = 'calm';
  stance: Stance = 'stand';
  /** Where it stands, as the server knows it. While it follows a course, that says where it is. */
  spot: Ground;
  course: Course | null = null;
  /** A small excursion by itself, such as running after a thing it has kicked. It ends where it began. */
  trip: Course | null = null;
  /** The owner holds it here. */
  carried: Vec | null = null;
  /** A wind holds it here: two that whirl round each other (things/whirl.ts). */
  swept: Vec | null = null;
  /** What it looks at when no script says otherwise. */
  sees: (() => Vec | null) | null = null;
  held: { size: number } | null = null;
  /** Where what it is busy with is now, if it has something; see content.ts. */
  about: (() => Vec | null) | null = null;
  /** How far it has turned what it holds. It goes back by itself. */
  tilt = 0;
  /** For hatching: its size, and how high it stands in its shell. */
  growth = 1;
  /** How dirty it looks, 0 to 1. */
  dirt = 0;
  /** The light that passes over somebody clean, from 0 to 1. -1: none now. */
  gleam = -1;
  raised: number | null = null;

  // ---- how it is now ----
  /** In a portal: 0 all there, 1 not to be seen. */
  gone = 0;
  /** Seconds it has lived, at speed 1. */
  time = 0;
  root: Vec = { x: 0, y: 0, z: 0 };
  before: Vec = { x: 0, y: 0, z: 0 }; // one tick ago: the painter draws in between, which is smoother
  hover = 0;
  sitting = 0;
  asleep = 0;
  /** Height above the ground from its own jumping and falling. */
  #y = 0;
  #vy = 0;
  #falling = false;
  #flying = false; // in a hop of its course
  /** The way it still has to slide to be where the server wants it. It melts away. */
  #slip: Vec = { x: 0, y: 0, z: 0 };
  #lunge = 0;
  #speed: Vec = { x: 0, y: 0, z: 0 };
  #push = 0; // a sudden push from below or above, for the springs
  #breath = 0;
  readonly #mood: BodyFeel = { ...CALM_BODY };
  #hanging = 0;

  constructor(bones: Bones, around: Around, spot: Ground, facing: Side) {
    this.bones = bones;
    this.around = around;
    this.spot = { ...spot };
    this.random = randomFrom(bones.seed + 7);
    this.time = this.random() * 10; // so that two never breathe together
    this.gaze = new Gaze(this.random);
    this.face = new FaceMotion(bones);
    this.walk = new Walk(bones);
    this.turn = new Turn(facing);
    this.soft = new SoftBody(bones);
    this.hover = this.floats ? hoverHeight(0, 0) : 0;
    this.root = { x: spot.x, y: spot.ground, z: spot.z };
    this.before = { ...this.root };
  }

  // ---- what one can ask it -----------------------------------------------------------------------------------------------
  get record() {
    return this.bones.record;
  }
  get plan() {
    return this.record.body.plan;
  }
  get floats(): boolean {
    return this.plan === 'float';
  }
  get facing(): Side {
    return this.turn.facing;
  }
  get inAir(): boolean {
    return this.#falling || this.#flying || !!this.carried || (!!this.swept && this.swept.y > this.spot.ground + 0.02);
  }
  get tall(): number {
    return standing(this.bones) * this.growth;
  }
  get gravity(): number {
    return lerp(8, 15, this.record.moves.weight) * (this.floats ? 0.55 : 1);
  }
  /** How high a full hop goes: light and bouncy ones jump higher. */
  get hopHeight(): number {
    const { weight, bounce } = this.record.moves;
    return lerp(0.44, 0.15, weight) * lerp(0.75, 1.2, bounce);
  }
  /** How much slower it falls than it rose: great ears are a parachute. */
  get #parachute(): number {
    return this.record.ears?.kind === 'blanket' ? 0.45 : 1;
  }
  /** How long a jump of this power keeps it in the air, in seconds. */
  airTime(power: number): number {
    return Math.sqrt((2 * this.hopHeight * power) / this.gravity) * (1 + 1 / Math.sqrt(this.#parachute));
  }
  /** From its own frame (x forward, y up from its feet) to the place. */
  toWorld(x: number, y: number): Vec {
    return { x: this.root.x + x * this.facing * this.growth, y: this.root.y + this.hover + y * this.growth, z: this.root.z + 0.05 };
  }
  /** So far in front of it and so high above the ground. A floater hangs in the air, but what it builds stands on the floor. */
  onGround(x: number, up: number): Vec {
    return { ...this.toWorld(x, 0), y: this.spot.ground + up };
  }
  headPoint(): Vec {
    const { torso, head, height } = this.bones;
    return head ? this.toWorld(head.ribbon.px[0] + 0.06, head.ribbon.py[0] + head.height * 0.45) : this.toWorld(torso.cx[8] + 0.06, torso.cy[8] - height * 0.1);
  }
  topPoint(): Vec {
    const r = faceRibbon(this.bones);
    return this.toWorld(r.cx[12] * 0.6, r.cy[12]);
  }
  facePoint(x: number, y: number): Vec {
    const p = onFace(this.bones, x, y, this.gaze.yaw, this.gaze.pitch);
    return this.toWorld(p.x, p.y);
  }
  /** Where a thing of this size is held, in its own frame. */
  holdPoint(size: number): { x: number; y: number } {
    return holdPoint(this.bones, size, this.ask);
  }

  // ---- what one can tell it ----------------------------------------------------------------------------------------------
  /** A jump on the spot. `power` 1 is a full hop. */
  jump(power: number): void {
    if (this.#falling) return;
    this.#vy = Math.sqrt(2 * this.gravity * this.hopHeight * power);
    this.#y = 0.001;
    this.#falling = true;
    this.#push += this.#vy * 0.16;
    this.around.sound('hop', clamp(power, 0, 1));
  }
  /** A push that goes through the whole soft body: + presses it down, - pulls it up. */
  jolt(strength: number): void {
    this.#push += strength;
  }
  /** What the wind does to whatever hangs from it, and a slide out of its spot. Both die away by themselves. */
  blow = 0;
  shove = 0;
  /** Leans out of its spot for a moment, forward or back. It comes back by itself when this is 0 again. */
  lungeTo = 0;
  /** Does dust rise where it lands? Not out of water. */
  dusty = true;
  sign(name: SignName, count = 1, { spread = 0.5, ...how }: How & { spread?: number } = {}): void {
    const heard = SIGN_SOUNDS[name];
    if (heard) this.around.sound(heard, 0.6);
    for (let i = 0; i < count; i++) {
      const p = this.topPoint(),
        r = this.random;
      p.x += (r() - 0.5) * spread;
      p.y += 0.06 + r() * 0.1;
      this.around.signs.add(name, p, { vx: (r() - 0.5) * 0.4, vy: 0.45 + r() * 0.3, size: 0.085, delay: i * 0.09, ...how });
    }
  }
  /** The server has moved it: it slides there from where it is seen now. `jump` puts it there at once. */
  standAt(spot: Ground, jump = false): void {
    if (jump) this.#slip = { x: 0, y: 0, z: 0 };
    else this.#slip = this.#awayFrom(spot);
    this.spot = { ...spot };
    this.course = null;
    this.#slides = true;
    if (jump) this.#place(0);
  }
  /** It was seen here a moment ago, although by now it should be further: it goes on from here, and catches up. */
  seenAt(from: { x: number; z: number }): void {
    this.#slip = isLeap(from, this.spot) ? { x: 0, y: 0, z: 0 } : { x: from.x - this.spot.x, y: 0, z: from.z - this.spot.z };
    this.#place(this.root.y - this.spot.ground);
    this.before = { ...this.root };
    this.#speed = { x: 0, y: 0, z: 0 };
  }
  /** How far it is under the surface, after a jump into the water. The stage lets it come up again. */
  dip = 0;
  /** Follows a course. It may begin a little beside where the creature is seen: the difference melts away on the way. */
  follow(course: Course): void {
    this.#lands = false;
    const from = course.corners[0];
    this.#slip = this.#awayFrom(from);
    this.course = course;
    this.#melts = 5;
    this.trip = null;
    this.#slides = true;
  }
  /**
   * Lets go of it: it falls. It trails behind the finger while carried. `onward`: it is told at once where to land, and goes
   * there from where it is seen, but from no farther behind the finger than TRAILS, or it would catch up after. Otherwise it
   * falls from where the finger is.
   */
  drop(onward = false): void {
    if (!this.carried) return;
    const c = this.carried;
    const hangs = { x: c.x, y: Math.max(Math.min(0, this.spot.ground), c.y - this.tall * 0.72), z: c.z };
    this.root = onward ? within(this.root, hangs) : hangs;
    this.carried = null;
    // Picked up from a branch and let go of lower down: until the server says where it lands, it is where it is seen.
    this.spot = { ...this.spot, ground: Math.min(this.spot.ground, this.root.y) };
    this.#y = Math.max(0.001, this.root.y - this.spot.ground);
    this.#vy = clamp(this.#speed.y, -2, 2);
    this.#falling = true;
    if (isLeap(this.root, this.spot)) this.spot = { ...this.spot, x: this.root.x, z: this.root.z }; // carried through the portal
    this.#slip = { x: this.root.x - this.spot.x, y: 0, z: this.root.z - this.spot.z };
    this.#slides = false;
  }
  #melts = 5; // how fast the difference goes, for every second
  #slides = true; // false: dropped, and nobody has said yet where it lands, so it falls straight down
  #lands = false; // it was put down, and slides the last bit into place
  /** Now it is known where it lands, and in how many seconds it should be there. */
  landAt(spot: Ground, seconds = 0.6): void {
    this.#melts = Math.max(5, 5 / Math.max(0.05, seconds));
    this.#lands = true;
    this.#slip = this.#awayFrom(spot);
    if (this.#falling) this.#y = Math.max(0.001, this.root.y - spot.ground); // it is seen at the same height as before
    this.spot = { ...spot };
    this.course = null;
    this.#slides = true;
  }
  /** How far it is seen from there. Leaning out is not counted: that goes back by itself. */
  #awayFrom(spot: { x: number; z: number }): Vec {
    if (isLeap(this.root, spot)) return { x: 0, y: 0, z: 0 }; // from another area nobody slides here
    return { x: this.root.x - this.#lunge * this.facing - spot.x, y: 0, z: this.root.z - spot.z };
  }
  /** Is it lying where it was dropped, before the server has said where that is? */
  get waitsForGround(): boolean {
    return !this.#slides;
  }

  /** What all layers together ask for. The higher layer wins. */
  ask: Ask = {};
  #faceAsk: FaceAsk = {};

  // ---- what is heard of it ----
  /** How it walks just now, when that can be heard: set by the walk (acts/ways.ts). */
  tread: 'step' | 'tiptoe' | 'thud' = 'step';
  #was = { stance: 'stand' as Stance, hands: undefined as Ask['hands'], stomp: 0, armOut: 0, inAir: false, half: 0, lean: 0, stretch: 1 };
  /** How much it has been stirring lately, and from when its body may be heard again (in its own seconds). */
  #stir = 0;
  #jiggles = 0;
  get #winged(): boolean {
    const { back, arms } = this.record;
    return !!back?.kind.endsWith('wings') || arms === 'wing';
  }
  /**
   * The moves that sound, told from what is asked for and what changes, so that every script that stamps, flaps its arms or
   * sits down is heard without saying so.
   */
  #listen(): void {
    const was = this.#was, { hands, stomp = 0, armOut = 0 } = this.ask, { sound } = this.around;
    if (this.stance !== was.stance && this.stance !== 'stand') sound(this.stance === 'nap' ? 'flop' : 'sit', 0.7);
    if (hands !== was.hands && hands === 'cross') sound('huff', 0.6);
    if ((hands !== was.hands && hands === 'wave') || (was.armOut <= 1.4 && armOut > 1.4)) sound('flap', 0.6);
    // a foot that was up has come down: hard, or only tapping
    if (was.stomp > 0.02 && stomp < 0.005) sound(was.stomp >= 0.06 ? 'stomp' : 'tap', 0.8);
    if (this.#falling && !was.inAir && this.#winged) sound('flutter', 0.7);
    // those without steps: a slither or a breath of air, twice to a round
    const half = Math.floor(this.walk.phase * 2);
    if (half !== was.half && this.walk.amount > 0.5 && !this.walk.steps && !this.inAir && this.record.moves.gait !== 'hop') sound(this.floats ? 'drift' : 'slide', 0.5);
    // A soft body that rolls about gives a little bubble, but only now and then: never twice within half a minute.
    const { lean, stretch } = this.pose;
    this.#stir = this.#stir * 0.99 + Math.abs(lean - was.lean) + Math.abs(stretch - was.stretch);
    if (this.#stir > STIRS && this.time > this.#jiggles && this.stance !== 'nap') {
      sound('jiggle', 0.4);
      this.#jiggles = this.time + JIGGLE[0] + Math.random() * (JIGGLE[1] - JIGGLE[0]); // chance that only the ear sees
      this.#stir = 0;
    }
    Object.assign(was, { stance: this.stance, hands, stomp, armOut, inAir: this.#falling, half, lean, stretch });
  }

  // ---- one tick ----------------------------------------------------------------------------------------------------------
  /** `dt` is in the creature's own time (slower at a low speed), `now` is the server's clock. */
  tick(dt: number, now: number): void {
    this.time += dt;
    this.before = { ...this.root };
    const { idle, act, mood, reflex } = this.layers;
    idle.tick(dt);
    act.tick(dt);
    mood.tick(dt);
    reflex.tick(dt);
    this.ask = { ...idle.ask, ...act.ask, ...mood.ask, ...reflex.ask };
    this.tilt *= 1 - closing(dt, 5);
    this.#faceAsk = { ...idle.face, ...this.moodFace, ...act.face, ...mood.face, ...reflex.face };

    this.#follow(now);
    const lift = this.#fall(dt);
    const was = { ...this.#speed };
    this.#place(lift);
    if (isLeap(this.root, this.before)) this.before = { ...this.root }; // through a portal: that was no movement
    this.#speed.x = (this.root.x - this.before.x) / dt;
    this.#speed.y = (this.root.y - this.before.y) / dt;
    this.#speed.z = (this.root.z - this.before.z) / dt;
    this.#turning(dt);

    const target = this.#compose(dt, now);
    for (const k in target) {
      const n = k as keyof Target;
      this.pose[n] += (target[n] - this.pose[n]) * closing(dt, n === 'leg' || n === 'stretch' ? 24 : 16);
    }
    this.#breathe(dt);
    this.#look(dt);
    moveHands(this.bones, dt, this.#hands(), { time: this.time, asleep: this.asleep, yaw: this.gaze.yaw, yawBody: this.pose.yawBody, turning: this.turn.busy, pitch: this.gaze.pitch, held: this.held, ask: this.ask });
    this.#feet(dt);

    // how the soft body is pushed: by speeding up and slowing down, and by jolts
    const { softness, springiness } = this.around.settings;
    let pushY = this.#push / dt;
    this.#push = 0;
    if (this.carried) pushY += ((this.#speed.y - was.y) / dt) * 0.5;
    else if (this.#falling || this.#flying) pushY -= this.gravity * 0.3;
    const pushX = ((this.#speed.x - was.x) / dt - this.blow) * this.facing; // wind drags at it like setting off the other way
    this.pose.time = this.time;
    this.pose.rootY = this.root.y - this.spot.ground + this.hover;
    this.soft.step(dt, this.pose, clamp(pushX, -60, 60) * softness, clamp(pushY, -900, 900) * softness, springiness);
    this.face.step(dt, {
      feel: this.feel, ask: this.#faceAsk, asleep: this.asleep, dangling: !!this.carried, falling: this.#falling && this.#vy < -0.6,
      blink: this.gaze.blink, pupil: this.gaze.pupil, time: this.time, bend: this.pose.bend,
    });
    if (this.walk.footfall()) this.around.sound(this.tread, lerp(0.25, 0.8, this.record.moves.weight));
    this.#listen();
  }

  #follow(now: number): void {
    const c = this.trip ?? this.course;
    if (!c) return void (this.gone = 0);
    const w = c.at(now);
    if ((w.gone ?? 0) > 0 && this.gone === 0) this.around.sound('portal', 0.7);
    this.gone = w.gone ?? 0;
    this.spot = { x: w.x, z: w.z, ground: w.ground };
    if (w.flying !== this.#flying) {
      const seconds = ((c.arrives - c.starts) / 1000) * this.around.settings.speed;
      const v = c.gait.kind === 'walk' ? 1.6 : (4 * c.gait.height) / Math.max(0.1, c.gait.kind === 'hops' ? (seconds / c.gait.count) * 0.5 : seconds * c.gait.share);
      this.#flying = w.flying;
      if (w.flying) {
        this.#push += v * 0.16;
        this.around.sound('hop', clamp(v / 3, 0.1, 1));
      } else this.#landed(v);
    }
    this.#courseLift = w.lift;
    if (now >= c.arrives) {
      if (this.trip) this.trip = null;
      else this.course = null;
    }
  }
  #courseLift = 0;

  /** Its own jumps and falls. Gives the height above the ground. */
  #fall(dt: number): number {
    if (!this.trip && !this.course) {
      this.#courseLift = 0;
      this.#flying = false;
      this.tread = 'step'; // a way of walking ends with the way
    }
    if (this.#falling && !this.carried) {
      const soft = this.#vy < 0 ? this.#parachute : 1;
      this.#vy -= this.gravity * soft * dt;
      this.#y += this.#vy * dt;
      if (this.#y <= 0) {
        this.#y = 0;
        this.#falling = false;
        this.#landed(-this.#vy);
        this.#vy = 0;
      }
    }
    if (this.#slides) {
      const far = Math.hypot(this.#slip.x, this.#slip.z),
        step = far * closing(dt, this.#melts),
        most = this.#falling || this.#lands ? step : Math.min(step, CATCHES_UP * dt); // coming down where you put it is no running
      if (far > 1e-9) {
        this.#slip.x *= 1 - most / far;
        this.#slip.z *= 1 - most / far;
      }
      // it looks where it runs, also when it has no way of its own
      if (!this.course && !this.trip && far > 0.5 && !this.#falling && Math.abs(this.#slip.x) > 0.3) this.turn.to(this.#slip.x > 0 ? -1 : 1);
    }
    this.#lunge += (this.lungeTo + this.shove - this.#lunge) * closing(dt, this.shove ? 7 : 18);
    this.shove *= 1 - closing(dt, 1.6);
    if (Math.abs(this.shove) < 0.004) this.shove = 0;
    this.blow *= 1 - closing(dt, 4);
    return this.#y + this.#courseLift;
  }
  #place(lift: number): void {
    const c = this.carried;
    if (c) {
      // hangs on the finger as on a rubber band
      const k = 0.16;
      if (isLeap(c, this.root)) this.root = { x: c.x, y: c.y - this.tall * 0.72, z: c.z }; // your hand has taken it through the portal
      this.root.x += (c.x - this.root.x) * k;
      this.root.y = Math.max(Math.min(0, this.spot.ground), this.root.y + (c.y - this.tall * 0.72 - this.root.y) * k);
      this.root.z += (c.z - this.root.z) * k;
      return;
    }
    if (this.swept) return void (this.root = { ...this.swept });
    this.root.x = this.spot.x + this.#slip.x + this.#lunge * this.facing;
    this.root.y = this.spot.ground + lift - this.dip;
    this.root.z = this.spot.z + this.#slip.z;
  }
  #landed(v: number): void {
    this.#push += v; // the ground stops it at once, and the soft body goes on
    this.around.sound('land', clamp(v / 4, 0.05, 1));
    if (v < 0.8 || !this.dusty) return;
    const w = this.record.moves.weight,
      n = Math.round(lerp(2, 7, w) * clamp(v / 2.2, 0.4, 1.5));
    for (let i = 0; i < n; i++) {
      const side = i / (n - 1 || 1) - 0.5;
      this.around.signs.add('puff', this.toWorld(side * this.bones.half * 2.4, 0.03 - this.hover), { vx: side * 1.3, vy: 0.25, size: 0.05 + 0.05 * w });
    }
  }

  #turning(dt: number): void {
    const way = this.around.settings.turn;
    const moment = this.turn.step(dt, turnSeconds(this.record.moves, way));
    if (moment === 'middle') {
      // the soft body thinks in forward and back, so with the mirror its sideways speeds change sign
      for (const r of [this.bones.torso, ...this.bones.trails.map((t) => t.ribbon)]) for (let i = 0; i < r.vx.length; i++) r.vx[i] *= -0.5;
      if (way === 'round') this.gaze.mirror();
      this.around.sound('turn', lerp(0.2, 0.6, this.record.moves.weight));
    }
    if (moment === 'done') this.#push += 0.5;
    this.pose.turnC = way === 'round' && this.turn.busy ? Math.abs(Math.cos(Math.PI * smooth(0, 1, this.turn.part))) : 1;
  }

  // ---- the pose: stance, feeling, walking, and what the scripts ask for ----
  #compose(dt: number, now: number): Target {
    const { tempo, gait } = this.record.moves,
      M = this.#mood,
      feeling: BodyFeel = { ...CALM_BODY, ...FEELINGS[this.feel].body };
    for (const k in M) M[k as keyof BodyFeel] += (feeling[k as keyof BodyFeel] - M[k as keyof BodyFeel]) * closing(dt, 7);
    this.sitting += ((this.stance === 'sit' && !this.carried ? 1 : 0) - this.sitting) * closing(dt, 9);
    this.asleep += ((this.stance === 'nap' && !this.carried ? 1 : 0) - this.asleep) * closing(dt, 4.5);
    const up = (1 - this.sitting) * (1 - this.asleep),
      beat = lerp(0.75, 1.35, tempo),
      sway = Math.sin(this.time * 2 * Math.PI * 0.75 * beat) * M.sway * up,
      foot = Math.sin(this.time * 0.83 * beat + (this.bones.seed % 7)) * 0.012 * up * (1 - this.walk.amount); // from foot to foot, always
    const t: Target = {
      ...REST,
      hipX: foot + (M.shake > 0.02 ? Math.sin(this.time * 71) * 0.0065 * M.shake : 0),
      lean: M.lean + sway * 0.6 - foot * 1.6,
      bend: M.bend, stretch: M.stretch, wide: M.wide, pear: M.pear,
      headX: 0.05 + M.headX, headY: M.headY, headA: M.headA + sway,
      armOut: M.armOut + (this.turn.busy ? (1 - this.pose.turnC) * 0.5 : 0),
    };
    sitDown(t, this.bones, this.sitting);
    sleep(t, this.bones, this.asleep);
    if (this.floats) this.hover = hoverHeight(this.asleep, this.sitting) + Math.sin(this.time * lerp(1.9, 1.1, this.asleep)) * lerp(0.026, 0.02, this.asleep) * (1 - 0.65 * this.sitting);
    const speed = Math.hypot(this.#speed.x, this.#speed.z);
    this.walk.step(dt, speed, speed > 0.03 && !this.inAir && gait !== 'hop', this.time, t);
    const crouch = (this.trip ?? this.course)?.at(now).crouch ?? 0;
    if (crouch) {
      t.stretch *= 1 - 0.22 * crouch;
      t.leg -= 0.45 * crouch;
    }
    if (this.turn.busy && this.around.settings.turn === 'round') {
      const f = this.turn.part;
      t.stretch *= 1 + 0.07 * Math.cos(f * 2 * Math.PI) - 0.1 * Math.sin(f * Math.PI) + (f > 0.6 ? 0.06 : 0);
    }
    if (this.carried) Object.assign(t, { stretch: 1.16, leg: 1.25, armOut: 1.9, pear: 0.1, lean: clamp(-this.#speed.x * 0.12 * this.facing, -0.5, 0.5) });
    for (const k in t) {
      const n = k as keyof Target,
        more = this.ask[n];
      if (more !== undefined) t[n] += n === 'leg' || n === 'stretch' || n === 'wide' ? more - 1 : more;
    }
    if (this.#falling || this.#flying) {
      t.leg = Math.max(t.leg, 1.12);
      t.armOut += clamp((this.#falling ? -this.#vy : -this.#speed.y) * 0.35 + 0.4, 0, 1.6);
    }
    return t;
  }
  /** What moves by itself: breath, tail, ears, wings. */
  #breathe(dt: number): void {
    const M = this.#mood,
      P = this.pose,
      A = this.ask,
      l = this.asleep,
      air = this.#falling || this.#flying;
    this.#breath += dt * 2 * Math.PI * lerp(0.42, 0.26, this.record.moves.weight) * lerp(M.breath, 0.55, l); // slow and deep when asleep
    P.breath = Math.sin(this.#breath) * lerp(0.013 * M.depth, 0.05, l);
    const to = (now: number, want: number, rate: number) => now + (want - now) * closing(dt, rate);
    P.earUp = to(P.earUp, M.ear + (air ? clamp(-this.#speed.y * 0.14, -0.3, 0.5) : 0) - 0.45 * l + (A.earUp ?? 0), 12);
    P.earL = to(P.earL, A.earL ?? 0, 22);
    P.earR = to(P.earR, A.earR ?? 0, 22);
    P.wrap = to(P.wrap, (air ? -0.3 : lerp(M.wrap, this.floats ? 0.6 : 0.1, l)) + (A.wrap ?? 0), 6);
    const wag = Math.sin(this.time * 2 * Math.PI * M.wag) * M.wagA * (1 - l);
    P.tail = to(P.tail, lerp(wag + M.tail * 0.55, ASLEEP_TAIL[this.plan], l) + (A.tail ?? 0), 14);
    P.wing = Math.sin(this.time * 2 * Math.PI * (air || this.walk.amount > 0.4 ? 5.5 : 0.55 * M.breath)) * (air ? 0.55 : 0.12) + 0.05;
  }
  #look(dt: number): void {
    const { settings } = this.around,
      asked = this.ask.look !== undefined,
      round = settings.turn === 'round' && this.turn.busy ? 1 - this.pose.turnC : 0;
    this.gaze.step(dt, settings.follow === 'record' ? this.record.eyes.follow : settings.follow, {
      head: this.headPoint(), facing: this.facing, asked,
      target: this.asleep > 0.5 ? null : ((asked ? this.ask.look!() : this.sees?.()) ?? null),
      shy: this.feel === 'shy', wish: this.#mood, curious: this.record.mind.curious, tempo: this.record.moves.tempo,
      asleep: this.asleep, walking: this.walk.amount, turning: { busy: this.turn.busy, round }, bodyShare: this.bones.head ? 0.3 : 1,
    });
    this.pose.yaw = this.gaze.yaw;
    this.pose.yawBody = this.gaze.yawBody;
  }
  #hands(): Hands | undefined {
    if (this.ask.hands) return this.ask.hands === 'down' ? undefined : this.ask.hands;
    if (this.held) return 'hold';
    return this.carried ? undefined : FEELINGS[this.feel].hands;
  }
  #feet(dt: number): void {
    const { bones, ask } = this,
      quad = this.plan === 'quad',
      speed = Math.hypot(this.#speed.x, this.#speed.z);
    this.#hanging += ((this.inAir ? 1 : 0) - this.#hanging) * closing(dt, 18);
    const glad = this.feel === 'happy' || this.feel === 'joy';
    // while it turns or walks the feet are exactly where they belong; otherwise they are pulled there
    const pull = this.turn.busy || (this.walk.amount > 0.3 && this.walk.steps && !this.inAir) ? 1 : closing(dt, 20);
    bones.limbs.legs.forEach((leg, i) => {
      const to = { x: leg.x, y: leg.far ? 0.018 : 0, angle: 0 };
      if (!this.inAir) this.walk.foot(leg, to, speed > 0.01 ? Math.abs(this.#speed.x) / speed : 1);
      const stomp = i === 0 ? (ask.stomp ?? 0) : 0,
        kick = i === 0 ? (ask.kick ?? 0) : 0;
      to.x += kick * 0.16;
      to.y += stomp + kick * 0.05;
      to.angle += kick * 0.9 - stomp * 2;
      restFoot(bones, leg, to, this.sitting, this.asleep, Math.sin(this.time * 3.1 + i * 2.2) * 0.1 * (glad ? 2 : 0.7));
      if (this.#hanging > 0.01) {
        const h = this.#hanging,
          dangle = this.carried ? Math.sin(this.time * 6 + i * 3) * 0.02 : 0;
        to.y = lerp(to.y, -0.035 - bones.legs * 0.1 + (leg.far ? 0.03 : 0) + dangle, h);
        to.angle = lerp(to.angle, -0.55 + (this.#speed.y < 0 ? 0.7 : 0), h);
        to.x = lerp(to.x, leg.x * 0.9, h);
      }
      if (quad) to.x *= lerp(0.45, 1, this.pose.turnC);
      const f = leg.foot;
      f.x += (to.x - f.x) * pull;
      f.y += (to.y - f.y) * pull;
      f.angle += (to.angle - f.angle) * pull;
      leg.forward = !quad && (this.sitting > 0.35 || (this.asleep > 0.35 && this.plan === 'biped'));
    });
  }

  /** Is it where the server says it is? */
  get settled(): boolean {
    return Math.hypot(this.#slip.x, this.#slip.z) < PATH_ENDS && Math.abs(this.#lunge) < PATH_ENDS && !this.#falling;
  }
}
export type { Script };
