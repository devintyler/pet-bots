// Have you come close to somebody and stayed? Then the world is told, and it may notice (world/looked.ts).
export const CLOSE_BY = 5.5; // from this near (following comes to 9 unless the setting says otherwise) one is looking at somebody
export const RESTS = 2500; // ms that the view has to stay on the same one
const AGAIN = 12_000; // and so long until it is told again: it may have been busy, and it has a rest of its own after noticing

export class Gaze {
  #on: string | null = null;
  #since = 0;
  #told = new Map<string, number>();

  /** Every frame, with whom the view is on, if anybody. Gives whom to tell the world about, at the moment to do so. */
  update(now: number, on: string | null): string | null {
    if (on !== this.#on) [this.#on, this.#since] = [on, now];
    if (!on || now - this.#since < RESTS || now - (this.#told.get(on) ?? -Infinity) < AGAIN) return null;
    this.#told.set(on, now);
    return on;
  }
}

/** Who is in the middle of the picture: `at` is where each is on it, -1 to 1 both ways. The one nearest the middle. */
export function inTheMiddle(at: { id: string; x: number; y: number }[]): string | null {
  const near = at.filter((p) => Math.abs(p.x) < 0.4 && Math.abs(p.y) < 0.55).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  return near[0]?.id ?? null;
}
