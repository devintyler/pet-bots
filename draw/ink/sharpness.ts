// When a machine cannot keep up, draw fewer pixels, not fewer pictures. This only does the thinking: it says which
// sharpness to use, and the page sets it.
//
// THE BLANK PICTURE: setting a new size empties the canvas. If the page then waits for the next frame, one frame is
// blank. So ask first, set the size, and draw in the same go:
//
//   if (sharpness.watch(seconds)) resize(sharpness.now);
//   draw();
export class Sharpness {
  now: number;
  readonly #least: number;
  readonly #wanted: number;
  #speed = 60;
  #slowFor = 0;

  constructor(start: number, { least = 0.75, framesPerSecond = 42 } = {}) {
    this.now = start;
    this.#least = Math.min(least, start);
    this.#wanted = framesPerSecond;
  }
  /** The measured pictures per second, smoothed. */
  get speed(): number {
    return this.#speed;
  }
  /** Call it once for every picture with the seconds since the last one. True: `now` has changed. */
  watch(seconds: number): boolean {
    if (seconds <= 0 || seconds > 0.5) return false; // the page was hidden
    this.#speed += (1 / seconds - this.#speed) * 0.05;
    this.#slowFor = this.#speed < this.#wanted ? this.#slowFor + seconds : 0;
    if (this.#slowFor < 2.5 || this.now <= this.#least) return false;
    this.now = Math.max(this.#least, this.now * 0.8);
    this.#slowFor = 0;
    this.#speed = 60;
    return true;
  }
}
