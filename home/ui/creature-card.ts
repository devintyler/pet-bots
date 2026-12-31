// The card of a creature on a wide screen: "Clearings" on Moonvine, or on Still water while it is in the cave. Always there: its
// name and feeling, its hearts, Follow, Brush and Room, what is on its mind, and the line to talk. A bud shows only while it asks or
// wishes for something. The rest opens below, one part at a time.
//
// A creature that is in the old tree has the same card in another form, carved into wood (tree-card.ts).
//
// It holds nothing of its own: card.ts, talk.ts, words.ts, forms.ts and own-sheet.ts go on filling the same elements of index.html
// as on a phone. They are only moved: into this frame, and back into the old card for a phone.
import type { OnMind } from '../../shared/mind.ts';
import { EARNED_HEARTS, PAIR_HEARTS, YOUR_HEARTS } from '../../shared/together.ts';
import { clamp, glow, lerp, lit, pop, smooth, stem, way } from './paint.ts';
import type { Brush, Step } from './paint.ts';
import { Panel, boxOf, calm, stepOf } from './panel.ts';
import type { Shape } from './panel.ts';
import { opens, paintBloom, paintHeart } from './pieces.ts';
import type { UiSounds } from './sound.ts';
import type { LookName, Theme } from './themes.ts';

/** The letters of the card: there before the home is shown (page.ts), so that no word changes its width under your eyes. */
export const letters = (): Promise<unknown> => Promise.all(['400 17px Literata', '500 22px Literata', '300 43px Fraunces', '500 38px Fraunces', '500 38px "Kiwi Maru"'].map((f) => document.fonts.load(f))).catch(() => {});

const at = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** So wide and high a page has room for it (the same numbers as in creature-card.css). Below it is a phone, or like one. */
export const WIDE = '(min-width: 1000px) and (min-height: 600px)';

/** What can be open below the tabs (the menu beside the card). One at a time. */
const PARTS = ['things', 'friends', 'about', 'ask', 'own', 'forms', 'lines', 'goodbye', 'menu', 'thing'] as const;
export type Part = (typeof PARTS)[number];

