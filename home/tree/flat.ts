// What the two looks drawn with a pen (book.ts, paper.ts) share: where everything is on the screen, in which order it is
// drawn, and how a tap finds a room. The painters only say how each part looks.
//
// The world is that of ring.ts: x to the right, y towards whoever looks, a room's radius is 1. Heights go up the screen,
// a little shortened by the slant (`up`).
import type { FireKind } from './fires.ts';
import { namePill, pillWidth } from './looks.ts';
import type { Hour, Room } from './paint.ts';
import { farSide, rimHeight } from './ring.ts';

export type View = { ox: number; oy: number; S: number; tilt: number; up: number };
export type Env = { hour: Hour; time: number; fireLevel: number; fire: FireKind; zoom: number; focus: number };
export type RoomIn = Room & { k: number; leaving: number | null };
/** A room, ready to draw: its floor's middle and half sizes on the screen, and its rim, with the wall's height at each point. */
export type Shape = { room: RoomIn; cx: number; cy: number; rx: number; ry: number; rim: { x: number; y: number; h: number; phi: number }[]; far: number; close: number; dim: number };

export const RIM_STEPS = 48;
const soft = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };
const ease = (v: number) => (v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2);

export const px = (v: View, x: number) => v.ox + x * v.S;
export const py = (v: View, y: number, h = 0) => v.oy + y * v.S * v.tilt - h * v.S * v.up;
/** The trunk's inside, in room radii: a little wider than the ring, growing with it (as in the 3D look). */
export const trunkOf = (ringR: number) => Math.max(3.3, ringR + 1.95);
export const middleOf = (r: { angle: number; radius: number }) => ({ x: Math.cos(r.angle) * r.radius, y: Math.sin(r.angle) * r.radius });
/** A small ring has its fire nearer the door, so that the room behind it has space. */
export const fireAt = (ringR: number) => ({ x: 0, y: Math.max(0, 1.75 - ringR), r: Math.min(1.25, 0.82 + 0.06 * ringR) });

/**
 * The view of the whole ring: a room at its full size at most (`full` pixels to a room's radius), stepping back when the
 * ring does not fit. On an upright phone, where the width decides, a big ring is seen from higher, and sits low with the
 * trunk rising above it; otherwise it sits in the middle of the space between the hint and the buttons.
 */
export function ringView(ringR: number, width: number, usable: number, top: number, full: number): View {
  const upright = width < usable * 0.85;
  const tilt = upright ? 0.55 + 0.14 * soft((ringR - 2) / 2.2) : 0.5, up = Math.sqrt(1 - tilt * tilt);
  const T = trunkOf(ringR), reach = ringR + 1.08;
  const high = -(ringR + 0.9) * tilt - 2.45 * up, low = T * tilt + 0.3; // the back walls with the names over them; the cut edge at the front
  const byWidth = (width * 0.93) / (2 * reach), byHeight = (usable - top - 6) / (low - high);
  const S = Math.min(full, byWidth, byHeight);
  const oy = byWidth < byHeight ? usable - 6 - low * S : top + (usable - top - (low - high) * S) / 2 - high * S;
  return { ox: width / 2, oy, S, tilt, up };
}
/** Close to one room: it fills the width, at the same slant, in the middle of what the buttons leave. */
export function closeView(ring: View, room: RoomIn, width: number, usable: number, top: number, amount: number): View {
  if (amount <= 0) return ring;
  const m = middleOf(room), e = ease(amount);
  const S = Math.min((width * 0.92) / 2.5, (usable - top) / (2.9 * ring.up + 1.2 * ring.tilt + 0.5));
  const ox = width / 2 - m.x * S, oy = top + (usable - top) * 0.6 + 0.4 * S - m.y * S * ring.tilt;
  return { ox: ring.ox + (ox - ring.ox) * e, oy: ring.oy + (oy - ring.oy) * e, S: ring.S + (S - ring.S) * e, tilt: ring.tilt, up: ring.up };
}

/** Every room's shape on the screen, the farthest first. */
export function shapes(v: View, rooms: RoomIn[], env: Env): Shape[] {
  const focused = rooms.find((r) => r.k === env.focus);
  const e = ease(env.zoom);
  return rooms
    .filter((r) => r.grow > 0.01)
    .map((room) => {
      const m = middleOf(room), close = room === focused ? e : 0, far = farSide(room.angle, close);
      const rx = v.S * room.grow * 0.985, ry = rx * v.tilt;
      const cx = px(v, m.x), cy = py(v, m.y);
      const rim = Array.from({ length: RIM_STEPS + 1 }, (_, i) => {
        const phi = far - Math.PI + (i / RIM_STEPS) * Math.PI * 2;
        return { x: cx + Math.cos(phi) * rx, y: cy + Math.sin(phi) * ry, h: rimHeight(phi, room.angle, room.radius, close) * room.grow, phi };
      });
      // close to a room, the others fade away: drawn with a pen, a half-seen room would show through the near one
      const dim = focused && room !== focused ? e : 0;
      return { room, cx, cy, rx, ry, rim, far, close, dim };
    })
    .sort((a, b) => a.cy - b.cy);
}

