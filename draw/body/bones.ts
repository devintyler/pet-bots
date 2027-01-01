// What the motion side knows about a creature: ribbons, where they are fastened, and how firm they are. No colours, no
// surfaces, nothing that draws. Lengths are in the measure of the place: a middling creature is about 1 tall.
import type { CreatureRecord } from '../../shared/creature.ts';
import type { Ribbon } from '../ink/ribbon.ts';
import type { Drive } from './parts/types.ts';

/** The torso has five weights on four springs. */
export const TORSO_JOINTS = 4;

/** Ears, tails, hats, horns: a ribbon with springs, fastened to something. */
export type Trail = {
  name: string;
  ribbon: Ribbon;
  on: Ribbon; // what it is fastened to
  onPart: boolean; // that is another trail, and not the body or the head
  onHead: boolean;
  x: number; // where it is fastened, in the resting coordinates of `on`
  y: number;
  depth: number; // how far in front of the middle: it slides when the creature looks about
  angle: number; // radians
  curl: number[]; // how far each joint is bent when it rests
  side: -1 | 0 | 1;
  firm: number;
  droop: number;
  drive?: Drive;
  rigid: boolean;
  soft: boolean;
  flat: boolean;
  phase: number;
};
export type Leg = {
  ribbon: Ribbon;
  x: number; // where its foot stands when it stands still
  hip: number; // how high on the body it begins
  far: boolean;
  front: boolean;
  phase: number; // its place in the rhythm of walking, 0 to 1
  foot: { x: number; y: number; angle: number };
  forward: boolean; // in front of the body: it sits, and shows its soles
};
export type Arm = {
  ribbon: Ribbon;
  side: -1 | 1; // -1 is the near one
  x: number; // the shoulder
  y: number;
  hand: { x: number; y: number; vx: number; vy: number };
  wants: { x: number; y: number; pull: number }; // where the hand should be; pull 0 = it just hangs
  forward: boolean; // drawn in front of the body. At rest the near one is, and the far one is not
  tucked: boolean; // its work lies round the bend, seen from us: it stays behind the body, and only the hand shows past the edge
};
/** Where the face sits and how large its features are. Middle and radius are in the resting coordinates of its host. */
export type FaceLayout = {
  x: number;
  y: number;
  rx: number;
  ry: number;
  unit: number; // everything below is measured in this
  eyeSize: number;
  eyeSpread: number;
  eyeY: number;
  mouthY: number;
  mouthWidth: number;
};
export type Bones = {
  record: CreatureRecord;
  seed: number;
  height: number; // of the torso, or of head and body in one
  half: number; // its half-width
  legs: number; // how long the legs are
  size: number;
  torso: Ribbon;
  /** Only with a head of its own: bipeds and quads. */
  head: { ribbon: Ribbon; height: number; half: number } | null;
  face: FaceLayout;
  trails: Trail[];
  limbs: { legs: Leg[]; arms: Arm[] };
  heartY: number;
};
/** The ribbon with the face on it. */
export const faceRibbon = (b: Bones): Ribbon => b.head?.ribbon ?? b.torso;
/** How tall it stands, up to the top of its head. Ears and hats are not counted. */
export const standing = (b: Bones): number => b.legs + b.height + (b.head ? b.head.height * 0.92 : 0);
