// What a creature does is written as little scripts. `yield 0.4` waits 0.4 seconds (at speed 1), a bare `yield` one tick.
// A script never moves anything by itself: it asks for a pose or a face, and the springs do the rest.
//
// Three scripts can run at the same time, one on each layer. What a higher layer asks for wins:
//   reflex   an answer to the owner's finger. Short, and what lies under it goes on
//   act      what the server wants to be seen
//   mood     over a quiet act, while something is the matter with it: jealous, for one (acts/jealous.ts)
//   idle     small things it does by itself when there is no act
import type { Ask, FaceAsk } from './pose.ts';

export type Script = Generator<number | void, void, void>;

export class Layer {
  ask: Ask = {};
  face: FaceAsk = {};
  #script: Script | null = null;
  #wait = 0;

  get busy(): boolean {
    return !!this.#script;
  }
  start(script: Script | null): void {
    this.#script = script;
    this.#wait = 0;
    this.plain();
  }
  /** Asks for nothing any more. */
  plain(): void {
    this.ask = {};
    this.face = {};
  }
  tick(dt: number): void {
    const running = this.#script;
    if (!running) return;
    this.#wait -= dt;
    // a script may give way to another one while it runs, so look every time whether it is still this one
    for (let n = 0; n < 4 && this.#script === running && this.#wait <= 0; n++) {
      const step = running.next();
      if (this.#script !== running) return;
      if (step.done) return this.start(null);
      if (typeof step.value !== 'number') return;
      this.#wait += step.value;
    }
  }
  /** For scripts: ask for more, or stop asking for some of it. */
  wants(more: Ask): void {
    Object.assign(this.ask, more);
  }
  looks(more: FaceAsk): void {
    Object.assign(this.face, more);
  }
  drop(...names: (keyof Ask)[]): void {
    for (const n of names) delete this.ask[n];
  }
}
