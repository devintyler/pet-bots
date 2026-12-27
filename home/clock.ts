// The server's clock, as this page knows it. It is set by every `welcome`. In between it runs on the browser's own
// stopwatch, which never jumps when somebody changes the time on the PC.
const EARLY = 250; // AHEAD in world/server.ts

export class Clock {
  #lately: { at: number; ahead: number }[] = [];
  #ahead: number;
  #hour = 12;
  #hourSet: number;
  #stopwatch: () => number;
  // A kept moment can be watched faster: from `since` on, a second of the stopwatch is `rate` seconds here.
  #rate = 1;
  #since = 0;

  constructor(stopwatch = () => performance.now()) {
    this.#stopwatch = stopwatch;
    this.#ahead = Date.now() - stopwatch();
    this.#hourSet = this.now();
  }
  set(serverTime: number, hour: number): void {
    this.#lately = [];
    this.#since = this.#stopwatch();
    this.#ahead = serverTime - this.#since;
    this.#hour = hour;
    this.#hourSet = serverTime;
  }
  /**
   * Keeps in step while the page stays open for days: two clocks never run equally fast. The world tells its news up to
   * EARLY before they happen, so the newest of the last while says how late it is there. Small differences do not matter.
   */
  heard(when: number): void {
    const now = this.#stopwatch(), ahead = when - EARLY - now;
    this.#lately = this.#lately.filter((l) => now - l.at < 20_000);
    this.#lately.push({ at: now, ahead });
    if (now - this.#lately[0].at < 8000) return; // too little to go by
    const wrong = Math.max(...this.#lately.map((l) => l.ahead)) - this.#ahead;
    if (Math.abs(wrong) < 120) return;
    this.#ahead += Math.abs(wrong) > 3000 ? wrong : wrong * 0.1; // little by little: nobody should see it
    if (Math.abs(wrong) > 3000) this.#lately = [];
  }
  /** Runs so much behind from now on: a kept moment that holds its first picture still has to begin on time after it. */
  behind(ms: number): void {
    this.#ahead -= ms;
  }
  /** So many times as fast from now on. The next `set` keeps it. */
  speed(rate: number): void {
    const s = this.#stopwatch();
    this.#ahead += (this.#rate - 1) * (s - this.#since);
    [this.#rate, this.#since] = [rate, s];
  }
  /** Milliseconds, as in every message. */
  now(): number {
    const s = this.#stopwatch();
    return this.#ahead + s + (this.#rate - 1) * (s - this.#since);
  }
  /** The time of day in the home, 0 to 24. */
  hour(): number {
    return (this.#hour + (this.now() - this.#hourSet) / 3_600_000) % 24;
  }
}
