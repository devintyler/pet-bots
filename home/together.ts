// What the owner sees of friendships and belongings: the panel with the hearts, their own basket, the card about a thing,
// and the row of what is new. Pictures first, and only a few words. Names and notes are only ever set as plain text.
import type { Stage } from '../shared/drawing.ts';
import type { Taste } from '../shared/item.ts';
import type { ThingNow } from '../shared/messages.ts';
import { DREAM, EARNED_HEARTS, OWNER, PAIR_HEARTS, YOUR_HEARTS } from '../shared/together.ts';
import { SHOP } from '../shared/shop.ts';
import { SHELF } from '../shared/furniture.ts';
import type { Together } from '../shared/together.ts';
import { groundAt } from '../shared/place.ts';
import type { Eye } from './eye.ts';
import type { Link } from './link.ts';
import type { Room } from './room.ts';
import { fly } from './ui/fly.ts';
import type { ThingPane } from './ui/thing-pane.ts';
import type { LookName } from './ui/themes.ts';

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
}
const HEART = 'M12 20.500C5 15 2.5 11.5 2.5 8a4.7 4.7 0 0 1 9.5-1.500A4.7 4.7 0 0 1 21.5 8c0 3.5-2.5 7-9.5 12.500z';
const SPROUT = '<svg class="sprout" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22V11" fill="none" stroke="#1e3b3a" stroke-width="2.4" stroke-linecap="round"/><path d="M12 12C11 6 7 4 2.500 4.500C3 10 7 12.500 12 12z M12 10c0-5 4-8 9.500-7.500C21 8 17 11 12 10z" fill="#8fb95a" stroke="#1e3b3a" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const EYES = '<circle cx="24" cy="29" r="3.2"/><circle cx="40" cy="29" r="3.2"/><path d="M25 39c4 4 10 4 14 0" fill="none" stroke="#1e3b3a" stroke-width="2.5" stroke-linecap="round"/>';

/** What the card says of food. Who likes what has to be found out. */
const TASTE_WORDS: Record<Taste, string> = { sweet: 'To eat. It smells sweet.', fresh: 'To eat. It smells fresh.', warm: 'To eat, while it is warm. It stays warm.', strange: 'To eat, for whoever dares. It smells strange.' };
/**
 * Hearts, of which so many are filled, and a part of the next. Between two creatures five in a row. With you (`top` YOUR_HEARTS):
 * nine that are earned and, last, the golden outline of the tenth, in two rows of five, so that it stays small enough for a narrow phone.
 */
export function hearts(has: number, top = PAIR_HEARTS): HTMLElement {
  const you = top === YOUR_HEARTS, row = make('span', you ? 'hearts you' : 'hearts');
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', you ? `${Math.min(has, EARNED_HEARTS)} of ${EARNED_HEARTS} hearts${has >= YOUR_HEARTS ? ', and the golden one' : ''}` : `${has} of ${top} hearts`);
  // Our own drawing and numbers, so this may be HTML.
  row.innerHTML = Array.from({ length: top }, (_, i) => {
    const part = Math.max(0, Math.min(1, has - i)), golden = you && i === EARNED_HEARTS;
    return `<svg viewBox="0 0 24 24"${golden ? ' class="golden"' : ''}><path d="${HEART}" class="empty"/>${part ? `<path d="${HEART}" class="filled"${part < 1 ? ` style="clip-path: inset(0 ${Math.round((1 - part) * 100)}% 0 0)"` : ''}/>` : ''}<path d="${HEART}" class="line"/></svg>`;
  }).join('');
  return row;
}

/**
 * Its hearts with you as a small ladder (the card, section 5): three rows of three, each row ending in a big heart (3, 6, 9, the
 * hearts that bring something), the one being filled part-filled, and beside the last row the golden tenth, an outline until it
 * is given. `small`: for the hearts panel.
 */
