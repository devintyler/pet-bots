// Whether a window of the page hides the home. On a phone the settings fill most of the screen, and the owner sees nothing
// of what happens behind them: that is not watching, just as a tab that was left is not (fixes B30). On a PC the same window
// stands at the side, and the home is still in view.

type Box = { left: number; top: number; right: number; bottom: number };

/** More than half of the screen is a cutoff with room on both sides: 69% on a phone, 20% on a PC (measured 12-30). */
const HIDES = 0.5;

/** The part of the screen that the box covers, from 0 to 1. A hidden window has an empty box. */
export function share(box: Box, width: number, height: number): number {
  const w = Math.max(0, Math.min(box.right, width) - Math.max(box.left, 0));
  const h = Math.max(0, Math.min(box.bottom, height) - Math.max(box.top, 0));
  return width > 0 && height > 0 ? (w * h) / (width * height) : 0;
}

export const hides = (box: Box, width: number, height: number): boolean => share(box, width, height) > HIDES;
