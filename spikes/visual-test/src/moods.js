// Feelings, as plain numbers. `face` drives the eyes and mouth; `body` leans on the same soft body that
// walking and landing use, so a mood changes how a creature moves, not only what its face shows.
//
// face: up/low = eyelids (1 open), arc = shape when closed (+1 happy ⌒, -1 asleep ‿), slope = lid slant (- sad, + cross),
//       brow/tilt = eyebrows, mouth = curve (-1..1), open, wide, blush, tear, pupil = size
// body: bend/lean (forward +), stretch, pear (weight sinks), head tilt/drop, ears, tail, wag, arms, breath speed
export const FACE0 = { up: 1, low: 1, arc: -0.6, slope: 0, squeeze: 0, brow: 0, tilt: 0, browUp: 0, mouth: 1, open: 0, wide: 1, blush: 0.75, tear: 0, pupil: 1, shine: 1, heartEyes: 0 };
export const BODY0 = { bend: 0, lean: 0, stretch: 1, pear: 0, wide: 1, headA: 0, headX: 0, headY: 0, ear: 0, tail: 0, wag: 0.5, wagA: 0.14, armOut: 0, breath: 1, depth: 1, sway: 0, shake: 0, lookY: 0, lookX: 0, wrap: 0, hands: null };
export const MOODS = {
  calm: { face: {}, body: {} },
  happy: { face: { up: 1, low: 0.38, arc: 1, mouth: 1.25, open: 0.32, wide: 1.25, blush: 1.15 }, body: { stretch: 1.035, ear: 0.22, tail: 0.3, wag: 2.3, wagA: 0.4, armOut: 0.25, breath: 1.3, sway: 0.05 } },
  joy: { face: { squeeze: 1, mouth: 1.2, open: 1, wide: 1.5, blush: 1.5 }, body: { stretch: 1.06, ear: 0.4, tail: 0.5, wag: 3.4, wagA: 0.6, armOut: 1.5, breath: 1.8, sway: 0.09 } },
  love: { face: { up: 1, low: 0.55, arc: 1, mouth: 1.2, open: 0.1, blush: 1.8, pupil: 1.15, heartEyes: 1 }, body: { stretch: 1.02, headA: 0.13, ear: 0.1, tail: 0.25, wag: 1.6, wagA: 0.35, breath: 1.2, sway: 0.1, hands: 'heart' } },
  curious: { face: { up: 1, low: 1, pupil: 1.12, brow: 1, tilt: 0.12, browUp: 0.16, mouth: 0.4, open: 0.12, wide: 0.7 }, body: { lean: 0.09, bend: 0.12, headA: 0.22, headX: 0.12, ear: 0.42, tail: 0.35, wag: 1.2, wagA: 0.12 } },
  surprised: { face: { up: 1, low: 1, pupil: 0.62, brow: 1, browUp: 0.34, mouth: 0.2, open: 1.05, wide: 0.72, blush: 0.4 }, body: { stretch: 1.12, lean: -0.1, ear: 0.6, tail: 0.7, wag: 0, armOut: 1.0, breath: 2.2, depth: 0.7 } },
  proud: { face: { up: 0, low: 0, arc: -1, mouth: 1.35, wide: 1.3, blush: 1.1, brow: 1, browUp: 0.12 }, body: { stretch: 1.08, lean: -0.13, bend: -0.1, headA: -0.12, ear: 0.3, tail: 0.6, wag: 1, wagA: 0.2, wide: 1.04, breath: 0.8, depth: 1.4, hands: 'hips' } },
  shy: { face: { up: 0.72, low: 0.9, mouth: 0.5, wide: 0.7, blush: 2, brow: 0.9, tilt: -0.35 }, body: { bend: 0.16, stretch: 0.94, headA: 0.12, headY: -0.03, ear: -0.35, tail: -0.35, wag: 1.3, wagA: 0.1, sway: 0.06, lookY: -0.4, lookX: -0.5, wrap: 0.75, hands: 'mouth' } },
  sad: { face: { up: 0.72, low: 1, slope: -0.55, mouth: -1.1, wide: 0.85, brow: 1, tilt: -0.62, blush: 0.5, tear: 0.8, pupil: 1.12, shine: 1.35 }, body: { bend: 0.42, lean: 0.03, stretch: 0.85, pear: 0.17, headA: 0.24, headX: 0.04, headY: -0.07, ear: -0.85, tail: -0.75, wag: 0.3, wagA: 0.05, armOut: -0.22, breath: 0.6, depth: 1.5, lookY: -0.5, wrap: 0.8 } },
  scared: { face: { up: 1, low: 1, slope: -0.3, pupil: 0.5, brow: 1, tilt: -0.6, browUp: 0.12, mouth: -0.7, open: 0.22, wide: 1.1, blush: 0.2 }, body: { stretch: 0.86, bend: -0.05, lean: -0.1, pear: 0.06, wide: 0.95, headY: -0.05, ear: -0.7, tail: -0.6, wag: 0, breath: 3, depth: 0.5, shake: 1, wrap: 1, hands: 'mouth' } },
  cross: { face: { up: 0.78, low: 0.85, slope: 0.75, brow: 1, tilt: 0.6, browUp: -0.12, mouth: -0.9, wide: 1, blush: 1.3 }, body: { lean: 0.07, stretch: 0.96, wide: 1.05, headX: 0.05, headY: -0.03, ear: -0.5, tail: 0.6, wag: 2.8, wagA: 0.12, breath: 2, hands: 'hips' } },
  sleepy: { face: { up: 0.42, low: 0.95, arc: -1, mouth: 0.3, wide: 0.7, blush: 0.9 }, body: { stretch: 0.95, bend: 0.12, pear: 0.06, headA: 0.12, headY: -0.03, ear: -0.4, tail: -0.4, wag: 0.2, breath: 0.55, depth: 1.6, lookY: -0.25 } },
};
