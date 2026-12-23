// The finished eggs in a folder, for the nest. Handing them out needs no model and costs nothing, so the home can use them
// also when it was started without paid calls. Making new ones is the incubator's work.
import fs from 'node:fs';
import path from 'node:path';
import { check } from '../shared/check.ts';
import { CreatureFile } from '../shared/creature.ts';
import type { Egg } from './maker.ts';

const LOOK_AGAIN = 60_000;

export class Shelf {
  #folder: string;
  #clock: () => number;
  #lookedAt = -Infinity;
  #ready: CreatureFile[] = [];
  constructor(folder: string, clock: () => number = Date.now) {
    this.#folder = folder;
    this.#clock = clock;
  }
  /** Finished creatures that were not given out yet, the oldest first. Never throws, and never says who they are. */
  ready(given: readonly string[]): CreatureFile[] {
    const now = this.#clock();
    if (now - this.#lookedAt >= LOOK_AGAIN) {
      this.#lookedAt = now; // at most once a minute: the world asks ten times a second
      this.#ready = this.#read();
    }
    return this.#ready.filter((c) => !given.includes(c.id));
  }
  #read(): CreatureFile[] {
    if (!fs.existsSync(this.#folder)) return [];
    return fs.readdirSync(this.#folder).filter((f) => /^egg-\d+\.json$/.test(f)).sort().flatMap((file) => {
      try {
        const egg = JSON.parse(fs.readFileSync(path.join(this.#folder, file), 'utf8')) as Egg;
        if (egg.state !== 'ready' || egg.real !== true) return []; // what a pretend model made never comes into the home
        const creature = check(CreatureFile, egg.creature);
        if (creature.ok) return [creature.value];
      } catch {}
      console.error(`${file} cannot be read, and stays on the shelf`);
      return [];
    });
  }
}