export function ladder(has: number, small = false): HTMLElement {
  const box = make('span', small ? 'ladder tiny' : 'ladder');
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `${Math.min(has, EARNED_HEARTS)} of ${EARNED_HEARTS} hearts${has >= YOUR_HEARTS ? ', and the golden one' : ''}`);
  const one = (i: number) => {
    const part = Math.max(0, Math.min(1, has - i)), golden = i === EARNED_HEARTS, big = (i + 1) % 3 === 0 && !golden;
    const cls = [golden ? 'golden' : '', big ? 'big' : '', part > 0 && part < 1 ? 'filling' : ''].filter(Boolean).join(' ');
    return `<svg viewBox="0 0 24 24"${cls ? ` class="${cls}"` : ''}><path d="${HEART}" class="empty"/>${part ? `<path d="${HEART}" class="filled"${part < 1 ? ` style="clip-path: inset(${Math.round((1 - part) * 100)}% 0 0 0)"` : ''}/>` : ''}<path d="${HEART}" class="line"/></svg>`;
  };
  // Our own drawing and numbers, so this may be HTML. Rows from the top: 1 2 3 / 4 5 6 / 7 8 9, the golden one after the last.
  box.innerHTML = [0, 1, 2].map((row) => `<span class="rung">${[0, 1, 2].map((k) => one(row * 3 + k)).join('')}${row === 2 ? one(EARNED_HEARTS) : ''}</span>`).join('');
  return box;
}

/**
 * Pictures come from the stage, which may need a moment: until then the first letter stands there. Whoever is an egg just now is shown as
 * that egg (B63), and with its new face when it has come out: so a picture is looked after for as long as it is on the page.
 */
