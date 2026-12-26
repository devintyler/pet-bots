// The line at the bottom that says what is going on, while a scene plays (news `scene`). What it says comes from the server.
import type { Act, SceneNow } from '../shared/messages.ts';

const FIRST_BEAT = 2500; // ms after a scene has begun by which it is said, also if no act of theirs has been seen
const LINGERS = 2000; // ms after the scene is over
const LOST = 60_000; // ms after its expected end at which it goes, should the news that it is over never come

export class Caption {
  #scene: SceneNow | null = null;
  #from = 0;
  #until = 0;

  /** A scene begins; `playing`: it had begun before this page saw it. */
  scene(scene: SceneNow, now: number, playing = false): void {
    this.#scene = scene;
    this.#from = playing ? now : now + FIRST_BEAT;
    this.#until = Math.max(now, scene.ends) + LOST;
  }
  act(act: Act): void {
    if (this.#scene?.cast.includes(act.who)) this.#from = Math.min(this.#from, act.starts);
  }
  over(scene: number, now: number): void {
    if (this.#scene?.scene === scene) this.#until = Math.min(this.#until, now + LINGERS);
  }
  clear(): void {
    this.#scene = null;
  }
  /** What is to be read now: only about the part of the place that is shown, and only if the owner wants it. */
  line(now: number, area: string, on: boolean): string | null {
    const s = this.#scene;
    if (!s || !on || now < this.#from || now >= this.#until || (s.area && s.area !== area)) return null;
    return s.upto ?? null;
  }
}
