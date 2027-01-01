// Draws a creature the way its mover says. This is the only place where the two sides meet: numbers from draw/motion/
// become numbers for the shader.
import { Group, Vector2, Vector3, Vector4 } from 'three';
import type { IUniform } from 'three';
import { CHEEKS, EYES, HEARTS, MOUTHS, NOSES, PATTERNS, PUPILS } from '../../shared/creature.ts';
import type { CreatureRecord } from '../../shared/creature.ts';
import { faceRibbon } from '../body/bones.ts';
import type { Bones } from '../body/bones.ts';
import type { Built } from '../body/build.ts';
import type { Palette } from '../body/palette.ts';
import { Drawing, INK_WIDTH, clamp, colourOf, house, inkMaterial, lerp, mix, shade, toLch } from '../ink/index.ts';
import type { Colour, Piece } from '../ink/index.ts';
import type { Mover } from '../motion/mover.ts';

const num = (value: number) => ({ value });
const vec = (c: Colour) => ({ value: new Vector3(...c) });

export class CreatureDrawing {
  /** Put this in the scene. */
  readonly group = new Group();
  readonly drawing: Drawing;
  /** Its colours, pattern and face for the shader. An egg borrows the first two. */
  readonly look: Look;
  readonly palette: Palette;
  readonly #pieces: Map<unknown, Piece>;
  readonly #at = new Vector3();

  constructor({ bones, pieces, palette }: Built) {
    this.palette = palette;
    const inkWidth = INK_WIDTH * lerp(0.9, 1.1, (bones.size - 0.72) / 0.58);
    this.look = lookOf(bones, palette, inkWidth);
    this.drawing = new Drawing(pieces, inkMaterial({ face: true, uniforms: this.look }), { ink: palette.ink, inkWidth, size: bones.size });
    this.#pieces = new Map(pieces.map((p) => [p.ribbon, p]));
    this.group.add(this.drawing.mesh);
  }

