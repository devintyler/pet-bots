// What the page keeps, and what the server is willing to keep: nothing but known names with numbers in their bounds.
import { KNOBS, SLIDERS } from './knobs.ts';
import type { Knobs } from './knobs.ts';
import { REMOVABLE } from './voice.ts';
import type { Removed } from './voice.ts';

export type Saved = { gone: Removed; creatures: Record<string, Knobs> };

export function understood(data: unknown): Saved | null {
  const { gone, creatures } = (data ?? {}) as { gone?: Record<string, unknown>; creatures?: Record<string, Record<string, unknown>> };
  const plain = (x: unknown): x is object => !!x && typeof x === 'object' && !Array.isArray(x);
  if (!plain(gone) || !plain(creatures) || Object.keys(creatures).length > 100) return null;
  const off = {} as Removed;
  for (const k of Object.keys(REMOVABLE) as (keyof Removed)[]) {
    if (typeof gone[k] !== 'boolean') return null;
    off[k] = gone[k] as boolean;
  }
  const all: Record<string, Knobs> = {};
  for (const [who, knobs] of Object.entries(creatures)) {
    if (!/^(game|example):[\w-]{1,60}$/.test(who) || !plain(knobs)) return null;
    const out = {} as Knobs;
    for (const k of KNOBS) {
      const n = (knobs as Record<string, unknown>)[k];
      if (typeof n !== 'number' || !(n >= SLIDERS[k].min && n <= SLIDERS[k].max)) return null;
      out[k] = n;
    }
    all[who] = out;
  }
  return { gone: off, creatures: all };
}