/** The part of a room's rim that lies behind its middle (seen from inside) or in front of it (seen from outside). */
export function rimPart(s: Shape, back: boolean): Shape['rim'] {
  return s.rim.filter((p) => (back ? Math.sin(p.phi) <= 0.02 : Math.sin(p.phi) >= -0.02)).sort((a, b) => (back ? a.x - b.x : b.x - a.x));
}
/** A wall as one path: along the floor, and back along its top. */
export function wallPath(g: CanvasRenderingContext2D, v: View, part: { x: number; y: number; h: number }[]): void {
  g.beginPath();
  part.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  for (let i = part.length - 1; i >= 0; i--) g.lineTo(part[i].x, part[i].y - part[i].h * v.S * v.up);
  g.closePath();
}

/** The creature of a room, standing or asleep, from the game's own pictures (people.ts), with a soft shadow. */
export function drawCreature(g: CanvasRenderingContext2D, s: Shape, shadow: string, tint?: (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void): void {
  const { room } = s;
  if (room.state === 'out' || room.state === 'building' || room.lit < 1 || !room.pics) return;
  const asleep = room.state === 'asleep', pic = asleep ? room.pics.sleep : room.pics.stand;
  const size = s.rx * Math.min(1.15, Math.max(0.5, pic.size * 1.05)), x = s.cx + (asleep ? -s.rx * 0.18 : s.rx * 0.03), y = s.cy + s.ry * 0.12;
  g.fillStyle = shadow;
  g.beginPath();
  g.ellipse(x, y, size * 0.36, size * 0.36 * s.ry / s.rx * 0.8, 0, 0, Math.PI * 2);
  g.fill();
  const breathe = 1 + 0.018 * Math.sin(performance.now() / (asleep ? 900 : 520) + room.k);
  g.drawImage(pic.bitmap, x - size / 2, y - size * breathe + size * 0.05, size, size * breathe);
  tint?.(g, x - size / 2, y - size, size, size);
}

/** The names: the front rooms first; one that would lie over another moves down (or up, over a wall) until it is free. */
export function drawNames(g: CanvasRenderingContext2D, v: View, list: Shape[], width: number, size: number, env: Env): void {
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  for (const s of [...list].sort((a, b) => b.cy - a.cy)) {
    const { room } = s;
    if (room.grow < 0.6 || (env.focus >= 0 && room.k !== env.focus && env.zoom > 0.3)) continue;
    const tallest = Math.max(...s.rim.map((p) => p.h)), back = Math.sin(room.angle) < -0.35 && tallest > 1.35 && s.close < 0.5;
    const state = room.lit < 1 && room.state !== 'building' ? 'building' : room.state;
    const w = pillWidth(g, room.name, state, size), h = size * 1.75;
    const x = Math.min(width - w / 2 - 4, Math.max(w / 2 + 4, back ? s.cx + Math.cos(room.angle) * s.rx * 0.75 : s.cx));
    let y = back ? s.cy + Math.sin(room.angle) * s.ry * 0.75 - tallest * v.S * v.up * room.grow - h / 2 - 4 : s.cy + s.ry + h / 2 + 3;
    for (let tries = 0; tries < 6 && placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 + 3 && Math.abs(p.y - y) < h + 2); tries++) y += back ? -(h + 3) / 2 : (h + 3) / 2;
    placed.push({ x, y, w, h });
    namePill(g, x, y, room.name, { lamp: room.lamp, state, gold: room.gold, size });
  }
}

/** Which room is under this point: its floor, or the creature standing on it; the nearest first. */
export function roomUnder(list: Shape[], x: number, y: number): number | null {
  for (const s of [...list].sort((a, b) => b.cy - a.cy)) {
    if (s.room.leaving !== null || s.room.grow < 0.5) continue;
    const onFloor = ((x - s.cx) / (s.rx * 1.05)) ** 2 + ((y - s.cy) / (s.ry * 1.05)) ** 2 <= 1;
    const onCreature = Math.abs(x - s.cx) < s.rx * 0.6 && y > s.cy - s.rx * 1.25 && y < s.cy;
    if (onFloor || onCreature) return s.room.k;
  }
  return null;
}
/** Is this point on the door, in the gap at the front of the trunk? */
export function onTheDoor(v: View, ringR: number, x: number, y: number): boolean {
  const T = trunkOf(ringR), dx = px(v, 0), dy = py(v, T);
  return Math.abs(x - dx) < Math.max(34, v.S * 0.8) && y > dy - Math.max(40, v.S * 1.1) && y < dy + Math.max(20, v.S * 0.4);
}

