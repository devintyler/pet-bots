// The soft body. The torso is a column of weights on springs that keeps its volume: pressed flat it gets wide. The head
// is a weight of its own on a neck. Ears and tails follow in trails.ts, arms and legs in limbs.ts.
import type { Bones } from '../body/bones.ts';
import { TORSO_JOINTS } from '../body/bones.ts';
import { clamp, lerp } from '../ink/maths.ts';
import { SEGMENTS } from '../ink/ribbon.ts';
import { moveArms, moveLegs } from './limbs.ts';
import type { Pose } from './pose.ts';
import { moveTrails } from './trails.ts';

const N = TORSO_JOINTS;
/** Hard skins make a stiff creature, whatever its record says about bouncing. */
const STIFFNESS: Partial<Record<Bones['record']['skin'], number>> = { stone: 1.7, gem: 1.7, wood: 1.5, glaze: 1.35, jelly: 0.72, cloud: 0.85, fuzz: 0.95 };

// room to work in, shared by all bodies
const forceX = new Float32Array(N + 1),
  forceY = new Float32Array(N + 1),
  widths = new Float32Array(SEGMENTS + 1);
const at = { x: 0, y: 0, angle: 0 };

export class SoftBody {
  readonly bones: Bones;
  readonly head = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, va: 0, stretch: 1, vs: 0 };
  /** How it swings: swings a second, damping (1 = not at all), and how much of a push it feels. */
  readonly #firm: number;
  readonly #damping: number;
  readonly #feels: number;
  #fresh = true;

  constructor(bones: Bones) {
    this.bones = bones;
    const { bounce, weight } = bones.record.moves;
    const stiff = STIFFNESS[bones.record.skin] ?? 1;
    this.#firm = lerp(5.2, 3.1, bounce) * stiff * lerp(1.1, 0.92, weight);
    this.#damping = lerp(0.5, 0.24, bounce) * (stiff > 1.3 ? 1.4 : 1);
    this.#feels = lerp(0.45, 0.95, bounce) / Math.sqrt(stiff);
    for (let i = 0; i <= N; i++) bones.torso.py[i] = bones.legs + (bones.height * i) / N;
    this.head.y = bones.legs + bones.height * 0.9;
  }

  /**
   * One small step in time. `ax` and `ay` say how the whole creature is being pushed, in its own frame (x is forward):
   * everything soft lags behind that. `springiness` is the owner's setting for ears and tails.
   */
  step(dt: number, pose: Pose, ax: number, ay: number, springiness: number): void {
    const { bones } = this,
      floor = 0.01 - pose.rootY;
    this.#torso(dt, pose, ax, ay, floor);
    if (bones.head) this.#neck(dt, pose, ax, ay, floor);
    moveTrails(bones, pose, dt, ax, ay, springiness, floor, this.#fresh);
    moveLegs(bones, pose);
    moveArms(bones, pose, dt, ax, ay, floor, this.#fresh);
    this.#fresh = false;
  }

  #torso(dt: number, P: Pose, ax: number, ay: number, floor: number): void {
    const { torso: B, height, legs, record } = this.bones;
    const quad = record.body.plan === 'quad',
      piece = height / N,
      sideways = quad ? 2.6 : 1.25; // stiffer against bending than against pressing
    const swing = (2 * Math.PI * this.#firm) / 0.36,
      // stiff bodies take smaller steps; `most` is what one step can carry without blowing up
      steps = clamp(Math.ceil(dt * swing * Math.sqrt(sideways * 4)), 2, 8),
      h = dt / steps,
      most = 0.55 / (h * h),
      pull = swing * swing,
      brake = 2 * this.#damping * swing * 0.55,
      legPull = (2 * Math.PI * this.#firm * 1.7) ** 2,
      legBrake = 2 * 0.38 * Math.sqrt(legPull),
      hip = legs * P.leg,
      pushX = -ax * this.#feels,
      pushY = -ay * this.#feels;
    for (let s = 0; s < steps; s++) {
      forceX.fill(pushX);
      forceY.fill(pushY);
      forceY[0] *= 0.55;
      forceX[0] += (P.hipX - B.px[0]) * legPull - B.vx[0] * legBrake; // the lowest weight rides on the legs
      forceY[0] += (hip - B.py[0]) * legPull - B.vy[0] * legBrake;
      for (let i = 1; i <= N; i++) {
        const u = (i - 0.5) / N,
          angle = P.lean + P.bend * u,
          want = piece * P.stretch * (1 + P.breath * (0.6 + 0.8 * Math.sin(Math.PI * u)));
        const ex = B.px[i - 1] + Math.sin(angle) * want - B.px[i],
          ey = B.py[i - 1] + Math.cos(angle) * want - B.py[i];
        // flesh gets harder when it is squashed flat or pulled long
        const is = Math.hypot(B.px[i] - B.px[i - 1], B.py[i] - B.py[i - 1]),
          flat = piece * Math.min(0.78, P.stretch * 0.92);
        const hard = is < flat ? 1 + ((flat - is) / piece) * 9 : is > piece * 1.2 ? 1 + (is / piece - 1.2) * 6 : 1;
        const k = pull * (i === 1 ? 1.25 : 1) * hard;
        const fx = ex * Math.min(k * sideways, most) - (B.vx[i] - B.vx[i - 1]) * Math.min(brake * Math.sqrt(sideways), 0.5 / h),
          fy = ey * Math.min(k, most) - (B.vy[i] - B.vy[i - 1]) * brake;
        forceX[i] += fx;
        forceY[i] += fy;
        forceX[i - 1] -= fx * 0.5;
        forceY[i - 1] -= fy * 0.5;
      }
      for (let i = 0; i <= N; i++) {
        B.vx[i] += forceX[i] * h;
        B.vy[i] += forceY[i] * h;
        B.px[i] += B.vx[i] * h;
        B.py[i] += B.vy[i] * h;
        const low = floor + (i ? 0.02 + i * 0.012 : 0);
        if (B.py[i] < low) {
          B.py[i] = low;
          if (B.vy[i] < 0) B.vy[i] *= -0.1;
        }
      }
    }
    B.smooth();
    // what it loses in height it gains in width
    for (let s = 0; s <= SEGMENTS; s++) {
      const i = Math.min(N - 1, ((s / SEGMENTS) * N) | 0),
        is = Math.hypot(B.px[i + 1] - B.px[i], B.py[i + 1] - B.py[i]) / piece;
      widths[s] = clamp(Math.max(is, 0.2) ** -0.68, 0.72, 1.75);
    }
    const long = quad ? lerp(0.58, 1, P.turnC) : 1; // four legs seen from the front, in the "round" turn
    for (let s = 0; s <= SEGMENTS; s++) {
      const even = (widths[Math.max(0, s - 1)] + 2 * widths[s] + widths[Math.min(SEGMENTS, s + 1)]) / 4;
      B.wide[s] = even * (1 + P.pear * (0.5 - s / SEGMENTS) * 1.5) * P.wide * long;
    }
  }

  #neck(dt: number, P: Pose, ax: number, ay: number, floor: number): void {
    const { torso, head, height, half, record } = this.bones,
      H = this.head,
      quad = record.body.plan === 'quad',
      { ribbon, height: tall, half: wide } = head!;
    torso.at(quad ? half * 0.6 * P.turnC : 0, height * (quad ? 0.62 : 0.9), at);
    const wantX = at.x + P.headX * wide + (quad ? 0.1 * wide * P.turnC : 0),
      wantY = at.y + P.headY * tall - 0.04 * tall;
    const swing = 2 * Math.PI * this.#firm * 1.25,
      pull = swing * swing,
      brake = 2 * (this.#damping + 0.12) * swing;
    H.vx += ((wantX - H.x) * pull - H.vx * brake - ax * 0.8) * dt;
    H.vy += ((wantY - H.y) * pull * 1.6 - H.vy * brake * 1.2 - ay * 0.9) * dt;
    H.x = clamp(H.x + H.vx * dt, wantX - 0.12, wantX + 0.12);
    H.y = clamp(H.y + H.vy * dt, wantY - 0.1, wantY + 0.14);
    if (H.y < floor + 0.01) {
      H.y = floor + 0.01;
      H.vy = Math.max(0, H.vy);
    }
    const wantAngle = (quad ? 0 : at.angle * 0.55) + P.headA - (wantX - H.x) * 1.4;
    H.va += ((wantAngle - H.angle) * pull * 0.6 - H.va * brake * 0.8) * dt;
    H.angle += H.va * dt;
    const wantStretch = 1 + clamp((H.y - wantY) * 1.8, -0.2, 0.16);
    H.vs += ((wantStretch - H.stretch) * pull * 1.3 - H.vs * brake) * dt;
    H.stretch = clamp(H.stretch + H.vs * dt, 0.6, 1.35);
    ribbon.px[0] = H.x;
    ribbon.py[0] = H.y;
    ribbon.px[1] = H.x + Math.sin(H.angle) * tall * H.stretch;
    ribbon.py[1] = H.y + Math.cos(H.angle) * tall * H.stretch;
    ribbon.smooth();
    ribbon.wide.fill(clamp(H.stretch ** -0.75, 0.75, 1.5));
  }
}
