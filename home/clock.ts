// The server's clock, as this page knows it. It is set by every `welcome`. In between it runs on the browser's own
// stopwatch, which never jumps when somebody changes the time on the PC.
export class Clock {
  #ahead: number;
  #hour = 12;
  #hourSet: number;
  #stopwatch: () => number;

  constructor(stopwatch = () => performance.now()) {
    this.#stopwatch = stopwatch;
    this.#ahead = Date.now() - stopwatch();
    this.#hourSet = this.now();
  }
  set(serverTime: number, hour: number): void {
    this.#ahead = serverTime - this.#stopwatch();
    this.#hour = hour;
    this.#hourSet = serverTime;
  }
  /** Milliseconds, as in every message. */
  now(): number {
    return this.#ahead + this.#stopwatch();
  }
  /** The time of day in the home, 0 to 24. */
  hour(): number {
    return (this.#hour + (this.now() - this.#hourSet) / 3_600_000) % 24;
  }
}
