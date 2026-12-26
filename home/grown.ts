// The card for somebody who has grown: how it was, how it is now, and a few words. It opens from its picture among what is
// new (together.ts).
import type { CreatureRecord } from '../shared/creature.ts';
import type { Stage } from '../shared/drawing.ts';
import { changes } from '../shared/grown.ts';
import type { Together } from '../shared/together.ts';
import { SEEN, grownLine, grownTitle } from './grown-words.ts';

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const PIXELS = 256;

type Parts = { stage: Stage; name: (id: string) => string | undefined; opens: () => void }; // opens: whatever else is open there goes away

export class Grown {
  #p: Parts;
  #pictures: { box: HTMLElement; record: CreatureRecord }[] = [];

  constructor(parts: Parts) {
    this.#p = parts;
    at('grown-close').addEventListener('click', () => this.show(null));
    addEventListener('keydown', (e) => e.key === 'Escape' && this.show(null));
  }
  show(found: Together['found'][number] | null): void {
    this.#pictures = [];
    at('grown').hidden = !found?.grown;
    if (!found?.grown) return;
    this.#p.opens();
    const { was, now, friend } = found.grown, what = changes(was, now), name = friend && this.#p.name(friend);
    at('grown-title').textContent = grownTitle(now.name);
    at('grown-list').replaceChildren(...what.map((c) => Object.assign(document.createElement('li'), { textContent: grownLine(c, name) })));
    const look = what.some((c) => SEEN.has(c.what));
    at('grown-was').hidden = at('grown-arrow').hidden = !look;
    // Each picture fills its box, so the smaller one is made smaller again.
    at('grown-before').style.scale = String(Math.min(1, was.body.size / now.body.size));
    this.#picture('grown-before', was);
    this.#picture('grown-now', now);
  }
  #picture(id: string, record: CreatureRecord): void {
    at(id).replaceChildren();
    this.#pictures.push({ box: at(id), record });
  }
  /** Every frame: one picture at most, because each takes a moment. */
  update(): void {
    const next = this.#pictures[0];
    if (!next) return;
    const src = this.#p.stage.figure(next.record, PIXELS);
    if (!src) return;
    this.#pictures.shift();
    next.box.replaceChildren(Object.assign(new Image(), { src, alt: '' }));
  }
}
