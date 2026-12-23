// Whatever trails behind: ears, tails, hats, streamers. Each is a chain of joints; every joint is pulled to where it would
// be at rest, seen from the joint before it, and arrives a little late.
import type { Bones } from '../body/bones.ts';
import { clamp, lerp } from '../ink/maths.ts';
import type { Pose } from './pose.ts';

const at = { x: 0, y: 0, angle: 0 };
const TURN = 2 * Math.PI;

/**
 * How fast a part stops swinging: 1 stops at once, 0.2 swings for long. Below about 0.5 every joint exaggerates the one
 * before it, so a mere glance rings through a long ear for seconds. That was the flapping. The owner's springiness goes
 * from 0 (follows, does not swing) to 1 (as loose as it was first built).
 */
export const damping = (springiness: number, bounce: number): number => lerp(lerp(1, 0.85, bounce), lerp(0.34, 0.2, bounce), springiness);

export function moveTrails(b: Bones, P: Pose, dt: number, ax: number, ay: number, springiness: number, floor: number, fresh: boolean): void {
  const { bounce } = b.record.moves,
    headUnit = b.head?.half ?? b.half * 0.92,
    calm = damping(springiness, bounce);
  for (const p of b.trails) {
    const R = p.ribbon,
      K = R.joints,
      piece = R.length / K,
      { px, py, vx, vy } = R;
    // the root: it slides over the body when the creature looks about, more so the further it is from the middle
    let x = p.x;
    if (!p.onPart) {
      const yaw = p.onHead ? P.yaw : P.yawBody;
      x = p.x * (p.flat ? 1 : lerp(1, Math.cos(yaw), 0.75)) + (p.depth + (p.onHead ? 0.1 * headUnit : 0)) * Math.sin(yaw);
    }
    p.on.at(x, p.y, at);
    px[0] = at.x;
    py[0] = at.y;
    let angle = at.angle + p.angle,
      narrow = 1;
    // every joint passes on a little more than it got, so the ones with many joints need a firmer hand
    const z = calm * (1 + 0.14 * Math.max(0, K - 3) * (1 - springiness));
    if (p.drive === 'ear') angle += (p.side < 0 ? 1 : -1) * P.earUp * (p.soft ? 1.7 : 1) + (p.side < 0 ? -P.earL : P.earR);
    else if (p.drive === 'tail') angle = at.angle * 0.6 + p.angle + P.tail;
    else if (p.drive === 'wing') {
      angle += p.side * P.wing;
      narrow = clamp(1 - Math.abs(P.wing) * 0.35, 0.4, 1);
    } else if (p.drive === 'flame') angle += Math.sin(P.time * 5.1 + p.phase) * 0.1;
    else if (p.drive === 'wisp') angle += Math.sin(P.time * 2.1 + p.phase * 9) * 0.2;
    else if (p.drive === 'float') {
      angle = 0;
      py[0] += Math.sin(P.time * 1.7) * 0.02;
    }

    // small things and tight curls are stiffer, or a glance, which moves them further than they are long, would whirl them round
    const small = Math.sqrt(clamp(0.35 / R.length, 1, 3)),
      turns = Math.abs(p.curl.reduce((a, b) => a + b, 0)) / TURN;
    const firm = TURN * p.firm * lerp(1.12, 0.9, bounce) * lerp(small * (1 + 0.5 * turns), 1, springiness),
      wrap = p.soft ? 1 + 0.95 * P.wrap : 1,
      most = p.soft ? 0.3 : 0.7; // a joint only bends so far, so wide soft parts fold and do not crease
    let before = angle - p.curl[0] * 0.5,
      vx0 = 0,
      vy0 = 0;
    for (let i = 1; i <= K; i++) {
      const flicker = p.drive === 'flame' ? Math.sin(P.time * 7.3 - i * 1.1 + p.phase) * 0.09 * i : 0,
        rest = before + p.curl[i - 1] * wrap + flicker,
        toX = px[i - 1] + Math.sin(rest) * piece,
        toY = py[i - 1] + Math.cos(rest) * piece;
      if (p.rigid || fresh) {
        px[i] = toX;
        py[i] = toY;
        before = rest;
        continue;
      }
      const f = firm * (1 - (0.35 * (i - 1)) / K),
        brake = Math.min(2 * z * f, 0.9 / dt), // more than this, and one step would throw it to the other side
        wasX = px[i],
        wasY = py[i];
      vx[i] += ((toX - wasX) * f * f - (vx[i] - vx0) * brake - ax * 0.9) * dt;
      vy[i] += ((toY - wasY) * f * f - (vy[i] - vy0) * brake - ay * 0.8 - 9 * p.droop) * dt;
      // it may go anywhere, but not come loose, and not bend too far
      let dir = Math.atan2(wasX + vx[i] * dt - px[i - 1], wasY + vy[i] * dt - py[i - 1]);
      let off = dir - rest;
      off -= TURN * Math.round(off / TURN);
      if (Math.abs(off) > most) dir = rest + Math.sign(off) * most;
      px[i] = px[i - 1] + Math.sin(dir) * piece;
      py[i] = Math.max(py[i - 1] + Math.cos(dir) * piece, floor + 0.015);
      vx0 = vx[i] = clamp((px[i] - wasX) / dt, -14, 14);
      vy0 = vy[i] = clamp((py[i] - wasY) / dt, -14, 14);
      before = Math.atan2(px[i] - px[i - 1], py[i] - py[i - 1]);
    }
    R.smooth();
    if (p.soft) R.soften();
    if (p.drive === 'wing') R.wide.fill(narrow);
  }
}
/** How far the tip is from the root. The soak test watches these: in a calm creature they come to rest. */
export const tipOf = (r: { px: Float32Array; py: Float32Array; joints: number }): [number, number] => [r.px[r.joints] - r.px[0], r.py[r.joints] - r.py[0]];