// ---- its markup: our own, with places for the parts that are moved in ----
const SIGNS = {
  fire: 'M10 17c-3.400 0-5.200-2.100-5.200-4.700 0-3.300 3.400-4.500 3.600-8.800 3 1.300 4 3.800 3.600 6 .9-.3 1.500-1 1.700-1.900 1 1.200 1.500 2.700 1.500 4.500 0 2.900-2 4.900-5.200 4.900z',
  brush: 'M4 16l6-6M9 9l3 3c2.6-.5 4-3 4-8-5 0-7.500 1.400-8 4z', room: 'M4 17V9.500a6 6 0 0 1 12 0V17zM2.500 17h15M13 12v.01', fold: 'M5 8l5 5 5-5',
  send: 'M3 10h13M11 5l5 5-5 5', more: 'M5 10h.01M10 10h.01M15 10h.01', close: 'M5 5l10 10M15 5L5 15',
};
export const sign = (name: keyof typeof SIGNS): string => `<svg viewBox="0 0 20 20" aria-hidden="true"${name === 'more' ? ' style="stroke-width:3"' : ''}><path d="${SIGNS[name]}"/></svg>`;
const HEART = 'M10 5C12 .5 18.500 1.200 18.500 7c0 5-5.500 7.500-8.500 10.500C7 14.500 1.500 12 1.500 7 1.500 1.200 8 .5 10 5z';
export const opener = (part: Part, words: string, step: number): string => `<button type="button" data-b="tab" data-part="${part}" data-step="${step}" aria-expanded="false">${words}</button>`;
/** `<i data-for="follow">`: the element with that id comes here. */
export const here = (...ids: string[]): string => ids.map((id) => `<i data-for="${id}"></i>`).join('');
/** What both forms of the card have in common. */
export const parts = {
  hearts: `<div class="v-hearts" role="group">${Array.from({ length: YOUR_HEARTS }, (_, i) => `<button type="button" tabindex="-1" data-heart="${i}" aria-hidden="true"></button>`).join('')}</div>`,
  chat: `<div class="v-chat" data-clip><div class="v-bar"><span></span><button type="button" data-b="tiny" data-fold data-step="2" aria-label="Fold the talk up" title="Fold the talk up">${sign('fold')}</button></div>${here('card-talk-lines')}</div>`,
  common: `<div class="v-part" data-is="friends">${here('card-others')}<p class="v-none">Nobody else lives here yet.</p></div>
    <div class="v-part" data-is="about">${here('card-note')}<p class="v-bond"></p>${here('card-knows', 'card-dirt')}</div>
    <div class="v-part" data-is="ask">${here('card-asks', 'card-wish', 'card-want')}</div>
    <div class="v-part" data-is="own">${here('own')}</div>
    <div class="v-part" data-is="forms">${here('card-forms')}</div>
    <div class="v-part" data-is="lines"><h3>What happened</h3>${here('card-lines')}</div>
    <div class="v-part" data-is="goodbye">${here('goodbye')}</div>`,
  menu: `${here('own-open')}<button type="button" data-b="plain" data-part="forms" data-step="6">Wardrobe</button>${here('what', 'goodbye-ask')}`,
};
const FRAME = `
  <div class="v-head">${here('card-name', 'card-feel')}${parts.hearts}</div>
  <div class="v-top"><button type="button" data-b="tiny" data-part="menu" data-step="1" aria-expanded="false" aria-label="More about it" title="More about it">${sign('more')}</button>${here('close')}</div>
  <button type="button" class="v-bud" data-part="ask" aria-expanded="false" hidden></button>
  <div class="v-acts">${here('follow', 'brush', 'its-room')}</div>
  <div class="v-mind" data-pane="soft" hidden><span class="v-picture"></span><div><h3>On its mind</h3>${here('card-mind')}</div></div>
  <div class="v-talk" data-pane="soft">${parts.chat}${here('card-talk', 'card-say')}</div>
  <div class="v-tabs">${opener('things', 'Things', 3)}${opener('friends', 'Friends', 5)}${opener('about', 'About', 8)}</div>
  <div class="v-drawer" data-pane="soft" data-late hidden><div class="v-scroll" data-clip>
    <div class="v-part v-things" data-is="things"><div><h3>In its basket</h3>${here('card-basket')}<p class="v-none">Nothing just now.</p></div><div><h3>In its room</h3>${here('card-room')}<p class="v-none">Nothing from you yet.</p></div></div>
    ${parts.common}
  </div></div>
  <div class="v-menu" data-pane="glass" data-late hidden>${parts.menu}</div>`;

/** How the card is put together: its markup, what it stands on, and what happens when something of it opens. */
export interface Form {
  readonly name: 'clearings' | 'hollow';
  /** The classes of the card in this form. */
  readonly classes: readonly string[];
  readonly frame: string;
  readonly shape: Shape;
  /** How far to the left of its first heart the twig begins that they hang on. */
  readonly twig: number;
  readonly wood?: HTMLElement;
  /** Seconds until a part that opens has come to its place. */
  readonly wait?: number;
  /** Below `over`, and above the row of faces. */
  place(card: HTMLElement, rowHeight: number, over: number): void;
  opens?(frame: HTMLElement, look: LookName): void;
  look?(look: LookName): void;
  closes?(): void;
  shows?(part: Part | null, quiet?: boolean): void;
  chats?(on: boolean): void;
  /** Somebody has written into the card. */
  tidy?(frame: HTMLElement): void;
  turns?(more: HTMLElement): void;
  /** Paints more on top, after `t` seconds; `x`, `y`: where the card is. */
  grows?(g: Brush, t: number, x: number, y: number): void;
}

