// How a part is written down. A part is drawn upright: its root at y = 0, its tip at y = `length`. It bends later, because
// it hangs on a ribbon with springs. `curl` is how far it is bent when it rests, so a ram's horn is just a curled cone.
//
// All measures are in half-widths of what the part belongs to (the head, or the body), times the size in the record.
import type { Corner, Edge, Line, Point, SurfaceName } from '../../ink/index.ts';

/** Colours come from the creature's own palette (palette.ts). As a list: lighter by, times as strong, hue turned by. */
export type ColourWord = 'skin' | 'second' | 'accent' | 'cream' | 'butter' | 'horn' | 'leaf' | 'leafTip' | 'inner' | 'tuft';
export type Shade = ColourWord | [ColourWord, light: number, strength?: number, turn?: number];

export type Shape =
  | { strip: number[]; tall?: number; tip?: 'point'; base?: 'round'; lift?: number } // half-widths from root to tip
  | { curve: Corner[] } // a smooth outline through these corners
  | { corners: Point[] } // straight edges
  | { oval: [x: number, y: number, rx: number, ry: number] }
  | { star: [x: number, y: number, r: number] };
export type FillData = Shape & {
  color: Shade;
  end?: Shade; // the colour at the tip
  mix?: Point; // where along the part the one becomes the other
  surface?: SurfaceName;
  rough?: [Edge, size: number, seed: number];
  inked?: boolean;
};
export type LineData = { line: Point[]; width: number } | { spiral: [x: number, y: number, r: number, turns: number, start: number]; width: number };

/** What moves a part, besides its own springs. */
export type Drive = 'ear' | 'tail' | 'wing' | 'flame' | 'float' | 'wisp';

export type PartData = {
  // where it sits
  on: 'head' | 'body' | 'neck';
  around?: number; // degrees round the outline, 0 is the top
  sink?: number; // how far into the outline its root lies; below 0 it floats above
  middle?: true; // in the middle of the head, behind the face
  backEdge?: number; // on the edge of the back, at this part of the height
  at?: Point; // across in half-widths, up in heights. On the neck, up counts from the neck
  shoulder?: true; // as `at`, but higher on a body that has a head on top
  depth?: number; // in front of the middle (+) or behind it (-): it slides when the creature looks about
  both?: true; // the same on the other side, mirrored
  layer?: number; // in front of what it sits on (+), or behind it (-)
  nearLayer?: number; // with `both`: another layer for the one on the near side
  // its form when it rests, in degrees
  lean?: number;
  curl?: number;
  tight?: number; // above 0, it curls more towards the tip
  length: number;
  // how it moves
  joints?: number;
  firm?: number; // swings a second: 2 is lazy, 14 hardly moves
  drive?: Drive;
  droop?: number; // how heavy it hangs
  rigid?: true;
  soft?: true; // wide and soft: folds and does not crease, and can be wrapped round the body
  flat?: true; // belongs to the front, and does not slide when it looks about
  // how it is drawn
  fills: FillData[];
  lines?: LineData[];
  paleLines?: true;
  grows?: true; // the same skin as the body, without a line in between
  open?: number; // no outline near the root
  neckWide?: true; // its widths are measured in half-widths of the neck
  then?: PartOnPart[]; // parts that sit on this one
};
export type PartOnPart = Omit<PartData, 'on' | 'then'>; // `at` is measured in the same half-widths, from the root of the part under it

/** Arms and legs: drawn from the shoulder (y = 0) to the hand (y = 1). Widths in half-widths of the limb. x = forward. */
export type LimbData = {
  fills: Shape;
  lines?: LineData[];
  color?: ColourWord; // left out: the skin
  end?: ColourWord;
  sharpEnd?: number; // the end colour begins here, all at once, like the top of a boot
  surface?: SurfaceName;
  long?: number; // longer than the others
  claws?: number[]; // little claws, side by side
};
export type { Line };