  /** `part` says how far we are between the last tick and this one, 0 to 1. */
  show(m: Mover, part = 1): void {
    const angle = m.turn.angle(),
      round = m.around.settings.turn === 'round',
      g = this.group;
    this.#at.set(lerp(m.before.x, m.root.x, part), lerp(m.before.y, m.root.y, part), lerp(m.before.z, m.root.z, part));
    g.position.copy(this.#at);
    // the 0.012 keeps the ground from cutting off the line under its feet
    g.position.y += 0.012 + (m.raised ?? m.hover * m.growth);
    g.scale.set(m.facing * m.growth, m.growth, m.growth);
    g.rotation.y = round ? 0 : angle;
    this.look.uDirt.value = m.dirt;
    this.look.uGleam.value = m.gleam;
    this.#layers(m);
    this.drawing.redraw(CreatureDrawing.fan(m), m.pose.turnC, m.bones.torso.cx[4]);
    this.#face(m);
  }
  /** How far the layers of paper come apart in the middle of a flip: 1 is not at all. */
  static fan = (m: Mover): number => 1 + 2.5 * Math.abs(Math.sin(m.turn.angle()));
  /** Limbs that come to the front, or go back. */
  #layers(m: Mover): void {
    const quad = m.plan === 'quad';
    for (const leg of m.bones.limbs.legs) this.drawing.moveTo(this.#pieces.get(leg.ribbon)!, leg.forward ? (leg.far ? 1.7 : 3) : leg.far ? -3 : quad ? 1.2 : -0.5);
    for (const arm of m.bones.limbs.arms) this.drawing.moveTo(this.#pieces.get(arm.ribbon)!, !arm.forward ? -4 : arm.side > 0 ? 9.2 : 10);
  }
  #face(m: Mover): void {
    const u = this.look,
      f = m.face.now,
      { bones } = m;
    u.uYaw.value = m.gaze.yaw;
    u.uPitch.value = m.gaze.pitch;
    u.uYawBody.value = m.gaze.yawBody * 0.75;
    u.uLidUp.value = f.lidUp;
    u.uLidLow.value = f.lidLow;
    u.uLidArc.value = f.lidArc;
    u.uLidSlant.value = f.lidSlant;
    u.uSqueeze.value = f.squeeze;
    u.uPupil.value.set(f.pupilX, f.pupilY);
    u.uPupilSize.value = f.pupilSize;
    u.uPupilShape.value = f.heartEyes ? PUPILS.indexOf('heart') : PUPILS.indexOf(bones.record.eyes.pupil);
    u.uShine.value = f.shine;
    u.uTear.value = f.tear;
    u.uBrow.value = f.brow;
    u.uBrowTilt.value = f.browTilt;
    u.uBrowUp.value = f.browUp;
    u.uMouthOpen.value = f.open;
    u.uMouthWidth.value = f.mouthWidth;
    u.uMouthCurve.value = f.curve;
    u.uBlush.value = f.blush;
    u.uPuff.value = f.puff;
    u.uPout.value = f.pout;
    u.uHeartOn.value = f.heartOn;
    u.uHeart.value.y = f.heartY;
    // a squashed head should not squash the eyes as much
    const { torso, height } = bones,
      tall = bones.head ? m.soft.head.stretch : Math.hypot(torso.px[3] - torso.px[2], torso.py[3] - torso.py[2]) / (height / 4);
    u.uSquish.value = lerp(1, clamp(tall / faceRibbon(bones).wide[7], 0.5, 1.6), 0.45);
  }
  dispose(): void {
    this.drawing.dispose();
    this.group.removeFromParent();
  }
}

export type Look = ReturnType<typeof lookOf>;
/** Everything the shader wants to know about this creature. What moves is filled in again for every picture. */
function lookOf(b: Bones, p: Palette, inkWidth: number) {
  const r = b.record,
    { face } = b,
    own = !!b.head; // a head of its own
  const [L] = toLch(p.skin);
  const pattern = (i: number): [{ value: Vector4 }, { value: Vector3 }] => {
    const q = r.pattern[i];
    if (!q) return [{ value: new Vector4(0, 1, 0, 0) }, vec(p.second)];
    return [
      { value: new Vector4(PATTERNS.indexOf(q.kind) + 1, q.scale * b.size, whereOf(q, own), 1) },
      vec(q.color ? house(colourOf(q.color), { darkest: 0.3, lightest: 0.96, strongest: 0.19 }) : p.second),
    ];
  };
  const [uPattern1, uPattern1Color] = pattern(0),
    [uPattern2, uPattern2Color] = pattern(1);
  const beak = r.mouth === 'beak';
  const noseColor: Colour = beak ? house(colourOf('#f5b04a')) : L < 0.5 ? shade(p.skin, 0.32, 0.6) : mix(p.ink, [0.8, 0.25, 0.22], 0.35);
  return {
    uShade: vec(p.skin.map((v, i) => clamp(p.shadow[i] / Math.max(v, 0.004), 0.3, 1)) as Colour),
    uInk: vec(p.ink),
    uOwnGlow: num(0),
    uClip: num(-99),
    uFade: num(1),
    uDirt: num(0), uGleam: num(-1),
    uSeed: num((b.seed % 977) / 31),
    uPattern1, uPattern1Color, uPattern2, uPattern2Color,
    uBox: { value: new Vector4(b.half, b.height, b.head?.half ?? b.half, b.head?.height ?? b.height) },
    uHeart: {
      value: new Vector4(0, b.heartY, (own ? 0.07 : 0.085) * b.size * (r.heart?.size ?? 1) * (r.heart?.kind === 'orb' ? 1.1 : 1), r.heart ? HEARTS.indexOf(r.heart.kind) + 1 : 0),
    },
    uHeartColor: vec(p.heart), uHeartOn: num(1), uHeartLine: num(inkWidth * 0.82 * 0.7),
    uYawBody: num(0.3),
    // the face
    uFace: { value: new Vector4(face.x, face.y, face.rx, face.ry) },
    uFaceUnit: num(face.unit), uFaceLine: num((inkWidth * 0.82) / face.unit), uSquish: num(1),
    uYaw: num(0.42), uPitch: num(0),
    uEyeKind: num(EYES.indexOf(r.eyes.kind)), uEyeCount: num(r.eyes.count), uEyeTall: num(r.eyes.tall),
    uEyeSize: num(face.eyeSize), uEyeSpread: num(face.eyeSpread), uEyeY: num(face.eyeY),
    uLidUp: num(1), uLidLow: num(1), uLidArc: num(0), uLidSlant: num(0), uSqueeze: num(0),
    uPupil: { value: new Vector2() }, uPupilSize: num(0.7), uPupilShape: num(0), uShine: num(1), uTear: num(0),
    uBrow: num(0), uBrowTilt: num(0), uBrowUp: num(0),
    // cat, beak, tiny, wide and wavy have a form of their own; a smile, with or without teeth, is 0
    uMouthKind: num({ smile: 0, cat: 1, beak: 2, tiny: 3, wide: 4, wavy: 5, fang: 0, buck: 0 }[r.mouth satisfies (typeof MOUTHS)[number]]),
    uTeeth: num(r.mouth === 'fang' ? 1 : r.mouth === 'buck' ? 2 : 0),
    uMouthOpen: num(0), uMouthY: num(face.mouthY + (beak ? 0.05 : 0)), uMouthWidth: num(face.mouthWidth), uMouthCurve: num(1),
    uCheekKind: num(CHEEKS.indexOf(r.cheeks)), uCheekX: num(Math.min(face.eyeSpread + face.eyeSize * 0.75, 0.74)), uCheekY: num(face.eyeY - face.eyeSize * r.eyes.tall * 0.62 - 0.1),
    uCheekSize: num(0.15), uBlush: num(1), uPuff: num(0), uPout: num(0),
    uNoseKind: num(beak ? 0 : NOSES.indexOf(r.nose)), uNoseY: num(face.mouthY + 0.115), uNoseSize: num(0.062), uMuzzle: num(r.muzzle ? 1 : 0),
    uEyeColor: vec(p.eye), uEyeWhite: vec([1, 0.985, 0.955]), uCheekColor: vec(p.cheek), uMouthColor: vec([0.2, 0.035, 0.05]),
    uNoseColor: vec(noseColor), uMuzzleColor: vec(p.cream), uLidColor: vec(p.lid),
  } satisfies Record<string, IUniform>;
}
/** Which parts wear a pattern, as bits: 1 body, 2 head, 4 limbs. A belly belongs on a body, a cap on a head. */
function whereOf({ kind, where }: CreatureRecord['pattern'][number], ownHead: boolean): number {
  if (where === 'head' && !ownHead) return 1;
  if (where === 'all' && (kind === 'belly' || kind === 'dip' || kind === 'rings')) return 1;
  if (kind === 'cap' && ownHead) return 2;
  return { all: 7, body: 1, head: 2, limbs: 4 }[where];
}
