// The card of a creature that is in the old tree, on a wide screen: "One hollow". The same parts as the card outside, carved into the
// wood, and first of all its room: its own wallpaper, what you gave it on two shelves, and apart from them, in a basket with its face
// on it, what it carries. Everything else comes down on a board in front of the room.
//
// This is only a form for the card (`Form` in creature-card.ts), which moves the parts in here and knows what they do.
import { ROOM_SHELF } from '../../shared/tree.ts';
import type { RoomNow } from '../../shared/tree.ts';
import { TAU, clamp, dice, glow, mix, pop } from './paint.ts';
import type { Brush, Spot } from './paint.ts';
import { SIGNS, here } from './arrange.ts';
import { opener, parts } from './creature-card.ts';
import type { Form, Part } from './creature-card.ts';
import { calm, fineness } from './panel.ts';
import type { Shape } from './panel.ts';
import type { LookName } from './themes.ts';
import { TONES, arch, basket, fern, hollow, moss, paintOn, rope, shelf, sign, trace } from './tree-wood.ts';
import type { Tone } from './tree-wood.ts';

const W = 476, H = 750, ROUND = 90;
const ROOM = { x: 26, y: 180, w: 424, h: 226 }, SHELVES = [281, 375], WINDOW = { x: 100, y: 230, r: 32 };
const BAG = { x: 102, y: 398, wide: 128 };
const BOARD = { x: 38, y: 186, w: 400, low: 206, tall: 462 }, CHAT = { x: 28, y: 418, w: 420, h: 230 }, MENU = { w: 232 };
/** These need more than the room's place: their board hangs down over the buttons as well. */
const TALL: readonly (Part | null)[] = ['own', 'forms', 'lines', 'goodbye'];
/** So many are seen at a time; a tap on "+3" shows the next. */
const SEEN = { 'card-room-row': ROOM_SHELF, 'card-basket': 4 } as const;
const DROPS = 460; // ms that a board takes to come down

const FRAME = `
  <div class="v-head">${here('card-name', 'card-feel')}</div>
  ${parts.hearts}
  <div class="v-top"><button type="button" data-b="tiny" data-part="menu" data-step="1" aria-expanded="false" aria-label="More about it" title="More about it">${SIGNS.more}</button>${here('close')}</div>
  <button type="button" class="v-bud" data-part="ask" aria-expanded="false" hidden></button>
  <div class="n-room">${here('card-room')}<p class="v-none">Nothing from you yet.</p><button type="button" class="n-more" data-of="card-room-row" hidden></button>
    <div class="n-bag">${here('card-basket')}<canvas aria-hidden="true"></canvas><button type="button" class="n-more" data-of="card-basket" hidden></button></div></div>
  <div class="v-acts">${here('follow', 'brush', 'its-room')}</div>
  <div class="v-mind" hidden><span class="v-picture"></span><div><h3>On its mind</h3>${here('card-mind')}</div></div>
  <div class="v-talk">${parts.chat}${here('card-talk', 'card-say')}</div>
  <div class="v-tabs">${opener('things', 'Things', 3)}${opener('friends', 'Friends', 5)}${opener('about', 'About', 8)}</div>
  <div class="v-drawer" data-late hidden><div class="v-scroll" data-clip>
    <div class="v-part n-one" data-is="thing"></div>
    ${parts.common}
  </div></div>
  <div class="v-menu" data-late hidden>${parts.menu}</div>`;

/** Ivy on the rim, on both sides and over the top. `c`: the card as it is on the screen, which may be smaller than it was drawn. */
const IVY: Shape = {
  vines(c) {
    const k = c.w / W, on = (points: readonly Spot[]) => points.map(([x, y]): Spot => [c.x + x * k, c.y + y * k]);
    return [
      { points: on([[30, 84], [14, 150], [20, 220], [5, 290], [13, 360]]), every: 8, wide: 2.2, from: 0.7, takes: 1.5 },
      { points: on([[420, 40], [452, 96], [466, 166], [458, 240], [470, 306]]), every: 9, wide: 2.2, from: 0.9, takes: 1.5 },
      { points: on([[170, -6], [205, 14], [250, 6], [280, 24]]), every: 7, wide: 2.2, from: 1.1, takes: 1.5 },
    ];
  },
  flowers: [],
};
const FERNS = [[-20, 760, -0.42, 1.05, 0.6], [8, 766, -0.08, 0.75, 0.8], [496, 758, 0.42, 1, 0.7], [470, 766, 0.8, 0.7, 0.9]] as const;

