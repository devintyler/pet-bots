// The little faces along the bottom of a wide screen: "Low mist". Grasses and flowers (in the cave, crystals) grow out of a low
// mist, with everybody who lives here among them. The buttons are those of the small row (card.ts, forms.ts, words.ts).
import { Sparks, TAU, dice, glow, lay, lit, plant, pop, push, sheet, swing } from './paint.ts';
import type { Brush, Sheet, Sway } from './paint.ts';
import { Loop, WATCHED, boxOf, calm, fineness, really, sized } from './panel.ts';
import { paintBloom } from './pieces.ts';
import { screenIs } from './screen.ts';
import type { UiSounds } from './sound.ts';
import { LOOKS, themeOf } from './themes.ts';
import type { LookName, Theme } from './themes.ts';

/** A blade or a flower: how high it grows, how it leans, and when it comes up. */
type Blade = Sway & { high: number; lean: number; kind: number; flowers: boolean; from: number; turn: number };
type Face = { e: HTMLElement; x: number };

const TALL = 210; // of the canvas
const MIST = { tall: 150, day: 'rgba(246,248,235,.85)', night: 'rgba(20,47,75,.8)', cave: 'rgba(19,66,87,.8)', nook: 'rgba(56,32,15,.85)', 'nook-day': 'rgba(56,32,15,.85)' } as const;
const HALF = 400; // the grasses reach at least so far to both sides
/** Where the signs and the light stand about a face: to the side, above the foot of the row, and how large. On a phone all is smaller. */
const SPOTS = { wide: { bud: 28, aside: 30, ring: 32, up: 98, low: 52, glow: 72, r: 64, size: 1 }, phone: { bud: 21, aside: 21, ring: 22, up: 72, low: 38, glow: 48, r: 46, size: 0.74 } } as const;
const NOTES = [3, 5, 1, 7, 2, 6, 4, 8]; // of the faces, from the left

export class FaceRow {
  #row: HTMLElement;
  #sounds: UiSounds;
  #under = Object.assign(document.createElement('div'), { className: 'ui-low', hidden: true });
  #canvas: HTMLCanvasElement;
  #look: LookName | null = null;
  #on = false;
  #begun = 0;
  #faces: Face[] = [];
  #blades: Blade[] = [];
  #mist: { look: LookName; sheet: Sheet } | null = null;
  #left = 0; // where the canvas begins
  #wide = 0;
  #laidFor = '';
  #chosen: string | null = null;
  #sparks = new Sparks();
  #loop = new Loop((now, seconds) => this.#frame(now, seconds));
  #hand = { x: 0, y: 0 };