/** The buttons of the old card, as they are dressed here: which kind, which note, and what they say if it is something else. */
const DRESS: Record<string, { kind: string; step?: number; says?: string; label?: string; part?: Part }> = {
  close: { kind: 'tiny', step: 3, says: sign('close') },
  follow: { kind: 'main', step: -5 },
  brush: { kind: 'round', step: -4, says: `${sign('brush')}Brush` },
  'its-room': { kind: 'round', step: -2, says: `${sign('room')}Room`, label: 'Its room' },
  'own-open': { kind: 'plain', step: 4, says: 'Name and voice', part: 'own' },
  what: { kind: 'plain', step: 7 },
  'goodbye-ask': { kind: 'bad', step: -7 },
  'goodbye-yes': { kind: 'bad', step: -7 }, 'goodbye-no': { kind: 'plain', step: 3 },
  'wish-yes': { kind: 'yes', step: 5 }, 'wish-no': { kind: 'plain', step: 1 }, 'card-wish-picture': { kind: 'item' }, 'card-want-picture': { kind: 'item' },
  'own-hear': { kind: 'plain', step: 5 }, 'own-keep': { kind: 'yes', step: 7 }, 'own-back': { kind: 'plain', step: 2 }, 'own-done': { kind: 'plain', step: 0 },
  'form-wear': { kind: 'yes', step: 6 }, 'form-itself': { kind: 'plain', step: 2 }, 'form-ask': { kind: 'plain', step: 4 },
};
/** And those without an id. */
const DRESS_IN: readonly (readonly [string, string, string?])[] = [['#card-talk-line button', 'tiny', sign('send')], ['#card-say button', 'tiny', sign('send')], ['#own-naming button', 'plain']];

/** One vine up the left side and over the top, and one along the foot: as they grow round the card's outline. */
const CLEARINGS: Shape = {
  veil: (c) => ({ x: c.x - 52, y: c.y - 38, w: c.w + 104, h: c.h + 76 }),
  vines(c) {
    const l = c.x - 34, r = c.x + c.w + 30, t = c.y - 24, b = c.y + c.h + 22, h = c.h, w = c.w;
    return [
      { points: [[l - 26, innerHeight + 20], [l - 8, b + 30], [l - 16, b - h * 0.2], [l + 8, b - h * 0.42], [l - 12, b - h * 0.66], [l + 4, t + 46], [l + 36, t - 6], [l + w * 0.34, t + 3], [l + w * 0.62, t - 13], [r - 34, t + 2], [r + 4, t + 48], [r - 8, t + 116], [r + 8, t + 190]], every: 8, wide: 3.2, from: 0, takes: 2.2 },
      { points: [[l - 8, b + 18], [l + 80, b + 4], [l + w * 0.45, b + 15], [l + w * 0.75, b], [r - 8, b + 10], [r + 6, b - 46], [r - 5, b - 104]], every: 10, wide: 2.3, from: 0.7, takes: 1.6 },
    ];
  },
  flowers: [[0, 0.62, 1.1], [0, 0.985, 0.85], [1, 0.12, 1], [1, 0.8, 0.7], [0, 0.27, 0.72]],
};
const HANGS = [1, -2, 1, -2, 0, 2, -2, 1, -1, 1]; // its hearts do not hang in a straight row
const HIGH = 660; // of the card with a part open, as it was drawn
const LEAVES = 66, FOOT = 30; // how far the vine reaches above the card, and below it
export const clearings = (): Form => ({
  name: 'clearings', classes: ['vine'], frame: FRAME, shape: CLEARINGS, twig: 45,
  /**
   * Above the row of faces, and a little smaller if there is not the room for it. On a low screen that would be too small to read:
   * there the others step aside (`low`).
   */
  place(card, rowHeight, over) {
    const room = innerHeight - rowHeight, fits = (from: number) => (room - FOOT - from) / (HIGH + LEAVES), low = fits(over) < 0.8;
    const from = low ? 8 : over, zoom = clamp(fits(from), 0.7, 1), least = from + LEAVES * zoom, lowest = room - FOOT - HIGH * zoom;
    const top = Math.max(least, Math.min(lowest, (room - HIGH * zoom) / 2 + 48)), { style } = card;
    card.classList.toggle('low', low);
    style.setProperty('--zoom', zoom.toFixed(3));
    style.setProperty('--left', `${(92 * zoom).toFixed(1)}px`);
    style.setProperty('--top', `${top.toFixed(1)}px`);
  },
});

