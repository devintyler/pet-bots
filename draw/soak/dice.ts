// Creatures rolled with dice, for the soak test only. They reach corners that nobody would think of. They are never shown
// to anybody: the owner sees only creatures that somebody has looked at first.
import { must } from '../../shared/check.ts';
import * as W from '../../shared/creature.ts';
import type { CreatureRecord } from '../../shared/creature.ts';
import { randomFrom } from '../ink/maths.ts';

export function roll(seed: number): CreatureRecord {
  const r = randomFrom(seed * 7919 + 13);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(r() * list.length)],
    num = (least: number, most: number) => least + (most - least) * r(),
    chance = (p: number) => r() < p,
    color = () => `#${Array.from({ length: 6 }, () => pick([...'0123456789abcdef'])).join('')}`;
  const part = <T extends string>(p: number, words: readonly T[]) => (chance(p) ? { kind: pick(words), size: num(0.5, 1.5), ...(chance(0.3) ? { color: color() } : {}) } : undefined);
  const outline = () => (chance(0.8) ? pick(W.SHAPES) : Array.from({ length: 3 + Math.floor(r() * 7) }, () => num(0.08, 1.4)));
  return must(
    W.CreatureRecord,
    {
      name: `Dice ${seed}`,
      note: 'Rolled, not dreamt up.',
      body: { plan: pick(W.PLANS), shape: outline(), tall: num(0.6, 1.7), size: num(0.72, 1.3) },
      head: { shape: outline(), size: num(0.7, 1.3) },
      skin: pick(W.SKINS),
      colors: { main: color(), second: color(), accent: color(), ...(chance(0.3) ? { fade: color(), paws: color(), hands: color() } : {}) },
      pattern: Array.from({ length: Math.floor(r() * 3) }, () => ({ kind: pick(W.PATTERNS), color: color(), scale: num(0.5, 2.2) })),
      eyes: { kind: pick(W.EYES), count: 1 + Math.floor(r() * 3), size: num(0.6, 1.5), spread: num(0.6, 1.5), height: num(-1, 1), tall: num(0.75, 1.4), pupil: pick(W.PUPILS), sleepy: chance(0.3) ? r() : 0, follow: pick(['face', 'pupils'] as const) },
      mouth: pick(W.MOUTHS), nose: pick(W.NOSES), muzzle: chance(0.3), cheeks: pick(W.CHEEKS),
      ears: part(0.8, W.EARS), top: part(0.6, W.TOPS), back: part(0.4, W.BACKS), tail: part(0.7, W.TAILS), neck: part(0.3, W.NECKS), heart: part(0.3, W.HEARTS) && { kind: pick(W.HEARTS) },
      arms: pick(W.ARMS), armLength: num(0.7, 1.7), legs: pick(W.LEGS), legLength: num(0.6, 1.8),
      own: Array.from({ length: chance(0.6) ? Math.floor(r() * 5) : 0 }, () => ({
        on: pick(['head', 'body', 'face'] as const), at: num(-180, 180), len: num(0.12, 2.4), widths: Array.from({ length: 2 + Math.floor(r() * 8) }, () => num(0, 0.8)),
        curl: num(-600, 600), count: 1 + Math.floor(r() * 4), spread: num(4, 340), both: chance(0.4), behind: chance(0.5), mat: pick(W.SURFACES),
        tip: pick(['round', 'point', 'ball', 'star', 'diamond', 'heart'] as const), wobble: r(),
      })),
      moves: { weight: r(), bounce: r(), tempo: r(), gait: pick(W.GAITS) },
      mind: { bold: r(), cheer: r(), curious: r() },
    },
    `dice ${seed}`,
  );
}
