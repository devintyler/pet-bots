// Where it looks. The eyes go first, the head comes after. With nothing special to see, the eyes wander.
import type { FeelSettings } from '../../shared/settings.ts';
import { clamp, closing, lerp } from '../ink/maths.ts';
import type { Random } from '../ink/maths.ts';
import type { BodyFeel } from './feelings.ts';
import type { Vec } from './pose.ts';

/** Nobody looks straight ahead: the face is always turned a little to the watcher. Radians. */
const AHEAD = 0.42;

export type Situation = {
  head: Vec; // where its head is
  facing: number;
  target: Vec | null;
  asked: boolean; // a script wants it to look there: then the head always turns
  shy: boolean;
  wish: BodyFeel; // lookX and lookY
  curious: number;
  tempo: number;
  asleep: number;
  walking: number;
  turning: { busy: boolean; round: number }; // round: 0 to 1, how far the "round" turn has taken the face to the front
  bodyShare: number; // how much of the look the body follows: 1 if head and body are one
};

export class Gaze {
  yaw = AHEAD;
  pitch = 0;
  yawBody = AHEAD;
  pupil = { x: 0, y: 0 };
  /** 0 open to 1 shut. */
  blink = 0;
  wander = { x: 0.6, y: 0, left: 1 };
  #eye = { x: AHEAD, y: 0 };
  #blinkIn: number;
  #blinkPart = 0;
  readonly #random: Random;

  constructor(random: Random) {
    this.#random = random;
    this.#blinkIn = 1 + random() * 3;
  }
  blinkSoon(): void {
    this.#blinkIn = Math.min(this.#blinkIn, 0.02);
  }

  step(dt: number, follow: FeelSettings['follow'] | 'face' | 'pupils', s: Situation): void {
    this.#wander(dt, s.curious);
    let x = lerp(this.wander.x, 0.72, s.walking),
      y = this.wander.y * (1 - s.walking);
    const target = follow === 'nothing' && !s.asked ? null : s.target;
    if (target) {
      const dx = (target.x - s.head.x) * s.facing,
        dy = target.y - s.head.y,
        dz = target.z - s.head.z + 1.15; // as if its eyes were a little behind the paper, or it could never look at a neighbour
      x = clamp(Math.atan2(dx, Math.max(dz, 0.25)), -0.95, 1.2);
      y = clamp(Math.atan2(dy, Math.max(0.35, Math.hypot(dx, dz))), -0.75, 0.75);
    }
    if (!target || s.shy) {
      x += s.wish.lookX;
      y += s.wish.lookY;
    }
    // how much of it the head does; the pupils do the rest
    const share = target && follow === 'pupils' && !s.asked ? 0 : 0.72;
    this.#eye.x += (x - this.#eye.x) * closing(dt, 34);
    this.#eye.y += (y - this.#eye.y) * closing(dt, 34);
    const rate = s.turning.busy ? 40 : lerp(7, 11, s.tempo),
      front = s.turning.round;
    this.yaw += (lerp(lerp(AHEAD, x, share), 0, front) * (1 - s.asleep * 0.3) - this.yaw) * closing(dt, rate);
    this.pitch += (y * share * 0.8 - s.asleep * 0.35 - this.pitch) * closing(dt, rate);
    this.yawBody += (lerp(lerp(AHEAD, this.yaw, s.bodyShare), 0, front) - this.yawBody) * closing(dt, rate * 0.8);
    this.pupil.x = clamp((this.#eye.x - this.yaw) * 0.62 - front * 0.5, -1, 1);
    this.pupil.y = clamp((this.#eye.y - this.pitch) * 0.7, -1, 1);
    this.#blink(dt, s.tempo);
  }
  #wander(dt: number, curious: number): void {
    const W = this.wander,
      r = this.#random;
    W.left -= dt;
    if (W.left > 0) return;
    const wide = r() < 0.35 + curious * 0.3;
    W.left = 0.7 + r() * 2.6;
    W.x = wide ? -0.55 + r() * 1.5 : 0.25 + r() * 0.45;
    W.y = (r() - 0.45) * (wide ? 0.55 : 0.2);
    if (wide && r() < 0.6) this.blinkSoon(); // one blinks when looking elsewhere
  }
  #blink(dt: number, tempo: number): void {
    const r = this.#random;
    this.#blinkIn -= dt;
    if (this.#blinkIn <= 0) {
      this.#blinkIn = r() < 0.16 ? 0.24 : lerp(4.6, 2, tempo) * (0.5 + r()); // now and then twice in a row
      this.#blinkPart = 1e-3;
    }
    if (this.#blinkPart > 0) this.#blinkPart += dt / 0.19;
    if (this.#blinkPart >= 1) this.#blinkPart = 0;
    this.blink = this.#blinkPart ? Math.sin(Math.min(1, this.#blinkPart * 1.25) * Math.PI) ** 0.6 : 0;
  }
  /** In the middle of the "round" turn, left becomes right. */
  mirror(): void {
    this.yaw *= -0.6;
  }
}