/** Whose card it is: its room, if it has one, and its face. */
export type Dwelling = { room: RoomNow | undefined; face: HTMLImageElement | null };

export class TreeCard implements Form {
  readonly name = 'hollow';
  readonly classes = ['carved'];
  readonly frame = FRAME;
  readonly shape = IVY;
  readonly twig = 24;
  readonly quick = 1.8;
  readonly words = [0.4, 0.07] as const;
  readonly wait = DROPS / 1000 - 0.1;
  readonly wood = Object.assign(document.createElement('div'), { className: 'n-wood' });
  #of: () => Dwelling;
  #trunk = this.wood.appendChild(document.createElement('canvas'));
  #moss = this.wood.appendChild(document.createElement('canvas'));
  #mind = this.wood.appendChild(Object.assign(document.createElement('div'), { className: 'n-plate mind' }));
  #talk = this.wood.appendChild(Object.assign(document.createElement('div'), { className: 'n-plate talk' }));
  #window = this.wood.appendChild(Object.assign(document.createElement('div'), { className: 'n-window' })); // what comes down is seen only in here
  #board = this.#window.appendChild(document.createElement('canvas'));
  #chat = this.wood.appendChild(Object.assign(document.createElement('canvas'), { className: 'n-chat', hidden: true }));
  #menu = this.wood.appendChild(Object.assign(document.createElement('canvas'), { className: 'n-menu', hidden: true }));
  #painted = { trunk: '', board: '', more: '', menu: '' };
  #zoom = 1;
  #tone: Tone = TONES.night;
  #part: Part | null = null;
  #pages = new Map<string, number>();
  #inner: HTMLElement | null = null;

  constructor(of: () => Dwelling) {
    this.#of = of;
  }

