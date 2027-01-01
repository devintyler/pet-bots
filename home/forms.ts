// Forms on the page: the question when somebody has come out of its second egg, the wardrobe on its card, and the egg while it is
// in there, with a round button among the portraits so that nobody seems to be lost. Names and notes are only ever plain text.
import type { CreatureRecord } from '../shared/creature.ts';
import type { Stage } from '../shared/drawing.ts';
import type { Wardrobe } from '../shared/forms.ts';
import type { Clock } from './clock.ts';
import type { Eye } from './eye.ts';
import { aboutEgg, asksToKeep, formName, whoChose } from './forms-words.ts';
import type { Link } from './link.ts';
import type { Room } from './room.ts';
import { face } from './ui/face-row.ts';

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const PIXELS = 256;
const REST = 90; // ms between two pictures

type Parts = { room: Room; eye: Eye; stage: Stage; clock: Clock; tell: Link['tell']; opens: () => void }; // opens: whatever else is open there goes away

export class Forms {
  #p: Parts;
  #card: string | null = null; // whose card is open
  #chosen: string | null = null; // the form that was tapped in its wardrobe
  #egg: string | null = null; // the egg whose card is open
  #asks: string | null = null; // whom the open question is about
  #later = new Set<string>(); // forms that shall be decided on later
  #eggs = new Map<string, HTMLButtonElement>();
  #pictures: { box: HTMLElement; record: CreatureRecord }[] = [];
  #drawn = '';
  #asked = 0;
  #next = 0; // when the next picture may be drawn

