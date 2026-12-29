// The storybook look: the hollow drawn like a page of a picture book. Brown ink lines that wobble a little, as a hand
// draws them; washes of colour that are darker at their edges and grainy, as watercolour dries; a paper grain over all;
// the fire's warmth laid on as a glaze. All drawn with a canvas pen every frame, except the trunk and the floor, which
// are kept in a picture while the view stands still.
import { css, mix, shade } from './look.ts';
import type { Rgb } from './look.ts';
import { Kept, RIM_STEPS, closeView, roomBox, roomKey, drawCreature, drawNames, eachMark, fireAt, middleOf, onTheDoor, px, py, rimPart, ringView, roomUnder, shapes, trunkOf, wallPath } from './flat.ts';
import type { Env, RoomIn, Shape, View } from './flat.ts';

const INK = '#3a2213';
const PAPER: Rgb = [243, 230, 204];
const hex = (t: string): Rgb => [1, 3, 5].map((i) => parseInt(t.slice(i, i + 2), 16)) as Rgb;
const TAU = Math.PI * 2;

/** The same small numbers for the same seed, so that a hand-drawn line does not shiver from frame to frame. */
function rolls(seed: number): () => number {
  let s = (Math.abs(Math.floor(seed * 9973)) % 233280) + 1;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

export class Book {
  #grain: CanvasPattern | null = null;
  #grainCanvas: HTMLCanvasElement;
  #back: HTMLCanvasElement = document.createElement('canvas'); // the trunk and the floor, kept while the view stands still
  #backKey = '';
  #last: { view: View; list: Shape[]; ringR: number } | null = null;
  #kept = new Kept();

  constructor() {
    // paper: speckles and fibres, drawn once
    const c = (this.#grainCanvas = document.createElement('canvas'));
    c.width = c.height = 256;
    const p = c.getContext('2d')!, roll = rolls(7);
    p.fillStyle = '#fff';
    p.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      const v = 200 + Math.floor(roll() * 55);
      p.fillStyle = `rgba(${v - 30},${v - 45},${v - 70},${0.06 + roll() * 0.12})`;
      p.fillRect(roll() * 256, roll() * 256, 1 + roll() * 1.6, 1 + roll() * 1.6);
    }
    for (let i = 0; i < 140; i++) {
      p.strokeStyle = `rgba(120,90,50,${0.05 + roll() * 0.07})`;
      p.lineWidth = 0.6;
      p.beginPath();
      const x = roll() * 256, y = roll() * 256, a = roll() * TAU, l = 4 + roll() * 14;
      p.moveTo(x, y);
      p.quadraticCurveTo(x + Math.cos(a + 0.5) * l * 0.5, y + Math.sin(a + 0.5) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      p.stroke();
    }
  }
  /** Bytes of the pictures it keeps. */
  bytes(): number {
    return (this.#grainCanvas.width * this.#grainCanvas.height + this.#back.width * this.#back.height) * 4 + this.#kept.bytes();
  }

  // ------------------------------------------------------------------------------------------------ the pen
  /** An ink line through these points, wobbling a little by its seed, darker and thicker in the middle of its run. */
  #ink(g: CanvasRenderingContext2D, points: { x: number; y: number }[], width: number, seed: number, closed = false, colour = INK): void {
    if (points.length < 2) return;
    const roll = rolls(seed);
    const wob = points.map((p) => ({ x: p.x + (roll() - 0.5) * width * 0.9, y: p.y + (roll() - 0.5) * width * 0.9 }));
    g.strokeStyle = colour;
    g.lineCap = g.lineJoin = 'round';
    for (const [w, a, dx] of [[width, 0.9, 0], [width * 0.55, 0.45, width * 0.35]] as const) {
      g.globalAlpha *= a;
      g.lineWidth = w;
      g.beginPath();
      wob.forEach((p, i) => (i ? g.lineTo(p.x + dx, p.y + dx * 0.5) : g.moveTo(p.x + dx, p.y + dx * 0.5)));
      if (closed) g.closePath();
      g.stroke();
      g.globalAlpha /= a;
    }
  }
  /** A wash of watercolour in the current path: the colour, grainy, and darker where it dried at its edge. */
  #wash(g: CanvasRenderingContext2D, path: () => void, colour: Rgb, edge: number, grain = 0.35): void {
    g.save();
    path();
    g.clip();
    g.fillStyle = css(colour);
    g.fill();
    if (this.#grain && grain > 0) {
      g.globalAlpha = grain;
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = this.#grain;
      g.fill();
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    }
    path();
    g.strokeStyle = css(shade(colour, -0.35), 0.28);
    g.lineWidth = edge * 2.2;
    g.stroke();
    g.strokeStyle = css(shade(colour, -0.45), 0.35);
    g.lineWidth = edge * 0.8;
    g.stroke();
    g.restore();
  }
  #ellipse(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
    g.beginPath();
    g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
  }
  #ellipsePoints(x: number, y: number, rx: number, ry: number, from = 0, to = TAU, steps = 40) {
    return Array.from({ length: steps + 1 }, (_, i) => { const a = from + ((to - from) * i) / steps; return { x: x + Math.cos(a) * rx, y: y + Math.sin(a) * ry }; });
  }

  // ------------------------------------------------------------------------------------------------ the hollow
  /** The trunk's inside and its floor: kept as a picture while the view does not move. */
  #hollow(g: CanvasRenderingContext2D, v: View, W: number, H: number, ringR: number, env: Env): void {
    const dpr = Math.min(devicePixelRatio || 1, 2), key = [v.ox, v.oy, v.S, v.tilt, W, H, env.hour, dpr].map((n) => (typeof n === 'number' ? n.toFixed(1) : n)).join();
    if (key !== this.#backKey) {
      this.#backKey = key;
      this.#back.width = Math.round(W * dpr);
      this.#back.height = Math.round(H * dpr);
      const b = this.#back.getContext('2d')!;
      b.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.#paintHollow(b, v, W, H, ringR, env);
    }
    g.drawImage(this.#back, 0, 0, W, H);
  }
  #paintHollow(g: CanvasRenderingContext2D, v: View, W: number, H: number, ringR: number, env: Env): void {
    this.#grain ??= g.createPattern(this.#grainCanvas, 'repeat');
    const T = trunkOf(ringR), cx = px(v, 0), cy = py(v, 0), rx = T * v.S, ry = T * v.S * v.tilt;
    // the paper
    g.fillStyle = css(PAPER);
    g.fillRect(0, 0, W, H);
    // the inside of the trunk: a tall wash, warm low down and deep brown up high, with long grain strokes
    const night = env.hour === 'night' ? 0.25 : env.hour === 'dusk' ? 0.12 : 0;
    const wall = () => { g.beginPath(); g.moveTo(cx - rx, cy); g.lineTo(cx - rx * 1.02, -10); g.lineTo(cx + rx * 1.02, -10); g.lineTo(cx + rx, cy); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI, true); g.closePath(); };
    g.save();
    wall();
    g.clip();
    const up = g.createLinearGradient(0, cy, 0, 0);
    up.addColorStop(0, css(mix(hex('#c48a50'), [40, 22, 14], night)));
    up.addColorStop(0.5, css(mix(hex('#8a5631'), [30, 18, 12], night)));
    up.addColorStop(1, css(mix(hex('#4a2a17'), [20, 12, 8], night)));
    g.fillStyle = up;
    g.fillRect(0, 0, W, cy);
    g.globalAlpha = 0.5;
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = this.#grain!;
    g.fillRect(0, 0, W, cy);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    // grain of the wood: long, slightly wavy strokes that follow the curve of the trunk
    const roll = rolls(3);
    for (let i = 0; i < 60; i++) {
      const a = Math.PI + roll() * Math.PI, x = cx + Math.cos(a) * rx, base = cy + Math.sin(a) * ry, long = (0.25 + roll() * 0.7) * cy;
      const pts = Array.from({ length: 8 }, (_, k) => ({ x: x + Math.sin(k * 0.9 + i) * 2.5 * (1 - Math.abs(Math.cos(a))), y: base - roll() * 30 - (k / 7) * long }));
      g.globalAlpha = 0.25 + roll() * 0.35;
      this.#ink(g, pts, 0.8 + roll() * 0.9, i * 13, false, '#2a170c');
    }
    g.globalAlpha = 1;
    // knots, a few
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (1.15 + roll() * 0.7), x = cx + Math.cos(a) * rx * 0.95, y = cy + Math.sin(a) * ry - (0.2 + roll() * 0.6) * cy;
      this.#wash(g, () => this.#ellipse(g, x, y, 7 + roll() * 6, 12 + roll() * 8), hex('#5a3420'), 3);
      this.#ink(g, this.#ellipsePoints(x, y, 6, 10, 0, TAU, 16), 1, i * 7, true);
    }
    // a round knothole window high up with daylight, and a shaft of light from it
    const kx = cx + rx * 0.18, ky = Math.max(30, cy - ry - 3.6 * v.S * v.up);
    const sky = { day: hex('#d8eef2'), dusk: hex('#f6b98a'), night: hex('#33406e') }[env.hour];
    this.#wash(g, () => this.#ellipse(g, kx, ky, v.S * 0.62, v.S * 0.74), hex('#5a3420'), 4, 0.4); // the lip of bark round it
    this.#wash(g, () => this.#ellipse(g, kx, ky, v.S * 0.45, v.S * 0.55), sky, 4, 0.2);
    // a twig with two leaves seen through it, outside
    this.#ink(g, [{ x: kx - v.S * 0.42, y: ky + v.S * 0.1 }, { x: kx - v.S * 0.1, y: ky - v.S * 0.05 }, { x: kx + v.S * 0.2, y: ky - v.S * 0.25 }], 1.3, 93, false, '#4a3a2a');
    for (const [dx, dy, a] of [[-0.15, -0.02, -0.6], [0.1, -0.2, 0.5]]) this.#wash(g, () => { g.beginPath(); g.ellipse(kx + dx * v.S, ky + dy * v.S - v.S * 0.08, v.S * 0.06, v.S * 0.12, a, 0, TAU); }, hex('#8fb070'), 1, 0.2);
    this.#ink(g, this.#ellipsePoints(kx, ky, v.S * 0.45, v.S * 0.55, 0, TAU, 28), 1.8, 91, true);
    this.#ink(g, this.#ellipsePoints(kx, ky, v.S * 0.62, v.S * 0.74, 0, TAU, 28), 1.4, 94, true);
    g.globalCompositeOperation = 'soft-light';
    const beam = g.createLinearGradient(kx, ky, kx - v.S * 1.5, cy);
    beam.addColorStop(0, env.hour === 'night' ? 'rgba(150,170,255,.5)' : 'rgba(255,245,210,.75)');
    beam.addColorStop(1, 'rgba(255,245,210,0)');
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(kx - v.S * 0.35, ky);
    g.lineTo(kx + v.S * 0.35, ky);
    g.lineTo(kx - v.S * 0.6, cy - ry * 0.2);
    g.lineTo(kx - v.S * 2.6, cy - ry * 0.2);
    g.closePath();
    g.fill();
    g.globalCompositeOperation = 'source-over';
    // shelf fungus going up, like a little stair
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (1.12 + i * 0.05), x = cx + Math.cos(a) * rx * 0.97, y = cy + Math.sin(a) * ry - (1.3 + i * 0.55) * v.S * v.up, w = v.S * (0.5 + (i % 2) * 0.12);
      const shelf = () => { g.beginPath(); g.moveTo(x - w / 2, y); g.quadraticCurveTo(x, y - w * 0.22, x + w / 2, y); g.quadraticCurveTo(x, y + w * 0.35, x - w / 2, y); g.closePath(); };
      g.fillStyle = 'rgba(40,20,10,.35)'; // its shadow on the wall
      g.beginPath();
      g.ellipse(x, y + w * 0.3, w * 0.42, w * 0.12, 0, 0, TAU);
      g.fill();
      this.#wash(g, shelf, hex('#d9a35a'), 2, 0.3);
      this.#wash(g, () => { g.beginPath(); g.moveTo(x - w / 2, y); g.quadraticCurveTo(x, y - w * 0.22, x + w / 2, y); g.quadraticCurveTo(x, y - w * 0.02, x - w / 2, y); g.closePath(); }, hex('#f1d9a8'), 1, 0.2);
      for (const k of [-0.3, -0.1, 0.1, 0.3]) this.#ink(g, [{ x: x + k * w, y: y + w * 0.02 }, { x: x + k * w * 0.8, y: y + w * 0.2 }], 0.6, i * 5 + k * 10, false, 'rgba(90,50,20,.7)');
      this.#ink(g, [{ x: x - w / 2, y }, { x: x - w * 0.25, y: y + w * 0.25 }, { x: x + w * 0.25, y: y + w * 0.25 }, { x: x + w / 2, y }], 1.2, i * 3 + 200);
    }
    g.restore();
    // the trunk's wall where it is cut, on both sides: pale fresh wood with its rings running up, and bark outside it
    const thick = Math.max(16, v.S * 0.55);
    for (const side of [-1, 1]) {
      const inner = cx + side * rx, outer = inner + side * thick;
      const cut = () => { g.beginPath(); g.moveTo(inner, cy); g.lineTo(inner + side * rx * 0.02, -10); g.lineTo(outer + side * rx * 0.02, -10); g.lineTo(outer, cy + ry * 0.05); g.closePath(); };
      this.#wash(g, cut, hex('#e2bd86'), 3, 0.5);
      for (let k = 1; k < 4; k++) this.#ink(g, [{ x: inner + side * thick * (k / 4), y: cy }, { x: inner + side * (thick * (k / 4) + rx * 0.02), y: 0 }], 0.8, side * 10 + k, false, 'rgba(110,70,35,.6)');
      const bark = () => { g.beginPath(); g.moveTo(outer, cy + ry * 0.05); g.lineTo(outer + side * rx * 0.02, -10); g.lineTo(outer + side * (rx * 0.02 + thick * 0.45), -10); g.lineTo(outer + side * thick * 0.4, cy + ry * 0.1); g.closePath(); };
      this.#wash(g, bark, hex('#5a3820'), 3, 0.5);
      this.#ink(g, [{ x: inner, y: cy }, { x: inner + side * rx * 0.02, y: 0 }], 2, 5 + side);
      this.#ink(g, [{ x: outer, y: cy + ry * 0.05 }, { x: outer + side * rx * 0.02, y: 0 }], 1.6, 7 + side);
      this.#ink(g, [{ x: outer + side * thick * 0.4, y: cy + ry * 0.1 }, { x: outer + side * (rx * 0.02 + thick * 0.45), y: 0 }], 2, 9 + side);
    }
    // outside the tree, on the page: a few ferns and grass, drawn lightly, the glade beyond the bark
    for (const side of [-1, 1]) {
      const from = cx + side * (rx + thick * 1.5), roll = rolls(side + 40);
      if ((side < 0 && from < 10) || (side > 0 && from > W - 10)) continue;
      for (let i = 0; i < 9; i++) {
        const x = from + side * (roll() * Math.max(0, side < 0 ? from : W - from)), y = cy + ry * (0.2 + roll() * 0.6), h = v.S * (0.5 + roll() * 0.7);
        const lean = (roll() - 0.5) * 0.6;
        this.#wash(g, () => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + h * (0.25 + lean), y - h * 0.6, x + h * lean, y - h); g.quadraticCurveTo(x + h * (lean - 0.1), y - h * 0.5, x, y); g.closePath(); }, hex(roll() < 0.5 ? '#9cb87a' : '#7fa36a'), 1.5, 0.3);
        this.#ink(g, [{ x, y }, { x: x + h * (0.18 + lean), y: y - h * 0.55 }, { x: x + h * lean, y: y - h }], 0.9, i + side * 20, false, 'rgba(40,50,25,.8)');
      }
    }
    // the floor: the tree cut across, rings drawn in ink, a wash darker at the edge
    const floor = () => this.#ellipse(g, cx, cy, rx, ry);
    this.#wash(g, floor, hex('#e6c08c'), rx * 0.06, 0.4);
    g.save();
    floor();
    g.clip();
    for (let i = 1; i < 14; i++) {
      const k = i / 14, wob = rolls(i * 3)();
      g.globalAlpha = 0.18 + 0.12 * (i % 3 === 0 ? 1 : 0);
      this.#ink(g, this.#ellipsePoints(cx, cy, rx * k * (0.97 + wob * 0.05), ry * k * (0.97 + wob * 0.05), 0, TAU, 48), 0.9, i * 31, true, '#6a3f20');
    }
    g.globalAlpha = 1;
    g.restore();
    // the cut edge of the trunk at the front, and its bark below it
    const lip = Math.max(10, v.S * 0.35);
    g.beginPath();
    g.ellipse(cx, cy, rx * 1.06, ry * 1.06 + 2, 0, 0, Math.PI);
    g.lineTo(cx - rx * 1.06, cy + lip * 0.2);
    g.ellipse(cx, cy + lip, rx * 1.06, ry * 1.06, 0, Math.PI, 0, true);
    g.closePath();
    g.fillStyle = css(hex('#6a4026'));
    g.fill();
    this.#ink(g, this.#ellipsePoints(cx, cy, rx * 1.06, ry * 1.06 + 2, 0, Math.PI, 40), 2, 77);
    this.#ink(g, this.#ellipsePoints(cx, cy, rx, ry, 0, TAU, 60), 1.6, 78, true);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI, x = cx + Math.cos(a) * rx * 1.06, y = cy + Math.sin(a) * (ry * 1.06 + 2);
      this.#ink(g, [{ x, y: y + 2 }, { x: x + 1, y: y + lip * 0.85 }], 0.9, i, false, '#2a170c');
    }
  }

  // ------------------------------------------------------------------------------------------------ a room
  /** A room: its still parts from their kept pictures, and what moves drawn over them. */
  #room(g: CanvasRenderingContext2D, v: View, s: Shape, env: Env): void {
    if (s.dim > 0.97) return;
    const { room } = s, building = room.state === 'building' || room.lit < 1, box = roomBox(v, s), key = roomKey(s, env.hour);
    g.save();
    if (s.dim > 0) g.globalAlpha = 1 - s.dim;
    this.#kept.draw(g, `back${room.k}`, key, box, (c) => this.#roomBack(c, v, s, env));
    if (building) this.#hammer(g, s, env.time, room.k * 101);
    else this.#lampLight(g, s, env);
    drawCreature(g, s, 'rgba(60,30,12,.28)');
    if (rimPart(s, false).some((p) => p.h > 0.05)) this.#kept.draw(g, `front${room.k}`, key, box, (c) => this.#roomFront(c, v, s));
    g.restore();
  }
  #roomBack(g: CanvasRenderingContext2D, v: View, s: Shape, env: Env): void {
    const { room } = s, building = room.state === 'building' || room.lit < 1;
    const wallC = mix(room.wall, PAPER, 0.08), seed = room.k * 101;
    const back = rimPart(s, true);
    const top = (p: { x: number; y: number; h: number }) => ({ x: p.x, y: p.y - p.h * v.S * v.up });
    // the far wall, seen from inside: a wash of its colour, its pattern, a wainscot, the window, the top inked
    if (back.some((p) => p.h > 0.05)) {
      if (building) {
        // a frame of posts with a rail, pale new wood
        for (let i = 0; i < back.length; i += 4) {
          const p = back[i];
          if (p.h < 0.1) continue;
          this.#ink(g, [p, top(p)], Math.max(1.5, s.rx * 0.06), seed + i, false, '#c9a77a');
          this.#ink(g, [p, top(p)], 0.9, seed + i + 1);
        }
        this.#ink(g, back.filter((p) => p.h > 0.1).map((p) => ({ x: p.x, y: p.y - p.h * 0.55 * v.S * v.up })), Math.max(1.2, s.rx * 0.04), seed + 5, false, '#c9a77a');
      } else {
        const lit = env.hour === 'night' ? 0.82 : 1;
        this.#wash(g, () => wallPath(g, v, back), shade(wallC, lit - 1), s.rx * 0.08, 0.3);
        g.save();
        wallPath(g, v, back);
        g.clip();
        eachMark(room.pattern, s, v, back, 0.42, 2.2, (x, y, k, kind, along) => this.#mark(g, x, y, k, kind, along, shade(wallC, -0.28)));
        // wood panels below
        const panel = back.map((p) => ({ x: p.x, y: p.y, h: Math.min(p.h, 0.33) }));
        this.#wash(g, () => wallPath(g, v, panel), hex('#a8743f'), s.rx * 0.05, 0.4);
        this.#ink(g, panel.map(top), 1, seed + 8);
        g.restore();
        // the window, in the middle of the highest part
        const mid = s.rim[RIM_STEPS / 2];
        if (mid.h > 1.4) {
          const wx = mid.x, wy = mid.y - 1.08 * v.S * v.up * room.grow, wr = s.rx * 0.27;
          const sky = { day: hex('#cfe9f0'), dusk: hex('#f7b98c'), night: hex('#3b4a7a') }[env.hour];
          this.#wash(g, () => this.#ellipse(g, wx, wy, wr * 0.82, wr), sky, 3, 0.15);
          this.#ink(g, this.#ellipsePoints(wx, wy, wr * 0.82, wr, 0, TAU, 24), 1.6, seed + 9, true);
          this.#ink(g, [{ x: wx, y: wy - wr }, { x: wx, y: wy + wr }], 1, seed + 10);
          this.#ink(g, [{ x: wx - wr * 0.82, y: wy }, { x: wx + wr * 0.82, y: wy }], 1, seed + 11);
          // the shelf beside it with what the owner gave
          if (mid.h > 1.5) this.#shelf(g, wx + s.rx * 0.55, wy + wr * 0.6, s.rx, seed);
        }
        this.#ink(g, back.filter((p) => p.h > 0.06).map(top), 1.8, seed + 12);
        // its side edges
        const ends = back.filter((p) => p.h > 0.06);
        if (ends.length) for (const p of [ends[0], ends[ends.length - 1]]) this.#ink(g, [p, top(p)], 1.4, seed + p.x);
      }
    }
    // the floor: boards, and the rug with its border
    const floorPath = () => this.#ellipse(g, s.cx, s.cy, s.rx, s.ry);
    this.#wash(g, floorPath, building ? hex('#cbb79a') : hex('#d9a86c'), s.rx * 0.08, 0.45);
    g.save();
    floorPath();
    g.clip();
    for (let i = -4; i <= 4; i++) this.#ink(g, [{ x: s.cx + (i / 4.5) * s.rx - s.ry * 0.2, y: s.cy - s.ry }, { x: s.cx + (i / 4.5) * s.rx + s.ry * 0.2, y: s.cy + s.ry }], 0.7, seed + 20 + i, false, 'rgba(90,50,22,.45)');
    g.restore();
    if (!building) {
      const rug = () => this.#ellipse(g, s.cx, s.cy + s.ry * 0.06, s.rx * 0.66, s.ry * 0.6);
      this.#wash(g, rug, room.rug, s.rx * 0.05, 0.5);
      g.save();
      rug();
      g.clip();
      g.strokeStyle = css(mix(room.rug, PAPER, 0.55), 0.9);
      g.lineWidth = Math.max(1.2, s.rx * 0.045);
      g.setLineDash([s.rx * 0.06, s.rx * 0.05]);
      this.#ellipse(g, s.cx, s.cy + s.ry * 0.06, s.rx * 0.54, s.ry * 0.48);
      g.stroke();
      g.setLineDash([]);
      g.restore();
      this.#ink(g, this.#ellipsePoints(s.cx, s.cy + s.ry * 0.06, s.rx * 0.66, s.ry * 0.6, 0, TAU, 28), 1, seed + 30, true);
      this.#bed(g, s, seed);
      this.#lamp(g, v, s, env);
      if (room.gold) this.#star(g, s.cx - s.rx * 0.68, s.cy - s.ry * 0.1, s.rx * 0.13);
    } else this.#tools(g, s, env.time, seed);
    this.#ink(g, this.#ellipsePoints(s.cx, s.cy, s.rx, s.ry, 0, TAU, 40), room.gold ? 2.4 : 1.7, seed + 31, true, room.gold ? '#b8860b' : INK);
  }
  /** The front of the wall, low, seen from outside: plain wood. */
  #roomFront(g: CanvasRenderingContext2D, v: View, s: Shape): void {
    const { room } = s, building = room.state === 'building' || room.lit < 1, seed = room.k * 101, front = rimPart(s, false);
    const top = (p: { x: number; y: number; h: number }) => ({ x: p.x, y: p.y - p.h * v.S * v.up });
    this.#wash(g, () => wallPath(g, v, front), building ? hex('#cdb08a') : hex('#9a6738'), s.rx * 0.05, 0.4);
    this.#ink(g, front.filter((p) => p.h > 0.05).map(top), 1.6, seed + 40);
    this.#ink(g, front.filter((p) => p.h > 0.05), 1.2, seed + 41);
  }
  #mark(g: CanvasRenderingContext2D, x: number, y: number, k: number, kind: string, along: number, colour: Rgb): void {
    g.fillStyle = css(colour, 0.55);
    g.strokeStyle = css(colour, 0.6);
    g.lineWidth = Math.max(0.8, k * 0.03);
    const r = k * 0.06;
    g.beginPath();
    if (kind === 'dots') g.arc(x, y - (along % 1) * r * 3, r, 0, TAU);
    else if (kind === 'stripes') (g.moveTo(x, y + k * 0.05), g.lineTo(x, y - k * 0.12));
    else if (kind === 'diamonds') (g.moveTo(x, y - r * 1.6), g.lineTo(x + r, y), g.lineTo(x, y + r * 1.6), g.lineTo(x - r, y), g.closePath());
    else if (kind === 'waves') (g.moveTo(x - k * 0.14, y), g.quadraticCurveTo(x - k * 0.07, y - r * 1.3, x, y), g.quadraticCurveTo(x + k * 0.07, y + r * 1.3, x + k * 0.14, y));
    else (g.ellipse(x, y, r * 0.7, r * 1.6, 0.6, 0, TAU));
    kind === 'stripes' || kind === 'waves' ? g.stroke() : g.fill();
  }
  #shelf(g: CanvasRenderingContext2D, x: number, y: number, u: number, seed: number): void {
    const w = u * 0.55, roll = rolls(seed + 3), cols = ['#d8664a', '#5a9fd0', '#e8b84a', '#8a6ac8', '#5ab07a'];
    for (let i = 0; i < 4; i++) {
      const ix = x - w * 0.4 + i * w * 0.27, h = u * (0.08 + roll() * 0.08);
      this.#wash(g, () => { g.beginPath(); g.roundRect(ix - u * 0.045, y - h, u * 0.09, h, u * 0.03); }, hex(cols[Math.floor(roll() * 5)]), 1.5, 0.2);
    }
    this.#wash(g, () => { g.beginPath(); g.rect(x - w / 2, y, w, Math.max(2, u * 0.04)); }, hex('#a8743f'), 1, 0.3);
    this.#ink(g, [{ x: x - w / 2, y }, { x: x + w / 2, y }], 1.2, seed + 4);
  }
  #bed(g: CanvasRenderingContext2D, s: Shape, seed: number): void {
    const x = s.cx - s.rx * 0.45, y = s.cy - s.ry * 0.38, w = s.rx * 0.42, h = s.ry * 0.36;
    this.#wash(g, () => this.#ellipse(g, x, y, w, h), hex('#b58351'), 2, 0.4);
    this.#wash(g, () => this.#ellipse(g, x, y - h * 0.25, w * 0.78, h * 0.6), mix(s.room.rug, PAPER, 0.4), 2, 0.3);
    this.#ink(g, this.#ellipsePoints(x, y, w, h, 0, TAU, 22), 1.2, seed + 50, true);
  }
  #lamp(g: CanvasRenderingContext2D, v: View, s: Shape, env: Env): void {
    const x = s.cx + s.rx * 0.62, y = s.cy - s.ry * 0.42, high = s.rx * 0.7, on = s.room.state === 'awake' ? 1 : s.room.state === 'asleep' ? 0.4 : 0.25;
    this.#ink(g, [{ x, y }, { x, y: y - high }], Math.max(1.5, s.rx * 0.04), s.room.k + 60, false, '#6a4026');
    const lx = x, ly = y - high - s.rx * 0.1, r = s.rx * 0.11;
    void env;
    this.#wash(g, () => { g.beginPath(); g.roundRect(lx - r * 0.8, ly - r, r * 1.6, r * 2, r * 0.5); }, mix(s.room.lamp, [255, 255, 240], 0.3 * on), 1.5, 0.1);
    this.#ink(g, [{ x: lx - r * 0.8, y: ly - r }, { x: lx + r * 0.8, y: ly - r }, { x: lx + r * 0.8, y: ly + r }, { x: lx - r * 0.8, y: ly + r }], 1, s.room.k + 61, true);
    void v;
  }
  /** The light of the lamp, added onto what is under it (drawn every frame: a kept picture cannot add light). */
  #lampLight(g: CanvasRenderingContext2D, s: Shape, env: Env): void {
    const on = s.room.state === 'awake' ? 1 : s.room.state === 'asleep' ? 0.4 : 0.25, lx = s.cx + s.rx * 0.62, ly = s.cy - s.ry * 0.42 - s.rx * 0.8;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const glow = g.createRadialGradient(lx, ly, 0, lx, ly, s.rx * 1.1);
    glow.addColorStop(0, css(s.room.lamp, 0.4 * on * (env.hour === 'day' ? 0.7 : 1)));
    glow.addColorStop(1, css(s.room.lamp, 0));
    g.fillStyle = glow;
    g.fillRect(lx - s.rx * 1.2, ly - s.rx * 1.2, s.rx * 2.4, s.rx * 2.4);
    g.restore();
  }
  #tools(g: CanvasRenderingContext2D, s: Shape, time: number, seed: number): void {
    // planks, a saw, and a hammer that knocks now and then
    for (let i = 0; i < 3; i++) {
      const y = s.cy + s.ry * 0.2 - i * s.rx * 0.05;
      this.#wash(g, () => { g.beginPath(); g.rect(s.cx - s.rx * 0.45 + i * 3, y, s.rx * 0.55, s.rx * 0.05); }, hex('#d9b27a'), 1, 0.3);
      this.#ink(g, [{ x: s.cx - s.rx * 0.45 + i * 3, y }, { x: s.cx + s.rx * 0.1 + i * 3, y }], 0.9, seed + i);
    }
    void time;
  }
  /** The hammer that knocks now and then, over the planks. */
  #hammer(g: CanvasRenderingContext2D, s: Shape, time: number, seed: number): void {
    const phase = (time * 0.6 + seed) % 1, swing = phase < 0.18 ? Math.sin((phase / 0.18) * Math.PI) : 0;
    g.save();
    g.translate(s.cx + s.rx * 0.3, s.cy + s.ry * 0.25);
    g.rotate(-0.4 - swing * 0.9);
    this.#ink(g, [{ x: 0, y: 0 }, { x: 0, y: -s.rx * 0.38 }], Math.max(2, s.rx * 0.05), seed + 70, false, '#8a5a30');
    this.#wash(g, () => { g.beginPath(); g.rect(-s.rx * 0.1, -s.rx * 0.45, s.rx * 0.2, s.rx * 0.09); }, hex('#8f969e'), 1, 0.2);
    g.restore();
  }
  #star(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    const pts = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? 0.45 : 1; return { x: x + Math.cos(a) * r * k, y: y + Math.sin(a) * r * k }; });
    this.#wash(g, () => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); }, hex('#f2c14e'), 1.5, 0.1);
    this.#ink(g, pts, 1.1, 5, true);
  }

  // ------------------------------------------------------------------------------------------------ fire and door
  #fire(g: CanvasRenderingContext2D, v: View, ringR: number, env: Env): void {
    const f = fireAt(ringR), x = px(v, f.x), y = py(v, f.y), r = f.r * v.S * 0.55, t = env.time, level = env.fireLevel;
    // its glow on the floor
    g.save();
    g.globalCompositeOperation = 'soft-light';
    const pool = g.createRadialGradient(x, y, 0, x, y, r * 6);
    pool.addColorStop(0, 'rgba(255,190,90,.95)');
    pool.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = pool;
    g.beginPath();
    g.ellipse(x, y, r * 6, r * 6 * v.tilt, 0, 0, TAU);
    g.fill();
    g.restore();
    // stones round it, the far ones first
    const stones = Array.from({ length: 10 }, (_, i) => (i / 10) * TAU).sort((a, b) => Math.sin(a) - Math.sin(b));
    const drawStone = (a: number) => {
      const sx = x + Math.cos(a) * r * 1.05, sy = y + Math.sin(a) * r * 1.05 * v.tilt, w = r * 0.34, h = r * 0.26;
      this.#wash(g, () => this.#ellipse(g, sx, sy - h * 0.4, w, h), shade(hex('#9a928c'), (Math.sin(a * 3) * 0.1)), 2, 0.4);
      this.#ink(g, this.#ellipsePoints(sx, sy - h * 0.4, w, h, 0, TAU, 14), 1.1, Math.round(a * 100), true);
    };
    stones.filter((a) => Math.sin(a) < 0).forEach(drawStone);
    // three tongues of flame, one inside the other, wavering
    for (const [k, colour, hgt] of [[1, '#e2552e', 1.9], [0.72, '#f59a3a', 1.5], [0.42, '#fde08a', 1.05]] as const) {
      const w = r * 0.75 * k, top = y - r * hgt * (0.85 + 0.15 * level) * (1 + 0.06 * Math.sin(t * 6 + k * 4));
      const sway = Math.sin(t * 3.1 + k * 2) * r * 0.12;
      const path = () => {
        g.beginPath();
        g.moveTo(x - w, y - r * 0.1);
        g.bezierCurveTo(x - w * 1.05, y - r * 0.7, x - w * 0.2 + sway, top + r * 0.5, x + sway * 1.4, top);
        g.bezierCurveTo(x + w * 0.3 + sway, top + r * 0.55, x + w * 1.05, y - r * 0.7, x + w, y - r * 0.1);
        g.quadraticCurveTo(x, y + r * 0.12, x - w, y - r * 0.1);
        g.closePath();
      };
      this.#wash(g, path, hex(colour), 2, 0.12);
      if (k === 1) {
        path();
        g.strokeStyle = INK;
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
    stones.filter((a) => Math.sin(a) >= 0).forEach(drawStone);
    // sparks
    for (let i = 0; i < 6; i++) {
      const life = (t * (0.35 + i * 0.07) + i * 0.17) % 1;
      g.fillStyle = `rgba(255,200,90,${(1 - life) * 0.9})`;
      g.beginPath();
      g.arc(x + Math.sin(life * 7 + i) * r * 0.5, y - r * 1.6 - life * r * 3, Math.max(1, r * 0.05 * (1 - life)), 0, TAU);
      g.fill();
    }
  }
  #door(g: CanvasRenderingContext2D, v: View, ringR: number, env: Env): void {
    const T = trunkOf(ringR), x = px(v, 0), y = py(v, T), w = Math.max(22, v.S * 0.62), h = Math.max(26, v.S * 0.55);
    const day = { day: 'rgba(255,240,200,', dusk: 'rgba(255,190,140,', night: 'rgba(160,180,255,' }[env.hour];
    g.save();
    g.globalCompositeOperation = 'soft-light';
    const fall = g.createLinearGradient(x, y, x, y - v.S * 2);
    fall.addColorStop(0, `${day}.9)`);
    fall.addColorStop(1, `${day}0)`);
    g.fillStyle = fall;
    g.beginPath();
    g.moveTo(x - w * 0.6, y);
    g.lineTo(x + w * 0.6, y);
    g.lineTo(x + w * 1.4, y - v.S * 1.8 * v.tilt);
    g.lineTo(x - w * 1.4, y - v.S * 1.8 * v.tilt);
    g.closePath();
    g.fill();
    g.restore();
    // a step and two posts
    this.#wash(g, () => { g.beginPath(); g.rect(x - w * 0.75, y - h * 0.12, w * 1.5, h * 0.18); }, hex('#c9955a'), 1.5, 0.3);
    for (const side of [-1, 1]) {
      this.#wash(g, () => { g.beginPath(); g.roundRect(x + side * w * 0.72 - w * 0.08, y - h, w * 0.16, h, w * 0.05); }, hex('#7a4a28'), 1.5, 0.4);
      this.#ink(g, [{ x: x + side * w * 0.72 - w * 0.08, y }, { x: x + side * w * 0.72 - w * 0.08, y: y - h }, { x: x + side * w * 0.72 + w * 0.08, y: y - h }, { x: x + side * w * 0.72 + w * 0.08, y }], 1.2, side + 90);
    }
    this.#ink(g, [{ x: x - w * 0.75, y: y - h * 0.12 }, { x: x + w * 0.75, y: y - h * 0.12 }], 1.3, 92);
  }

  // ------------------------------------------------------------------------------------------------ the whole page
  draw(g: CanvasRenderingContext2D, { rooms, ringR, width: W, height: H, usable, top, phone }: { rooms: RoomIn[]; ringR: number; width: number; height: number; usable: number; top: number; phone: boolean }, env: Env): void {
    const ring = ringView(ringR, W, usable, top, phone ? 60 : 78), focused = rooms.find((r) => r.k === env.focus);
    const v = focused ? closeView(ring, focused, W, usable, top, env.zoom) : ring;
    this.#hollow(g, v, W, H, ringR, env);
    const list = shapes(v, rooms, env);
    const f = fireAt(ringR), fy = py(v, f.y);
    let fireDone = false;
    const fireNow = () => !(focused && env.zoom > 0.35 && middleOf(focused).y < f.y) && this.#fire(g, v, ringR, env);
    for (const s of list) {
      if (!fireDone && s.cy > fy) (fireNow(), (fireDone = true));
      this.#room(g, v, s, env);
    }
    if (!fireDone) fireNow();
    this.#door(g, v, ringR, env);
    // the glaze over all: warm near the fire, the corners darker
    g.save();
    g.globalCompositeOperation = 'multiply';
    const shade = g.createRadialGradient(px(v, 0), fy, v.S, px(v, 0), fy, Math.max(W, H) * 0.85);
    shade.addColorStop(0, 'rgba(255,240,215,1)');
    shade.addColorStop(1, env.hour === 'night' ? 'rgba(70,55,80,1)' : env.hour === 'dusk' ? 'rgba(150,110,100,1)' : 'rgba(190,160,130,1)');
    g.fillStyle = shade;
    g.fillRect(0, 0, W, H);
    g.restore(); // (the paper's grain is in the kept pictures already: laying it over the whole screen every frame cost a third of the time)
    drawNames(g, v, list, W, phone ? 12 : 13.5, env);
    this.#kept.keep(new Set(list.flatMap((x) => [`back${x.room.k}`, `front${x.room.k}`])));
    this.#last = { view: v, list, ringR };
  }
  roomAt(x: number, y: number): number | null {
    return this.#last ? roomUnder(this.#last.list, x, y) : null;
  }
  onDoor(x: number, y: number): boolean {
    return !!this.#last && onTheDoor(this.#last.view, this.#last.ringR, x, y);
  }
}
