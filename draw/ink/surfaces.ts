// What a surface is made of, for the shader: which texture it gets, how glossy it is, and how much it glows by itself.
import type { SURFACES } from '../../shared/creature.ts';

export type SurfaceName = (typeof SURFACES)[number];
export type SurfaceLook = readonly [texture: number, gloss: number, glow: number];

// The texture numbers are used in shader/skins.ts.
export const SURFACE_LOOK: Record<SurfaceName, SurfaceLook> = {
  smooth: [0, 0.55, 0],
  fuzz: [1, 0.05, 0],
  jelly: [2, 1, 0],
  stone: [3, 0.12, 0],
  cloud: [4, 0.1, 0],
  gem: [5, 0.95, 0.06],
  wood: [6, 0.12, 0],
  knit: [7, 0.03, 0],
  glaze: [8, 1, 0],
  leaf: [9, 0.4, 0],
  petal: [0, 0.25, 0],
  horn: [0, 0.5, 0],
  glow: [10, 0.35, 0.9],
  metal: [8, 0.9, 0],
  night: [11, 0.15, 0],
};
