// Is a new creature too much like somebody who is here already? A rough look at the records: the eye judges better, but
// this never forgets anybody. Opus is told, and decides.
import type { CreatureRecord } from '../shared/creature.ts';

const TOO_MUCH = 0.7;

/** 0: nothing in common, 1: the same in everything that is seen first. */
export function alike(a: CreatureRecord, b: CreatureRecord): number {
  const same = (x: unknown, y: unknown) => (x === y ? 1 : 0);
  const part = (r: CreatureRecord, key: 'ears' | 'top' | 'back' | 'tail' | 'neck') => r[key]?.kind ?? 'none';
  const parts = (['ears', 'top', 'back', 'tail', 'neck'] as const).reduce((n, key) => n + same(part(a, key), part(b, key)), 0) / 5;
  return (
    0.2 * same(a.body.plan, b.body.plan) + 0.1 * same(String(a.body.shape), String(b.body.shape)) + 0.1 * same(a.skin, b.skin) + 0.3 * (1 - Math.min(1, colourGap(a.colors.main, b.colors.main) / 0.35)) + 0.3 * parts
  );
}
export function tooAlike(record: CreatureRecord, others: readonly CreatureRecord[]): string | null {
  const [worst] = others.map((o) => ({ name: o.name, by: alike(record, o) })).sort((x, y) => y.by - x.by);
  return worst && worst.by >= TOO_MUCH ? worst.name : null;
}
/** 0 to about 1.7: how far apart two colours are, simply in red, green and blue. */
function colourGap(a: string, b: string): number {
  const [x, y] = [a, b].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255));
  return Math.hypot(...x.map((v, i) => v - y[i]));
}
