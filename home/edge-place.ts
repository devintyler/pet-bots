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
