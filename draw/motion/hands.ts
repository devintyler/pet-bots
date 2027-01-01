// Where the hands go, and where a thing is held.
import { faceRibbon } from '../body/bones.ts';
import type { Arm, Bones } from '../body/bones.ts';
import { closing, clamp, lerp } from '../ink/maths.ts';
import type { Hands } from './feelings.ts';
import { shoulderOf } from './limbs.ts';
import type { Ask } from './pose.ts';

type XY = { x: number; y: number };
const AT = { x: 0, y: 0, angle: 0 };

/** A point on the face, given in face units, as it lies now in the creature's own frame. */
export function onFace(b: Bones, fx: number, fy: number, yaw: number, pitch: number): XY {
  const { x, y, rx, ry, unit } = b.face,
    a = Math.asin(clamp((fx * unit) / rx, -0.95, 0.95)) + yaw;
  return faceRibbon(b).at(x + Math.sin(a) * rx * 0.98, y + fy * unit + Math.sin(pitch) * ry * 0.75);
}

/**
 * Where a held thing sits, in the creature's own frame; `size` is half its width.
 * Who has hands holds it in front of the belly. Four-legged ones carry it on their back, like a donkey: that leaves the
 * face free. (In the visual test they held it in their mouth, and one saw neither the face nor the thing.) To offer it,
 * they let it slide down in front of their chest.
 */
export function holdPoint(b: Bones, size: number, { offer = 0, lift = 0 }: Pick<Ask, 'offer' | 'lift'>): XY {
  const T = b.torso;
  if (b.record.body.plan === 'quad') {
    const back = T.at(-0.42 * b.half, b.height * 0.97),
      head = b.head!;
    const front = { x: head.ribbon.px[0] + head.half * 0.95 + size, y: Math.max(size, head.ribbon.py[0] - head.height * 0.05) };
    const part = clamp(offer * 2, 0, 1); // halfway it would be in front of the face
    return { x: lerp(back.x, front.x, part), y: lerp(back.y + size * 0.85, front.y, part) + lift };
  }
  return { x: T.cx[5] + b.half * 0.72 + size * 0.35 + offer * 0.17, y: (b.head ? T.cy[5] : T.cy[4] - 0.02) + lift }; // below the face
}

/** What hands do in front of the body or the face. */
const IN_FRONT: readonly (Hands | undefined)[] = ['mouth', 'heart', 'eyes', 'belly', 'cross'];

/**
 * Is there no room in front for this arm? Turned to the side, a creature that is head and body in one has its mouth right
 * beside its far shoulder: an arm between the two folds up into a lump that seems to grow out of the mouth. (Over the
 * shoulder it is the near arm.) Once its hand is up an arm changes its mind only late, or a wandering gaze would make it
 * swing to and fro. `to` is what the arm would cover: where its hand goes, or the mouth when it folds its arms. With a head of its own there is always room: the arms come up from below it.
 */
function crowded(b: Bones, arm: Arm, to: XY, yaw: number, shoulder: XY): boolean {
  if (b.head) return false;
  const turned = yaw * arm.side,
    there = (shoulder.x - arm.hand.x) * arm.side > 0.03, // its hand is before the body already; not while it is thrown up in a clap
    room = ((shoulder.x - to.x) * arm.side) / arm.ribbon.length;
  return turned > (arm.tucked ? 0.2 : there ? 0.42 : 0.36) && room < (arm.tucked ? 0.65 : 0.45);
}
/** Just past the edge of the body, at the height of its work. */
function pastEdge(b: Bones, arm: Arm, to: XY): XY {
  const { x, y, rx } = b.face,
    shoulder = b.torso.at(arm.x, arm.y).y,
    face = b.torso.at(x, y).y;
  const edge = lerp(Math.abs(arm.x), rx, clamp((to.y - shoulder) / (face - shoulder || 1), 0, 1)), // as wide as it is at that height
    rest = lerp(arm.y, y, clamp((to.y - shoulder) / (face - shoulder || 1), 0, 1));
  return { x: b.torso.at(edge * arm.side, rest).x + arm.side * 0.075 * b.size, y: to.y };
}

