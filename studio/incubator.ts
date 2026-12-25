// Keeps finished eggs in store, in the background: three before the first day, then always one. Whatever goes wrong
// here, the home does not notice; an egg only takes longer.
import fs from 'node:fs';
import path from 'node:path';
import { must } from '../shared/check.ts';
import { CreatureFile } from '../shared/creature.ts';
import type { CreatureRecord } from '../shared/creature.ts';
import { rollStart } from './dice.ts';
import { FIRST, RESERVE } from './limits.ts';
import { Maker } from './maker.ts';
import type { Egg, Tools } from './maker.ts';

const HOUR = 3_600_000;

/**
 * How many should be ready, when so many have been laid in the nest already. `room`: the nest will need one for the home.
 * `shop`: there is a shop, which has one to sell only if it need not be the nest's. The first ones are never for sale.
 */
export const wanted = (given: number, { room = true, shop = false } = {}) =>
  given < FIRST ? (room ? Math.max(RESERVE, FIRST - given) : 0) : (room ? RESERVE : 0) + Number(shop);

/** `given` from the nest, and everybody who lives here (the one in the nest too): a new one should be unlike them. */
export type Home = { given: readonly string[]; residents: readonly CreatureRecord[]; room?: boolean; shop?: boolean };

export class Incubator {
  readonly maker: Maker;
  /** Resolves when it has stopped working for now. For tests and tools; the world need not wait. */
  working: Promise<void> | null = null;
  /** Mistakes since the start, with their times, for the status page. */
  readonly mistakes: { at: number; what: string }[] = [];
  #t: Tools;
  #clock: () => number;
  #roll: () => number;
  #restUntil = 0;
  #failed = 0;
  #eggs: Egg[];

  constructor(tools: Tools, roll: () => number = () => crypto.getRandomValues(new Uint32Array(1))[0]) {
    this.#t = tools;
    this.#clock = tools.clock ?? Date.now;
    this.#roll = roll;
    this.maker = new Maker(tools);
    this.#eggs = this.maker.eggs();
  }
  /** Finished creatures that were not given out yet, the oldest first. Checked again on the way out. */
  shelf(given: readonly string[]): CreatureFile[] {
    const mine = this.#eggs.filter((e) => e.state === 'ready' && e.real === this.#t.model.real && !given.includes(e.creature?.id ?? ''));
    return mine.map((e) => must(CreatureFile, e.creature, `egg ${e.number}`));
  }
  /** Call it about once a minute. Starts working if an egg is missing, and comes back at once. Never throws. */
  tend(home: Home): void {
    if (this.maker.stopping || this.working || this.#clock() < this.#restUntil || this.shelf(home.given).length >= wanted(home.given.length, home)) return;
    this.working = this.#fill(home)
      .then(() => void (this.#failed = 0))
      .catch((error: unknown) => {
        const what = error instanceof Error ? error.message : String(error);
        this.mistakes.push({ at: this.#clock(), what });
        if (this.mistakes.length > 100) this.mistakes.shift();
        this.#t.log?.(what);
        // An hour, then two, four, and at most a day: a fault that stays must not cost money again and again.
        this.#restUntil = this.#clock() + Math.min(24, 2 ** this.#failed++) * HOUR;
      })
      .finally(() => void (this.working = null));
  }
  /** Before the program ends: finishes the step it is busy with, so that no paid answer is lost and no Firefox stays behind. */
  async stop(): Promise<void> {
    this.maker.stopping = true;
    await this.working;
  }
  async #fill(home: Home): Promise<void> {
    const leave = this.#enter();
    try {
      this.#eggs = this.maker.eggs(); // another program may have made some meanwhile
      let givenUp = 0;
      while (this.shelf(home.given).length < wanted(home.given.length, home)) {
        const egg = this.#eggs.find((e) => e.state === 'making' && e.real === this.#t.model.real) ?? this.#lay(home);
        await this.maker.make(egg);
        if (egg.state === 'given-up' && ++givenUp >= 2) throw new Error('two eggs in a row came to nothing');
      }
    } finally {
      leave();
    }
  }
  #lay(home: Home): Egg {
    const residents = [...home.residents, ...this.shelf(home.given).map((c) => c.record)];
    const egg = this.maker.begin(1 + Math.max(0, ...this.#eggs.map((e) => e.number)), rollStart(this.#roll(), this.#eggs.map((e) => e.start)), residents);
    this.#eggs.push(egg);
    return egg;
  }
  /** Only one program at a time makes eggs in this folder, or both could spend the same dollar. */
  #enter(): () => void {
    const file = path.join(this.#t.folder, 'busy');
    try {
      fs.writeFileSync(file, String(process.pid), { flag: 'wx' });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      const pid = Number(fs.readFileSync(file, 'utf8'));
      if (pid !== process.pid && alive(pid)) throw new Error('another program is making eggs in this folder');
      fs.writeFileSync(file, String(process.pid)); // left behind by one that died
    }
    return () => fs.rmSync(file, { force: true });
  }
}
function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}
