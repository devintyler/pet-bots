// The lantern look: the hollow as a diorama of cut paper, lit from inside. Every part is a flat sheet with a hand-cut edge
// and a soft shadow on what lies under it; a room's wall is paper in its colour with its pattern cut out, so that its lamp
// shines through the holes; the growth rings of the floor are sheets stacked one on the other. Darker than the others,
// so that the lamps are what one sees.
import { css, mix, shade } from './look.ts';
import type { Rgb } from './look.ts';
import { Kept, RIM_STEPS, closeView, roomBox, roomKey, drawCreature, drawNames, eachMark, fireAt, middleOf, onTheDoor, px, py, rimPart, ringView, roomUnder, shapes, trunkOf, wallPath } from './flat.ts';
import type { Env, RoomIn, Shape, View } from './flat.ts';

const TAU = Math.PI * 2;
const hex = (t: string): Rgb => [1, 3, 5].map((i) => parseInt(t.slice(i, i + 2), 16)) as Rgb;
type P = { x: number; y: number };

function rolls(seed: number): () => number {
  let s = (Math.abs(Math.floor(seed * 7919)) % 233280) + 1;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

/** The colours of the paper by the hour: the inside of the tree is a deep plum and umber; at night nearly ink. */
const SHEETS = {
  day: { wall: ['#6a3e2a', '#7c4a30', '#8e5836', '#a0673e'], floor: ['#c98c4e', '#bb7f46', '#ad733f', '#9f6838'], air: '#2e1a12' },
  dusk: { wall: ['#4a2f31', '#5a3838', '#6a433e', '#7a4e44'], floor: ['#b98257', '#a8744d', '#986845', '#8a5d3e'], air: '#22151a' },
  night: { wall: ['#2c2233', '#352838', '#3f2f3e', '#4a3644'], floor: ['#8a6a58', '#7c5e4f', '#6f5347', '#62493f'], air: '#150f1a' },
};

export class Paper {
  #fibre: HTMLCanvasElement;
  #pattern: CanvasPattern | null = null;
  #back: HTMLCanvasElement = document.createElement('canvas');
  #backKey = '';
  #last: { view: View; list: Shape[]; ringR: number } | null = null;
  #kept = new Kept();

  constructor() {
    const c = (this.#fibre = document.createElement('canvas'));
    c.width = c.height = 192;
    const p = c.getContext('2d')!, roll = rolls(11);
    p.fillStyle = 'rgb(128,128,128)';
    p.fillRect(0, 0, 192, 192);
    for (let i = 0; i < 2600; i++) {
      const v = 108 + Math.floor(roll() * 40);
      p.fillStyle = `rgba(${v},${v},${v},.5)`;
      p.fillRect(roll() * 192, roll() * 192, 1 + roll() * 2, 1);
    }
    for (let i = 0; i < 90; i++) {
      p.strokeStyle = `rgba(${roll() < 0.5 ? 170 : 90},${roll() < 0.5 ? 170 : 90},${roll() < 0.5 ? 170 : 90},.25)`;
      p.lineWidth = 0.7;
      p.beginPath();
      const x = roll() * 192, y = roll() * 192, a = roll() * TAU;
      p.moveTo(x, y);
      p.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
      p.stroke();
    }
  }
  bytes(): number {
    return (this.#fibre.width * this.#fibre.height + this.#back.width * this.#back.height) * 4 + this.#kept.bytes();
  }

  // ------------------------------------------------------------------------------------------------ the scissors
  /** A path through these points with an edge cut by hand: never quite straight, the same every frame. */
  #cutPath(g: CanvasRenderingContext2D, pts: P[], seed: number, rough: number): void {
    const roll = rolls(seed);
    g.beginPath();
    pts.forEach((p, i) => {
      const x = p.x + (roll() - 0.5) * rough, y = p.y + (roll() - 0.5) * rough;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    });
    g.closePath();
  }
  /** A sheet: its colour, the fibre of the paper, and its shadow on what lies under it (more of it the higher it stands). */
  #sheet(g: CanvasRenderingContext2D, path: () => void, colour: Rgb | string, lift = 1, fibre = 0.22): void {
    g.save();
    g.shadowColor = 'rgba(8,4,6,.55)';
    g.shadowBlur = 5 * lift;
    g.shadowOffsetY = 2.2 * lift;
    g.shadowOffsetX = 0.6 * lift;
    path();
    g.fillStyle = typeof colour === 'string' ? colour : css(colour);
    g.fill();
    g.restore();
    if (fibre > 0 && this.#pattern) {
      g.save();
      path();
      g.clip();
      g.globalCompositeOperation = 'overlay';
      g.globalAlpha = fibre;
      g.fillStyle = this.#pattern;
      g.fill();
      g.restore();
    }
  }
  #ellipse(x: number, y: number, rx: number, ry: number, from = 0, to = TAU, steps = 44): P[] {
    return Array.from({ length: steps + 1 }, (_, i) => { const a = from + ((to - from) * i) / steps; return { x: x + Math.cos(a) * rx, y: y + Math.sin(a) * ry }; });
  }
  /** Light: a soft glow added onto what is under it. */
  #glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, colour: Rgb, strength: number, flat = 1): void {
    if (strength <= 0.01 || r <= 0) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.translate(x, y);
    g.scale(1, flat);
    const l = g.createRadialGradient(0, 0, 0, 0, 0, r);
    l.addColorStop(0, css(colour, 0.55 * strength));
    l.addColorStop(0.35, css(colour, 0.22 * strength));
    l.addColorStop(1, css(colour, 0));
    g.fillStyle = l;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  }

  // ------------------------------------------------------------------------------------------------ the hollow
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
    this.#pattern ??= g.createPattern(this.#fibre, 'repeat');
    const sheets = SHEETS[env.hour], T = trunkOf(ringR), cx = px(v, 0), cy = py(v, 0), rx = T * v.S, ry = T * v.S * v.tilt;
    g.fillStyle = sheets.air;
    g.fillRect(0, 0, W, H);
    // the trunk's inside: four layers of paper strips, the far ones first, each cut with a wavy edge like grain
    sheets.wall.forEach((colour, layer) => {
      const roll = rolls(layer * 17 + 3), strips = 7 + layer * 2;
      for (let i = 0; i < strips; i++) {
        const a0 = Math.PI + (i / strips) * Math.PI, a1 = Math.PI + ((i + 0.62 + roll() * 0.3) / strips) * Math.PI;
        const x0 = cx + Math.cos(a0) * rx, x1 = cx + Math.cos(a1) * rx, base0 = cy + Math.sin(a0) * ry, base1 = cy + Math.sin(a1) * ry;
        const topY = -20 + layer * (cy * 0.12) + roll() * cy * 0.18;
        const pts: P[] = [];
        for (let k = 0; k <= 10; k++) pts.push({ x: x0 + Math.sin(k * 1.3 + i) * 3, y: base0 + (topY - base0) * (k / 10) });
        for (let k = 10; k >= 0; k--) pts.push({ x: x1 + Math.sin(k * 1.1 + i * 2) * 3, y: base1 + (topY - base1) * (k / 10) });
        this.#sheet(g, () => this.#cutPath(g, pts, layer * 100 + i, 1.4), mix(hex(colour), [0, 0, 0], roll() * 0.12), 0.6 + layer * 0.4);
      }
    });
    // the knothole high up, cut out, with the sky behind it, and its light falling in
    const kx = cx + rx * 0.16, ky = Math.max(34, cy - ry - 3.4 * v.S * v.up), kr = v.S * 0.5;
    const sky = { day: hex('#bfe0ea'), dusk: hex('#f3a77a'), night: hex('#4b5fa0') }[env.hour];
    this.#sheet(g, () => this.#cutPath(g, this.#ellipse(kx, ky, kr * 1.3, kr * 1.5, 0, TAU, 20), 7, 2), hex('#3a2620'), 1.5);
    this.#sheet(g, () => this.#cutPath(g, this.#ellipse(kx, ky, kr * 0.85, kr, 0, TAU, 20), 8, 1.2), sky, 0.2, 0.1);
    if (env.hour === 'night') for (const [dx, dy] of [[-0.3, -0.4], [0.25, -0.1], [0.05, 0.35]]) this.#glow(g, kx + dx * kr, ky + dy * kr, kr * 0.12, [255, 255, 230], 1.5);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const beam = g.createLinearGradient(kx, ky, kx - v.S * 1.4, cy);
    const beamC = env.hour === 'night' ? '120,140,230' : env.hour === 'dusk' ? '255,160,110' : '255,236,190';
    beam.addColorStop(0, `rgba(${beamC},.22)`);
    beam.addColorStop(1, `rgba(${beamC},0)`);
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(kx - kr * 0.7, ky);
    g.lineTo(kx + kr * 0.7, ky);
    g.lineTo(kx - v.S * 0.5, cy - ry * 0.3);
    g.lineTo(kx - v.S * 2.7, cy - ry * 0.3);
    g.closePath();
    g.fill();
    g.restore();
    // paper lanterns hung on threads from the dark above, at the back
    for (const [k, high, colour] of [[-0.5, 2.6, '#ffc766'], [0.42, 3.2, '#ff9f6a'], [-0.05, 4.1, '#ffe08a']] as const) {
      const lx = cx + k * rx, ly = Math.max(40, cy - ry * 0.95 - high * v.S * v.up), r = v.S * 0.2;
      g.strokeStyle = 'rgba(20,10,10,.7)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(lx, 0);
      g.lineTo(lx, ly - r * 1.3);
      g.stroke();
      this.#glow(g, lx, ly, r * 6, hex(colour), 0.9);
      this.#sheet(g, () => this.#cutPath(g, this.#ellipse(lx, ly, r, r * 1.3, 0, TAU, 18), lx, 0.8), hex(colour), 1, 0.12);
      for (const d of [-0.5, 0, 0.5]) {
        g.strokeStyle = css(shade(hex(colour), -0.4), 0.6);
        g.beginPath();
        g.ellipse(lx, ly, Math.abs(d) * r + 0.5, r * 1.28, 0, -Math.PI / 2, Math.PI / 2, d < 0);
        g.stroke();
      }
    }
    // the floor: the growth rings as sheets stacked from the outside in, each a shade lighter
    const rings = 7;
    for (let i = 0; i < rings; i++) {
      const k = 1 - i / rings, roll = rolls(i * 5 + 1);
      const pts = this.#ellipse(cx, cy, rx * k * (0.98 + roll() * 0.04), ry * k * (0.98 + roll() * 0.04), 0, TAU, 56);
      this.#sheet(g, () => this.#cutPath(g, pts, i * 9 + 40, 2.2), mix(hex(sheets.floor[i % 4]), [255, 230, 190], i * 0.05), 0.7);
    }
    // the cut edge of the trunk in front: a dark band of bark under the floor
    const lip = Math.max(10, v.S * 0.4);
    const band = [...this.#ellipse(cx, cy, rx * 1.04, ry * 1.04, 0, Math.PI, 40), ...this.#ellipse(cx, cy + lip, rx * 1.04, ry * 1.04, Math.PI, 0, 40)];
    this.#sheet(g, () => this.#cutPath(g, band, 3, 2.5), hex('#2a1a16'), 1.4);
  }

  // ------------------------------------------------------------------------------------------------ a room
  /** A room: its still parts from their kept pictures (flat.ts), and light, the hammer and the creature drawn over them. */
  #room(g: CanvasRenderingContext2D, v: View, s: Shape, env: Env): void {
    if (s.dim > 0.97) return;
    const { room } = s, building = room.state === 'building' || room.lit < 1, box = roomBox(v, s), key = roomKey(s, env.hour);
    const lampOn = building ? 0 : room.state === 'awake' ? 1 : room.state === 'asleep' ? 0.45 : 0.25, day = env.hour === 'day';
    g.save();
    if (s.dim > 0) g.globalAlpha = 1 - s.dim;
    // the room's own light, behind everything of it
    this.#glow(g, s.cx + s.rx * 0.1, s.cy - s.rx * 0.4, s.rx * 1.45, room.lamp, lampOn * (day ? 0.35 : 0.7), 0.8);
    this.#kept.draw(g, `back${room.k}`, key, box, (c) => this.#roomBack(c, v, s, env));
    if (!building) {
      this.#glow(g, s.cx + s.rx * 0.62, s.cy - s.ry * 0.4 - s.rx * 0.72, s.rx * 0.7, room.lamp, lampOn * (day ? 0.7 : 1.1));
      if (room.gold) this.#glow(g, s.cx - s.rx * 0.7, s.cy - s.rx * 0.2, s.rx * 0.6, [255, 210, 110], 1);
    } else {
      const phase = (env.time * 0.6 + room.k) % 1, swing = phase < 0.18 ? Math.sin((phase / 0.18) * Math.PI) : 0;
      g.save();
      g.translate(s.cx + s.rx * 0.3, s.cy + s.ry * 0.25);
      g.rotate(-0.4 - swing * 0.9);
      this.#sheet(g, () => { g.beginPath(); g.rect(-s.rx * 0.025, -s.rx * 0.38, s.rx * 0.05, s.rx * 0.38); }, hex('#a8743f'), 0.6, 0.1);
      this.#sheet(g, () => { g.beginPath(); g.rect(-s.rx * 0.1, -s.rx * 0.45, s.rx * 0.2, s.rx * 0.09); }, hex('#8f969e'), 0.6, 0.1);
      g.restore();
    }
    drawCreature(g, s, 'rgba(10,4,6,.4)');
    if (rimPart(s, false).some((p) => p.h > 0.05) || room.gold) this.#kept.draw(g, `front${room.k}`, key, box, (c) => this.#roomFront(c, v, s, env));
    g.restore();
  }
  #roomBack(g: CanvasRenderingContext2D, v: View, s: Shape, env: Env): void {
    const { room } = s, building = room.state === 'building' || room.lit < 1;
    const back = rimPart(s, true), seed = room.k * 37 + 5;
    const lampOn = building ? 0 : room.state === 'awake' ? 1 : room.state === 'asleep' ? 0.45 : 0.25;
    const glowC = mix(room.lamp, [255, 245, 220], 0.25);
    const top = (p: { x: number; y: number; h: number }) => ({ x: p.x, y: p.y - p.h * v.S * v.up });
    // the far wall: a sheet of its colour with the pattern cut out; the lamp shines through the holes and the window
    if (back.some((p) => p.h > 0.05)) {
      const wallPts = [...back, ...[...back].reverse().map(top)];
      if (building) {
        // only paper posts, pale, with gaps between them
        for (let i = 0; i < back.length; i += 4) {
          const p = back[i];
          if (p.h < 0.1) continue;
          const t = top(p), w = Math.max(2, s.rx * 0.07);
          this.#sheet(g, () => this.#cutPath(g, [{ x: p.x - w / 2, y: p.y }, { x: t.x - w / 2, y: t.y }, { x: t.x + w / 2, y: t.y }, { x: p.x + w / 2, y: p.y }], seed + i, 0.8), hex('#b59a7a'), 0.8);
        }
      } else {
        const wallC = shade(room.wall, env.hour === 'night' ? -0.25 : -0.1);
        this.#sheet(g, () => this.#cutPath(g, wallPts, seed, 1.2), wallC, 1.2);
        g.save();
        wallPath(g, v, back);
        g.clip();
        // cut-outs: glowing marks
        eachMark(room.pattern, s, v, back, 0.45, 2.2, (x, y, k, kind, along) => {
          g.fillStyle = css(mix(glowC, wallC, 1 - lampOn * 0.85));
          const r = k * 0.055;
          g.beginPath();
          if (kind === 'dots') g.arc(x, y - (along % 1) * r * 3, r, 0, TAU);
          else if (kind === 'stripes') g.rect(x - k * 0.018, y - k * 0.12, k * 0.036, k * 0.17);
          else if (kind === 'diamonds') (g.moveTo(x, y - r * 1.7), g.lineTo(x + r, y), g.lineTo(x, y + r * 1.7), g.lineTo(x - r, y), g.closePath());
          else if (kind === 'waves') g.ellipse(x, y, k * 0.11, r * 0.45, 0, 0, TAU);
          else g.ellipse(x, y, r * 0.65, r * 1.6, 0.6, 0, TAU);
          g.fill();
        });
        // a band of darker paper at the foot
        const panel = back.map((p) => ({ x: p.x, y: p.y, h: Math.min(p.h, 0.3) }));
        this.#sheet(g, () => wallPath(g, v, panel), shade(wallC, -0.3), 0.6, 0.15);
        g.restore();
        const mid = s.rim[RIM_STEPS / 2];
        if (mid.h > 1.4) {
          const wx = mid.x, wy = mid.y - 1.08 * v.S * v.up * room.grow, wr = s.rx * 0.26;
          const sky = { day: hex('#cfe8ef'), dusk: hex('#f6b48a'), night: hex('#3e4f8c') }[env.hour];
          g.fillStyle = css(sky);
          this.#cutPath(g, this.#ellipse(wx, wy, wr * 0.85, wr, 0, TAU, 20), seed + 3, 0.8);
          g.fill();
          g.strokeStyle = css(shade(wallC, -0.45));
          g.lineWidth = Math.max(1.5, wr * 0.12);
          g.beginPath();
          g.moveTo(wx, wy - wr);
          g.lineTo(wx, wy + wr);
          g.moveTo(wx - wr * 0.85, wy);
          g.lineTo(wx + wr * 0.85, wy);
          g.stroke();
          // a little shelf of paper things beside it
          const sx = wx + s.rx * 0.55, sy = wy + wr * 0.7, roll = rolls(seed);
          for (let i = 0; i < 4; i++) this.#sheet(g, () => { g.beginPath(); g.roundRect(sx - s.rx * 0.2 + i * s.rx * 0.13, sy - s.rx * (0.08 + roll() * 0.07), s.rx * 0.09, s.rx * (0.08 + roll() * 0.07), 2); }, hex(['#e8764f', '#6fb6e0', '#f2c14e', '#9a7ad8'][i]), 0.5, 0.1);
          this.#sheet(g, () => { g.beginPath(); g.rect(sx - s.rx * 0.25, sy, s.rx * 0.55, Math.max(2, s.rx * 0.04)); }, hex('#3a2620'), 0.6, 0.1);
        }
        // a rim of darker paper along its top
        const tops = back.filter((p) => p.h > 0.06).map(top);
        if (tops.length > 1) {
          g.strokeStyle = room.gold ? '#f2c14e' : css(shade(wallC, -0.45));
          g.lineWidth = Math.max(2, s.rx * 0.06);
          g.lineCap = 'round';
          g.beginPath();
          tops.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
          g.stroke();
        }
      }
    }
    // the floor: a round sheet, and the rug on it
    const floorPts = this.#ellipse(s.cx, s.cy, s.rx, s.ry, 0, TAU, 36);
    this.#sheet(g, () => this.#cutPath(g, floorPts, seed + 9, 1.4), building ? hex('#6b5a4c') : shade(hex('#b07a4c'), env.hour === 'night' ? -0.3 : 0), 1.3);
    if (!building) {
      this.#sheet(g, () => this.#cutPath(g, this.#ellipse(s.cx, s.cy + s.ry * 0.06, s.rx * 0.66, s.ry * 0.6, 0, TAU, 28), seed + 11, 1.2), room.rug, 0.8);
      this.#sheet(g, () => this.#cutPath(g, this.#ellipse(s.cx, s.cy + s.ry * 0.06, s.rx * 0.46, s.ry * 0.4, 0, TAU, 24), seed + 12, 1), mix(room.rug, [255, 240, 220], 0.35), 0.4, 0.1);
      // the bed
      const bx = s.cx - s.rx * 0.45, by = s.cy - s.ry * 0.35;
      this.#sheet(g, () => this.#cutPath(g, this.#ellipse(bx, by, s.rx * 0.4, s.ry * 0.34, 0, TAU, 20), seed + 13, 1), hex('#7a5034'), 0.9);
      this.#sheet(g, () => this.#cutPath(g, this.#ellipse(bx, by - s.ry * 0.08, s.rx * 0.3, s.ry * 0.2, 0, TAU, 18), seed + 14, 0.8), mix(room.rug, [255, 245, 230], 0.45), 0.5);
      // the lamp: a paper lantern on a stick
      const lx = s.cx + s.rx * 0.62, ly = s.cy - s.ry * 0.4, high = s.rx * 0.72, r = s.rx * 0.12;
      g.strokeStyle = '#2a1a16';
      g.lineWidth = Math.max(1.5, s.rx * 0.035);
      g.beginPath();
      g.moveTo(lx, ly);
      g.lineTo(lx, ly - high);
      g.stroke();
      this.#sheet(g, () => this.#cutPath(g, this.#ellipse(lx, ly - high, r, r * 1.25, 0, TAU, 14), seed + 15, 0.6), mix(glowC, room.wall, 1 - lampOn), 0.6, 0.1);
      if (room.gold) {
        const gx = s.cx - s.rx * 0.7, gy = s.cy;
        const star = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? 0.45 : 1; return { x: gx + Math.cos(a) * s.rx * 0.14 * k, y: gy - s.rx * 0.2 + Math.sin(a) * s.rx * 0.14 * k }; });
        this.#sheet(g, () => this.#cutPath(g, star, 3, 0.5), hex('#f2c14e'), 0.7, 0.1);
      }
    } else {
      // planks; the hammer that knocks is drawn over them every frame
      for (let i = 0; i < 3; i++) this.#sheet(g, () => { g.beginPath(); g.rect(s.cx - s.rx * 0.45 + i * 3, s.cy + s.ry * 0.2 - i * s.rx * 0.05, s.rx * 0.55, s.rx * 0.05); }, hex('#c9a57a'), 0.6, 0.1);
    }
  }
  /** The front of the wall, low: plain dark paper; and a golden rim. */
  #roomFront(g: CanvasRenderingContext2D, v: View, s: Shape, env: Env): void {
    const { room } = s, building = room.state === 'building' || room.lit < 1, front = rimPart(s, false), seed = room.k * 37 + 5;
    const top = (p: { x: number; y: number; h: number }) => ({ x: p.x, y: p.y - p.h * v.S * v.up });
    if (front.some((p) => p.h > 0.05)) {
      const pts = [...front, ...[...front].reverse().map(top)];
      this.#sheet(g, () => this.#cutPath(g, pts, seed + 20, 1), building ? hex('#8a7560') : shade(room.wall, env.hour === 'night' ? -0.5 : -0.38), 1.2);
    }
    if (room.gold) {
      g.strokeStyle = 'rgba(242,193,78,.9)';
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(s.cx, s.cy, s.rx * 1.02, s.ry * 1.02, 0, 0, Math.PI);
      g.stroke();
    }
  }

  // ------------------------------------------------------------------------------------------------ fire and door
  #fire(g: CanvasRenderingContext2D, v: View, ringR: number, env: Env): void {
    const f = fireAt(ringR), x = px(v, f.x), y = py(v, f.y), r = f.r * v.S * 0.55, t = env.time, level = env.fireLevel;
    const flick = 1 + 0.08 * Math.sin(t * 9) + 0.05 * Math.sin(t * 15.3);
    this.#glow(g, x, y - r * 0.6, r * 9, [255, 150, 70], (env.hour === 'day' ? 0.45 : 0.75) * level * flick, 0.75);
    // a ring of paper stones
    const stones = Array.from({ length: 9 }, (_, i) => (i / 9) * TAU).sort((a, b) => Math.sin(a) - Math.sin(b));
    const stone = (a: number) => {
      const sx = x + Math.cos(a) * r * 1.05, sy = y + Math.sin(a) * r * 1.05 * v.tilt;
      this.#sheet(g, () => this.#cutPath(g, this.#ellipse(sx, sy - r * 0.1, r * 0.33, r * 0.24, 0, TAU, 10), Math.round(a * 50), 1.2), shade(hex('#7a7070'), Math.sin(a * 3) * 0.08), 0.8);
    };
    stones.filter((a) => Math.sin(a) < 0).forEach(stone);
    // three layers of flame, each cut from paper, swaying on its own
    for (const [k, colour, hgt] of [[1, '#d9452a', 2.0], [0.72, '#f28a2e', 1.55], [0.45, '#ffd56a', 1.05]] as const) {
      const w = r * 0.75 * k, sway = Math.sin(t * 2.7 + k * 3) * r * 0.16, topY = y - r * hgt * (0.85 + 0.15 * level) * (1 + 0.07 * Math.sin(t * 5.3 + k * 5));
      // a flame: round at its foot, pointed at its top, with a lick to one side
      const path = () => {
        g.beginPath();
        g.moveTo(x - w, y - r * 0.05);
        g.bezierCurveTo(x - w * 1.1, y - r * 0.8, x - w * 0.3 + sway, topY + r * 0.6, x + sway * 1.5, topY);
        g.bezierCurveTo(x + w * 0.1 + sway, topY + r * 0.35, x + w * 0.5, topY + r * 0.5, x + w * 0.62 + sway * 0.5, topY + r * 0.42);
        g.bezierCurveTo(x + w * 0.9, y - r * 0.55, x + w * 1.1, y - r * 0.4, x + w, y - r * 0.05);
        g.quadraticCurveTo(x, y + r * 0.15, x - w, y - r * 0.05);
        g.closePath();
      };
      this.#sheet(g, path, hex(colour), 0.7, 0.08);
    }
    stones.filter((a) => Math.sin(a) >= 0).forEach(stone);
    for (let i = 0; i < 7; i++) {
      const life = (t * (0.3 + i * 0.06) + i * 0.19) % 1;
      this.#glow(g, x + Math.sin(life * 6 + i) * r * 0.6, y - r * 1.8 - life * r * 3.2, Math.max(2, r * 0.14 * (1 - life)), [255, 190, 90], 1.6 * (1 - life));
    }
  }
  #door(g: CanvasRenderingContext2D, v: View, ringR: number, env: Env): void {
    const T = trunkOf(ringR), x = px(v, 0), y = py(v, T), w = Math.max(22, v.S * 0.62), h = Math.max(26, v.S * 0.55);
    const day: Rgb = { day: [255, 235, 190] as Rgb, dusk: [255, 170, 120] as Rgb, night: [130, 150, 235] as Rgb }[env.hour];
    this.#glow(g, x, y - h * 0.3, w * 2.4, day, env.hour === 'night' ? 0.5 : 0.9, 0.55);
    this.#sheet(g, () => this.#cutPath(g, [{ x: x - w * 0.8, y: y + h * 0.05 }, { x: x + w * 0.8, y: y + h * 0.05 }, { x: x + w * 0.75, y: y - h * 0.12 }, { x: x - w * 0.75, y: y - h * 0.12 }], 51, 1), hex('#8a5f45'), 1);
    for (const side of [-1, 1]) this.#sheet(g, () => this.#cutPath(g, [{ x: x + side * w * 0.72 - w * 0.08, y }, { x: x + side * w * 0.72 - w * 0.07, y: y - h }, { x: x + side * w * 0.72 + w * 0.08, y: y - h }, { x: x + side * w * 0.72 + w * 0.08, y }], 52 + side, 1), hex('#4a3026'), 1.3);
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
    // the dark round the edges, as in a box lit from inside
    g.save();
    const dark = g.createRadialGradient(px(v, 0), fy, Math.min(W, H) * 0.3, px(v, 0), fy, Math.max(W, H) * 0.8);
    dark.addColorStop(0, 'rgba(0,0,0,0)');
    dark.addColorStop(1, env.hour === 'day' ? 'rgba(6,2,8,.35)' : 'rgba(6,2,8,.6)');
    g.fillStyle = dark;
    g.fillRect(0, 0, W, H);
    g.restore();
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
