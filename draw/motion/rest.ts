// Sitting and sleeping. Each body plan sleeps in a way of its own:
//   blob   settles into a bun and tucks its chin in
//   biped  sits down, pulls up its feet and lays its head on its arms
//   quad   folds its legs under and puts its chin on its front paws, tail round itself
//   float  does not lie down at all: it hangs in the air, sinks a little and droops
import type { Bones } from '../body/bones.ts';
import { clamp, lerp } from '../ink/maths.ts';
import type { Target } from './pose.ts';

type Bend = { [K in keyof Target]?: number };
/** Moves a part of the way towards another pose. */
function towards(t: Target, pose: Bend, part: number): void {
  for (const k in pose) t[k as keyof Target] = lerp(t[k as keyof Target], pose[k as keyof Target]!, part);
}

export function sitDown(t: Target, b: Bones, part: number): void {
  if (part < 0.001) return;
  const quad = b.record.body.plan === 'quad';
  t.leg = lerp(t.leg, quad ? 0.62 : 0.22, part);
  t.lean += (quad ? -0.34 : -0.05) * part;
  t.pear += 0.07 * part;
  t.stretch *= 1 - 0.05 * part;
  if (quad) {
    t.headA += 0.06 * part;
    t.headY += 0.1 * part;
  }
}

/** The head is laid at this height above the ground, given as the `headY` that gets it there. */
const headAt = (b: Bones, height: number, neck: number) => (height - neck) / b.head!.height;

export function sleep(t: Target, b: Bones, part: number): void {
  if (part < 0.001) return;
  switch (b.record.body.plan) {
    case 'blob': {
      const tall = b.height / (2 * b.half); // tall ones sink more, wide ones are nearly there already
      towards(t, { leg: 0.12, lean: 0.02, bend: 0.06, stretch: clamp(0.98 - tall * 0.16, 0.7, 0.86), pear: 0.24, wide: 1, armOut: 0.1, headA: 0 }, part);
      break;
    }
    case 'biped':
      towards(t, { leg: 0.16, lean: 0.12, bend: 0.5, stretch: 0.8, pear: 0.12, wide: 1.08, headX: 0.34, headY: headAt(b, 0.13 * b.size, b.legs * 0.16 + b.height * 0.66), headA: 0.26 }, part);
      break;
    case 'quad':
      towards(t, { leg: 0.12, lean: 0.02, bend: 0.03, stretch: 0.98, pear: 0.14, wide: 0.98, headX: 0.3, headY: headAt(b, 0.055, b.legs * 0.12 + b.height * 0.6), headA: 0.1 }, part);
      break;
    case 'float':
      towards(t, { lean: 0.08, bend: 0.2, stretch: 0.92, pear: 0.2, wide: 1.03, armOut: -0.3 }, part);
  }
}
/** How the tail and ears lie while it sleeps. */
export const ASLEEP_TAIL = { blob: -0.1, biped: -0.1, quad: -0.35, float: 0.5 } as const;
/** Floaters sleep in the air, only lower. The others have nothing to hover with. */
export const hoverHeight = (asleep: number, sitting: number): number => 0.17 * (1 - 0.35 * asleep) * (1 - 0.65 * sitting);

/** Where a foot goes: under the body, or out in front to show its sole. */
export function restFoot(b: Bones, leg: Bones['limbs']['legs'][number], foot: { x: number; y: number; angle: number }, sitting: number, asleep: number, wiggle: number): void {
  const quad = b.record.body.plan === 'quad',
    far = leg.far ? 0.014 : 0;
  const to = (x: number, y: number, angle: number, part: number) => {
    foot.x = lerp(foot.x, x, part);
    foot.y = lerp(foot.y, y, part);
    foot.angle = lerp(foot.angle, angle, part);
  };
  if (sitting > 0.01) {
    if (quad) foot.x = lerp(foot.x, leg.front ? leg.x * 0.92 : leg.x + b.half * 0.34, sitting);
    else to(leg.x * 0.75 + b.half * 0.25 + b.legs * 0.95, 0.078 * b.size + far, 1.32 + wiggle, sitting);
  }
  if (asleep > 0.01) {
    if (quad) to(leg.x + (leg.front ? 0.24 * b.size : 0.06), 0.012 + far, leg.front ? 0.5 : 0.15, asleep);
    else if (b.record.body.plan === 'biped') to(leg.x * 0.7 + b.half * 0.45 + b.legs * 0.5, 0.06 * b.size + far, 1.2, asleep);
    else to(leg.x * 1.1, 0.02, 0.25, asleep);
  }
}