export class Pictures {
  #picture: (id: string) => string | null;
  #open: { box: HTMLElement; id: string; src: string }[] = [];
  #asked = 0;
  /** `picture`: somebody's or something's, or null while there is none. The stage keeps what it has drawn, so asking again is cheap. */
  constructor(picture: (id: string) => string | null) {
    this.#picture = picture;
  }
  of(id: string, name: string): HTMLElement {
    const box = make('span', 'portrait');
    if (id === OWNER) {
      box.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="23" fill="#f8dc9c" stroke="#1e3b3a" stroke-width="2.5"/>${EYES}</svg>`; // you, as they would draw you
      return box;
    }
    box.textContent = name.slice(0, 1);
    this.#open.push({ box, id, src: '' });
    return box;
  }
  /** The picture itself, if there is one by now. */
  find(id: string): string | null {
    return this.#picture(id);
  }
  /** Every frame. */
  update(): void {
    if (!this.#open.length || performance.now() - this.#asked < 150) return;
    this.#asked = performance.now();
    this.#open = this.#open.filter(({ box }) => box.isConnected);
    for (const one of this.#open) {
      const src = this.#picture(one.id);
      if (!src || src === one.src) continue; // none any more: the last one stays
      one.src = src;
      one.box.replaceChildren(Object.assign(new Image(), { src, alt: '' }));
    }
  }
}

/** The buttons in the corner, and the panel that each of them opens. One at a time. */
const PANELS = [['friends', 'hearts'], ['basket-open', 'basket'], ['shop-open', 'shop']] as const;
type Panel = (typeof PANELS)[number][1];
/** The grown form of a panel at the side (ui/hollow.ts, ui/knothole.ts). */
type Grown = { arrange(on: boolean): void; open(look: LookName): void; close(): void };
type Parts = { grown: { shop: Grown; basket: Grown }; look: () => LookName; /** Its form on a wide screen (ui/thing-pane.ts). */ pane: ThingPane; /** The grown forms of the panels, or the small ones of before. */ grownUp: () => boolean; /** There is room for two panels side by side. */ beside: () => boolean; shop: { refresh(): void; choose(id: string): void; chooseFor(id: string, who: string): void; opened(): void }; room: Room; eye: Eye; stage: Stage; tell: Link['tell']; pictures: Pictures; /** The card of a creature goes away. */ closeCard: () => void; sound: (id: string) => void; /** Somebody drags it out. */ take: (id: string, e: PointerEvent, back: () => void) => void; /** The card of somebody who has grown. */ grew: (found: Together['found'][number]) => void; /** Its card, from the hearts panel. */ openCard: (id: string) => void; /** Does this one want the very thing? */ wished: (thing: string, who: string) => boolean; /** Then everything closes, the view goes to it, and only then it is sent. */ gladden: (who: string, send: () => ReturnType<Link['tell']>) => Promise<unknown> };

export class Belongings {
  #p: Parts;
  #thing: string | null = null; // whose card is open
  #wrapped = new Set<string>();
  #sure = false; // asked once whether it should really be thrown away
  #tossed = ''; // this one is being thrown away just now
  #drawn = { hearts: '', basket: '', thing: '', found: '' };
  #back: 'basket' | null = null;
  #allNew = false; // the row of what is new is unfolded

  constructor(parts: Parts) {
    this.#p = parts;
    for (const [button, panel] of PANELS) at(button).addEventListener('click', () => this.#toggle(panel));
    addEventListener('resize', () => {
      this.#drawn.found = ''; // another number fits into the row now
      this.refresh();
    });
    at('thing-close').addEventListener('click', () => this.show(null));
    at('thing-keep').addEventListener('click', () => this.#act({ kind: 'keep-thing', thing: this.#thing! }));
    at('thing-shelf').addEventListener('click', () => this.#act({ kind: 'shelve-thing', thing: this.#thing! }));
    at('thing-out').addEventListener('click', () => this.#putDown());
    at('thing-toss').addEventListener('click', () => {
      if (this.#sure) return (this.#tossed = this.#thing!), void this.#act({ kind: 'toss-thing', thing: this.#thing! });
      this.#sure = true;
      this.refresh();
    });
    at('thing-to').addEventListener('click', (e) => {
      const to = (e.target as HTMLElement).closest('button')?.dataset.who;
      if (to && this.#thing) this.#act({ kind: 'give-thing', thing: this.#thing, to });
    });
  }
  #name(id: string): string {
    const { room } = this.#p;
    return id === OWNER ? 'You' : (room.nameOf(id) ?? room.things.get(id)?.record.name ?? 'somebody who has left');
  }
  get #mine(): ThingNow[] {
    return [...this.#p.room.things.values()].filter((t) => t.in === OWNER);
  }

  /** The thing whose card is open. */
  get looksAt(): string | null {
    return at('thing').hidden ? null : this.#thing;
  }

  /** Somebody or something has changed. It is called often, so only what looks different is drawn again. */
  refresh(): void {
    const { room } = this.#p, { together } = room, owner = room.may === 'act';
    at('friends').hidden = !together;
    at('basket-open').hidden = !owner;
    if (!owner) at('basket').hidden = at('shop').hidden = true;
    at('shop-open').hidden = !owner || !room.shop;
    this.#p.shop.refresh();
    const mine = this.#mine;
    at('basket-count').textContent = mine.length ? String(mine.length) : '';
    at('basket-open').setAttribute('aria-label', `Your basket: ${mine.length || 'no'} thing${mine.length === 1 ? '' : 's'} in it`);
    this.#listen();
    if (!at('hearts').hidden && together) this.#fresh('hearts', [together.pairs.map((p) => [p, this.#name(p.a)]), together.each], () => this.#hearts(together));
    if (!at('basket').hidden) this.#fresh('basket', mine.map((t) => t.id), () => this.#basket(mine));
    this.#fresh('found', [together?.found ?? [], owner], () => this.#found(owner ? (together?.found ?? []) : []));
    const t = room.things.get(this.#thing ?? '');
    if (this.#thing && !t) return this.show(null);
    if (t) this.#fresh('thing', [t, this.#sure, room.names.get(t.id), [...room.creatures.keys()]], () => this.#card(t));
  }
  /** The tune of an opened present, whoever opens it: you, or the one who wished for it. */
  #listen(): void {
    const { room, sound } = this.#p, now = new Set([...room.things.values()].filter((t) => t.wrapped).map((t) => t.id));
    for (const id of this.#wrapped) if (!now.has(id) && room.things.get(id)?.at) sound(id);
    this.#wrapped = now;
  }
  #fresh(what: 'hearts' | 'basket' | 'thing' | 'found', from: unknown, draw: () => void): void {
    const now = JSON.stringify(from);
    if (this.#drawn[what] === now) return;
    this.#drawn[what] = now;
    draw();
  }
  #toggle(panel: Panel): void {
    const open = at(panel).hidden;
    this.#foldNew(); // one thing open at a time
    const grown = (p: Panel) => (p === 'hearts' ? null : this.#p.grown[p]);
    for (const [button, other] of PANELS) {
      if (!at(other).hidden) grown(other)?.close(); // before it is hidden: a copy of it slides away
      if (open && other === panel) grown(other)?.arrange(this.#p.grownUp());
      at(other).hidden = !(open && other === panel);
      at(button).setAttribute('aria-expanded', String(!at(other).hidden));
    }
    if (open) at('sheet').hidden = true;
    if (open && this.#p.grownUp() && !this.#p.beside()) (this.show(null), this.#p.closeCard()); // a phone has room for one
    this.#drawn.hearts = this.#drawn.basket = '';
    if (open && panel === 'shop') this.#p.shop.opened();
    this.refresh();
    if (open && this.#p.grownUp()) grown(panel)?.open(this.#p.look());
  }
  #foldNew(): void {
    if (!this.#allNew) return;
    this.#allNew = false;
    this.#drawn.found = '';
  }
  closePanels(): void {
    this.#foldNew();
    this.refresh();
    for (const [, panel] of PANELS) if (!at(panel).hidden) this.#toggle(panel);
  }
  /** A card opens where the hearts stand: they make room (B49). Shop and basket stand at the other side, and may stay. */
  closeHearts(): void {
    if (!at('hearts').hidden) this.#toggle('hearts');
  }
  /** The basket that stands in the home was tapped. */
  openBasket(): void {
    this.show(null);
    if (!this.#p.beside()) this.#p.closeCard(); // there is room for both on a wide screen
    if (at('basket').hidden) this.#toggle('basket');
  }
  /** What a creature wishes for was tapped: the shop's window on that thing, for it. False if there is no shop for you. */
  openShopFor(thing: string, who: string): boolean {
    if (at('shop-open').hidden) return false;
    this.show(null);
    if (!this.#p.beside()) this.#p.closeCard();
    if (at('shop').hidden) this.#toggle('shop');
    this.#p.shop.chooseFor(thing, who);
    return true;
  }
  /** The stall was tapped, or something on its counter. */
  openShop(thing?: string): void {
    if (at('shop-open').hidden) return;
    this.show(null);
    if (at('shop').hidden) this.#toggle('shop');
    if (thing) this.#p.shop.choose(thing);
  }

  // ---- hearts --------------------------------------------------------------------------------------------------------

  /** One row for each creature: its face and name, its hearts with you, and a word. A tap opens its card, where the rest is. */
  #hearts({ pairs, each }: Together): void {
    const { pictures } = this.#p;
    const row = (p: Together['pairs'][number]) => {
      const li = make('li'), b = make('button', 'row'), lonely = each.some((e) => e.who === p.a && e.lonely);
      b.type = 'button';
      b.setAttribute('aria-label', `${this.#name(p.a)}: ${p.text}. Open its card`);
      const words = make('span', 'says');
      words.append(make('b', '', this.#name(p.a)), make('span', lonely ? 'text lonely' : 'text', p.text));
      if (this.#p.grownUp()) b.dataset.b = 'item'; // painted as glass (ui/pop-ups.ts), with the hearts in one row
      b.append(pictures.of(p.a, this.#name(p.a)), words, this.#p.grownUp() ? hearts(p.hearts, YOUR_HEARTS) : ladder(p.hearts, true));
      b.addEventListener('click', () => this.#p.openCard(p.a));
      li.append(b);
      return li;
    };
    at('hearts-you').replaceChildren(...pairs.filter((p) => p.b === OWNER).sort((a, b) => b.hearts - a.hearts).map(row));
  }

  // ---- what is new ----------------------------------------------------------------------------------------------------

  /**
   * Round pictures in one line. A tap leads there, and then it is not new any more. If they do not all fit, the last place says
   * how many more there are, and unfolds them all.
   */
  #found(found: Together['found']): void {
    const row = at('found');
    if (!found.length) this.#allNew = false;
    row.classList.toggle('all', this.#allNew);
    row.replaceChildren();
    // One after the other, and only as far as there is room: no picture is drawn for what nobody sees.
    const spills = () => !this.#allNew && row.clientWidth > 0 && row.scrollWidth > row.clientWidth + 1;
    let shown = 0;
    for (; shown < found.length && !spills(); shown++) row.append(this.#newOne(found[shown]));
    const more = make('button', 'more');
    more.type = 'button';
    // What it says is what it does: a click beside the panels has closed them all already (page.ts), this one too, and turning that
    // round would only open it again (B57).
    const unfolds = !this.#allNew;
    more.addEventListener('click', () => {
      this.#allNew = unfolds;
      this.#drawn.found = '';
      this.refresh();
    });
    if (this.#allNew) {
      more.textContent = 'Less';
      row.append(more);
    } else if (spills()) {
      row.append(more);
      do {
        row.children[--shown].remove();
        more.textContent = `+${found.length - shown}`;
      } while (shown > 0 && spills());
      more.title = `${found.length - shown} more new`;
      more.setAttribute('aria-label', more.title);
    }
  }
  #newOne(f: Together['found'][number]): HTMLElement {
    const { pictures } = this.#p;
    const button = make('button', `new ${f.kind}`), names = f.who.map((id) => this.#name(id)), thing = f.thing && this.#p.room.things.get(f.thing);
    button.type = 'button';
    button.title = f.kind === 'grew' ? `${names[0]} has grown a little` : f.kind === 'closer' ? `${names.join(' and ')}${names.length < 2 ? ' and you' : ''}: closer than before` : f.kind === 'present' ? `A present from ${names[0] ?? 'somebody'}` : `${thing ? thing.record.name : 'Something'}, made by ${names[0] ?? 'somebody'}`;
    button.setAttribute('aria-label', button.title);
    if (f.kind === 'grew') {
      button.innerHTML = SPROUT; // our own drawing
      button.prepend(pictures.of(f.who[0], names[0]));
      button.append(make('b', '', 'grew!'));
    } else if (f.kind === 'closer') {
      const heart = make('span', 'heart');
      heart.innerHTML = `<svg viewBox="0 0 24 24"><path d="${HEART}" class="filled"/><path d="${HEART}" class="line"/></svg>`;
      button.append(pictures.of(f.who[0], names[0]), heart, pictures.of(f.who[1] ?? OWNER, names[1] ?? 'You'));
    } else if (f.thing) button.append(pictures.of(f.thing, '?'));
    button.addEventListener('click', () => {
      this.#foldNew(); // one wants to see where it leads
      this.goTo(f.thing ?? f.who[0]);
      if (f.kind === 'made') this.show(f.thing!);
      if (f.kind === 'closer' && at('hearts').hidden) this.#toggle('hearts');
      if (f.kind === 'grew') this.#p.grew(f);
      if (f.kind !== 'present') this.#p.tell({ kind: 'seen', number: f.number }); // a present is new until it has been opened
    });
    return button;
  }
  goTo(id: string): void {
    const { stage, eye, room } = this.#p, where = stage.where(id) ?? stage.where(room.eggOf(id) ?? '');
    if (where) eye.show(where.middle.x, where.middle.y + 0.35, eye.close);
  }

  // ---- basket and things ----------------------------------------------------------------------------------------------

  #basket(mine: ThingNow[]): void {
    at('basket-empty').hidden = mine.length > 0;
    at('basket-things').replaceChildren(...mine.map((t) => {
      const button = make('button');
      button.type = 'button';
      button.title = t.record.name;
      button.setAttribute('aria-label', t.record.name);
      button.append(this.#p.pictures.of(t.id, t.record.name));
      button.dataset.thing = t.id;
      button.addEventListener('click', () => this.show(t.id, button));
      this.canBeDragged(button, t.id);
      return button;
    }));
    // A full basket can be scrolled with a finger up and down; then things are pulled out to the side.
    const box = at('basket');
    box.classList.toggle('scrolls', box.scrollHeight > box.clientHeight + 2);
  }
  /** Out of a basket, yours or somebody's, with the finger. */
  canBeDragged(button: HTMLElement, id: string): void {
    let from: { x: number; y: number } | null = null;
    const end = () => (from = null);
    button.addEventListener('dragstart', (e) => e.preventDefault()); // the browser's own dragging of pictures
    button.addEventListener('pointerdown', (e) => {
      if (e.button === 0) from = { x: e.clientX, y: e.clientY };
    });
    button.addEventListener('pointermove', (e) => {
      if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) < 9) return;
      end();
      this.show(null);
      button.classList.add('out');
      this.#p.take(id, e, () => button.classList.remove('out'));
      // On a phone what it came out of lies over the whole home: it goes, and the thing can be let go of anywhere, or on the Basket button.
      if (this.#p.grownUp() && !this.#p.beside()) setTimeout(() => (this.closePanels(), this.#p.closeCard()));
    });
    button.addEventListener('pointerup', end);
    button.addEventListener('pointercancel', end);
  }
  /** A thing was tapped, here or in the home. A present opens at once. */
  tapped(id: string): void {
    const t = this.#p.room.things.get(id);
    if (t?.in === SHOP) return this.openShop(id);
    if (t?.wrapped && t.for === OWNER && this.#p.room.may === 'act') this.#p.tell({ kind: 'open-present', thing: id });
    this.show(id);
  }
  /** `from`: its picture that was tapped, in your basket or on somebody's card. On a wide screen it then opens beside that. */
  show(id: string | null, from: HTMLElement | null = null): void {
    const { pane } = this.#p, t = id ? this.#p.room.things.get(id) : undefined, next = t && t.in !== DREAM ? id : null;
    if (next && next === this.#thing && pane.on) return this.spare(); // the same one again: only a question is taken back
    if (pane.on && this.#tossed && this.#tossed === this.#thing) pane.gone();
    pane.close();
    this.#thing = next;
    this.#sure = false;
    this.#tossed = '';
    this.#drawn.thing = '';
    if (next) pane.arrange(this.#p.grownUp());
    at('thing').hidden = !next;
    if (!next) return;
    if (!pane.arranged || !from || !this.#p.beside()) this.#p.closeCard();
    if (pane.arranged && !this.#p.beside()) this.#alone(from);
    this.refresh();
    if (pane.arranged) pane.open(next, from);
  }
  /** On a phone one sheet at a time: what the thing was tapped in makes room, and comes back when its pane is shut. */
  #alone(from: HTMLElement | null): void {
    this.#back = from?.closest('#basket') ? 'basket' : null;
    this.closePanels();
  }
  /** The pane was shut by its own button. */
  shut(): void {
    const back = this.#back;
    this.show(null);
    if (back && at(back).hidden) this.#toggle(back);
  }
  /** It is not thrown away after all. */
  spare(): void {
    if (!this.#sure) return;
    this.#sure = false;
    this.refresh();
  }
  #card(t: ThingNow): void {
    const { room, pictures } = this.#p, owner = room.may === 'act' && !t.wrapped, mine = t.in === OWNER;
    at('thing-picture').replaceChildren(pictures.of(t.id, t.record.name));
    at('thing-name').textContent = room.names.get(t.id) ?? t.record.name;
    at('thing-note').textContent = `${t.record.note}${t.record.food && !t.wrapped ? ` ${TASTE_WORDS[t.record.food]}` : ''}`;
    const from = t.from && t.from !== t.by ? `${t.from === OWNER ? 'From you' : `From ${this.#name(t.from)}`}${t.for && t.for !== t.from ? `, for ${t.for === OWNER ? 'you' : this.#name(t.for)}` : ''}.` : '';
    const kept = !!t.room && !!t.in; // in its room in the old tree: you may take it back, for a mistake
    at('thing-from').textContent = [t.by ? `Made by ${this.#name(t.by)}${t.for === OWNER && t.from === t.by ? ', for you' : ''}.` : '', from, kept ? `It keeps it in its room.` : ''].filter(Boolean).join(' ');
    at('thing-why').textContent = '';
    const grown = this.#p.pane.arranged, sure = grown && this.#sure; // then nothing else is asked
    at('thing-keep').hidden = sure || !owner || mine || !(t.at || t.in === SHELF || kept);
    at('thing-shelf').hidden = sure || !owner || !room.place?.shelf || !(mine || t.at);
    at('thing-out').hidden = sure || !owner || !mine;
    // Thrown away for good: on a wide screen from wherever it is, on a phone only out of your basket (world/baskets.ts says what cannot be).
    at('thing-toss').hidden = !owner || (grown ? t.in === SHOP : !mine);
    if (!grown) {
      at('thing-keep').textContent = kept ? 'Take it back' : 'Into my basket';
      at('thing-toss').textContent = this.#sure ? 'Really? It is gone then' : 'Throw away';
    }
    if (sure) {
      const name = at('thing-name').textContent;
      at('thing-name').textContent = 'Throw it away?';
      at('thing-note').textContent = `${name} is gone for good then. Nobody can bring it back.`;
      at('thing-from').textContent = '';
    }
    const give = !sure && owner && (mine || !!t.at || t.in === SHELF);
    at('thing-give').hidden = !give;
    at('thing-to').replaceChildren(...(give ? [...room.creatures.values()] : []).map((c, i) => {
      const button = make('button');
      button.type = 'button';
      button.dataset.who = c.id;
      if (grown) this.#p.pane.face(button, c, i);
      button.title = `Give it to ${c.record.name}`;
      button.setAttribute('aria-label', button.title);
      button.append(pictures.of(c.id, c.record.name));
      return button;
    }));
    if (!grown) return;
    this.#p.pane.dress({ keep: kept ? 'Take it back' : 'My basket', give, sure });
  }
  /** Out of the basket, into the middle of what is being looked at. */
  #putDown(): void {
    const { room, eye } = this.#p, ground = room.place && groundAt(room.place, eye.is.x);
    if (!this.#thing || !ground) return;
    this.#act({ kind: 'move-thing', thing: this.#thing, at: { patch: ground.id, x: Math.round(eye.is.x * 100) / 100, z: 0.7 } });
  }
  async #act(say: Parameters<Link['tell']>[0]): Promise<void> {
    if (say.kind === 'give-thing' && this.#p.wished(say.thing, say.to)) return void (await this.#p.gladden(say.to, () => this.#p.tell(say)));
    const id = this.#thing, { pane } = this.#p, { foot } = pane, grown = pane.on, { ok, why } = await this.#p.tell(say);
    if (!ok) this.#tossed = '';
    if (ok && grown && say.kind === 'keep-thing') fly(this.#p.stage.portrait(id!, 128), foot, at(at('basket').hidden ? 'basket-open' : 'basket'));
    if (this.#thing !== id) return;
    if (!ok) return void (at('thing-why').textContent = why ?? 'That did not work.');
    if (say.kind === 'give-thing') this.goTo(say.to);
    this.show(null);
  }
  /** Is this spot on the screen over the basket? Something may be let go of there. */
  overBasket = (x: number, y: number): boolean => {
    const button = at('basket-open');
    if (button.hidden) return false;
    const reach = 14; // fingers are not that exact
    return [button, at('basket')].some((e) => {
      const box = e.getBoundingClientRect();
      return box.width > 0 && x > box.left - reach && x < box.right + reach && y > box.top - reach && y < box.bottom + reach;
    });
  };
}