  constructor(row: HTMLElement, sounds: UiSounds) {
    this.#row = row;
    this.#sounds = sounds;
    this.#under.setAttribute('aria-hidden', 'true');
    this.#canvas = this.#under.appendChild(document.createElement('canvas'));
    row.before(this.#under);
    row.addEventListener('scroll', () => this.relay(), { passive: true }); // a phone: the faces go by under the finger
    new ResizeObserver(() => this.relay()).observe(row);
    new MutationObserver((records) => records.some(really) && this.relay()).observe(row, WATCHED);
    row.addEventListener('pointerover', (e) => {
      const b = (e.target as Element).closest('button');
      if (!this.#on || !this.#look || !b || b.contains(e.relatedTarget as Node | null)) return;
      this.#sounds.hover(this.#look, NOTES[Math.max(0, this.#faces.findIndex((f) => f.e === b)) % NOTES.length], true);
    });
    row.addEventListener('click', (e) => {
      const b = (e.target as Element).closest('button');
      if (!b || !this.#on || !this.#look || calm.matches) return;
      const box = boxOf(b);
      this.#sparks.add(box.x + box.w / 2 - this.#left, TALL - (innerHeight - box.y) + 20, 12, 40, themeOf(this.#look).sparks);
      this.#loop.wake();
    });
    addEventListener('pointermove', (e) => this.#passes(e), { passive: true });
  }
  /** How much of the screen's bottom it takes. */
  get height(): number {
    return this.#row.offsetHeight || 108;
  }
  /** The grown row on a wide screen, or the small one. */
  arrange(on: boolean): void {
    this.#on = on;
    this.#under.hidden = !on;
    document.body.classList.toggle('mist', on);
    this.relay();
  }
  /** Whose card is open, or who is followed: a light behind that one. */
  set chosen(id: string | null) {
    if (id === this.#chosen) return;
    this.#chosen = id;
    this.#loop.wake();
    // On a phone it may be out of the row: it comes into it, whoever has chosen it. Only the row moves, never the page.
    const e = id && this.#on && screenIs.phone ? this.#row.querySelector<HTMLElement>(`[data-who="${CSS.escape(id)}"]`) : null;
    if (!e) return;
    const row = this.#row.getBoundingClientRect(), b = e.getBoundingClientRect(), out = b.left < row.left + 20 ? b.left - row.left - 20 : b.right > row.right - 20 ? b.right - row.right + 20 : 0;
    if (out) this.#row.scrollBy({ left: out, behavior: calm.matches ? 'auto' : 'smooth' });
  }
  look(look: LookName): void {
    if (look === this.#look) return;
    const first = !this.#look;
    this.#look = look;
    for (const e of [this.#under, this.#row]) {
      e.classList.remove(...LOOKS);
      e.classList.add(look);
    }
    this.#begun = performance.now() - (first || calm.matches ? 20_000 : 0); // behind the loading screen nobody would see it grow
    this.#loop.wake();
  }

  /** Looks where the faces are. The grasses are sown again only when the row has become wider or narrower, or somebody came or went. */
  relay(): void {
    if (!this.#on) return;
    if (screenIs.phone) { // at whichever end there are more of them, the row fades out (phone.css)
      const { scrollLeft, scrollWidth, clientWidth, classList } = this.#row;
      for (const [end, more] of [['before', scrollLeft > 4], ['after', scrollLeft < scrollWidth - clientWidth - 4]] as const) if (classList.contains(`more-${end}`) !== more) classList.toggle(`more-${end}`, more);
    }
    this.#faces = [...this.#row.querySelectorAll<HTMLElement>(':scope > button')].filter((e) => e.offsetWidth > 0).map((e) => {
      const b = boxOf(e);
      return { e, x: b.x + b.w / 2 };
    });
    const xs = this.#faces.map((f) => f.x), middle = innerWidth / 2;
    const half = Math.min(middle, Math.max(HALF, ...xs.map((x) => Math.abs(x - middle) + 150)));
    const now = JSON.stringify([innerWidth, fineness(), screenIs.phone || xs.map(Math.round)]); // there the grasses stay low everywhere, and need not be sown anew while the faces go by
    if (now !== this.#laidFor) {
      this.#laidFor = now;
      this.#left = Math.round(middle - half - 40);
      this.#wide = Math.round(half * 2 + 80);
      sized(this.#canvas, this.#wide, TALL);
      this.#mist = null;
      this.#canvas.style.left = `${this.#left}px`;
      this.#sow(half, xs.map((x) => x - this.#left));
    }
    this.#loop.wake();
  }
  /**
   * The mist itself, thick at the foot and thin at the top and at both ends. It is painted into the canvas, once, and has no blur
   * behind it: it is always there, and a mask or a blur would be worked out again with every picture of the home.
   */
  #mistIn(look: LookName): Sheet {
    if (this.#mist?.look === look) return this.#mist.sheet;
    const wide = this.#wide, ends = Math.min(0.45, (innerWidth * 0.13) / wide);
    const made = sheet(wide, MIST.tall, (g) => {
      g.fillStyle = MIST[look];
      g.fillRect(0, 0, wide, MIST.tall);
      g.globalCompositeOperation = 'destination-in';
      for (const [x, y, stops] of [[0, MIST.tall, [[0, 0], [0.62, 1], [1, 1]]], [wide, 0, [[0, 0], [ends, 1], [1 - ends, 1], [1, 0]]]] as const) {
        const fade = g.createLinearGradient(0, 0, x, y);
        for (const [at, much] of stops) fade.addColorStop(at, `rgba(0,0,0,${much})`);
        g.fillStyle = fade;
        g.fillRect(0, 0, wide, MIST.tall);
      }
    }, 1);
    this.#mist = { look, sheet: made };
    return made;
  }
  #sow(half: number, xs: readonly number[]): void {
    const r = dice(32), middle = this.#wide / 2;
    this.#blades = [];
    for (let x = middle - half; x < middle + half; x += 9 + r() * 15) {
      const out = Math.abs(x - middle) / half, under = screenIs.phone || xs.some((f) => Math.abs(f - x) < 44); // low in front of a face
      this.#blades.push({ x, y: TALL + 1, high: under ? 9 + r() * 11 : (26 + r() * 30) * (1 - out * 0.35), lean: (r() - 0.5) * 0.5, kind: (r() * 3) | 0, flowers: !under && r() > 0.55, from: 0.5 + out * 0.9 + r() * 0.4, turn: r() * 6, ang: 0, vel: 0 });
    }
  }
  #passes(e: PointerEvent): void {
    if (!this.#on || !this.#look || e.clientY < innerHeight - 90) return;
    const dx = e.clientX - this.#hand.x, far = Math.hypot(dx, e.clientY - this.#hand.y);
    if (far < 5) return;
    this.#hand = { x: e.clientX, y: e.clientY };
    // They move and are not heard: here only the faces themselves sound (I66).
    const n = push(this.#blades, e.clientX - this.#left, TALL - (innerHeight - e.clientY) + 18, 48, Math.sign(dx) * Math.min(26, far) * 0.085);
    if (n) this.#loop.wake();
  }

  #frame(now: number, seconds: number): boolean {
    if (!this.#on || !this.#look) return false;
    const t = (now - this.#begun) / 1000, th = themeOf(this.#look), g = this.#canvas.getContext('2d')!, k = fineness(), at = screenIs.phone ? SPOTS.phone : SPOTS.wide;
    let moves = t < 4;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, this.#wide, TALL);
    g.drawImage(this.#mistIn(this.#look), 0, TALL - MIST.tall, this.#wide, MIST.tall);
    for (const { e, x } of this.#faces) if (e.dataset.who && e.dataset.who === this.#chosen) lit(g, !th.day, () => glow(g, x - this.#left, TALL - at.glow, at.r, th.chosen, 0.85));
    for (const b of this.#blades) {
      if (swing(b, seconds)) moves = true;
      const q = pop((t - b.from) / 1.1);
      if (q <= 0) continue;
      const high = b.high * q, lean = b.lean + b.ang * 0.6;
      if (th.water) {
        plant(g, th.leaves[b.kind], b.x, b.y + 3, lean, high / 38);
        continue;
      }
      plant(g, th.leaves[2], b.x, b.y + 2, lean, high / 36, 0.62);
      if (!b.flowers) continue;
      const x = b.x + Math.sin(lean) * high, y = b.y - Math.cos(lean) * high;
      g.strokeStyle = th.stem[1];
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(b.x, b.y);
      g.quadraticCurveTo(b.x, b.y - high * 0.6, x, y - 7);
      g.stroke();
      lay(g, th.flower, x, y - 8, b.turn, 0.4 * q);
    }
    const q = pop((t - 1.8) / 0.8);
    if (q > 0) for (const f of this.#faces) this.#signs(g, th, f.e.classList, f.x - this.#left, q);
    if (this.#sparks.paint(g, seconds, !th.day)) moves = true;
    return moves;
  }
  /** Small signs beside a face: a bud for whoever asks or wishes, and a tear, a broken heart, or the ring for whoever is over there. */
  #signs(g: Brush, th: Theme, is: DOMTokenList, x: number, grown: number): void {
    const at = screenIs.phone ? SPOTS.phone : SPOTS.wide, y = TALL - at.up, q = grown * at.size;
    if (is.contains('asks') || is.contains('wishes')) {
      lit(g, !th.day, () => glow(g, x - at.bud, y, 24 * q, th.day ? '#ffd873' : '#ffe6a0', 0.95));
      paintBloom(g, th, x - at.bud, y, 0, 0.62 * q);
    }
    if (is.contains('jealous')) envy(g, x + at.aside, y + 3, 11 * q);
    else if (is.contains('lonely')) {
      g.save();
      g.translate(x + at.aside, y + 4);
      g.scale(q, q);
      glow(g, 0, 0, 20, '#8fd0ff', 0.7);
      g.beginPath();
      g.moveTo(0, -12);
      g.bezierCurveTo(4, -4, 8, 0, 8, 4);
      g.arc(0, 4, 8, 0, Math.PI);
      g.bezierCurveTo(-8, 0, -4, -4, 0, -12);
      const body = g.createRadialGradient(-3, 0, 0.5, 0, 2, 12);
      body.addColorStop(0, '#ffffff');
      body.addColorStop(0.45, '#a5d6f7');
      body.addColorStop(1, '#4f94cf');
      g.fillStyle = body;
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,.8)';
      g.lineWidth = 1;
      g.stroke();
      g.restore();
    }
    if (is.contains('elsewhere')) {
      g.save();
      g.translate(x + at.ring, TALL - at.low);
      glow(g, 0, 0, 20 * q, '#a99af0', 0.8);
      g.strokeStyle = th.day ? '#7a68cf' : '#cfc6ff';
      g.lineWidth = 3;
      g.setLineDash([4.4, 2]);
      g.beginPath();
      g.arc(0, 0, 7 * q, 0, TAU);
      g.stroke();
      g.restore();
    }
  }
}

/**
 * Jealous: the very sign that stands over its head (`envy` in draw/paint/signs.ts), a round white badge with a cracked green heart (I58).
 * `size` is its radius. The numbers are those of the drawing there, where 1 is the edge of the badge and up is up.
 */
function envy(g: Brush, x: number, y: number, size: number): void {
  if (size <= 0) return;
  const INK = '#08200f', ROUND = 0.92 * 0.95; // how much smaller the heart is there than its own sums
  g.save();
  g.translate(x, y);
  glow(g, 0, 0, size * 1.9, '#8fe07a', 0.45);
  g.scale(size, -size);
  g.lineJoin = g.lineCap = 'round';
  g.beginPath();
  g.arc(0, 0, 0.98, 0, TAU);
  g.fillStyle = '#fffdf5';
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 0.13;
  g.stroke();
  g.save();
  g.translate(0, 0.04 - 0.55 / ROUND);
  g.scale(1 / ROUND, 1 / ROUND);
  g.beginPath(); // two straight sides from the tip, and two round shoulders
  g.moveTo(0, 0);
  g.lineTo(0.5, 0.5);
  g.arc(0.25, 0.75, 0.3535, -Math.PI / 4, Math.PI * 0.75);
  g.arc(-0.25, 0.75, 0.3535, Math.PI / 4, Math.PI * 1.25);
  g.closePath();
  g.lineWidth = 0.2;
  g.stroke();
  g.fillStyle = '#59d133';
  g.fill();
  g.restore();
  g.beginPath();
  for (const [u, v] of [[0.06, 0.46], [-0.14, 0.14], [0.12, -0.1], [-0.03, -0.5]]) g.lineTo(u, v);
  g.lineWidth = 0.13;
  g.stroke();
  g.restore();
}

/** A little face in the row: its picture, or the first letter until that is drawn, and its name, which only the grown row shows. */
export function face(button: HTMLElement, name: string, picture?: string): void {
  const pic = Object.assign(document.createElement('span'), { className: 'pic' });
  pic.append(picture ? Object.assign(new Image(), { src: picture, alt: '' }) : name.slice(0, 1));
  button.replaceChildren(pic, Object.assign(document.createElement('span'), { className: 'name', textContent: name }));
}
