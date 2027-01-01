// Arms and legs: a bow between the body and a hand or foot. Where the foot stands is decided by the walk (walk.ts), where
// the hand wants to be by hands.ts.
import type { Arm, Bones } from '../body/bones.ts';
import { clamp, lerp } from '../ink/maths.ts';
import type { Pose } from './pose.ts';

const at = { x: 0, y: 0, angle: 0 };

export function moveLegs(b: Bones, P: Pose): void {
  const slide = b.record.body.plan === 'quad' ? 1 : Math.cos(P.yawBody);
  for (const { ribbon, x, hip, foot, forward } of b.limbs.legs) {
    b.torso.at(x * slide, hip * (forward ? 0.45 : 1), at);
    const long = ribbon.length;
    if (at.y - foot.y > long * 1.12) foot.y = at.y - long * 1.12; // the body went up: the foot comes along
    const up = Math.max(0.03, at.y - foot.y),
      thick = clamp(long / Math.hypot(at.x - foot.x, up), 0.6, 1.6);
    ribbon.bow(at.x, at.y, foot.x - Math.sin(foot.angle) * long * 0.55, foot.y + Math.cos(foot.angle) * long * 0.55, foot.x, foot.y, clamp(Math.sqrt(thick), 0.82, 1.28));
  }
}

/** Where an arm is fastened now. When the body turns, both shoulders come a little towards the middle. */
export const shoulderOf = (b: Bones, { x, y }: Arm, yawBody: number, out = at) => b.torso.at(x * lerp(1, Math.cos(yawBody), 0.6), y, out);

export function moveArms(b: Bones, P: Pose, dt: number, ax: number, ay: number, floor: number, fresh: boolean): void {
  for (const arm of b.limbs.arms) {
    const { ribbon, side, hand: H, wants } = arm,
      long = ribbon.length;
    shoulderOf(b, arm, P.yawBody);
    // hanging, or where it wants to be, or something in between
    const out = side * (0.3 + P.armOut) - at.angle + P.armSwing * side;
    let tx = lerp(at.x + Math.sin(out) * long * 0.94, wants.x, wants.pull),
      ty = lerp(at.y - Math.cos(out) * long * 0.94, wants.y, wants.pull);
    const far = Math.hypot(tx - at.x, ty - at.y),
      most = long * 1.3; // arms stretch, but not for ever
    if (far > most) {
      tx = at.x + ((tx - at.x) / far) * most;
      ty = at.y + ((ty - at.y) / far) * most;
    }
    if (fresh) Object.assign(H, { x: tx, y: ty });
    const f = 2 * Math.PI * lerp(6.5, 4.6, b.record.moves.bounce);
    H.vx += ((tx - H.x) * f * f - H.vx * f * 0.95 - ax * 0.7) * dt;
    H.vy += ((ty - H.y) * f * f - H.vy * f * 0.95 - ay * 0.6) * dt;
    H.x += H.vx * dt;
    H.y = Math.max(H.y + H.vy * dt, floor + 0.02);
    // an arm that is not stretched hangs through; a tucked one points away from us, so it is only seen shorter
    const reach = Math.hypot(H.x - at.x, H.y - at.y),
      sag = reach < long ? Math.sqrt(long * long - reach * reach) * (arm.tucked ? 0.1 : 0.42) : 0,
      ux = (H.x - at.x) / (reach || 1),
      uy = (H.y - at.y) / (reach || 1);
    ribbon.bow(at.x, at.y, (at.x + H.x) / 2 + Math.abs(uy) * sag * side, (at.y + H.y) / 2 + ux * sag * side - sag * 0.3, H.x, H.y, clamp(Math.sqrt(long / Math.max(reach, long * 0.6)), 0.8, 1.15));
  }
}
