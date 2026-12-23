// How alike two scenes are, and which of several is the least like the last ones. Only the shape counts: who does what
// to whom, in which order, and how it starts and ends. Words are not compared.
import type { Beat, Scene } from '../shared/scene.ts';

const key = (b: Beat) => `${b.do} ${b.to ?? b.about ?? ''}`;
function shape({ beats }: Scene): Map<string, number> {
  const out = new Map<string, number>();
  const add = (what: string, weight: number) => out.set(what, Math.max(weight, out.get(what) ?? 0));
  beats.forEach((b, i) => {
    add(`${b.who} ${key(b)}`, 1);
    if (i) add(`${beats[i - 1].do} > ${b.do}`, 1); // the order, whoever does it
  });
  for (const b of beats.slice(0, 2)) add(`start ${key(b)}`, 2);
  for (const b of beats.slice(-2)) add(`end ${b.do}`, 2);
  return out;
}
/** 0: nothing in common. 1: the same scene. */
export function likeness(a: Scene, b: Scene): number {
  const x = shape(a), y = shape(b);
  let both = 0, all = 0;
  for (const what of new Set([...x.keys(), ...y.keys()])) {
    const p = x.get(what) ?? 0, q = y.get(what) ?? 0;
    both += Math.min(p, q);
    all += Math.max(p, q);
  }
  return all ? both / all : 1;
}
/** `lately` with the latest last. Something from an hour ago counts more than something from yesterday. */
export function stale(scene: Scene, lately: Scene[]): number {
  return Math.max(0, ...lately.map((old, i) => likeness(scene, old) * 0.97 ** (lately.length - 1 - i)));
}
export function freshest<T extends { scene: Scene }>(offered: T[], lately: Scene[]): T {
  return offered.map((o) => ({ o, how: stale(o.scene, lately) })).sort((a, b) => a.how - b.how)[0].o;
}