  constructor(parts: Parts) {
    this.#p = parts;
    at('changed-keep').addEventListener('click', () => this.#answer(true));
    at('changed-back').addEventListener('click', () => this.#answer(false));
    at('changed-later').addEventListener('click', () => this.#decideLater());
    at('egg-close').addEventListener('click', () => this.showEgg(null));
    at('form-wear').addEventListener('click', () => this.#wear(this.#chosen ?? undefined));
    at('form-itself').addEventListener('click', () => this.#wear(undefined));
    at('form-ask').addEventListener('click', () => {
      this.#later.clear();
      this.refresh();
    });
  }

  /** The card of this one is open now, or none. */
  forCard(id: string | null): void {
    this.#card = id;
    this.#chosen = null;
    this.#drawn = '';
    if (id) this.showEgg(null);
    this.refresh();
  }
  /** Somebody or something has changed. Called often, so only what looks different is drawn again. */
  refresh(): void {
    this.#eggButtons();
    this.#question();
    this.#wardrobe();
    if (this.#egg) this.#eggCard();
  }
  /**
   * Every frame: one picture at most, and a rest after it, because each takes a moment. Only what can be seen: the wardrobe is filled
   * whenever a card opens, and drawing it all behind its closed door held up the home just then (I79).
   */
  update(): void {
    if (this.#pictures.length && performance.now() >= this.#next) {
      this.#next = performance.now() + REST;
      this.#pictures = this.#pictures.filter((x) => x.box.isConnected);
      const next = this.#pictures.find((x) => x.box.offsetParent);
      if (next) {
        this.#pictures.splice(this.#pictures.indexOf(next), 1);
        const src = this.#p.stage.figure(next.record, PIXELS);
        if (src) next.box.replaceChildren(Object.assign(new Image(), { src, alt: '' }));
      }
    }
    if (performance.now() - this.#asked < 300) return;
    this.#asked = performance.now();
    for (const [id, button] of this.#eggs) {
      if (button.querySelector('img')) continue;
      const src = this.#p.stage.portrait(id, 128);
      if (src) face(button, this.#p.room.eggs.get(id)?.of?.name ?? '', src);
    }
    if (this.#egg) this.#eggCard(); // the time goes on
  }
  #picture(record: CreatureRecord): HTMLElement {
    const box = Object.assign(document.createElement('span'), { className: 'figure' });
    this.#pictures.push({ box, record });
    return box;
  }

  // ---- the question ----------------------------------------------------------------------------------------------------

  #question(): void {
    const { room } = this.#p;
    const w = room.may === 'act' ? [...room.wardrobes.values()].find((x) => x.asks && !this.#later.has(x.asks) && room.creatures.has(x.who)) : undefined;
    const who = w?.who ?? null;
    if (who === this.#asks) return;
    this.#asks = who;
    at('changed').hidden = !w;
    if (!w) return;
    const now = w.forms.find((f) => f.id === w.asks)!, before = w.forms.find((f) => f.id === w.before) ?? w.forms[0];
    at('changed-text').textContent = asksToKeep(now.record.name);
    at('changed-note').textContent = now.record.note;
    at('changed-before').replaceChildren(this.#picture(before.record));
    at('changed-now').replaceChildren(this.#picture(now.record));
    at('changed-why').textContent = '';
  }
  async #answer(keep: boolean): Promise<void> {
    const who = this.#asks;
    if (!who) return;
    const { ok, why } = await this.#p.tell({ kind: 'answer-form', who, keep });
    if (this.#asks !== who) return;
    if (!ok) return void (at('changed-why').textContent = why ?? 'That did not work.');
    this.#p.eye.follow(who); // to see what it makes of it
  }
  #decideLater(): void {
    const w = this.#asks && this.#p.room.wardrobes.get(this.#asks);
    if (w && w.asks) this.#later.add(w.asks);
    this.#drawn = '';
    this.refresh();
  }

  // ---- the wardrobe ----------------------------------------------------------------------------------------------------

  #wardrobe(): void {
    const { room, clock } = this.#p, w: Wardrobe | undefined = this.#card ? room.wardrobes.get(this.#card) : undefined, owner = room.may === 'act';
    const hidden = !w || w.forms.length < 2 || !at('goodbye').hidden;
    at('card-forms').hidden = hidden;
    if (hidden) return;
    const chosen = w.forms.find((f) => f.id === this.#chosen) ?? w.forms.find((f) => f.id === w.wears)!;
    const now = JSON.stringify([w, this.#chosen, owner, [...this.#later]]);
    if (now === this.#drawn) return;
    this.#drawn = now;
    at('forms-row').replaceChildren(...w.forms.map((f) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.title = formName(f);
      button.setAttribute('aria-label', `${button.title}${f.id === w.wears ? ', which it wears now' : ''}`);
      button.setAttribute('aria-pressed', String(f === chosen));
      button.classList.toggle('worn', f.id === w.wears);
      button.dataset.b = 'item';
      button.append(this.#picture(f.record));
      button.addEventListener('click', () => {
        this.#chosen = f.id;
        this.#wardrobe();
      });
      return button;
    }));
    const worn = chosen.id === w.wears;
    at('form-name').textContent = formName(chosen);
    at('form-note').textContent = worn ? '' : chosen.record.note; // what it wears now is told at the top of the card
    at('form-says').textContent = worn ? whoChose(w, clock.now()) : '';
    at('form-wear').hidden = !owner || worn;
    at('form-itself').hidden = !owner || !worn || w.by !== 'owner';
    at('form-ask').hidden = !owner || !w.asks || !this.#later.has(w.asks);
  }
  async #wear(form: string | undefined): Promise<void> {
    const who = this.#card;
    if (!who) return;
    const { ok, why } = await this.#p.tell({ kind: 'wear', who, ...(form && { form }) });
    if (this.#card !== who) return;
    if (!ok) return void (at('form-says').textContent = why ?? 'That did not work.');
    this.#chosen = null;
    this.#p.eye.follow(who);
  }

  // ---- in there --------------------------------------------------------------------------------------------------------

  #eggButtons(): void {
    const { room } = this.#p, row = at('who');
    for (const [id, button] of this.#eggs)
      if (!room.eggs.has(id)) {
        button.remove();
        this.#eggs.delete(id);
        if (this.#egg === id) this.showEgg(null);
      }
    for (const [id, egg] of room.eggs) {
      if (!egg.of) continue;
      let button = this.#eggs.get(id);
      if (!button) {
        button = row.appendChild(Object.assign(document.createElement('button'), { type: 'button', className: 'in-egg' }));
        face(button, egg.of.name);
        button.addEventListener('click', () => this.goTo(id));
        this.#eggs.set(id, button);
      }
      button.title = `${egg.of.name}, in its second egg`;
      button.setAttribute('aria-label', button.title);
      button.classList.toggle('ready', egg.ready);
    }
  }
  /** To this egg, and what there is to say about it. */
  goTo(id: string): void {
    const where = this.#p.stage.where(id);
    this.#p.eye.follow(null);
    if (where) this.#p.eye.show(where.middle.x, where.middle.y + 0.35, this.#p.eye.close);
    this.showEgg(id);
  }
  showEgg(id: string | null): void {
    this.#egg = id && this.#p.room.eggs.get(id)?.of ? id : null;
    at('egg').hidden = !this.#egg;
    if (!this.#egg) return;
    at('egg').dataset.egg = id!; // whose picture the grown form shows (ui/pop-ups.ts)
    this.#p.opens();
    this.#eggCard();
  }
  #eggCard(): void {
    const { room, clock } = this.#p, egg = room.eggs.get(this.#egg ?? '');
    if (!egg?.of) return this.showEgg(null);
    const text = aboutEgg(egg, clock.now(), room.may === 'act');
    if (at('egg-text').textContent === text) return;
    at('egg-name').textContent = egg.of.name;
    at('egg-text').textContent = text;
  }
}