/** Sends the hands where they are wanted. The springs of the arms do the moving. */
export function moveHands(b: Bones, dt: number, want: Hands | undefined, s: { time: number; asleep: number; yaw: number; yawBody: number; turning: boolean; pitch: number; held: { size: number } | null; ask: Ask }): void {
  const T = b.torso,
    f = b.face,
    face = (x: number, y: number) => onFace(b, x, y, s.yaw, s.pitch);
  for (const arm of b.limbs.arms) {
    const n = arm.side, // -1 for the near hand
      shoulder = T.cy[5],
      middle = T.cx[5];
    let to: XY | null = null,
      pull = 1;
    if (s.asleep > 0.4 && !s.held && b.record.body.plan === 'biped') {
      const m = face(0, f.mouthY - 0.1);
      to = { x: m.x + n * 0.085 + 0.03, y: 0.045 }; // under its chin
      pull = s.asleep;
    } else if (want === 'hold' && s.held && n < 0 && (s.ask.lift ?? 0) > 0.15) to = null; // held up high with one hand: the other would hide the face
    else if (want === 'hold' && s.held) {
      const h = holdPoint(b, s.held.size, s.ask);
      to = { x: h.x + n * s.held.size * 0.62, y: h.y - s.held.size * 0.35 };
    } else if (want === 'reach') to = { x: middle + b.half + 0.16, y: (b.head ? shoulder + 0.1 : T.cy[4]) + n * 0.01 }; // below the face
    else if (want === 'up') to = { x: arm.x * 1.35, y: T.cy[9] + 0.3 + Math.sin(s.time * 13 + n) * 0.03 };
    else if (want === 'wave' && n > 0) to = { x: arm.x * 1.15 + Math.sin(s.time * 15) * 0.07, y: shoulder + 0.33 };
    else if (want === 'mouth') {
      const m = face(0, f.mouthY - 0.1);
      to = { x: m.x + n * 0.055, y: m.y - 0.01 };
    } else if (want === 'heart') to = { x: middle + b.half * 0.34 + n * 0.055, y: shoulder + (b.head ? 0.05 : -0.07) + Math.sin(s.time * 4) * 0.008 };
    else if (want === 'hips') to = { x: arm.x * 1.14 + n * 0.02, y: shoulder - 0.09 };
    else if (want === 'eyes') to = face(n * f.eyeSpread, f.eyeY);
    else if (want === 'rub' && n < 0) {
      const e = face(-f.eyeSpread, f.eyeY);
      to = { x: e.x + Math.sin(s.time * 11) * 0.03, y: e.y };
    } else if (want === 'cross') {
      // each over to the other side, below the mouth: where head and body are one, the face sits low
      const under = face(0, f.mouthY).y - 0.17;
      to = { x: middle + b.half * 0.34 - n * 0.14, y: Math.max(0.07, Math.min(shoulder - 0.06, under)) + n * 0.035 };
    }
    else if (want === 'belly') to = { x: middle + b.half * 0.3 + n * 0.08, y: shoulder - 0.03 };

    const before = IN_FRONT.includes(want) && !(s.asleep > 0.4 && b.head),
      at = shoulderOf(b, arm, s.yawBody, AT);
    if (!s.turning) arm.tucked = !!to && before && crowded(b, arm, want === 'cross' ? face(0, f.mouthY) : to, s.yaw, at); // in the middle of a turn nothing changes sides
    if (to && arm.tucked) to = pastEdge(b, arm, to);
    // The far arm is behind the body, unless it has something to do in front. It goes round the edge, never through the
    // body: it changes sides only while its hand is beside the body, and until then it goes back to hanging.
    const forward = !arm.tucked && (n < 0 || before || (s.asleep > 0.5 && b.record.body.plan === 'biped'));
    if (forward !== arm.forward) {
      const beside = (arm.hand.x - at.x) * n > -0.03,
        still = Math.hypot(arm.hand.vx, arm.hand.vy) < 0.05 && arm.wants.pull < 0.1;
      if (beside || still) arm.forward = forward;
      else if (before) to = null;
    }

    if (to) {
      arm.wants.x = to.x;
      arm.wants.y = to.y;
    }
    arm.wants.pull += ((to ? pull : 0) - arm.wants.pull) * closing(dt, 15);
  }
}
