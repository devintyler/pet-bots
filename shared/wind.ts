// How high a swipe's wind blows. The finger draws a line on the screen, and the eye looks a little down, so the same
// line is higher at the back than in front: `up` is the height at z = 0, and `slope` how much it rises for each step
// towards the watcher. Without a line (the weather's own gusts) the wind is at every height.
import { number } from './check.ts';

export const WIND_LINE = { up: number(-60, 60), slope: number(-10, 10) };
export type Line = { up: number; slope: number };

/** So far above and below its line a gust is felt. */
export const BAND = 0.7;

/** Does the wind reach something that stands at `feet`, is `tall`, and is this far to the front? */
export const inWind = (line: Partial<Line>, feet: number, tall: number, z: number): boolean => {
  if (line.up === undefined) return true;
  const at = line.up + (line.slope ?? 0) * z;
  return at > feet - BAND && at < feet + tall + BAND;
};