type Parts = {
  sounds: UiSounds;
  /** Is it being followed? Its button and the sound say so. */
  follows: () => boolean;
  /** How high the row of faces is, which the card stays clear of. */
  rowHeight: () => number;
  /** A part was closed that holds something open elsewhere. */
  left: (part: Part) => void;
};

export class CreatureCard {
  #p: Parts;
  #form: Form;
  #card = at('card');
  #frame = Object.assign(document.createElement('div'), { className: 'v-frame', }); // filled with our own markup
  #panel: Panel;
  #places = new Map<HTMLElement, Comment>(); // where in the old card each part belongs
  #plain = new Map<HTMLElement, string>(); // what its buttons say there
  #arranged = false;
  #part: Part | null = null;
  #chat = false;
  #hearts = 0;
  #beats = Array<number>(YOUR_HEARTS).fill(0);
  #where: { hearts: { x: number; y: number }[]; one: number; card: { x: number; y: number }; twig: Step[]; bud: { x: number; y: number; h: number; e: HTMLElement } | null } | null = null;
  #open = 0; // the bud, from shut to open
  #leaves = new Map<HTMLElement, ReturnType<typeof setTimeout>>(); // what it asked for, answered: it stays a moment
  #closing: ReturnType<typeof setTimeout> | undefined;

  constructor(parts: Parts, form: Form = clearings()) {
    this.#p = parts;
    this.#form = form;
    this.#frame.innerHTML = form.frame;
    for (const gap of this.#frame.querySelectorAll<HTMLElement>('[data-for]')) {
      const e = at(gap.dataset.for!), place = document.createComment(e.id);
      e.before(place);
      this.#places.set(e, place);
    }
    this.#panel = new Panel({ host: this.#card, content: this.#frame, shape: form.shape, wood: form.wood, sounds: parts.sounds, reach: 900, laid: () => this.#laid(), changed: () => this.#tidy(), paint: (g, th, t, s) => this.#paint(g, th, t, s) });
    this.#card.addEventListener('click', (e) => this.#clicked(e));
    this.#card.addEventListener('submit', () => this.#arranged && !at('card-talk').hidden && this.#fold(false));
    this.#frame.addEventListener('focusin', (e) => (e.target as Element).matches('#card-talk-line input') && this.#fold(false));
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !this.on) return;
      if (this.#part) this.show(null);
      else if (this.#chat) this.#fold(true);
    });
    addEventListener('resize', () => this.on && this.#place());
    void letters();
  }
  /** The card is in this form just now (open or not). */
  get arranged(): boolean {
    return this.#arranged;
  }
  get on(): boolean {
    return this.#arranged && this.#panel.isOpen;
  }
  get part(): Part | null {
    return this.#part;
  }

