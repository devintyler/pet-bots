// The row of small portraits, and the card about whoever was tapped. Names, notes and answers come from a model or the
// server, so they are only ever set as plain text.
import type { Stage } from '../shared/drawing.ts';
import type { Eye } from './eye.ts';
import type { Link } from './link.ts';
import type { Room } from './room.ts';

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export class Card {
  #room: Room;
  #eye: Eye;
  #stage: Stage;
  #tell: Link['tell'];
  #id: string | null = null;
  #faces = new Map<string, HTMLButtonElement>();
  #asked = 0;

  constructor({ room, eye, stage, tell }: { room: Room; eye: Eye; stage: Stage; tell: Link['tell'] }) {
    this.#room = room;
    this.#eye = eye;
    this.#stage = stage;
    this.#tell = tell;
    at('close').addEventListener('click', () => this.show(null));
    at('follow').addEventListener('click', () => eye.follow(eye.following === this.#id ? null : this.#id));
    at('what').addEventListener('click', () => this.#ask());
  }
  show(id: string | null): void {
    const who = id ? this.#room.creatures.get(id) : undefined;
    this.#id = who ? id : null;
    at('card').hidden = !who;
    at('card-lines').hidden = true;
    if (!who) return;
    at('card-name').textContent = who.record.name;
    at('card-note').textContent = who.record.note;
    at('what').hidden = this.#room.may !== 'act';
  }
  /** Somebody came or went. */
  refresh(): void {
    const row = at('who');
    for (const [id, button] of this.#faces)
      if (!this.#room.creatures.has(id)) {
        button.remove();
        this.#faces.delete(id);
        if (this.#eye.following === id) this.#eye.follow(null);
        if (this.#id === id) this.show(null);
      }
    for (const [id, { record }] of this.#room.creatures) {
      if (this.#faces.has(id)) continue;
      const button = row.appendChild(document.createElement('button'));
      button.type = 'button';
      button.hidden = this.#room.hatched.has(id); // it would give the name away while the egg still cracks
      button.title = `Go to ${record.name}`;
      button.setAttribute('aria-label', button.title);
      button.textContent = record.name.slice(0, 1); // until its picture is drawn
      button.addEventListener('click', () => {
        const stop = this.#eye.following === id;
        this.#eye.follow(stop ? null : id);
        this.show(stop ? null : id);
      });
      this.#faces.set(id, button);
    }
  }
  /** Every frame: which button is pressed, and portraits that have been drawn by now. */
  update(): void {
    const { following } = this.#eye;
    const press = (e: HTMLElement, on: boolean) => e.getAttribute('aria-pressed') !== String(on) && e.setAttribute('aria-pressed', String(on));
    press(at('follow'), !!this.#id && following === this.#id);
    const now = performance.now();
    const ask = now - this.#asked > 200;
    if (ask) this.#asked = now;
    for (const [id, button] of this.#faces) {
      press(button, following === id);
      if (!ask || button.firstElementChild) continue;
      const picture = this.#stage.portrait(id, 128);
      if (!picture) continue; // for instance, it is still in its egg
      button.hidden = false;
      button.replaceChildren(Object.assign(new Image(), { src: picture, alt: '' }));
    }
  }
  async #ask(): Promise<void> {
    const who = this.#id;
    if (!who) return;
    const { ok, why, lines } = await this.#tell({ kind: 'what-happened', who });
    if (this.#id !== who) return; // somebody else was tapped meanwhile
    const said = ok ? (lines.length ? lines : ['Nothing much. It has been a quiet time.']) : [why ?? 'Nobody can say at the moment.'];
    at('card-lines').replaceChildren(...said.map((line) => Object.assign(document.createElement('li'), { textContent: line })));
    at('card-lines').hidden = false;
  }
}
