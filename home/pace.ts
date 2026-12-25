// Keeps the picture smooth: when frames take too long it lowers the sharpness, and carefully raises it again later.
// Only sums. Whoever changes the sharpness must draw again in the same moment, or one frame is blank.
/**
 * Says for every frame of the screen whether to draw it, so that no more than `rate` are drawn in a second. For phones: a
 * screen may show 120, and drawing them all only warms the phone and empties it.
 */
export function atMost(rate: number): (time: number) => boolean {
  const step = 1000 / rate, early = 3; // ms: a frame never comes exactly on time
  let next = 0;
  return (time) => {
    if (time < next - early) return false;
    next = Math.max(next + step, time + step - early);
    return true;
  };
}

/**
 * A new portrait takes a tenth of a second on a phone, and lists ask for many at once. This lets one through at a time, with
 * a rest between them, and none while `busy`. Whoever gets null asks again, as with any picture that is not ready.
 */
export function oneAtATime(draw: (id: string, pixels: number) => string | null, rest: number, busy: () => boolean, clock: () => number = () => performance.now()) {
  const drawn = new Set<string>(); // these are kept by the stage and cost nothing
  let next = 0;
  return (id: string, pixels: number): string | null => {
    const key = `${id}/${pixels}`;
    if (!drawn.has(key) && (busy() || clock() < next)) return null;
    const began = clock(), picture = draw(id, pixels);
    if (clock() - began > 8) next = clock() + rest; // it had to be drawn
    if (picture) drawn.add(key);
    return picture;
  };
}

export class Pace {
  sharpness: number; // pixels drawn for each pixel of the layout
  #most: number;
  #least: number;
  #times: number[] = [];
  #calm = 0; // seconds without trouble
  /** Something else to give up first, before any sharpness. True if there was something. */
  giveUpFirst: () => boolean = () => false;
  #raised = false; // the last change was a try with more sharpness
  #patience = 20; // seconds of calm before it tries more; longer after every failed try

  constructor(most: number, least = 0.75) {
    this.#most = most;
    this.#least = Math.min(least, most);
    this.sharpness = most;
  }
  /** Tell it how long each frame took, in seconds. True if the sharpness has changed. */
  frame(seconds: number): boolean {
    if (seconds > 0.25) return false; // a hidden page, or the browser was busy elsewhere
    this.#times.push(seconds);
    if (this.#times.length < 45) return false;
    // The middle one: a single slow frame says nothing.
    const usual = this.#times.sort((a, b) => a - b)[22];
    const time = this.#times.reduce((a, b) => a + b, 0);
    this.#times = [];
    if (usual > 1 / 42 && this.giveUpFirst()) return false;
    if (usual > 1 / 42 && this.sharpness > this.#least) {
      if (this.#raised) this.#patience = Math.min(600, this.#patience * 2);
      this.#raised = false;
      this.#calm = 0;
      this.sharpness = Math.max(this.#least, this.sharpness * 0.84);
      return true;
    }
    this.#calm = usual < 1 / 52 ? this.#calm + time : 0;
    if (this.#calm < this.#patience || this.sharpness >= this.#most) return false;
    this.#calm = 0;
    this.#raised = true;
    this.sharpness = Math.min(this.#most, this.sharpness * 1.12);
    return true;
  }
}
