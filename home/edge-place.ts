// Where the things at the edges of the screen go. Only sums, so that a test can ask them.

/** `y`: where it would like to be (its middle), `height`: how tall it is. */
export type Wish = { y: number; height: number };

/**
 * Puts them one below the other between `top` and `bottom`, each as near as it can to where it would like to be and none
 * over another. The answer has the middle of each, in the order given; null: there is no room for it. The first given
 * have the first claim on the room.
 */
export function arrange(wishes: readonly Wish[], top: number, bottom: number, gap: number): (number | null)[] {
  let used = -gap;
  const fits = wishes.map(({ height }) => (used + gap + height <= bottom - top ? ((used += gap + height), true) : false));
  const order = wishes.map((_, i) => i).filter((i) => fits[i]).sort((a, b) => wishes[a].y - wishes[b].y);
  const out: (number | null)[] = wishes.map(() => null);
  // downwards: below the one above
  let edge = top;
  for (const i of order) {
    const { y, height } = wishes[i];
    out[i] = Math.max(y, edge + height / 2);
    edge = out[i]! + height / 2 + gap;
  }
  // and upwards again, where that ran over the bottom
  edge = bottom;
  for (const i of order.toReversed()) {
    const { height } = wishes[i];
    out[i] = Math.min(out[i]!, edge - height / 2);
    edge = out[i]! - height / 2 - gap;
  }
  return out;
}

/** So much of the width on each side does not count as seen: what stands there is half hidden by the rim of one's eye. */
const RIM = 0.1;
/** So much of somebody has to be inside the rest. */
const ENOUGH = 0.6;

/**
 * Is somebody really to be seen? All in screen units, -1 to 1 from left to right and from bottom to top: `x` its middle
 * across, `half` half its width, `middle` its middle up and down, `top` where its head ends.
 */
export function inView({ x, half, middle, top }: { x: number; half: number; middle: number; top: number }): boolean {
  if (middle < -1.1 || top > 1.15) return false;
  const edge = 1 - 2 * RIM, shown = Math.min(edge, x + half) - Math.max(-edge, x - half);
  return shown >= ENOUGH * Math.min(2 * half, 2 * edge);
}

/** A thought or a decision of somebody, since `from`. */
export type Thinks = { who: string; from: number; key: string };
/** So long it has a tab, and so many have one at once: it is to be noticed, not to fill the screen. */
export const THOUGHT_STAYS = 3500, MOST_THOUGHTS = 2;

/** Which thoughts get a tab: the newest, one for each, and nobody who is saying something (`saying`). */
export function thoughtTabs<T extends Thinks>(all: readonly T[], saying: ReadonlySet<string>, now: number): T[] {
  const fresh = all.filter((t) => now >= t.from && now < t.from + THOUGHT_STAYS && !saying.has(t.who)).sort((a, b) => b.from - a.from);
  return fresh.filter((t, i) => fresh.findIndex((u) => u.who === t.who) === i).slice(0, MOST_THOUGHTS);
}