/** The pattern of a room's wall, drawn onto its curve: each mark is placed by where it is round the room and how high. */
export function eachMark(pattern: string, s: Shape, v: View, part: Shape['rim'], from: number, to: number, mark: (x: number, y: number, scale: number, kind: string, along: number) => void): void {
  if (pattern === 'plain' || part.length < 2) return;
  const step = { stripes: 1 / 3.2, dots: 1 / 4, diamonds: 1 / 3, waves: 1 / 3.6, leaves: 1 / 2.6 }[pattern] ?? 0.3;
  const phis = part.map((p) => p.phi), lo = Math.min(...phis), hi = Math.max(...phis);
  for (let u = Math.ceil(lo / step) * step; u <= hi; u += step) {
    const c = Math.cos(u), sn = Math.sin(u), h = rimHeight(u, s.room.angle, s.room.radius, s.close) * s.room.grow;
    const x = s.cx + c * s.rx, y0 = s.cy + sn * s.ry, scale = Math.max(0.25, Math.abs(Math.cos(u - (s.far))) ** 0.5) * s.rx; // marks narrow towards the sides
    const row = Math.round(u / step);
    for (let k = from; k <= Math.min(to, h - 0.12); k += step * 1.1) mark(x, y0 - k * v.S * v.up, scale, pattern, (row % 2) * 0.5 + k);
  }
}

/**
 * A room's still parts kept as a small picture, drawn again only when the room changes (its place, size, look or state):
 * a pen is slow, and most of a room stands still. What moves (the creature breathing, a hammer, light that adds itself) is
 * drawn every frame on top.
 */
export class Kept {
  #all = new Map<string, { key: string; canvas: HTMLCanvasElement; box: { left: number; top: number; w: number; h: number } }>();
  draw(g: CanvasRenderingContext2D, id: string, key: string, box: { left: number; top: number; w: number; h: number }, paint: (c: CanvasRenderingContext2D) => void): void {
    let e = this.#all.get(id);
    if (!e || e.key !== key) {
      const dpr = Math.min(devicePixelRatio || 1, 2), canvas = e?.canvas ?? document.createElement('canvas');
      canvas.width = Math.max(1, Math.ceil(box.w * dpr));
      canvas.height = Math.max(1, Math.ceil(box.h * dpr));
      const c = canvas.getContext('2d')!;
      c.setTransform(dpr, 0, 0, dpr, -box.left * dpr, -box.top * dpr);
      paint(c);
      this.#all.set(id, (e = { key, canvas, box }));
    }
    g.drawImage(e.canvas, e.box.left, e.box.top, e.box.w, e.box.h);
  }
  /** Forgets the rooms that are gone. */
  keep(ids: Set<string>): void {
    for (const id of this.#all.keys()) if (!ids.has(id)) this.#all.delete(id);
  }
  bytes(): number {
    let sum = 0;
    for (const e of this.#all.values()) sum += e.canvas.width * e.canvas.height * 4;
    return sum;
  }
}
/** The part of the screen a room's still parts can cover: its floor, its wall as high as walls go, its lamp. */
export function roomBox(v: View, s: Shape): { left: number; top: number; w: number; h: number } {
  const high = Math.max(...s.rim.map((p) => p.h)) * v.S * v.up + s.rx * 0.4;
  const left = Math.floor(s.cx - s.rx * 1.25), top = Math.floor(s.cy - Math.max(high, s.rx * 1.2)), right = Math.ceil(s.cx + s.rx * 1.25), bottom = Math.ceil(s.cy + s.ry + s.rx * 0.15);
  return { left, top, w: right - left, h: bottom - top };
}
/** Everything a room's still picture depends on. */
export function roomKey(s: Shape, hour: string): string {
  const r = s.room;
  return [s.cx.toFixed(1), s.cy.toFixed(1), s.rx.toFixed(2), s.close.toFixed(3), r.wall.map(Math.round).join('.'), r.rug.map(Math.round).join('.'), r.lamp.map(Math.round).join('.'), r.pattern, r.was ?? '', r.mixing.toFixed(2), r.state, r.lit.toFixed(2), r.gold, hour].join('|');
}

export { soft, ease };
export type { Hour };
