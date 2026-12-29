// The names on the rooms in the old tree: plain labels over the picture, moved only when they have moved, written only when
// they change. They belong to the tree: whoever leaves it, by whatever way, must see them go (`hide`), so that is asked of
// them on every frame outside it, and not only on the way out by the door.
export type Tag = { text: string; at: { x: number; y: number; above: boolean } | null };

export class NameTags {
  #tags: HTMLElement[] = [];
  #parent: () => HTMLElement;
  #make: () => HTMLElement;
  constructor(parent: () => HTMLElement, make: () => HTMLElement = () => Object.assign(document.createElement('span'), { className: 'tree-name' })) {
    this.#parent = parent;
    this.#make = make;
  }
  /** One tag for each room: its text and where it is on the screen, or null for one not to be shown now. */
  show(tags: readonly Tag[]): void {
    while (this.#tags.length < tags.length) {
      const tag = this.#make();
      this.#parent().append(tag);
      this.#tags.push(tag);
    }
    this.#tags.forEach((tag, k) => {
      const { text = '', at = null } = tags[k] ?? {};
      const shown = !!text && !!at;
      if (tag.hidden !== !shown) tag.hidden = !shown;
      if (!shown) return;
      if (tag.textContent !== text) tag.textContent = text;
      const place = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, ${at.above ? '-100%' : '0'})`;
      if (tag.style.transform !== place) tag.style.transform = place;
    });
  }
  /** None shown: outside the tree. */
  hide(): void {
    for (const tag of this.#tags) if (!tag.hidden) tag.hidden = true;
  }
}