  /** In the middle between what stands above and the faces below, and smaller if there is not the room. */
  place(card: HTMLElement, rowHeight: number, over: number): void {
    const room = innerHeight - rowHeight, fits = (from: number) => (room - 28 - from) / (H + 24), low = fits(over) < 0.8, from = low ? 6 : over;
    const zoom = clamp(fits(from), 0.6, 1), top = Math.max(from + 24 * zoom, from + 24 * zoom + (room - 28 - from - (H + 24) * zoom) / 2);
    this.#zoom = zoom;
    card.classList.toggle('low', low);
    for (const { style } of [card, this.wood]) {
      style.setProperty('--zoom', zoom.toFixed(3));
      style.setProperty('--left', `${(38 * zoom).toFixed(1)}px`);
      style.setProperty('--top', `${top.toFixed(1)}px`);
    }
    this.#paint();
  }
  opens(frame: HTMLElement, look: LookName): void {
    this.#inner = frame;
    this.#tone = look === 'nook-day' ? TONES.day : TONES.night;
    this.#pages.clear();
    this.#paint();
    this.tidy(frame);
    if (calm.matches) return;
    // The wood slides in under words that stand still from the start (B33); the moss grows over it from the middle.
    this.wood.animate([{ opacity: 0, translate: '-46px 0' }, { opacity: 1, offset: 0.5 }, { opacity: 1, translate: '0 0' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' });
    this.#moss.animate([{ clipPath: 'ellipse(0% 0%)' }, { clipPath: 'ellipse(75% 75%)' }], { duration: 1000, delay: 220, fill: 'backwards', easing: 'ease-in-out' });
    const hops = [{ opacity: 0, translate: '0 -30px' }, { opacity: 1, translate: '0 0', offset: 0.45, easing: 'ease-out' }, { translate: '0 -5px', offset: 0.72, easing: 'ease-in' }, { opacity: 1, translate: '0 0' }];
    [...frame.querySelectorAll('#card-room-row button:not([hidden]), #card-basket button:not([hidden])')].forEach((e, i) => e.animate(hops, { duration: 380, delay: 380 + i * 35, fill: 'backwards', easing: 'ease-in' }));
  }
  look(look: LookName): void {
    this.#tone = look === 'nook-day' ? TONES.day : TONES.night;
    this.#paint();
  }
  closes(): void {
    this.shows(null, true);
    this.chats(false);
  }
  /** Another part is open: a board comes down with it, or goes up again. */
  shows(part: Part | null, quiet = false): void {
    const board = part === 'menu' ? null : part, was = this.#part === 'menu' ? null : this.#part;
    this.#part = part;
    this.#menu.hidden = part !== 'menu';
    this.#window.classList.toggle('tall', TALL.includes(board ?? was));
    this.#window.classList.toggle('on', !!board);
    if (part) this.#paint();
    this.#board.getAnimations().forEach((a) => a.cancel());
    this.#board.hidden = !board;
    if (quiet || calm.matches) return;
    const up = `0 ${-(TALL.includes(board ?? was) ? BOARD.tall : BOARD.low) - 90}px`;
    if (board) {
      // Its words come down with it. They are in another layer, so both make the very same way.
      const way = [{ translate: up }, { translate: '0 9px', offset: 0.62, easing: 'ease-in-out' }, { translate: '0 -3px', offset: 0.84, easing: 'ease-in-out' }, { translate: '0 0' }];
      for (const e of [this.#board, this.#inner?.querySelector('.v-scroll')]) e?.animate(way, { duration: DROPS, easing: 'cubic-bezier(.5,0,.6,1)' });
    } else if (was) {
      this.#board.hidden = false;
      this.#board.animate([{ translate: '0 0' }, { translate: up }], { duration: 240, easing: 'ease-in' }).onfinish = () => (this.#board.hidden = true);
    }
    if (part === 'menu') this.#menu.animate([{ opacity: 0, translate: '-34px 0' }, { opacity: 1, translate: '0 0' }], { duration: 260, easing: 'ease-out' });
  }
  chats(on: boolean): void {
    this.#chat.hidden = !on;
    if (on && !calm.matches) this.#chat.animate([{ opacity: 0, clipPath: 'inset(90% -20px -20px)' }, { opacity: 1, clipPath: 'inset(-20px)' }], { duration: 320, easing: 'cubic-bezier(.3,.8,.3,1)' });
  }
  /** Shows as many as there is room for, and says how many more there are. */
  tidy(frame: HTMLElement): void {
    for (const more of frame.querySelectorAll<HTMLElement>('.n-more')) {
      const id = more.dataset.of as keyof typeof SEEN, all = [...document.getElementById(id)!.children] as HTMLElement[], many = SEEN[id];
      const pages = Math.max(1, Math.ceil(all.length / many)), page = (this.#pages.get(id) ?? 0) % pages;
      all.forEach((e, i) => {
        const hidden = Math.floor(i / many) !== page;
        if (e.hidden !== hidden) e.hidden = hidden;
      });
      const words = `+${all.length - Math.min(many, all.length - page * many)}`;
      if (more.hidden !== (pages < 2)) more.hidden = pages < 2;
      if (more.textContent !== words) more.textContent = words;
      more.title = 'Show the others';
      more.setAttribute('aria-label', `Show the other ${words.slice(1)}`);
    }
    // By what the page has written, not by what a part that is open hides for the moment.
    const mind = !document.getElementById('card-mind')!.hidden, talk = !document.getElementById('card-talk')!.hidden || !document.getElementById('card-say')!.hidden;
    for (const e of [frame, this.wood]) if (e.classList.contains('quiet') === mind) e.classList.toggle('quiet', !mind);
    if (this.#mind.hidden === mind) this.#mind.hidden = !mind;
    if (this.#talk.hidden === talk) this.#talk.hidden = !talk;
    this.#paint(); // its room may have been built, or its face drawn, meanwhile
  }
  /** "+3" was pressed. */
  turns(more: HTMLElement): void {
    const id = more.dataset.of!;
    this.#pages.set(id, (this.#pages.get(id) ?? 0) + 1);
  }
  /** On top of everything, while it grows. */
  grows(g: Brush, t: number, x: number, y: number): void {
    for (const [fx, fy, turn, size, from] of FERNS) {
      const q = pop((t - from) / 1.4);
      if (q > 0) fern(g, x + fx * this.#zoom, y + fy * this.#zoom, turn + (1 - q) * 0.5, q * size * this.#zoom);
    }
  }

  // ---- the wood ----
  /** Paints anew only what does not look as it should now. */
  #paint(): void {
    const { room, face } = this.#of(), tone = this.#tone, zoom = this.#zoom;
    if (!this.#inner) return;
    const wood = `${tone.edge} ${zoom.toFixed(3)} ${fineness()}`, trunk = JSON.stringify([wood, room && [room.built, room.wall, room.pattern], !!face, face?.src.length]);
    if (this.#painted.trunk !== trunk) {
      this.#painted.trunk = trunk;
      const outline = arch(W, H);
      paintOn(this.#trunk, W, H, ROUND, zoom, (g) => {
        hollow(g, outline, tone);
        g.save();
        trace(g, outline);
        g.clip();
        glow(g, 238, 90, 260, '#ffb765', 0.22 + 0.14 * tone.lamp);
        g.restore();
        roomIn(g, room, tone);
        basket(g, BAG.x - BAG.wide / 2, BAG.y - BAG.wide * 0.52, BAG.wide, BAG.wide * 0.5, 'back');
        bagFront(g, face); // also here, under the things: this layer is still there while the card fades
      });
      const front = this.#inner.querySelector<HTMLCanvasElement>('.n-bag canvas')!;
      paintOn(front, W, H, 0, zoom, (g) => bagFront(g, face));
    }
    if (this.#painted.more !== wood) {
      this.#painted.more = wood;
      this.#painted.board = '';
      paintOn(this.#moss, W, H, ROUND, zoom, (g) => {
        moss(g, [[-6, 190], [8, 112], [46, 46], [104, 10], [180, -8], [262, -14]], 22, 5);
        moss(g, [[-14, 764], [60, 765], [170, 763]], 28, 7);
        moss(g, [[320, 763], [410, 765], [490, 746]], 30, 9);
      });
      paintOn(this.#chat, CHAT.w, CHAT.h, 14, zoom, (g) => {
        sign(g, 0, 0, CHAT.w, CHAT.h, tone, 5);
      });
    }
    if (this.#part === 'menu') {
      // As long as what hangs on it: a visitor, or one without other forms, has less there.
      const h = 28 + 56 * [...this.#inner.querySelectorAll<HTMLElement>('.v-menu button')].filter((b) => !b.hidden).length, menu = `${wood} ${h}`;
      if (this.#painted.menu !== menu) paintOn(this.#menu, MENU.w, h, 14, zoom, (g) => sign(g, 0, 0, MENU.w, h, tone, 9));
      this.#painted.menu = menu;
    }
    if (!this.#part || this.#part === 'menu') return;
    const h = TALL.includes(this.#part) ? BOARD.tall : BOARD.low, board = `${wood} ${h}`;
    if (this.#painted.board === board) return;
    this.#painted.board = board;
    paintOn(this.#board, BOARD.w, h + 70, 14, zoom, (g) => {
      rope(g, 46, 0, 40, 86);
      rope(g, BOARD.w - 46, 0, BOARD.w - 40, 86);
      sign(g, 0, 70, BOARD.w, h, tone, 4);
    });
  }
}

/** Its own wallpaper in the light of its window, the floor, and two shelves. One that has no room yet sees bare boards. */
function roomIn(g: Brush, room: RoomNow | undefined, tone: Tone): void {
  const { x, y, w, h } = ROOM, day = tone === TONES.day, opening = () => (g.beginPath(), g.roundRect(x, y, w, h, 20));
  g.save();
  g.beginPath();
  g.roundRect(x - 7, y - 7, w + 14, h + 14, 26);
  const frame = g.createLinearGradient(0, y, 0, y + h);
  tone.bark.forEach((c, i) => frame.addColorStop(i / 2, c));
  g.fillStyle = frame;
  g.shadowColor = 'rgba(10,4,1,.7)';
  g.shadowBlur = 12;
  g.fill();
  g.restore();
  g.save();
  opening();
  g.clip();
  const dim = day ? 0.1 : 0.3, wall = room?.built ? mix(room.wall, '#2a1408', dim) : tone.plank[0];
  g.fillStyle = wall;
  g.fillRect(x, y, w, h);
  if (room?.built) pattern(g, room.pattern, mix(mix(room.wall, '#fff3d0', 0.2), '#2a1408', dim), wall);
  const random = dice(5);
  for (let k = 0; k < 260; k++) {
    g.fillStyle = random() > 0.5 ? 'rgba(255,240,210,.05)' : 'rgba(30,12,4,.06)';
    g.beginPath();
    g.arc(x + random() * w, y + random() * h, 2 + random() * 9, 0, TAU);
    g.fill();
  }
  const floor = g.createLinearGradient(0, y + h - 26, 0, y + h);
  floor.addColorStop(0, mix(tone.plank[1], '#20100a', 0.25));
  floor.addColorStop(1, tone.plank[0]);
  g.fillStyle = floor;
  g.fillRect(x, y + h - 26, w, 26);
  g.fillStyle = 'rgba(20,8,3,.5)';
  g.fillRect(x, y + h - 27, w, 2);
  // Light from the window by day and from the lamp by night, and the dark in the corners.
  g.globalCompositeOperation = 'soft-light';
  glow(g, WINDOW.x + 40, WINDOW.y + 30, w * 0.85, day ? '#fff6d8' : '#ffc37a', day ? 0.75 : 0.6);
  g.globalCompositeOperation = 'source-over';
  g.shadowColor = tone.deep;
  g.shadowBlur = 26;
  g.lineWidth = 16;
  g.strokeStyle = 'rgba(26,10,4,.85)';
  g.beginPath();
  g.roundRect(x - 9, y - 9, w + 18, h + 18, 28);
  g.stroke();
  g.stroke();
  g.shadowColor = 'transparent';
  windowAt(g, tone, day);
  for (const at of SHELVES) shelf(g, 178, 440, at, tone);
  g.restore();
  opening();
  g.strokeStyle = 'rgba(255,220,170,.24)';
  g.lineWidth = 1;
  g.stroke();
}
/** What is on the wall, the same patterns as in the room itself (shared/tree.ts). */
function pattern(g: Brush, kind: RoomNow['pattern'], colour: string, wall: string): void {
  const { x, y, w, h } = ROOM, right = x + w + 20, foot = y + h + 20;
  g.fillStyle = g.strokeStyle = mix(wall, colour, 0.75);
  /** One at every place of a grid whose rows are moved by half. */
  const spread = (across: number, down: number, draw: (u: number, v: number, row: number) => void) => {
    for (let row = 0, v = y - 10; v < foot; v += down, row++) for (let u = x - 10 + ((row % 2) * across) / 2; u < right; u += across) (g.beginPath(), draw(u, v, row), g.fill());
  };
  if (kind === 'stripes') for (let u = x - 6; u < right; u += 38) g.fillRect(u, y, 17, h);
  else if (kind === 'dots') spread(34, 25, (u, v) => g.arc(u, v, 4.5, 0, TAU));
  else if (kind === 'diamonds') spread(36, 22, (u, v) => (g.moveTo(u, v - 9), g.lineTo(u + 6, v), g.lineTo(u, v + 9), g.lineTo(u - 6, v)));
  else if (kind === 'leaves') spread(40, 28, (u, v, row) => g.ellipse(u, v, 4, 9, row % 2 ? 0.7 : -0.7, 0, TAU));
  else if (kind === 'waves') {
    g.lineWidth = 5;
    g.lineCap = 'round';
    for (let v = y - 6; v < foot; v += 24) {
      g.beginPath();
      for (let u = x - 20; u < right; u += 6) g.lineTo(u, v + Math.sin(u * 0.09) * 5);
      g.stroke();
    }
  }
}
/** A round window: the sky, a far hill, and two bars. */
function windowAt(g: Brush, tone: Tone, day: boolean): void {
  const { x, y, r } = WINDOW;
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.clip();
  const sky = g.createLinearGradient(0, y - r, 0, y + r);
  (day ? ['#9cc9e8', '#d9ecf0', '#fbf0cf'] : ['#141d44', '#33447c', '#7a78ae']).forEach((c, i) => sky.addColorStop(i / 2, c));
  g.fillStyle = sky;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  if (day) {
    g.fillStyle = 'rgba(255,255,255,.7)';
    for (const [a, b, wide] of [[10, -10, 26], [-20, -22, 18], [18, 18, 30]]) (g.beginPath(), g.ellipse(x + a, y + b, wide, 5, 0, 0, TAU), g.fill());
  } else {
    glow(g, x + 13, y - 12, 26, '#fff3cf', 0.9);
    g.fillStyle = '#fff6da';
    for (const [a, b, size] of [[13, -12, 8], [-24, -20, 1.2], [-10, 4, 1.2], [-28, 10, 1.2], [28, 14, 1.2], [2, -32, 1.2]]) (g.beginPath(), g.arc(x + a, y + b, size, 0, TAU), g.fill());
  }
  g.fillStyle = day ? '#6f9158' : '#22364a';
  g.beginPath();
  g.moveTo(x - r, y + r * 0.7);
  g.quadraticCurveTo(x - r * 0.3, y + r * 0.42, x + r * 0.2, y + r * 0.72);
  g.quadraticCurveTo(x + r * 0.6, y + r * 0.52, x + r, y + r * 0.74);
  g.lineTo(x + r, y + r);
  g.lineTo(x - r, y + r);
  g.fill();
  g.restore();
  const wood = g.createLinearGradient(x - r, y - r, x + r, y + r);
  wood.addColorStop(0, tone.edge);
  wood.addColorStop(1, tone.bark[2]);
  g.strokeStyle = wood;
  g.lineWidth = 9;
  g.beginPath();
  g.arc(x, y, r + 2, 0, TAU);
  g.stroke();
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(x, y - r);
  g.lineTo(x, y + r);
  g.moveTo(x - r, y);
  g.lineTo(x + r, y);
  g.stroke();
}
/** The front of the basket that is its own: its face, and a tag that says what the basket is for. */
function bagFront(g: Brush, face: HTMLImageElement | null): void {
  const { x, y, wide } = BAG, r = wide * 0.155, middle = y - wide * 0.27, tag = { w: 60, h: 21, y: y - wide * 0.095 };
  basket(g, x - wide / 2, y - wide * 0.52, wide, wide * 0.5, 'front');
  if (face) {
    g.save();
    g.shadowColor = 'rgba(16,7,3,.7)';
    g.shadowBlur = 6;
    g.fillStyle = '#ffcf7a';
    g.beginPath();
    g.arc(x, middle, r + 2.5, 0, TAU);
    g.fill();
    g.restore();
    g.save();
    g.beginPath();
    g.arc(x, middle, r, 0, TAU);
    g.clip();
    g.fillStyle = '#f7e4bf';
    g.fillRect(x - r, middle - r, r * 2, r * 2);
    g.drawImage(face, x - r - 2, middle - r - 2, r * 2 + 4, r * 2 + 4);
    g.restore();
  }
  g.save();
  g.shadowColor = 'rgba(16,7,3,.55)';
  g.shadowBlur = 5;
  g.shadowOffsetY = 2;
  const paper = g.createLinearGradient(0, tag.y, 0, tag.y + tag.h);
  paper.addColorStop(0, '#f7e3ba');
  paper.addColorStop(1, '#e3bf86');
  g.fillStyle = paper;
  g.beginPath();
  g.roundRect(x - tag.w / 2, tag.y, tag.w, tag.h, 8);
  g.fill();
  g.restore();
  g.fillStyle = '#4a2910';
  g.font = '500 14.5px Literata, Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('Carries', x, tag.y + tag.h / 2 + 0.5);
}
