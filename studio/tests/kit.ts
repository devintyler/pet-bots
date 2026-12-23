// What the tests share: a studio that draws nothing, a clock that is moved by hand, and a folder that goes away again.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { TestContext } from 'node:test';
import type { CreatureRecord } from '../../shared/creature.ts';
import { startingSettings } from '../../shared/settings.ts';
import type { Settings } from '../../shared/settings.ts';
import { FilePurse } from '../money.ts';
import type { Studio } from '../studio.ts';

export const NOON = new Date(2026, 11, 23, 12).getTime();

export function folder(t: TestContext): string {
  const made = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-test-'));
  t.after(() => fs.rmSync(made, { recursive: true, force: true }));
  return made;
}
/** Finds a problem in the pictures whose numbers are named, counted from 1. */
export class BlankStudio implements Studio {
  readonly drawn: CreatureRecord[] = [];
  readonly faulty: number[];
  constructor(...faulty: number[]) {
    this.faulty = faulty;
  }
  async draw(record: CreatureRecord) {
    this.drawn.push(structuredClone(record));
    return { png: Buffer.from(`picture ${this.drawn.length}`), problems: this.faulty.includes(this.drawn.length) ? ['resting: the tail still swings'] : [] };
  }
}
export function desk(t: TestContext, change: Partial<Settings['money']> = {}) {
  const money = { ...startingSettings().money, ...change },
    time = { now: NOON },
    dir = folder(t);
  const purse = new FilePurse(path.join(dir, 'spending.jsonl'), () => money, { clock: () => time.now });
  return { money, time, dir, purse, tools: { folder: dir, purse, clock: () => time.now, wait: async () => {} } };
}