  /** Moves the parts of the card into the frame, or back. */
  arrange(on: boolean): void {
    if (on === this.#arranged) return;
    this.#arranged = on;
    for (const c of this.#form.classes) this.#card.classList.toggle(c, on);
    if (on) {
      for (const gap of this.#frame.querySelectorAll<HTMLElement>('[data-for]')) gap.after(at(gap.dataset.for!));
      this.#card.prepend(this.#frame);
      const dress = (e: HTMLElement, kind: string, says?: string) => {
        e.dataset.b = kind;
        if (says === undefined) return;
        this.#plain.set(e, e.innerHTML);
        e.innerHTML = says; // our own words and drawings
      };
      for (const [id, { kind, step, says, label, part }] of Object.entries(DRESS)) {
        const e = at(id);
        dress(e, kind, says);
        if (step !== undefined) e.dataset.step = String(step);
        if (label) e.setAttribute('aria-label', label);
        if (part) e.dataset.part = part;
      }
      for (const [which, kind, says] of DRESS_IN) dress(this.#card.querySelector<HTMLElement>(which)!, kind, says);
      for (const e of this.#card.querySelectorAll('#card-talk-line button, #card-say button')) e.setAttribute('aria-label', 'Say it');
      return;
    }
    this.#panel.close();
    for (const [e, place] of this.#places) place.after(e);
    for (const [e, was] of this.#plain) e.innerHTML = was; // as index.html has it
    this.#plain.clear();
    this.#frame.remove();
    at('follow').textContent = 'Follow';
  }

  // ---- opening and closing ----
  /** Grows, for whoever the card has just been filled with. */
  open(look: LookName): void {
    clearTimeout(this.#closing);
    this.#reset();
    this.#place();
    this.#tidy();
    this.#form.opens?.(this.#frame, look);
    this.#panel.open(look);
  }
  /** Before the card is hidden. The sound waits a moment: from one card straight to the next only the opening is heard. */
  close(): void {
    if (!this.on) return;
    const { look } = this.#panel;
    this.#panel.close();
    clearTimeout(this.#closing);
    this.#closing = setTimeout(() => this.#p.sounds.close(look), 30);
    this.#reset();
  }
  /** Closed is closed: nothing of it is open when it comes back. */
  #reset(): void {
    for (const [e, timer] of this.#leaves) (clearTimeout(timer), (e.hidden = true));
    this.#leaves.clear();
    this.#swap(null);
    this.#fold(true, true);
    this.#form.closes?.();
    this.#open = 0;
    this.#beats.fill(0);
  }
  look(look: LookName): void {
    if (!this.on || look === this.#panel.look) return;
    this.#form.look?.(look);
    this.#panel.change(look);
  }
  /** Below what stands at the top left: what is new, and in a test home "Scenes". */
  #place(): void {
    const scenes = document.getElementById('scenes-open'), NEW = 66; // the foot of the row of what is new, there or not: the card never moves for it
    this.#form.place(this.#card, this.#p.rowHeight(), Math.max(NEW, scenes?.offsetWidth ? scenes.offsetTop + scenes.offsetHeight : 0) + 8);
    this.#fitDrawer();
  }
  /** What is long scrolls: the part that is open ends above the faces. */
  #fitDrawer(): void {
    const zoom = Number(this.#card.style.getPropertyValue('--zoom')) || 1, drawer = this.#frame.querySelector<HTMLElement>('.v-drawer')!;
    if (drawer.hidden || this.#form.name === 'hollow') return; // there every board has its size
    const left = innerHeight - this.#p.rowHeight() - 30 - boxOf(drawer).y;
    const high = `${Math.max(120, left / zoom - 32).toFixed(0)}px`, { style } = this.#card;
    if (style.getPropertyValue('--drawer') !== high) style.setProperty('--drawer', high);
  }

  // ---- its parts ----
  /** Opens a part, or closes the one that is open. */
  show(part: Part | null, quiet = false): void {
    if (part === 'things' && this.#form.name === 'hollow') part = null; // its things are what one sees when nothing hangs in front
    if (part === this.#part) return;
    const { sounds } = this.#p, { look } = this.#panel;
    if (part) this.#fold(true, true);
    this.#swap(part);
    if (!quiet) part === 'ask' ? sounds.ask(look) : !part && sounds.close(look, true);
    this.#form.shows?.(part, quiet);
    this.#tidy();
    if (!part) return this.#panel.relay();
    this.#fitDrawer();
    this.#panel.part(this.#frame.querySelector<HTMLElement>(part === 'menu' ? '.v-menu' : '.v-drawer')!, part === 'menu' ? 0 : this.#form.wait);
  }
  #swap(part: Part | null): void {
    const before = this.#part;
    this.#part = part;
    this.#frame.dataset.part = part ?? '';
    for (const e of this.#frame.querySelectorAll<HTMLElement>('[data-is]')) e.hidden = e.dataset.is !== part;
    this.#frame.querySelector<HTMLElement>('.v-drawer')!.hidden = !part || part === 'menu';
    this.#frame.querySelector<HTMLElement>('.v-menu')!.hidden = part !== 'menu';
    this.#frame.querySelector('.v-scroll')!.scrollTop = 0;
    for (const e of this.#frame.querySelectorAll('[data-part]')) e.setAttribute('aria-expanded', String((e as HTMLElement).dataset.part === (part ?? (this.#form.name === 'hollow' ? 'things' : null))));
    if (before && before !== part) this.#p.left(before);
  }
  /** The talk above the line: open while one talks, and folded up by its button. */
  #fold(folded: boolean, quiet = false): void {
    if (this.#chat === !folded) return;
    this.#chat = !folded;
    if (!folded && this.#part) (this.#swap(null), this.#form.shows?.(null));
    this.#frame.classList.toggle('talks', !folded);
    this.#form.chats?.(!folded);
    this.#frame.querySelector('.v-chat')!.classList.toggle('on', !folded);
    at('card-talk-lines').scrollTop = 1e5;
    if (quiet) return;
    const { sounds } = this.#p, { look } = this.#panel;
    if (folded) (this.#card.querySelector<HTMLElement>('#card-talk-line input')!.blur(), sounds.close(look, true));
    else sounds.press(look, 1);
  }
  /**
   * Shows or hides one of the three things it can ask for. One that is answered while you look at it stays a moment, so that
   * you see what you chose; then the part closes by itself.
   */
  asks(e: HTMLElement, open: boolean): void {
    const leaving = this.#leaves.get(e);
    if (open || !this.on || this.#part !== 'ask' || e.hidden) {
      clearTimeout(leaving);
      this.#leaves.delete(e);
      e.hidden = !open;
    } else if (!leaving)
      this.#leaves.set(e, setTimeout(() => {
        this.#leaves.delete(e);
        e.hidden = true;
      }, 1400));
  }
  /** Follows what the others have written into the card: the bud, what is empty, and who the talk is with. */
  #tidy(): void {
    const q = <T extends HTMLElement>(s: string) => this.#frame.querySelector<T>(s)!, name = at('card-name').textContent ?? '';
    const set = (e: HTMLElement, hidden: boolean) => e.hidden !== hidden && (e.hidden = hidden), gone = (id: string) => !!at(id).hidden;
    const says = (e: HTMLElement, words: string) => e.textContent !== words && (e.textContent = words);
    const [asks, wish, want] = ['card-asks', 'card-wish', 'card-want'].map((id) => !gone(id)), bud = q('.v-bud');
    says(bud, asks ? 'It asks' : wish ? 'It wishes' : 'It wants');
    set(bud, !(asks || wish || want));
    if (bud.hidden && this.#part === 'ask') this.show(null, true);
    const feel = at('card-feel'), long = (feel.textContent ?? '').length > 34;
    if (feel.classList.contains('long') !== long) feel.classList.toggle('long', long);
    const alone = this.#part === 'own' || this.#part === 'goodbye'; // these need the room, and one's whole mind
    set(q('.v-mind'), alone || gone('card-mind'));
    set(q('.v-talk'), alone || (gone('card-talk') && gone('card-say')));
    set(q('.v-menu [data-part="forms"]'), gone('card-forms'));
    set(q('.v-top [data-part="menu"]'), gone('own-open') && gone('card-forms')); // a visitor has nothing there
    says(q('.v-bar span'), `You and ${name}`);
    if (name.length > 13 !== at('card-name').classList.contains('long')) at('card-name').classList.toggle('long', name.length > 13);
    this.#form.tidy?.(this.#frame);
    says(at('follow'), at('follow').getAttribute('aria-pressed') === 'true' ? 'Following' : 'Follow');
    if (this.#chat && gone('card-talk')) this.#fold(true, true);
    if (this.#part === 'own' && gone('own')) this.show(null);
    if (this.#part === 'forms' && gone('card-forms')) this.show(null, true);
  }

  // ---- what only this form of the card shows ----
  /** Its hearts with you, and how it stands with you in words. */
  bond(hearts: number, text: string): void {
    this.#hearts = hearts;
    const row = this.#frame.querySelector<HTMLElement>('.v-hearts')!, words = `${Math.min(Math.floor(hearts), EARNED_HEARTS)} of ${EARNED_HEARTS} hearts with you${hearts >= YOUR_HEARTS ? ', and the golden one' : ''}`;
    row.setAttribute('aria-label', words);
    row.title = text ? `With you: ${text}` : words;
    this.#frame.querySelector('.v-bond')!.textContent = text ? `With you: ${text}.` : '';
    this.#panel.wake();
  }
  /** One of its things, taken down to be looked at: what the card says of it, on a board (only in the tree). */
  thing(words: Node[], i: number): void {
    this.#frame.querySelector('.n-one')?.replaceChildren(...words);
    if (this.#part !== 'thing') this.show('thing', true);
    this.#p.sounds.thing(this.#panel.look, i);
  }
  /** Its room is what the view shows, so its button leads back to the fire. */
  views(inside: boolean): void {
    const b = at('its-room'), says = inside ? 'The fire' : 'Room';
    if (!this.on || this.#form.name !== 'hollow' || b.textContent === says) return;
    b.innerHTML = `${sign(inside ? 'fire' : 'room')}${says}`; // our own words and drawings
    b.setAttribute('aria-label', inside ? 'Back to the fire' : 'Look into its room');
  }
  get form(): Form['name'] {
    return this.#form.name;
  }
  /** The picture beside what is on its mind. */
  mind(m: OnMind, picture: (m: OnMind) => Node | null): void {
    const now = JSON.stringify(m), box = this.#frame.querySelector<HTMLElement>('.v-picture')!;
    if (box.dataset.of === now) return;
    box.dataset.of = now;
    const p = picture(m);
    box.replaceChildren(...(p ? [p] : []));
  }
  /** One of the others, as a button to its card: `picture`, name, their hearts for each other, and how they stand. */
  friend(picture: HTMLElement, name: string, hearts: number, text: string, cross: boolean, open: () => void): HTMLElement {
    const li = document.createElement('li'), b = li.appendChild(document.createElement('button')), bond = document.createElement('span');
    b.type = 'button';
    b.dataset.b = 'pal';
    b.className = cross ? 'cross' : '';
    bond.className = 'v-bonds';
    bond.setAttribute('role', 'img');
    bond.setAttribute('aria-label', `${Math.round(hearts * 10) / 10} of ${PAIR_HEARTS} hearts`);
    bond.innerHTML = Array.from({ length: PAIR_HEARTS }, (_, i) => `<svg viewBox="0 0 20 19" aria-hidden="true"${hearts - i >= 0.5 ? ' class="on"' : ''}><path d="${HEART}"/></svg>`).join(''); // our own drawing
    b.append(picture, Object.assign(document.createElement('span'), { className: 'v-name', textContent: name }), bond, Object.assign(document.createElement('small'), { textContent: text }));
    b.addEventListener('click', open);
    return li;
  }

  // ---- your hand on it ----
  #clicked(e: MouseEvent): void {
    if (!this.on) return;
    const { sounds } = this.#p, { look } = this.#panel, b = (e.target as Element).closest('button'), panel = this.#panel;
    const box = boxOf(b ?? this.#card), x = e.clientX || box.x + box.w / 2, y = e.clientY || box.y + box.h / 2; // a key has no place
    panel.touch(x, y, b);
    if (!b) return;
    if (b.dataset.heart !== undefined) {
      const i = Number(b.dataset.heart), h = this.#where?.hearts[i];
      this.#beats[i] = 1;
      sounds.heart(look, i);
      if (h) panel.sparkle(h.x, h.y, 9, 26);
      return;
    }
    if (b.id === 'follow') {
      sounds.follow(look, this.#p.follows());
      for (let i = 0; i < 5; i++) panel.sparkle(box.x + (box.w * (i + 0.5)) / 5, box.y + box.h / 2, 5, 50);
      return;
    }
    if (b.id === 'wish-yes' || b.id === 'wish-no') {
      sounds.answer(look, b.id === 'wish-yes');
      if (b.id === 'wish-yes') panel.sparkle(x, y, 34, 90);
      return;
    }
    if (b.dataset.fold !== undefined) return this.#fold(true);
    if (b.classList.contains('n-more')) {
      this.#form.turns?.(b);
      this.#tidy();
      return sounds.press(look, 4);
    }
    const part = b.dataset.part as Part | undefined;
    if (part) {
      const hollow = this.#form.name === 'hollow', opened = this.#part !== part;
      if (hollow && part === 'things' && !this.#part) return sounds.press(look, stepOf(b)); // they are there already
      if (opened && part !== 'ask' && !(hollow && part === 'things')) hollow && part !== 'menu' ? sounds.board(look, stepOf(b)) : sounds.press(look, stepOf(b));
      this.show(opened ? part : null);
      return panel.sparkle(x, y, part === 'ask' ? 18 : 5, part === 'ask' ? 60 : 26);
    }
    if (b.id === 'its-room' && this.#form.name === 'hollow') return sounds.view(look, b.textContent === 'The fire'); // the page has answered already
    const answer = !!b.closest('#card-asks');
    panel.sparkle(x, y, answer ? 16 : 5, answer ? 60 : 24);
    if (b.id !== 'close' && b.id !== 'own-done' && b.id !== 'goodbye-no' && b.type !== 'submit' && b.dataset.b !== 'bare') sounds.press(look, stepOf(b)); // those close, or are said
    else if (b.closest('#card-talk-line, #card-say')) sounds.press(look, 6);
  }

  // ---- its hearts and its bud ----
  #laid(): void {
    this.#fitDrawer(); // what stands above it may have grown
    const hearts = [...this.#frame.querySelectorAll('[data-heart]')].map((e) => boxOf(e)), bud = this.#frame.querySelector<HTMLElement>('.v-bud')!, b = boxOf(bud), c = boxOf(this.#frame);
    if (!hearts[0]?.w) return void (this.#where = null);
    const spots = hearts.map((h) => ({ x: h.x + h.w / 2, y: h.y + h.h / 2 })), y = spots[0].y;
    this.#where = {
      hearts: spots, one: hearts[0].h / 38, card: c,
      twig: way([[spots[0].x - this.#form.twig * (c.w / this.#frame.offsetWidth || 1), y + 26], [spots[0].x + 11, y + 17], [spots[4].x, y + 21], [spots[9].x + 16, y + 15]]),
      bud: b.w ? { x: b.x + b.w / 2, y: b.y + b.h * 0.4, h: b.h, e: bud } : null,
    };
  }
  #paint(g: Brush, th: Theme, t: number, seconds: number): boolean {
    const w = this.#where;
    if (!w) return false;
    let moves = false;
    if (this.#form.grows) (({ x, y }) => this.#form.grows!(g, t, x, y))(w.card);
    if (!th.water) stem(g, w.twig, smooth(0, 1, t - 1), 1.8, th.stem);
    w.hearts.forEach(({ x, y }, i) => {
      const hangs = y + HANGS[i], grown = clamp((t - 1.3 - i * 0.07) * 3);
      if (!th.water && grown > 0) {
        g.strokeStyle = th.stem[1];
        g.lineWidth = 1.1 * grown;
        g.beginPath();
        g.moveTo(x - 2, y + 19 * w.one);
        g.quadraticCurveTo(x + 1, y + 16 * w.one, x, hangs + 12 * w.one);
        g.stroke();
      }
      if (this.#beats[i] > 0) {
        this.#beats[i] = Math.max(0, this.#beats[i] - seconds * 1.9);
        moves = true;
      }
      const golden = i === EARNED_HEARTS;
      paintHeart(g, th, x, hangs, { full: golden ? (this.#hearts >= YOUR_HEARTS ? 1 : 0) : clamp(this.#hearts - i), golden, size: pop((t - 1.4 - i * 0.08) / 0.9) * w.one, beat: this.#beats[i], seed: i });
    });
    if (!w.bud) return moves;
    const { x, y, h, e } = w.bud, size = pop((t - 1.9) / 1), to = this.#part === 'ask' ? 1 : e.matches(':hover') ? 0.22 : 0;
    this.#open = opens(this.#open, to, seconds);
    if (this.#open !== to || (t < 9 && !calm.matches)) moves = true; // it glows and dims for a while, and then rests
    const light = t < 9 ? lerp(0.5 + 0.5 * Math.sin(t * 1.25 - 1), 0.55, smooth(7, 9, t)) : 0.55;
    if (size <= 0) return moves;
    lit(g, !th.day, () => glow(g, x, y, (62 + this.#open * 16) * size, th.day ? '#ffd873' : th.water ? '#ff9fc4' : '#ffe6a0', 0.62 + light * 0.38));
    paintBloom(g, th, x, y, this.#open, size * (h / 92) * 1.18);
    return moves;
  }
}
