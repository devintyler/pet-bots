// The rhythm of moving: how the body dips and rolls, and where each foot is. How fast it goes is not decided here.
import type { Bones } from '../body/bones.ts';
import { clamp, lerp, smooth } from '../ink/maths.ts';
import type { Target } from './pose.ts';

/** A foot is on the ground for this part of a step. */
const ON_GROUND = 0.58;

export class Walk {
  /** 0 stands, 1 walks. In between it is setting off or coming to a stop. */
  amount = 0;
  phase = 0;
  readonly #bones: Bones;
  /** Which feet were on the ground, to hear the moment they come down. */
  #down: boolean[] = [];

  constructor(bones: Bones) {
    this.#bones = bones;
  }
  get steps(): boolean {
    const { moves, body } = this.#bones.record;
    return body.plan !== 'float' && (moves.gait === 'step' || (body.plan === 'quad' && moves.gait !== 'hop'));
  }
  get stride(): number {
    return (this.#bones.legs * 1.25 + 0.05) * (this.#bones.record.body.plan === 'quad' ? 1.25 : 1);
  }

  /** `speed` over the ground; `moving` is false in the air. */
  step(dt: number, speed: number, moving: boolean, time: number, t: Target): void {
    const { moves, body } = this.#bones.record,
      quad = body.plan === 'quad';
    this.amount += ((moving ? 1 : 0) - this.amount) * (1 - Math.exp(-dt * 10));
    if (moving) this.phase = (this.phase + (dt * speed * 0.5) / Math.max(this.stride, 0.05)) % 1;
    const a = this.phase * 2 * Math.PI,
      g = this.amount;
    if (g < 0.001) return;
    if (body.plan === 'float') {
      t.lean += 0.2 * g * clamp(speed * 1.5, 0, 1);
      t.stretch *= 1 + 0.03 * Math.sin(time * 6) * g;
      t.armSwing -= 0.4 * g;
    } else if (this.steps) {
      // two dips for every round, a roll from foot to foot, and the head holds against it
      t.leg += (-0.16 + 0.24 * Math.abs(Math.sin(a + 0.4))) * g;
      t.lean += (0.06 + Math.sin(a) * (quad ? 0.02 : 0.085) * lerp(1.25, 0.7, moves.tempo)) * g;
      t.stretch *= 1 + 0.045 * Math.cos(2 * a) * g;
      t.headA += -Math.sin(a - 0.5) * 0.075 * g;
      t.armSwing += Math.sin(a) * 0.55 * g;
      t.hipX += 0.012 * g;
    } else if (moves.gait === 'slide') {
      const q = Math.sin(a * 2);
      t.stretch *= 1 - 0.13 * q * g;
      t.lean += (0.1 + 0.12 * Math.cos(a * 2)) * g;
      t.leg -= 0.4 * g;
      t.pear += 0.08 * q * g;
    }
  }

  /** Adds the walk to a foot that stands at (foot.x, foot.y). `ahead` is how much of the way goes sideways, 0 to 1. */
  foot(leg: Bones['limbs']['legs'][number], foot: { x: number; y: number; angle: number }, ahead: number): void {
    const g = this.amount;
    if (g < 0.01 || !this.steps) return;
    const p = (this.phase + leg.phase) % 1,
      long = this.stride * 0.95 * g * ahead;
    if (p < ON_GROUND) {
      foot.x += long * (0.5 - p / ON_GROUND); // the ground carries it back
      foot.angle -= 0.12 * g;
      return;
    }
    const q = (p - ON_GROUND) / (1 - ON_GROUND),
      up = Math.sin(Math.PI * q);
    foot.x += long * (smooth(0, 1, q) - 0.5);
    foot.y += up * (0.075 + 0.05 * this.#bones.record.moves.bounce) * this.#bones.size * g;
    foot.angle += lerp(-0.75, 0.45, q) * up * g;
  }
  /** True in the moment a foot comes down. */
  footfall(): boolean {
    if (this.amount < 0.4 || !this.steps) {
      this.#down = [];
      return false;
    }
    let heard = false;
    this.#bones.limbs.legs.forEach((leg, i) => {
      const down = (this.phase + leg.phase) % 1 < ON_GROUND;
      heard ||= down && this.#down[i] === false;
      this.#down[i] = down;
    });
    return heard;
  }
}
