// The face at one moment: the feeling, what a script wants, blinking and speaking, all in one. The shader draws exactly
// these numbers (draw/ink/shader/face.ts).
import type { Bones } from '../body/bones.ts';
import { clamp, closing, lerp } from '../ink/maths.ts';
import { CALM_FACE, FEELINGS } from './feelings.ts';
import type { Face } from './feelings.ts';
import type { Feel } from '../../shared/verbs.ts';
import type { FaceAsk } from './pose.ts';

export type FaceNow = {
  lidUp: number; lidLow: number; lidArc: number; lidSlant: number; squeeze: number;
  pupilX: number; pupilY: number; pupilSize: number; heartEyes: boolean; shine: number; tear: number;
  brow: number; browTilt: number; browUp: number;
  open: number; mouthWidth: number; curve: number;
  blush: number;
  puff: number; pout: number;
  heartOn: number; // the light in the chest
  heartY: number;
};
const ASLEEP: FaceAsk = { up: 0, low: 0, arc: -1, slope: 0, mouth: 0.6, open: 0, wide: 0.75, brow: 0, tear: 0, squeeze: 0, heartEyes: 0 };
const DANGLING: FaceAsk = { open: 0.7, wide: 0.9, pupil: 0.8, brow: 1, browUp: 0.25 };

export class FaceMotion {
  readonly now: FaceNow;
  readonly #at: Face = { ...CALM_FACE };
  readonly #bones: Bones;

  constructor(bones: Bones) {
    this.#bones = bones;
    this.now = {
      lidUp: 1, lidLow: 1, lidArc: 0, lidSlant: 0, squeeze: 0, pupilX: 0, pupilY: 0, pupilSize: 0.7, heartEyes: false, shine: 1, tear: 0,
      brow: 0, browTilt: 0, browUp: 0, open: 0, mouthWidth: bones.face.mouthWidth, curve: 1, blush: 0.75, puff: 0, pout: 0, heartOn: 1, heartY: bones.heartY,
    };
  }
  step(dt: number, s: { feel: Feel; ask: FaceAsk; asleep: number; dangling: boolean; falling: boolean; blink: number; pupil: { x: number; y: number }; time: number; bend: number }): void {
    const { eyes, mouth } = this.#bones.record,
      F = this.#at,
      N = this.now;
    const want: Face = { ...CALM_FACE, ...FEELINGS[s.feel].face };
    if (eyes.sleepy) want.up = Math.min(want.up, 1 - 0.55 * eyes.sleepy);
    if (s.asleep > 0.5) Object.assign(want, ASLEEP);
    if (s.falling) want.browUp += 0.1;
    if (s.dangling) Object.assign(want, DANGLING);
    Object.assign(want, s.ask);
    const k = closing(dt, 13);
    for (const name in F) {
      const n = name as keyof Face;
      F[n] = n === 'squeeze' || n === 'heartEyes' || n === 'pout' ? want[n] : F[n] + (want[n] - F[n]) * k;
    }
    N.lidUp = F.up * (1 - s.blink);
    N.lidLow = lerp(F.low, 0.55, N.lidUp < 0.3 ? s.blink : 0);
    N.lidArc = lerp(F.arc, -0.35, s.blink);
    N.lidSlant = F.slope * (1 - s.blink);
    N.squeeze = F.squeeze;
    const room = { iris: 0.27, glossy: 0.2, button: 0.55, glow: 0.4 }[eyes.kind]; // how far a pupil can go
    N.pupilX = clamp(s.pupil.x + F.aside, -1.2, 1.2) * room * 1.5;
    N.pupilY = s.pupil.y * room * 1.4;
    N.pupilSize = ({ iris: 0.72, glossy: 0.8, button: 0.7, glow: 0.7 }[eyes.kind]) * F.pupil;
    N.heartEyes = F.heartEyes > 0.5;
    N.shine = F.shine;
    N.tear = F.tear;
    N.brow = Math.abs(F.brow) > 0.05 ? F.brow : 0;
    N.browTilt = F.tilt;
    N.browUp = F.browUp;
    N.open = clamp(F.open, 0, 1.2);
    const beak = mouth === 'beak';
    N.mouthWidth = Math.max(this.#bones.face.mouthWidth, beak ? 0 : Math.min(F.open, 1) * 0.15) * F.wide;
    N.curve = F.mouth;
    N.blush = clamp(F.blush, 0, 1.6);
    N.puff = clamp(F.puff, 0, 1);
    N.pout = F.pout > 0.5 ? 1 : 0;
    const glad = s.feel === 'joy' || s.feel === 'love';
    N.heartOn += ((s.feel === 'sad' ? 0.5 : 1 + 0.12 * Math.sin(s.time * 2.4) + (glad ? 0.35 : 0)) - N.heartOn) * closing(dt, 4);
    // when head and body are one and it bends over, the light sinks out of the way of the face
    if (!this.#bones.head) N.heartY += (this.#bones.heartY * (1 - 0.36 * clamp(s.asleep + Math.max(0, s.bend) * 0.9, 0, 1)) - N.heartY) * k;
  }
}
